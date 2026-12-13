import { setup, syncDenied, json, currentUser, sameOrigin, limitedText } from './auth.js';

// One versioned snapshot per account. Existing D1 schema; no new tables.
const KEY = '__snapshot_v1';
const MAX_SNAPSHOT = 1536 * 1024;
const MAX_BYTES = MAX_SNAPSHOT + 4096;
const DELTA_KEY = '__delta_v2';
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function safeTree(root) {
  const stack = [[root,0]]; let n = 0;
  while (stack.length) {
    const [v,d] = stack.pop();
    if (++n > 1000000 || d > 32) return false;
    if (typeof v === 'string' && v.length > 100000) return false;
    if (v && typeof v === 'object') for (const k of Object.keys(v)) {
      if (forbidden.has(k) || k.length > 1000) return false;
      stack.push([v[k],d+1]);
    }
  }
  return true;
}
function dateKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function validDate(k){if(typeof k!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(k)||k<'1900-01-01'||k>'9998-12-31')return false;const d=new Date(k+'T12:00:00');return !isNaN(d)&&dateKey(d)===k}function validExtra(h){return (!('targets' in h)||(Array.isArray(h.targets)&&h.targets.every(x=>x&&validDate(x.from)&&Number.isInteger(x.target)&&x.target>=1&&x.target<=9999&&typeof x.unit==='string')))&&(!('color' in h)||typeof h.color==='string')&&(!('schedules' in h)||(Array.isArray(h.schedules)&&h.schedules.every(x=>x&&validDate(x.from)&&Array.isArray(x.days)&&x.days.length>0&&x.days.length<=7&&new Set(x.days).size===x.days.length&&x.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6))))&&(!('archives' in h)||(Array.isArray(h.archives)&&h.archives.every(x=>x&&validDate(x.from)&&(x.to===null||(validDate(x.to)&&x.to>=x.from)))))}function validSystem(x){if(x.categories!==undefined&&(!Array.isArray(x.categories)||x.categories.some(c=>!c||typeof c.id!=='string'||typeof c.name!=='string'||typeof c.emoji!=='string'||typeof c.color!=='string')||new Set(x.categories.map(c=>c.id)).size!==x.categories.length))return false;for(const h of x.habits||[]){if(h.kind!==undefined&&!['build','break'].includes(h.kind))return false;if(h.kind==='break'&&((h.rules||[]).some(r=>r?.period!=='day'||r?.type!=='check')||(h.targets||[]).some(r=>r?.target!==1)))return false;if(h.counterStep!==undefined&&(!Number.isInteger(h.counterStep)||h.counterStep<1||h.counterStep>9999))return false;if(h.categoryId!==undefined&&typeof h.categoryId!=='string')return false;if(h.rules!==undefined&&(!Array.isArray(h.rules)||h.rules.some(r=>!r||!validDate(r.from)||(r.anchor!==undefined&&!validDate(r.anchor))||!['day','week','month','interval','once'].includes(r.period)||!['check','count','time'].includes(r.type)||!Number.isInteger(r.interval)||r.interval<1||r.interval>365||!Number.isInteger(r.step)||r.step<1||r.step>9999||!(r.end===null||validDate(r.end))||!(r.deadline===null||validDate(r.deadline)))))return false;if(h.pauses!==undefined&&(!Array.isArray(h.pauses)||h.pauses.some(r=>!r||!validDate(r.from)||!(r.to===null||(validDate(r.to)&&r.to>=r.from)))))return false;}for(const field of ['notes','statuses'])if(x[field]!==undefined&&(!x[field]||typeof x[field]!=='object'||Array.isArray(x[field])||Object.entries(x[field]).some(([k,row])=>!validDate(k)||!row||typeof row!=='object'||Array.isArray(row)||Object.values(row).some(v=>field==='notes'?typeof v!=='string':!['skip','missed'].includes(v)))))return false;return true}function valid(x){return x&&(!('counts' in x)||(x.counts&&typeof x.counts==='object'&&!Array.isArray(x.counts)&&Object.entries(x.counts).every(([k,a])=>validDate(k)&&a&&typeof a==='object'&&!Array.isArray(a)&&Object.values(a).every(v=>Number.isInteger(v)&&v>=0&&v<=999999))))&&Array.isArray(x.habits)&&x.logs&&typeof x.logs==='object'&&!Array.isArray(x.logs)&&x.habits.every(h=>h&&typeof h.id==='string'&&!['__proto__','prototype','constructor'].includes(h.id)&&h.id.length<=1000&&typeof h.name==='string'&&typeof h.goal==='string'&&typeof h.symbol==='string'&&validDate(h.created)&&validExtra(h))&&new Set(x.habits.map(h=>h.id)).size===x.habits.length&&Object.entries(x.logs).every(([k,a])=>validDate(k)&&Array.isArray(a)&&a.every(v=>typeof v==='string'))&&validSystem(x)}
function validSnapshot(x){try{return plain(x)&&x.version===1&&plain(x.data)&&plain(x.preferences)&&safeTree(x)&&x.data.habits.length<=2000&&valid(x.data)}catch{return false}}
async function readSnapshot(db, uid) {
  const row = await db.prepare("SELECT revision, payload FROM sync_records WHERE user_id=? AND collection='preferences' AND record_key=? AND deleted=0").bind(uid, KEY).first();
  return row ? {revision:row.revision,snapshot:JSON.parse(row.payload)} : {revision:0,snapshot:null};
}

