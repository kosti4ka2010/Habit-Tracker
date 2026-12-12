import { json, currentUser, sameOrigin, limitedText } from './auth.js';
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
      const raw=await limitedText(request,1024);
      let body;try{body=JSON.parse(raw)}catch{return json({ok:false,error:'invalid_request'},400)}
      if(!body||body.action!=='revoke_sessions'||typeof body.username!=='string'||!/^[a-z0-9_]{3,32}$/.test(body.username))return json({ok:false,error:'invalid_request'},400);
      // Recheck caller and target roles in the mutation itself. Never revoke another owner's sessions.
      const result=await env.DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE username=? AND role='user') AND EXISTS (SELECT 1 FROM users WHERE id=? AND role='owner')").bind(body.username,user.id).run();
      return json({ok:true,revoked:Number(result.meta?.changes||0)});
    }
    const param=new URL(request.url).searchParams.get('offset')||'0';
    if(!/^\d{1,7}$/.test(param)||Number(param)>1000000)return json({ok:false,error:'invalid_request'},400);
    const offset=Number(param);
    const counts=await env.DB.prepare("SELECT (SELECT COUNT(*) FROM users) AS accounts, (SELECT COUNT(*) FROM sessions WHERE expires_at>?) AS active_sessions, (SELECT COUNT(DISTINCT user_id) FROM sync_records WHERE deleted=0 AND collection='preferences' AND record_key='__snapshot_v1') AS synced_accounts").bind(now).first();
    const rows=await env.DB.prepare("SELECT u.username,u.display_name,u.role,(SELECT COUNT(*) FROM sessions s WHERE s.user_id=u.id AND s.expires_at>?) AS active_sessions,EXISTS(SELECT 1 FROM sync_records r WHERE r.user_id=u.id AND r.collection='preferences' AND r.record_key='__snapshot_v1' AND r.deleted=0) AS has_sync FROM users u ORDER BY u.created_at DESC,u.username LIMIT ? OFFSET ?").bind(now,PAGE_SIZE+1,offset).all();
    return json({ok:true,counts,users:rows.results.slice(0,PAGE_SIZE),has_more:rows.results.length>PAGE_SIZE});
  }catch{return json({ok:false,error:'server_unavailable'},503)}
}
