import { setup, policy, audit, recheckPassword, json, currentUser, sameOrigin, limitedText, invitationDigest, invitationsReady } from './auth.js';
// Owner-only account metadata and session revocation; no habit contents or credentials.
const PAGE_SIZE = 50;
export async function onRequest({request,env}) {
  if (!env?.DB || !env?.AUTH_PASSWORD_PEPPER) return json({ok:false,error:'not_configured'},503);
  if(!['GET','POST'].includes(request.method))return json({ok:false,error:'invalid_request'},405);
  if(!sameOrigin(request))return json({ok:false,error:'invalid_request'},403);
  try {
    await setup(env.DB);
    await teamTables(env.DB);
    if(request.method==='GET'&&new URL(request.url).searchParams.get('view')==='author'){
      const {results}=await env.DB.prepare('SELECT * FROM ht_author').all()
      return json({ok:true,items:results})
    }
    const user=await currentUser(env.DB,request);
    if(!user)return json({ok:false,error:'not_authenticated'},401);
    if(request.headers.get('X-HT-Account')!==user.id)return json({ok:false,error:'account_mismatch'},409);
    if(user.role!=='owner'&&new URL(request.url).searchParams.get('avatars')==='1')return denied()
    if(user.role!=='owner'&&request.method==='GET'){
      const row=await env.DB.prepare('SELECT level FROM ht_managers WHERE uid=?').bind(user.id).first()
      return await staff(env.DB,user,request,row?.level||0)
    }
    const now=Math.floor(Date.now()/1000);
    if(request.method==='POST'){
      if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json')||request.headers.get('Origin')!==new URL(request.url).origin)return json({ok:false,error:'invalid_request'},403);
      const raw=await limitedText(request,user.role==='owner'?48000:4096);
      let body;try{body=JSON.parse(raw)}catch{return json({ok:false,error:'invalid_request'},400)}
      if(!body||typeof body.action!=='string')return invalidInviteRequest();
      if(['manager','team_sync','author'].includes(body.action))return await teamWrite(env,user,request,body)
      if(user.role!=='owner')return denied()
      if(body.action==='set_avatar'||body.action==='remove_avatar')return await editAvatar(env.DB,user,body)
      if(body.action==='system'&&body.registration===2&&(!env.HT_TURNSTILE_SITE||!env.HT_TURNSTILE_SECRET))return json({ok:false,error:'challenge_failed'},503);
      if(['system','announce','remove_news','suspend','unblock','require_password','pause','resume'].includes(body.action))
        return await manage(env.DB,user,body);
      if(body.action==='delete_user'){
        if(typeof body.id!=='string'||typeof body.confirm!=='string'||body.id===user.id)
          return json({ok:false,error:'invalid_request'},400);
        const check=await recheckPassword(env,request,user,body.password);
        if(check.error)return check.error;
        // Bind both identity and login to prevent deleting a replacement account.
        const [removed]=await env.DB.batch([env.DB.prepare(`DELETE FROM users
          WHERE id=? AND username=? COLLATE BINARY AND role='user' AND id<>?
          AND EXISTS(SELECT 1 FROM users WHERE role='owner' AND id=? AND password_hash=?)
          AND EXISTS(SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>unixepoch())`)
          .bind(body.id,body.confirm,user.id,user.id,check.hash,user.id,check.session),
          logChange(env.DB,'delete_user',body.confirm)]);
        if(!removed.meta.changes)return json({ok:false,error:'target_changed'},409);
        return json({ok:true,deleted:true});
      }
      if(body?.action==='create_invitation')return await issueInvite(env.DB,user.id,body);
      if(body?.action==='revoke_invitation')return await revokeInvite(env.DB,user.id,body.id);
      if(!body||body.action!=='revoke_sessions'||typeof body.username!=='string'||!/^[a-z0-9_]{3,32}$/.test(body.username))return json({ok:false,error:'invalid_request'},400);
      // Recheck caller and target roles in the mutation itself. Never revoke another owner's sessions.
      const [result]=await env.DB.batch([env.DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE username=? AND role='user') AND EXISTS (SELECT 1 FROM users WHERE id=? AND role='owner')").bind(body.username,user.id),logChange(env.DB,'revoke_sessions',body.username)]);
      return json({ok:true,revoked:Number(result.meta?.changes||0)});
    }
    const param=new URL(request.url).searchParams.get('offset')||'0';
    if(!/^\d{1,7}$/.test(param)||Number(param)>1000000)return json({ok:false,error:'invalid_request'},400);
    const offset=Number(param);
    if(new URL(request.url).searchParams.get('view')==='invitations')
      return await listInvites(env.DB,offset);
    return await dashboard(env.DB,new URL(request.url).searchParams,offset);
  }catch{return json({ok:false,error:'server_unavailable'},503)}
}

const INVITE_PAGE=10;
const ownerCheck="EXISTS(SELECT 1 FROM users WHERE id=? AND role='owner')";
const invalidInviteRequest=()=>json({ok:false,error:'invalid_request'},400);
async function issueInvite(db,owner,body) {
  const {limit,days}=body;
  const label=typeof body.label==='string'?body.label.trim():'';
  if(!label || label.length>60 || !Number.isInteger(limit) || limit<1 || limit>100 ||
     !Number.isInteger(days) || days<0 || days>365) return invalidInviteRequest();
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  const hex=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
  const code='HT-'+hex.match(/.{8}/g).join('-');
  const id=crypto.randomUUID();
  const digest=await invitationDigest(code);
  const result=await db.batch([
    db.prepare(`INSERT INTO invitations(id,code_hash,label,max_uses,created_by,created_at,expires_at)
        SELECT ?,?,?,?,?,unixepoch(),CASE WHEN ?=0 THEN NULL ELSE unixepoch()+?*86400 END
        WHERE ${ownerCheck}`).bind(id,digest,label,limit,owner,days,days,owner),logChange(db,"create_invitation",label)
  ]);
  if(!result[0].meta.changes)return json({ok:false,error:'forbidden'},403);
  return json({ok:true,id,code},201);
}
async function revokeInvite(db,owner,id) {
  if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return invalidInviteRequest();
  const [result]=await db.batch([db.prepare(`UPDATE invitations SET revoked_at=unixepoch()
     WHERE id=? AND revoked_at IS NULL AND ${ownerCheck}`).bind(id,owner),
     db.prepare("INSERT INTO ht_events(action,subject) SELECT 'revoke_invitation',label FROM invitations WHERE id=? AND changes()>0").bind(id)]);
  return json({ok:true,revoked:!!result.meta.changes});
}
async function listInvites(db,offset) {
  if(!await invitationsReady(db))return json({ok:true,items:[],has_more:false});
  const {results}=await db.prepare(`SELECT id,label,max_uses,created_at,expires_at,revoked_at
    FROM invitations ORDER BY rowid DESC LIMIT ? OFFSET ?`).bind(INVITE_PAGE+1,offset).all();
  const items=results.slice(0,INVITE_PAGE);
  if(items.length) {
    const history=await db.prepare(`SELECT h.invite_id,h.used_at,u.username
      FROM invitation_uses h LEFT JOIN users u ON u.id=h.user_id
      WHERE h.invite_id IN (${items.map(()=>'?').join(',')}) ORDER BY h.id DESC`)
      .bind(...items.map(x=>x.id)).all();
    for(const item of items)item.uses=history.results.filter(h=>h.invite_id===item.id);
  }
  return json({ok:true,items,has_more:results.length>INVITE_PAGE,now:Math.floor(Date.now()/1000)});
}

function logChange(db,action,subject){
  return db.prepare("INSERT INTO ht_events(action,subject) SELECT ?,? WHERE changes()>0").bind(action,subject);
}
const invalid=()=>json({ok:false,error:'invalid_fields'},400);
const changed=r=>r.meta.changes?json({ok:true}):json({ok:false,error:'account_changed'},409);
const int=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max;
async function manage(db,user,b){
  const act=b.action;
  if(act==='system'){
    const {registration,maintenance,sync,users_cap,sessions_cap,days,revision}=b;
    if(!int(registration,2)||![maintenance,sync].every(v=>int(v,1))||!int(users_cap,1000000)||
       !int(sessions_cap,100)||![0,1,7,30,90,365].includes(days)||!Number.isSafeInteger(revision))return invalid();
    const [result]=await db.batch([
      db.prepare(`UPDATE ht_policy_v3 SET registration=?,maintenance=?,sync=?,users_cap=?,sessions_cap=?,days=?,revision=revision+1
       WHERE revision=? AND ${ownerCheck}`).bind(registration,maintenance,sync,users_cap,sessions_cap,days,revision,user.id),
      logChange(db,act,[registration,maintenance,sync,users_cap,sessions_cap,days].join('/')),
      db.prepare(`DELETE FROM sessions WHERE rowid IN (
        SELECT rid FROM (SELECT s.rowid rid,row_number() OVER(PARTITION BY s.user_id ORDER BY s.created_at DESC,s.rowid DESC) n
        FROM sessions s JOIN users u ON s.user_id=u.id WHERE u.role='user' AND s.expires_at>unixepoch())
        WHERE n>?) AND ?>0 AND changes()>0`).bind(sessions_cap,sessions_cap)
    ]);
    return changed(result);
  }
  if(act==='announce'){
    const {kind,en,uk,body_en,body_uk,starts,ends,closable}=b;
    if(!['info','update','warning','maintenance'].includes(kind)||!int(closable,1)||
      !int(starts,4102444800)||!int(ends,4102444800)||starts>=ends||ends<=Date.now()/1000||
      ![en,uk,body_en,body_uk].every((v,i)=>typeof v==='string'&&v.trim()&&v.length<=(i<2?90:600)))return invalid();
    const [r]=await db.batch([
      db.prepare(`INSERT INTO ht_news SELECT ?,?,?,?,?,?,?,?,? WHERE ${ownerCheck} AND
        (SELECT COUNT(*) FROM ht_news WHERE ends>unixepoch())<20`)
        .bind(crypto.randomUUID(),kind,en,uk,body_en,body_uk,starts,ends,closable,user.id),
      logChange(db,act,en)
    ]);
    return changed(r);
  }
  if(typeof b.id!=='string'||b.id.length>64)return invalid();
  if(act==='remove_news'){
    const [r]=await db.batch([db.prepare(`DELETE FROM ht_news WHERE id=? AND ${ownerCheck}`).bind(b.id,user.id),
      logChange(db,act,b.id.slice(0,8))]);
    return changed(r);
  }
  const target=await db.prepare("SELECT username FROM users WHERE id=? AND role='user'").bind(b.id).first();
  if(!target||b.id===user.id)return json({ok:false,error:'forbidden'},403);
  if(act==='suspend'&&![1,7,30,0].includes(b.days))return invalid();
  const [field,value]=({
    suspend:['blocked',b.days?Math.floor(Date.now()/1000)+b.days*86400:253402300799],
    unblock:['blocked',0],pause:['paused',1],resume:['paused',0],require_password:['must_change',1]
  })[act];
  const q=[db.prepare(`INSERT INTO ht_people(uid,${field})
    SELECT id,? FROM users WHERE id=? AND role='user' AND ${ownerCheck}
    ON CONFLICT(uid) DO UPDATE SET ${field}=excluded.${field}`).bind(value,b.id,user.id),
    logChange(db,act,target.username)];
  if(act==='suspend')q.push(db.prepare("DELETE FROM sessions WHERE user_id=? AND changes()>0").bind(b.id));
  return changed((await db.batch(q))[0]);
}
const avatarField=`(SELECT CASE WHEN json_valid(payload) THEN
  CASE WHEN json_type(payload,'$.preferences.avatar84')='text'
    AND length(json_extract(payload,'$.preferences.avatar84'))<=46000
    THEN json_extract(payload,'$.preferences.avatar84') END END
  FROM sync_records WHERE user_id=u.id AND collection='preferences'
  AND record_key='__snapshot_v1' AND deleted=0) avatar,`
async function editAvatar(db,user,b){
  const setting=b.action==='set_avatar'
  const photo=setting?b.avatar:''
  if(setting){
    if(typeof photo!=='string'||photo.length>46000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo))return invalid()
    let bytes
    try{bytes=atob(photo.slice(23))}catch{return invalid()}
    if(!bytes.endsWith('\xff\xd9')||bytes.length<100)return invalid()
    // Canvas JPEG, square, at most 240 pixels.
    let pos=2,valid=false
    while(pos+9<bytes.length&&bytes.charCodeAt(pos)===255){
      const marker=bytes.charCodeAt(pos+1),word=i=>bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1)
      if(marker===192||marker===194){
        const h=word(pos+5),w=word(pos+7)
        valid=w===h&&w>0&&w<=240
        break
      }
      if(marker===218||word(pos+2)<2)break
      pos+=2+word(pos+2)
    }
    if(!valid)return invalid()
  }
  if(typeof b.id!=='string'||!b.id||b.id===user.id||typeof b.username!=='string'||
     !Number.isSafeInteger(b.revision)||b.revision<1)return invalid()
  // Only the displayed revision can be modified. Retire its cached delta atomically.
  const [result]=await db.batch([
    db.prepare(`UPDATE sync_records SET payload=json_set(payload,'$.preferences.avatar84',?),revision=revision+1
      WHERE user_id=? AND collection='preferences' AND record_key='__snapshot_v1' AND deleted=0 AND revision=?
      AND json_type(payload,'$.preferences')='object'
      AND (? OR (json_type(payload,'$.preferences.avatar84')='text' AND length(json_extract(payload,'$.preferences.avatar84'))>0))
      AND EXISTS(SELECT 1 FROM users WHERE id=? AND username=? AND role='user')
      AND EXISTS(SELECT 1 FROM users WHERE id=? AND role='owner')`).bind(photo,b.id,b.revision,Number(setting),b.id,b.username,user.id),
    logChange(db,b.action,b.username),
    db.prepare(`DELETE FROM sync_records WHERE changes()>0 AND user_id=? AND collection='preferences'
      AND record_key='__delta_v2' AND revision<=?`).bind(b.id,b.revision)
  ])
  return changed(result)
}
async function dashboard(db,p,offset){
  const settings=await policy(db);
  const q=(p.get('q')||'').trim().slice(0,80).toLowerCase().replace(/^@/,'');
  const filter=({active:'COALESCE(h.blocked,0)<=unixepoch()',blocked:'h.blocked>unixepoch()',owner:"u.role='owner'",user:"u.role='user'"})[p.get('filter')];
  const order=({old:'u.created_at ASC',seen:'h.seen DESC',name:'u.username ASC'})[p.get('sort')];
  const rows=await db.prepare(`SELECT u.id,u.username,u.display_name,u.role,COALESCE((SELECT level FROM ht_managers WHERE uid=u.id),0) manager,u.created_at,h.blocked,h.paused,h.must_change,h.seen,h.synced,r.email,r.method,
    ${p.get('avatars')==='1'?avatarField:''}
    COALESCE((SELECT revision FROM sync_records WHERE user_id=u.id AND collection='preferences' AND record_key='__snapshot_v1' AND deleted=0),0) sync_revision,
    (SELECT count(*) FROM sessions WHERE user_id=u.id AND expires_at>unixepoch()) active_sessions,
    (SELECT length(CAST(payload AS BLOB)) FROM sync_records WHERE user_id=u.id AND collection='preferences' AND record_key='__snapshot_v1' AND deleted=0) bytes,
    (SELECT i.label FROM invitation_uses v JOIN invitations i ON i.id=v.invite_id WHERE v.user_id=u.id) invitation
    FROM users u LEFT JOIN ht_people h ON h.uid=u.id LEFT JOIN ht_registrations r ON r.uid=u.id WHERE
    (instr(lower(u.username),?) OR instr(lower(u.display_name),?) OR instr(u.display_name,?))
    AND ${typeof filter==='string'?filter:'1'} ORDER BY ${typeof order==='string'?order:'u.created_at DESC'},u.username LIMIT ? OFFSET ?`)
    .bind(q,q,(p.get('q')||'').trim().slice(0,80),PAGE_SIZE+1,offset).all();
  for(const row of rows.results)if(row.avatar&&!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(row.avatar))row.avatar=null
  const counts=await db.prepare(`SELECT
    (SELECT COUNT(*) FROM users) accounts,
    (SELECT COUNT(*) FROM sessions WHERE expires_at>unixepoch()) active_sessions,
    (SELECT COUNT(*) FROM ht_people WHERE blocked>unixepoch()) blocked,
    (SELECT COUNT(*) FROM users WHERE created_at>=unixepoch()-86400) new_day,
    (SELECT COUNT(*) FROM users WHERE created_at>=unixepoch()-2592000) new_month,
    (SELECT COUNT(*) FROM users WHERE created_at>=unixepoch()-604800) recent,
    (SELECT COUNT(*) FROM ht_people WHERE seen>=unixepoch()-86400) daily,
    (SELECT COUNT(*) FROM invitations WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at>unixepoch()) AND
      (SELECT COUNT(*) FROM invitation_uses WHERE invite_id=invitations.id)<max_uses) invites,
    (SELECT COUNT(*) FROM sync_records WHERE deleted=0 AND record_key='__snapshot_v1' AND collection='preferences') synced_accounts,
    (SELECT COALESCE(sum(length(CAST(payload AS BLOB))),0) FROM sync_records WHERE deleted=0) bytes`).first();
  const type=p.get('event')||'';
  const logOffset=Number(p.get('log')||0);
  const events=await db.prepare(`SELECT * FROM ht_events WHERE at>unixepoch()-7776000 AND (?='' OR action=?) ORDER BY id DESC LIMIT 26 OFFSET ?`)
    .bind(type,type,int(logOffset,1000000)?logOffset:0).all();
  const news=await db.prepare('SELECT * FROM ht_news WHERE ends>unixepoch() ORDER BY starts DESC LIMIT 20').all();
  return json({ok:true,counts,settings,news:news.results,events:events.results.slice(0,25),older:events.results.length>25,
    users:rows.results.slice(0,PAGE_SIZE),has_more:rows.results.length>PAGE_SIZE});
}