// Delta v2: [path,value] sets a property; [path] removes an object key.
// Apply only to a detached JSON tree at the exact acknowledged revision.
function applyDelta(tree, ops) {
  if (!Array.isArray(ops) || !ops.length || ops.length>4096) throw Error('invalid_snapshot');
  for (const op of ops) {
    if (!Array.isArray(op) || ![1,2].includes(op.length)) throw Error('invalid_snapshot');
    const path=op[0];
    if (!Array.isArray(path) || !path.length || path.length>32 ||
        !['data','preferences'].includes(path[0])) throw Error('invalid_snapshot');
    let target=tree;
    for (let i=0;i<path.length;i++) {
      const key=path[i];
      if (!target || typeof target!=='object') throw Error('invalid_snapshot');
      if (Array.isArray(target)) {
        if (!Number.isInteger(key) || key<0 || key>=target.length) throw Error('invalid_snapshot');
      } else if (typeof key!=='string' || key.length>1000 ||
                 ['__proto__','constructor','prototype'].includes(key)) throw Error('invalid_snapshot');
      if (i<path.length-1) {
        if (!Object.hasOwn(target,key)) throw Error('invalid_snapshot');
        target=target[key];
      } else if (op.length===2) {
        target[key]=op[1];
      } else {
        if (Array.isArray(target) || !Object.hasOwn(target,key)) throw Error('invalid_snapshot');
        delete target[key];
      }
    }
  }
  return tree;
}
async function pull(db,uid,since) {
  // Read revision and payload together. A legacy writer may advance the
  // revision without writing a delta, so match both user and revision.
  const row=await db.prepare(`SELECT s.revision,
    CASE WHEN s.revision=? THEN NULL
         WHEN s.revision=? THEN COALESCE(
           (SELECT d.payload FROM sync_records d WHERE d.user_id=s.user_id
            AND d.collection='preferences' AND d.record_key=?
            AND d.revision=s.revision AND d.deleted=0),s.payload)
         ELSE s.payload END AS payload
    FROM sync_records s WHERE s.user_id=? AND s.collection='preferences'
    AND s.record_key=? AND s.deleted=0`).bind(since,since+1,DELTA_KEY,uid,KEY).first();
  if (!row) return {revision:0,snapshot:null};
  if (row.revision===since) return {revision:since,unchanged:true};
  const value=JSON.parse(row.payload);
  return Array.isArray(value) ? {revision:row.revision,delta:value}
                              : {revision:row.revision,snapshot:value};
}
export async function onRequest({request,env}) {
  if (!env?.DB || !env?.AUTH_PASSWORD_PEPPER) return json({ok:false,error:'not_configured'},503);
  if (!['GET','POST'].includes(request.method)) return json({ok:false,error:'invalid_request'},405);
  if (!sameOrigin(request)) return json({ok:false,error:'invalid_request'},403);
  try {
    await setup(env.DB);
    const user = await currentUser(env.DB,request);
    if (!user) return json({ok:false,error:'not_authenticated'},401);
    if (request.headers.get('X-HT-Account') !== user.id) return json({ok:false,error:'account_mismatch'},409);
    const denied=await syncDenied(env.DB,user);
    if(denied)return json({ok:false,error:denied},403);
    if (request.method === 'GET') {
      await env.DB.prepare(`INSERT INTO ht_people(uid,synced) VALUES(?,unixepoch()) ON CONFLICT(uid)
        DO UPDATE SET synced=unixepoch() WHERE COALESCE(synced,0)<unixepoch()-60`).bind(user.id).run();
      const rawSince=new URL(request.url).searchParams.get('since');
      const since=rawSince===null ? -1 : Number(rawSince);
      if (!Number.isSafeInteger(since) || since < -1 || since >= Number.MAX_SAFE_INTEGER)
        return json({ok:false,error:'invalid_request'},400);
      return json({ok:true,protocol:2,...await pull(env.DB,user.id,since)});
    }
    if (!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json')) return json({ok:false,error:'invalid_request'},400);
    const raw = await limitedText(request, MAX_BYTES);
    if (raw === null) return json({ok:false,error:'payload_too_large'},413);
    let body; try { body = JSON.parse(raw); } catch { return json({ok:false,error:'invalid_request'},400); }
    if (!plain(body) || !Number.isSafeInteger(body.baseRevision) || body.baseRevision<0 ||
        body.baseRevision>=Number.MAX_SAFE_INTEGER-1 || ('snapshot' in body)===('delta' in body))
      return json({ok:false,error:'invalid_snapshot'},400);
    const base=body.baseRevision;
    let snapshot=body.snapshot;
    const db=env.DB, uid=user.id;
    if ('delta' in body) {
      if (!base || new TextEncoder().encode(raw).length>135168)
        return json({ok:false,error:'invalid_snapshot'},400);
      const prior=await readSnapshot(db,uid);
      if(prior.revision!==base) return json({ok:false,error:'revision_conflict'},409);
      try { snapshot=applyDelta(prior.snapshot,body.delta); }
      catch { return json({ok:false,error:'invalid_snapshot'},400); }
    }
    if(!validSnapshot(snapshot)) return json({ok:false,error:'invalid_snapshot'},400);
    const payload=JSON.stringify(snapshot);
    if(new TextEncoder().encode(payload).length>MAX_SNAPSHOT)
      return json({ok:false,error:'payload_too_large'},413);

    // D1 executes the batch atomically. Both writes check the same base.
    // Keep just the most recent delta and a full v1-compatible snapshot.
    const cacheDelta=body.delta
      ? db.prepare(`INSERT INTO sync_records(user_id,collection,record_key,payload,deleted,revision)
          SELECT user_id,'preferences',?,?,0,revision+1 FROM sync_records
          WHERE user_id=? AND collection='preferences' AND record_key=? AND revision=? AND deleted=0
          ON CONFLICT(user_id,collection,record_key) DO UPDATE SET
          payload=excluded.payload,revision=excluded.revision,deleted=0`)
          .bind(DELTA_KEY,JSON.stringify(body.delta),uid,KEY,base)
      : db.prepare(`DELETE FROM sync_records WHERE user_id=? AND collection='preferences'
          AND record_key=? AND revision=?`).bind(uid,DELTA_KEY,base);
    const save=base===0
      ? db.prepare(`INSERT INTO sync_records(user_id,collection,record_key,payload,deleted,revision)
          VALUES (?,'preferences',?,?,0,1)
          ON CONFLICT(user_id,collection,record_key) DO NOTHING`).bind(uid,KEY,payload)
      : db.prepare(`UPDATE sync_records SET payload=?,revision=revision+1
          WHERE user_id=? AND collection='preferences' AND record_key=? AND revision=? AND deleted=0`)
          .bind(payload,uid,KEY,base);
    const live=await currentUser(db,request);
    if(!live||live.id!==uid)return json({ok:false,error:'not_authenticated'},401);
    const pause=await syncDenied(db,live);
    if(pause)return json({ok:false,error:pause},403);
    const [,written]=await db.batch([cacheDelta,save]);
    if (!written.meta.changes) return json({ok:false,error:'revision_conflict'},409);
    return json({ok:true,revision:base+1});
  } catch (error) {
    console.error('Sync request failed',error?.name === 'TypeError'?'type_error':'unexpected_error');
    return json({ok:false,error:'server_unavailable'},503);
  }
}
