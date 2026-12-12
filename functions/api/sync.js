import { json, currentUser, sameOrigin, limitedText } from './auth.js';

// One versioned snapshot per account. Existing D1 schema; no new tables.
const KEY = '__snapshot_v1';
const MAX_BYTES = 1024 * 1024;
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function safeTree(root) {
  const stack = [[root,0]]; let n = 0;
  while (stack.length) {
    const [v,d] = stack.pop();
    if (++n > 180000 || d > 32) return false;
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
export async function onRequest({request,env}) {
  if (!env?.DB || !env?.AUTH_PASSWORD_PEPPER) return json({ok:false,error:'not_configured'},503);
  if (!['GET','POST'].includes(request.method)) return json({ok:false,error:'invalid_request'},405);
  if (!sameOrigin(request)) return json({ok:false,error:'invalid_request'},403);
  try {
    const user = await currentUser(env.DB,request);
    if (!user) return json({ok:false,error:'not_authenticated'},401);
    if (request.headers.get('X-HT-Account') !== user.id) return json({ok:false,error:'account_mismatch'},409);
    if (request.method === 'GET') return json({ok:true,...await readSnapshot(env.DB,user.id)});
    if (!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json')) return json({ok:false,error:'invalid_request'},400);
    const raw = await limitedText(request, MAX_BYTES);
    if (raw === null) return json({ok:false,error:'payload_too_large'},413);
    let body; try { body = JSON.parse(raw); } catch { return json({ok:false,error:'invalid_request'},400); }
    if (!plain(body) || !Number.isSafeInteger(body.baseRevision) || body.baseRevision < 0 || body.baseRevision >= Number.MAX_SAFE_INTEGER-1 || !validSnapshot(body.snapshot)) return json({ok:false,error:'invalid_snapshot'},400);
    const payload = JSON.stringify(body.snapshot);
    const base = body.baseRevision;
    // Registration creates this row atomically. No client-supplied user ID is used.
    const updated = await env.DB.prepare(`INSERT INTO sync_records (user_id,collection,record_key,payload,deleted,revision)
      SELECT ?, 'preferences', ?, ?, 0, 1 WHERE ?=0 OR EXISTS (SELECT 1 FROM sync_records WHERE user_id=? AND collection='preferences' AND record_key=? AND revision=?)
      ON CONFLICT(user_id,collection,record_key) DO UPDATE SET payload=excluded.payload,deleted=0,revision=sync_records.revision+1
      WHERE sync_records.revision=? RETURNING revision`).bind(user.id,KEY,payload,base,user.id,KEY,base,base).first();
    if (!updated) return json({ok:false,error:'revision_conflict',...await readSnapshot(env.DB,user.id)},409);
    return json({ok:true,revision:updated.revision});
  } catch (error) {
    console.error('Sync request failed',error?.name === 'TypeError'?'type_error':'unexpected_error');
    return json({ok:false,error:'server_unavailable'},503);
  }
}
