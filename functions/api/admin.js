import { json, currentUser, sameOrigin } from './auth.js';
// Minimal owner dashboard; never returns habit contents, hashes, session tokens or secrets.
export async function onRequest({request,env}) {
  if (!env?.DB || !env?.AUTH_PASSWORD_PEPPER) return json({ok:false,error:'not_configured'},503);
  if(request.method!=='GET')return json({ok:false,error:'invalid_request'},405);
  if(!sameOrigin(request))return json({ok:false,error:'invalid_request'},403);
  try{
    const user=await currentUser(env.DB,request);
    if(!user)return json({ok:false,error:'not_authenticated'},401);
    if(request.headers.get('X-HT-Account')!==user.id)return json({ok:false,error:'account_mismatch'},409);
    if(user.role!=='owner')return json({ok:false,error:'forbidden'},403);
    const now=Math.floor(Date.now()/1000);
    const counts=await env.DB.prepare('SELECT (SELECT COUNT(*) FROM users) AS accounts, (SELECT COUNT(*) FROM sessions WHERE expires_at > ?) AS active_sessions, (SELECT COUNT(*) FROM sync_records WHERE deleted=0) AS synced_accounts').bind(now).first();
    return json({ok:true,counts});
  }catch{return json({ok:false,error:'server_unavailable'},503)}
}
