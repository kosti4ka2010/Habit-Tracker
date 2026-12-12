import { recheckPassword, json, currentUser, sameOrigin, limitedText, invitationDigest, invitationsReady } from './auth.js';
// Owner-only account metadata and session revocation; no habit contents or credentials.
const PAGE_SIZE = 50;
export async function onRequest({request,env}) {
  if (!env?.DB || !env?.AUTH_PASSWORD_PEPPER) return json({ok:false,error:'not_configured'},503);
  if(!['GET','POST'].includes(request.method))return json({ok:false,error:'invalid_request'},405);
  if(!sameOrigin(request))return json({ok:false,error:'invalid_request'},403);
  try {
    const user=await currentUser(env.DB,request);
    if(!user)return json({ok:false,error:'not_authenticated'},401);
    if(request.headers.get('X-HT-Account')!==user.id)return json({ok:false,error:'account_mismatch'},409);
    if(user.role!=='owner')return json({ok:false,error:'forbidden'},403);
    const now=Math.floor(Date.now()/1000);
    if(request.method==='POST'){
      if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json')||request.headers.get('Origin')!==new URL(request.url).origin)return json({ok:false,error:'invalid_request'},403);
      const raw=await limitedText(request,4096);
      let body;try{body=JSON.parse(raw)}catch{return json({ok:false,error:'invalid_request'},400)}
      if(body?.action==='delete_user'){
        if(typeof body.id!=='string'||typeof body.confirm!=='string'||body.id===user.id)
          return json({ok:false,error:'invalid_request'},400);
        const check=await recheckPassword(env,request,user,body.password);
        if(check.error)return check.error;
        // Bind both identity and login to prevent deleting a replacement account.
        const removed=await env.DB.prepare(`DELETE FROM users
          WHERE id=? AND username=? COLLATE BINARY AND role='user' AND id<>?
          AND EXISTS(SELECT 1 FROM users WHERE role='owner' AND id=? AND password_hash=?)
          AND EXISTS(SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>unixepoch())`)
          .bind(body.id,body.confirm,user.id,user.id,check.hash,user.id,check.session).run();
        if(!removed.meta.changes)return json({ok:false,error:'target_changed'},409);
        return json({ok:true,deleted:true});
      }
      if(body?.action==='create_invitation')return await issueInvite(env.DB,user.id,body);
      if(body?.action==='revoke_invitation')return await revokeInvite(env.DB,user.id,body.id);
      if(!body||body.action!=='revoke_sessions'||typeof body.username!=='string'||!/^[a-z0-9_]{3,32}$/.test(body.username))return json({ok:false,error:'invalid_request'},400);
      // Recheck caller and target roles in the mutation itself. Never revoke another owner's sessions.
      const result=await env.DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE username=? AND role='user') AND EXISTS (SELECT 1 FROM users WHERE id=? AND role='owner')").bind(body.username,user.id).run();
      return json({ok:true,revoked:Number(result.meta?.changes||0)});
    }
    const param=new URL(request.url).searchParams.get('offset')||'0';
    if(!/^\d{1,7}$/.test(param)||Number(param)>1000000)return json({ok:false,error:'invalid_request'},400);
    const offset=Number(param);
    if(new URL(request.url).searchParams.get('view')==='invitations')
      return await listInvites(env.DB,offset);
    const counts=await env.DB.prepare("SELECT (SELECT COUNT(*) FROM users) AS accounts, (SELECT COUNT(*) FROM sessions WHERE expires_at>?) AS active_sessions, (SELECT COUNT(DISTINCT user_id) FROM sync_records WHERE deleted=0 AND collection='preferences' AND record_key='__snapshot_v1') AS synced_accounts").bind(now).first();
    const rows=await env.DB.prepare("SELECT u.id,u.username,u.display_name,u.role,(SELECT COUNT(*) FROM sessions s WHERE s.user_id=u.id AND s.expires_at>?) AS active_sessions,EXISTS(SELECT 1 FROM sync_records r WHERE r.user_id=u.id AND r.collection='preferences' AND r.record_key='__snapshot_v1' AND r.deleted=0) AS has_sync FROM users u ORDER BY u.created_at DESC,u.username LIMIT ? OFFSET ?").bind(now,PAGE_SIZE+1,offset).all();
    return json({ok:true,counts,users:rows.results.slice(0,PAGE_SIZE),has_more:rows.results.length>PAGE_SIZE});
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
  if (!await invitationsReady(db)) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS invitations (
      id TEXT PRIMARY KEY NOT NULL, code_hash TEXT UNIQUE NOT NULL, label TEXT NOT NULL,
      max_uses INTEGER NOT NULL CHECK(max_uses BETWEEN 1 AND 100),
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at INTEGER NOT NULL, expires_at INTEGER, revoked_at INTEGER)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS invitation_uses (
      id INTEGER PRIMARY KEY, invite_id TEXT NOT NULL REFERENCES invitations(id),
      user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL, used_at INTEGER NOT NULL)`),
  ]);
  }
  const result=await db.batch([
    db.prepare('CREATE INDEX IF NOT EXISTS idx_invite_usage ON invitation_uses(invite_id,used_at)'),
    db.prepare(`INSERT INTO invitations(id,code_hash,label,max_uses,created_by,created_at,expires_at)
        SELECT ?,?,?,?,?,unixepoch(),CASE WHEN ?=0 THEN NULL ELSE unixepoch()+?*86400 END
        WHERE ${ownerCheck}`).bind(id,digest,label,limit,owner,days,days,owner)
  ]);
  if(!result[1].meta.changes)return json({ok:false,error:'forbidden'},403);
  return json({ok:true,id,code},201);
}
async function revokeInvite(db,owner,id) {
  if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return invalidInviteRequest();
  const result=await db.prepare(`UPDATE invitations SET revoked_at=unixepoch()
     WHERE id=? AND revoked_at IS NULL AND ${ownerCheck}`).bind(id,owner).run();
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