// Delegation is independent of the owner role and cannot authorize owner endpoints.
async function teamTables(db){
 await db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS ht_managers(uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, level INTEGER NOT NULL CHECK(level IN (1,2)))"),
  db.prepare("CREATE TABLE IF NOT EXISTS ht_author(lang TEXT PRIMARY KEY, title TEXT, message TEXT, signature TEXT, footer TEXT, contact TEXT)")
 ])
}
async function staff(db,user,request,level){
 const params=new URL(request.url).searchParams
 if(request.method==='GET'){
  if(params.get('view')==='access')return json({ok:true,level})
  if(params.get('view')!=='team'||!level)return denied()
  const offset=Number(params.get('offset')||0)
  if(!int(offset,1000000))return invalid()
  const {results}=await db.prepare(`SELECT u.id,u.username,h.paused,h.synced FROM users u
   LEFT JOIN ht_people h ON h.uid=u.id WHERE u.role='user' AND u.id<>?
   AND NOT EXISTS(SELECT 1 FROM ht_managers WHERE uid=u.id)
   ORDER BY u.username LIMIT 51 OFFSET ?`).bind(user.id,offset).all()
  return json({ok:true,level,users:results.slice(0,50),more:results.length>50})
 }
 return denied()
}
const denied=()=>json({ok:false,error:'forbidden'},403)
async function teamWrite(env,user,request,b){
 const db=env.DB
 if(b.action==='team_sync'){
  if(typeof b.id!=='string'||!int(b.pause,1))return invalid()
  const [r]=await db.batch([db.prepare(`INSERT INTO ht_people(uid,paused)
   SELECT id,? FROM users WHERE id=? AND id<>? AND role='user'
   AND NOT EXISTS(SELECT 1 FROM ht_managers WHERE uid=users.id)
   AND EXISTS(SELECT 1 FROM ht_managers WHERE uid=? AND level=2)
   ON CONFLICT(uid) DO UPDATE SET paused=excluded.paused`).bind(b.pause,b.id,user.id,user.id),
   logChange(db,b.pause?'team_pause':'team_resume',user.username+' → '+b.id)])
  return r.meta.changes?json({ok:true}):denied()
 }
 if(user.role!=='owner')return denied()
 if(b.action==='author'){
  const keys=['title','message','signature','footer','contact']
  if(!['uk','sk','en','pl'].includes(b.lang)||keys.some((k,i)=>typeof b[k]!=='string'||b[k].length>[80,800,80,160,160][i]))return invalid()
  const [r]=await db.batch([db.prepare(`INSERT OR REPLACE INTO ht_author(lang,title,message,signature,footer,contact)
    SELECT ?,?,?,?,?,? WHERE ${ownerCheck}`).bind(b.lang,...keys.map(k=>b[k].trim()),user.id),logChange(db,'author',b.lang)])
  return changed(r)
 }
 if(b.action!=='manager'||!int(b.level,2)||typeof b.id!=='string'||b.id===user.id)return invalid()
 const check=await recheckPassword(env,request,user,b.password)
 if(check.error)return check.error
 const guard=`EXISTS(SELECT 1 FROM users WHERE id=? AND role='owner' AND password_hash=?)
 AND EXISTS(SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>unixepoch())`
 const stmt=b.level?db.prepare(`INSERT OR REPLACE INTO ht_managers(uid,level)
 SELECT id,? FROM users WHERE id=? AND role='user' AND ${guard}`).bind(b.level,b.id,user.id,check.hash,user.id,check.session)
 :db.prepare('DELETE FROM ht_managers WHERE uid=? AND '+guard).bind(b.id,user.id,check.hash,user.id,check.session)
 const [r]=await db.batch([stmt,logChange(db,'manager',b.id+' / '+b.level)])
 return changed(r)
}
