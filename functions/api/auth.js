import { scrypt } from 'node:crypto';
const COOKIE = '__Host-ht_session';
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const RATE_WINDOW_SECONDS = 15 * 60;
const SCRYPT_OPTIONS = Object.freeze({ N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
const MAX_USERNAME_ATTEMPTS = 8;
const MAX_IP_ATTEMPTS = 30;
const encoder = new TextEncoder();

function json(body, status = 200, cookie = null) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  });
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(JSON.stringify(body), { status, headers });
}

function cookieValue(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const index = part.indexOf('=');
    if (index >= 0 && part.slice(0, index).trim() === name) {
      return part.slice(index + 1).trim();
    }
  }
  return null;
}

function sessionCookie(token, maxAge = SESSION_SECONDS) {
  return COOKIE + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge;
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

async function sha256Hex(value) {
  return Array.from(await sha256(value), byte => byte.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a, b) {
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) diff |= (a[i] || 0) ^ (b[i] || 0);
  return diff === 0;
}


// The first owner-issued invitation provisions the two tables.
export async function invitationsReady(db) {
  return !!(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='invitations'").first());
}
export async function invitationDigest(code) {
  return sha256Hex('habit-invite-v1:' + code.trim().toUpperCase().replace(/[ -]/g,''));
}
const usableInvitation = `code_hash=? AND revoked_at IS NULL
  AND (expires_at IS NULL OR expires_at>unixepoch())
  AND (SELECT COUNT(*) FROM invitation_uses WHERE invite_id=invitations.id)<max_uses`;

async function derivePassword(password, pepper, salt) {
  const material = encoder.encode(password + '\u0000' + pepper);
  return new Uint8Array(await new Promise((resolve, reject) => {
    scrypt(material, salt, 32, SCRYPT_OPTIONS, (error, derived) => error ? reject(error) : resolve(derived));
  }));
}

async function hashPassword(password, pepper) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derivePassword(password, pepper, salt);
  return ['scrypt-v1', '32768,8,3', base64url(salt), base64url(derived)].join('$');
}

async function verifyPassword(password, stored, pepper) {
  const parts = typeof stored === 'string' ? stored.split('$') : [];
  if (parts.length !== 4 || parts[0] !== 'scrypt-v1' || parts[1] !== '32768,8,3') return false;
  let salt, expected;
  try { salt = fromBase64url(parts[2]); expected = fromBase64url(parts[3]); }
  catch { return false; }
  if (salt.length !== 16 || expected.length !== 32) return false;
  return constantTimeEqual(await derivePassword(password, pepper, salt), expected);
}

async function newSession(db, userId, expectedHash,cid) {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const expires = now + SESSION_SECONDS;
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run();
  const added=await db.prepare(
    `INSERT INTO sessions (token_hash,user_id,created_at,expires_at) SELECT ?,id,?,? FROM users WHERE id=? AND password_hash=? AND (role='owner' OR ${allowedLogin})
       AND ((?='' AND NOT EXISTS(SELECT 1 FROM ht83_keys WHERE user_id=users.id AND dual=1))
       OR EXISTS(SELECT 1 FROM ht83_keys WHERE user_id=users.id AND cid=?))`
  ).bind(tokenHash,now,expires,userId,expectedHash,cid,cid).run();
  if(!added.meta.changes)return null;
  return token;
}

async function currentUser(db, request) {
  const token = cookieValue(request, COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{40,50}$/.test(token)) return null;
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await db.prepare(
    'SELECT u.id, u.username, u.display_name, u.role ' +
    'FROM sessions s JOIN users u ON u.id = s.user_id ' +
    "WHERE s.token_hash = ? AND s.expires_at > ? AND (u.role='owner' OR NOT EXISTS(SELECT 1 FROM ht_people WHERE uid=u.id AND blocked>unixepoch())) LIMIT 1"
  ).bind(tokenHash, now).first();
  if (!row) {
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return { id: row.id, username: row.username, display_name: row.display_name, role: row.role };
}

async function applyRateLimit(db, request, username, pepper) {
  const now = Math.floor(Date.now() / 1000);
  const window = Math.floor(now / RATE_WINDOW_SECONDS);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const [ipHash, usernameHash] = await Promise.all([
    sha256Hex(pepper + '\u0000ip\u0000' + ip),
    sha256Hex(pepper + '\u0000user\u0000' + username)
  ]);
  const bump = async bucket => {
    const row = await db.prepare(
      'INSERT INTO auth_limits (bucket, window, attempts) VALUES (?, ?, 1) ' +
      'ON CONFLICT(bucket) DO UPDATE SET ' +
      'attempts = CASE WHEN auth_limits.window = excluded.window ' +
      'THEN auth_limits.attempts + 1 ELSE 1 END, window = excluded.window ' +
      'RETURNING attempts'
    ).bind(bucket, window).first();
    return Number(row?.attempts || 1);
  };
  const [ipAttempts, usernameAttempts] = await Promise.all([
    bump('ip:' + ipHash), bump('user:' + usernameHash)
  ]);
  await db.prepare('DELETE FROM auth_limits WHERE window < ?').bind(window - 96).run();
  return ipAttempts > MAX_IP_ATTEMPTS || usernameAttempts > MAX_USERNAME_ATTEMPTS;
}

function validUsername(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_]{3,32}$/.test(value);
}

function validPassword(value) {
  return typeof value === 'string' && [...value].length >= 8 &&
    [...value].length <= 128 && encoder.encode(value).length <= 512;
}

function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) return false;
    } catch {
      return false;
    }
  }
  return request.headers.get('Sec-Fetch-Site') !== 'cross-site';
}

async function limitedText(request, maxBytes) {
  if (!request.body || Number(request.headers.get('Content-Length') || 0) > maxBytes) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, value = '';
  try {
    while (true) {
      const {done, value:chunk} = await reader.read();
      if (done) break;
      size += chunk.byteLength;
      if (size > maxBytes) { await reader.cancel(); return null; }
      value += decoder.decode(chunk, {stream:true});
    }
    return value + decoder.decode();
  } catch { return null; } finally { reader.releaseLock(); }
}

async function readBody(request) {
  const type = request.headers.get('Content-Type') || '';
  if (!type.toLowerCase().startsWith('application/json')) return null;
  const raw = await limitedText(request, 8192);
  if (raw === null) return null;
  try {
    const body = JSON.parse(raw);
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  if (!env?.DB || !env?.AUTH_PASSWORD_PEPPER) {
    return json({ ok: false, error: 'not_configured' }, 503);
  }

  try {await setup(env.DB)} catch{return fail('server_unavailable',503)}
  if (request.method === 'GET') {
    try {
      const user = await currentUser(env.DB, request);
      const token = cookieValue(request, COOKIE);
      await housekeeping(env.DB);
      const state=await publicState(env.DB,user);
      return json({ ok: true, user, ...state, sitekey:state.mode===2?env.HT_TURNSTILE_SITE:undefined }, 200, token && !user ? sessionCookie('', 0) : null);
    } catch {
      return json({ ok: false, error: 'server_unavailable' }, 503);
    }
  }

  if (request.method !== 'POST') {
    const response = json({ ok: false, error: 'invalid_request' }, 405);
    response.headers.set('Allow', 'GET, POST');
    return response;
  }
  if (!sameOrigin(request)) return json({ ok: false, error: 'invalid_request' }, 403);

  if(request.headers.get('X-HT-Security')==='1')return security83.handle({request,env});
  const body = await readBody(request);
  if (!body || typeof body.action !== 'string') {
    return json({ ok: false, error: 'invalid_request' }, 400);
  }

  try {
    if(body.action==='login'||body.action==='register')await security83.init83(env.DB);
    if (body.action.startsWith('account_'))return await accountAction(env,request,body);
    if (body.action === 'logout') {
      const token = cookieValue(request, COOKIE);
      if (token && /^[A-Za-z0-9_-]{40,50}$/.test(token)) {
        await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?')
          .bind(await sha256Hex(token)).run();
      }
      return json({ ok: true }, 200, sessionCookie('', 0));
    }

    if(body.action==='available'){
      const name=String(body.username||'').trim().toLowerCase();
      if(!validUsername(name))return fail('invalid_fields');
      const p=await policy(env.DB);
      if(p.maintenance||!p.registration)return fail('registration_closed',403);
      if(await applyRateLimit(env.DB,request,'check:'+name,env.AUTH_PASSWORD_PEPPER+'check'))return fail('try_later',429);
      return json({ok:true,available:!await env.DB.prepare('SELECT 1 FROM users WHERE username=?').bind(name).first()});
    }
    if (body.action !== 'login' && body.action !== 'register') {
      return json({ ok: false, error: 'invalid_request' }, 400);
    }

    const usernameInput = typeof body.username === 'string' ? body.username.trim() : '';
    if (!validUsername(usernameInput) || (!(body.action==='login'&&body.proof)&&!validPassword(body.password))) {
      return json({
        ok: false,
        error: body.action === 'login' ? 'invalid_credentials' : 'invalid_fields'
      }, body.action === 'login' ? 401 : 400);
    }

    const username = usernameInput.toLowerCase();
    if (await applyRateLimit(env.DB, request, username, env.AUTH_PASSWORD_PEPPER+(body.action==='register'?':signup':''))) {
      return json({ ok: false, error: 'try_later' }, 429);
    }

    if (body.action === 'register') {
      const p=await policy(env.DB);
      if(![1,2].includes(p.registration)||p.maintenance||p.users_cap>0&&(await env.DB.prepare('SELECT count(*) n FROM users').first()).n>=p.users_cap)return fail('registration_closed',403);
      if (cookieValue(request, COOKIE) && await currentUser(env.DB, request)) {
        return json({ ok: false, error: 'sign_out_first' }, 409);
      }
      const displayName = typeof body.display_name === 'string'
        ? body.display_name.trim().replace(/\s+/g, ' ') : '';
      if (!displayName || [...displayName].length > 60)return fail('invalid_fields');
      const email=contactEmail(body.email);
      if(email===null)return fail('invalid_email');
      const open=p.registration===2;
      let digest=null;
      if(open){
        if(!env.HT_TURNSTILE_SECRET||!env.HT_TURNSTILE_SITE||typeof body.challenge!=='string'||!body.challenge||body.challenge.length>2048)return fail('challenge_failed',403);
        const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
          method:'POST',body:new URLSearchParams({secret:env.HT_TURNSTILE_SECRET,response:body.challenge}),
          signal:AbortSignal.timeout(8000)
        }).then(r=>r.ok?r.json():null).catch(()=>null);
        if(!check?.success||check.hostname!==new URL(request.url).hostname||check.action!=='signup')return fail('challenge_failed',403);
      }else{
        if(typeof body.invitation!=='string'||!/^HT[A-F0-9]{32}$/.test(body.invitation.trim().toUpperCase().replace(/[ -]/g,'')))return fail('invalid_invitation',403);
        digest=await invitationDigest(body.invitation);
        if(!await invitationsReady(env.DB)||!await env.DB.prepare('SELECT id FROM invitations WHERE '+usableInvitation).bind(digest).first())return fail('invalid_invitation',403);
      }
      const existing = await env.DB.prepare(
        'SELECT id FROM users WHERE username = ? LIMIT 1'
      ).bind(username).first();
      if (existing) return json({ ok: false, error: 'username_unavailable' }, 409);

      const passwordHash = await hashPassword(body.password, env.AUTH_PASSWORD_PEPPER);
      const userId = crypto.randomUUID();
      const now = Math.floor(Date.now() / 1000);
      const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
      const tokenHash = await sha256Hex(token);
      try {
        // Recheck capacity, expiry and revocation inside the same transaction.
        // Losing a race inserts zero rows in every statement.
        const result = await env.DB.batch([
          env.DB.prepare(`INSERT INTO users(id,username,display_name,password_hash,role,created_at)
            SELECT ?,?,?,?,'user',? WHERE ${open?'1':'EXISTS(SELECT 1 FROM invitations WHERE '+usableInvitation+')'}
              AND EXISTS(SELECT 1 FROM ht_policy_v3 WHERE registration=? AND maintenance=0
              AND (users_cap=0 OR (SELECT count(*) FROM users)<users_cap))`)
            .bind(userId,username,displayName,passwordHash,now,...(open?[]:[digest]),p.registration),
          env.DB.prepare('INSERT INTO ht_registrations(uid,method,email) SELECT id,?,? FROM users WHERE id=?')
            .bind(open?'open':'invite',email||null,userId),
          env.DB.prepare(`INSERT INTO invitation_uses(invite_id,user_id,used_at)
            SELECT i.id,u.id,unixepoch() FROM invitations i JOIN users u ON u.id=? WHERE i.code_hash=?`)
            .bind(userId,digest),
          env.DB.prepare('INSERT INTO sync_accounts(user_id,revision) SELECT id,0 FROM users WHERE id=?').bind(userId),
          env.DB.prepare('INSERT INTO sessions(token_hash,user_id,created_at,expires_at) SELECT ?,id,?,? FROM users WHERE id=?')
            .bind(tokenHash,now,now+SESSION_SECONDS,userId)
        ]);
        if (!result[0].meta.changes) return fail(open?'registration_closed':'invalid_invitation',403);
      } catch (error) {
        if (/UNIQUE constraint failed: users\.username/i.test(error?.message || '')) return json({ ok: false, error: 'username_unavailable' }, 409);
        throw error;
      }
      return json({
        ok: true,
        user: { id: userId, username, display_name: displayName, role: 'user' }
      }, 201, sessionCookie(token));
    }

    const user = await env.DB.prepare(
      'SELECT id, username, display_name, password_hash, role ' +
      'FROM users WHERE username = ? LIMIT 1'
    ).bind(username).first();

    if (!user) {
      const dummySalt = encoder.encode('habit-tracker-dummy-salt').slice(0, 16);
      await derivePassword(validPassword(body.password)?body.password:"invalid_login", env.AUTH_PASSWORD_PEPPER, dummySalt);
      return json({ ok: false, error: 'invalid_credentials' }, 401);
    }
    const record=await security83.getKey(env.DB,user.id);
    if(body.proof){
      if(!record||!await security83.proof83(env,request,body,user,record,'login'))return fail('invalid_credentials',401);
    }else if(record?.dual)return fail('invalid_credentials',401);
    if ((!body.proof||record.dual)&&(!validPassword(body.password)||!await verifyPassword(body.password, user.password_hash, env.AUTH_PASSWORD_PEPPER))) {
      return json({ ok: false, error: 'invalid_credentials' }, 401);
    }

    if(user.role!=='owner'&&(await flags(env.DB,user)).blocked>Date.now()/1000)return fail('suspended',403);
    const token = await newSession(env.DB, user.id, user.password_hash,body.proof?record.cid:'');
    if(!token)return fail('suspended',403);
    user.must_change=user.role==='user'&&!!(await flags(env.DB,user)).must_change;
    return json({
      ok: true,
      user: {
        id: user.id, username: user.username,
        display_name: user.display_name, role: user.role,must_change:user.must_change
      }
    }, 200, sessionCookie(token));
  } catch (error) {
    console.error('Auth request failed', error?.name === 'NotSupportedError' ? 'crypto_not_supported' : 'unexpected_error');
    return json({ ok: false, error: 'server_unavailable' }, 503);
  }
}

export { json, currentUser, sameOrigin, limitedText };

// Beta 2. No changes to the original users/sessions schema.
const fail=(error,status=400)=>json({ok:false,error},status);
const randomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),
  n=>n.toString(16).padStart(2,'0')).join('').toUpperCase().match(/.{8}/g).join('-');
const proof=(env,id,kind,code)=>sha256Hex(JSON.stringify([env.AUTH_PASSWORD_PEPPER,id,kind,
  String(code||'').replace(/[ -]/g,'').toUpperCase()]));
const sessionKey=request=>sha256Hex(cookieValue(request,COOKIE)||'');
const limited=async(env,req,key)=>applyRateLimit(env.DB,req,'account:'+key,env.AUTH_PASSWORD_PEPPER);
export async function recheckPassword(env,req,user,password){
  if(await limited(env,req,'reauth:'+user.id))return {error:fail('try_later',429)};
  const row=await env.DB.prepare('SELECT password_hash FROM users WHERE id=?').bind(user.id).first();
  if(!row||!validPassword(password)||!await verifyPassword(password,row.password_hash,env.AUTH_PASSWORD_PEPPER))
    return {error:fail('wrong_password',403)};
  return {hash:row.password_hash,session:await sessionKey(req)};
}
function contactEmail(value){
  const email=value==null?'':typeof value==='string'?value.trim():null;
  if(email===null||email.length>254||email&&(!/^[^\s@<>]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(email)||/[\x00-\x1f\x7f]/.test(email)))return null;
  return email;
}

async function accountAction(env,request,b){
  const db=env.DB, action=b.action.slice(8);
  if(request.headers.get('Origin')!==new URL(request.url).origin)return fail('invalid_request',403);
  const publicAction=action==='recover';
  let user,session;
  if(publicAction){
    if(!validUsername(b.username))return fail('invalid_fields');
    if(await limited(env,request,action+':'+b.username.toLowerCase()))return fail('try_later',429);

    user=await db.prepare('SELECT id,username FROM users WHERE username=?').bind(b.username).first();
    if(!user)return fail('bad_code');
  }else{
    user=await currentUser(db,request);
    if(!user||user.id!==b.account)return fail('not_authenticated',401);
    session=await sessionKey(request);
  }
  const id=user.id;
  if(!publicAction&&user.role==='user'&&(await flags(db,user)).must_change&&!['info','password','sessions'].includes(action))return fail('change_required',403);

  const sec=await db.prepare('SELECT * FROM account_security WHERE user_id=?').bind(id).first();
  const run=(sql,...args)=>db.prepare(sql).bind(...args).run();
  const ok=()=>json({ok:true});
  const done=r=>r.meta.changes?ok():fail('account_changed',409);
  const live="EXISTS(SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>unixepoch())";
  const keyed="EXISTS(SELECT 1 FROM users WHERE id=? AND password_hash=?)";
  if(action==='info'){
    const rows=await db.prepare('SELECT token_hash,created_at,expires_at FROM sessions WHERE user_id=? AND expires_at>unixepoch() ORDER BY created_at DESC').bind(id).all();
    const sessions=await Promise.all(rows.results.map(async r=>({key:await sha256Hex('sid:'+r.token_hash),
      current:r.token_hash===session,start:r.created_at,end:r.expires_at})));
    const contact=await db.prepare('SELECT email FROM ht_registrations WHERE uid=?').bind(id).first();
    return json({ok:true,user,email:contact?.email||'',backup:!!sec?.recovery_hash&&(!sec.recovery_hash.startsWith('v2:')||+sec.recovery_hash.split(':')[1]>Date.now()/1000),sessions});
  }
  if(action==='sessions'){
    if(b.key==="others"){await run(`DELETE FROM sessions WHERE user_id=? AND token_hash<>? AND ${live}`,id,session,id,session);return ok()}
    const rows=await db.prepare('SELECT token_hash FROM sessions WHERE user_id=? AND token_hash<>?').bind(id,session).all();
    for(const r of rows.results)if(await sha256Hex('sid:'+r.token_hash)===b.key)
      return done(await run(`DELETE FROM sessions WHERE user_id=? AND token_hash=? AND ${live}`,id,r.token_hash,id,session));
    return fail('account_changed',409);
  }
  if(action==='profile'){
    const name=typeof b.name==='string'?b.name.trim().replace(/\s+/g,' '):'';
    if(!name||[...name].length>60)return fail('invalid_fields');
    const update=db.prepare(`UPDATE users SET display_name=? WHERE id=? AND ${live}`).bind(name,id,id,session);
    // Older clients only send a name. Never blank their existing contact.
    if(!Object.hasOwn(b,'email'))return done(await update.run());
    const email=contactEmail(b.email);
    if(email===null)return fail('invalid_email');
    const [result]=await db.batch([
      update,
      db.prepare(`INSERT INTO ht_registrations(uid,method,email)
        SELECT id,'legacy',? FROM users WHERE id=? AND changes()=1
        ON CONFLICT(uid) DO UPDATE SET email=excluded.email`).bind(email||null,id)
    ]);
    return done(result);
  }
  let check;
  if(['backup','password'].includes(action)){
    check=await recheckPassword(env,request,user,b.password);
    if(check.error)return check.error;
  }
  if(action==='backup'){
    const code=randomCode();
    const changed=await run(`INSERT INTO account_security(user_id,recovery_hash)
      SELECT ?,? WHERE ${keyed} AND ${live}
      ON CONFLICT(user_id) DO UPDATE SET recovery_hash=excluded.recovery_hash`,
      id,await proof(env,id,'recover',code),id,check.hash,id,session);
    return changed.meta.changes?json({ok:true,code}):fail('account_changed',409);
  }
  if(['password','recover'].includes(action)){
    if(!validPassword(b.next))return fail('invalid_fields');
    const manual=action==='password';
    if(manual&&b.next===b.password)return fail('same_password');
    const field='recovery_hash';
    let digest=manual?null:await proof(env,id,action,b.code);
    // A provisioned, high-entropy recovery token has a time limit. Only
    // its per-account SHA-256 digest is stored. Keep existing codes valid.
    const timed=action==='recover' && sec?.recovery_hash?.startsWith('v2:');
    if(timed){
      const value=String(b.code||'').replace(/[ -]/g,'').toUpperCase();
      if(!/^[0-9A-F]{64}$/.test(value))return fail('bad_code');
      const expiry=sec.recovery_hash.split(':')[1];
      if(!/^[0-9]{10}$/.test(expiry))return fail('bad_code');
      digest='v2:'+expiry+':'+await sha256Hex('recovery-v2:'+id+':'+value);
    }
    if(!manual&&(!sec||sec[field]!==digest))return fail('bad_code');
    const hash=await hashPassword(b.next,env.AUTH_PASSWORD_PEPPER);
    const update=manual?
      db.prepare(`UPDATE users SET password_hash=? WHERE id=? AND password_hash=? AND ${live}`).bind(hash,id,check.hash,id,session):
      db.prepare(`UPDATE users SET password_hash=? WHERE id=? AND EXISTS(SELECT 1 FROM account_security
        WHERE user_id=? AND ${field}=? ${timed?'AND CAST(substr(recovery_hash,4,10) AS INTEGER)>unixepoch()':''})`).bind(hash,id,id,digest);
    // Only the winner of this conditional update can invalidate sessions and proofs.
    const result=await db.batch([update,
      db.prepare(`DELETE FROM sessions WHERE user_id=? AND ${keyed} ${manual?'AND token_hash<>?':''}`)
        .bind(id,id,hash,...(manual?[session]:[])),
      db.prepare(`UPDATE account_security SET recovery_hash=NULL
        WHERE user_id=? AND ${keyed}`).bind(id,id,hash),
      db.prepare(`UPDATE ht_people SET must_change=0 WHERE uid=? AND ${keyed}`).bind(id,id,hash)]);
    return result[0].meta.changes?ok():fail(manual?'account_changed':'bad_code');
  }
  return fail('invalid_request');
}

// Additive migration, safe to run on v0.7.6 and Beta databases.
export async function setup(db){
  if(await db.prepare("SELECT 1 FROM sqlite_master WHERE name='ht_registrations' AND type='table'").first())return;
  const registrationTable='CREATE TABLE IF NOT EXISTS ht_registrations(uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,method TEXT NOT NULL,email TEXT)';
  if(await db.prepare("SELECT 1 FROM sqlite_master WHERE name='ht_policy_v3' AND type='table'").first()){
    await db.prepare(registrationTable).run();return;
  }
  const sql=[
    `CREATE TABLE IF NOT EXISTS account_security(user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,recovery_hash TEXT)`,
    `CREATE TABLE IF NOT EXISTS invitations(id TEXT PRIMARY KEY NOT NULL,code_hash TEXT UNIQUE NOT NULL,label TEXT NOT NULL,max_uses INTEGER NOT NULL CHECK(max_uses BETWEEN 1 AND 100),created_by TEXT REFERENCES users(id) ON DELETE SET NULL,created_at INTEGER NOT NULL,expires_at INTEGER,revoked_at INTEGER)`,
    `CREATE TABLE IF NOT EXISTS invitation_uses(id INTEGER PRIMARY KEY,invite_id TEXT NOT NULL REFERENCES invitations(id),user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,used_at INTEGER NOT NULL)`,
    'CREATE INDEX IF NOT EXISTS idx_invite_usage ON invitation_uses(invite_id,used_at)', 
    `CREATE TABLE IF NOT EXISTS ht_people (
      uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      blocked INTEGER DEFAULT 0, paused INTEGER DEFAULT 0, must_change INTEGER DEFAULT 0,
      seen INTEGER, synced INTEGER)`,
    `CREATE TABLE IF NOT EXISTS ht_events (
      id INTEGER PRIMARY KEY, at INTEGER DEFAULT(unixepoch()), action TEXT NOT NULL, subject TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS ht_events_at ON ht_events(at)`,
    `CREATE TABLE IF NOT EXISTS ht_news(
      id TEXT PRIMARY KEY, kind TEXT NOT NULL,en TEXT NOT NULL,uk TEXT NOT NULL,
      body_en TEXT NOT NULL,body_uk TEXT NOT NULL, starts INTEGER,ends INTEGER,closable INTEGER)`,
    `CREATE TABLE IF NOT EXISTS ht_policy_v3(
      id INTEGER PRIMARY KEY CHECK(id=1), registration INTEGER DEFAULT 1,
      maintenance INTEGER DEFAULT 0, sync INTEGER DEFAULT 1,
      users_cap INTEGER DEFAULT 0, sessions_cap INTEGER DEFAULT 0,
      days INTEGER DEFAULT 7, revision INTEGER DEFAULT 1, cleanup INTEGER DEFAULT 0)`,
    'INSERT OR IGNORE INTO ht_policy_v3(id) VALUES(1)',
    `CREATE TRIGGER IF NOT EXISTS ht_join AFTER INSERT ON users BEGIN
      INSERT INTO ht_events(action,subject) VALUES('register',NEW.username);
      INSERT OR IGNORE INTO ht_people(uid,seen) VALUES(NEW.id,unixepoch()); END`,
    `CREATE TRIGGER IF NOT EXISTS ht_limit AFTER INSERT ON sessions
      WHEN (SELECT sessions_cap FROM ht_policy_v3)>0 AND (SELECT role FROM users WHERE id=NEW.user_id)='user'
      BEGIN DELETE FROM sessions WHERE user_id=NEW.user_id AND rowid NOT IN
        (SELECT rowid FROM sessions WHERE user_id=NEW.user_id AND expires_at>unixepoch()
        ORDER BY created_at DESC,rowid DESC LIMIT (SELECT sessions_cap FROM ht_policy_v3)); END`
  ];
  await db.batch([...sql,registrationTable].map(q=>db.prepare(q)));
}
export function audit(db,action,subject){
  return db.prepare('INSERT INTO ht_events(action,subject) VALUES (?,?)').bind(action,subject);
}
export const allowedLogin=`NOT EXISTS(SELECT 1 FROM ht_people WHERE uid=users.id AND blocked>unixepoch())`;
export async function policy(db){
  return db.prepare('SELECT * FROM ht_policy_v3 WHERE id=1').first();
}
export async function flags(db,u){
  return (await db.prepare('SELECT * FROM ht_people WHERE uid=?').bind(u.id).first())||{};
}
export async function syncDenied(db,u){
  if(u.role==='owner')return '';
  const f=await flags(db,u),p=await policy(db);
  return f.must_change?'change_required':p.maintenance?'maintenance':!p.sync||f.paused?'sync_off':'';
}
async function publicState(db,user){
  const p=await policy(db);
  if(user){
    const f=await flags(db,user);
    user.must_change=!!f.must_change&&user.role==='user';
    if(!f.seen||f.seen<Date.now()/1000-300)await db.prepare(`INSERT INTO ht_people(uid,seen) VALUES(?,unixepoch())
      ON CONFLICT(uid) DO UPDATE SET seen=unixepoch()`).bind(user.id).run();
    user.backup=!!await db.prepare("SELECT 1 FROM account_security WHERE user_id=? AND recovery_hash IS NOT NULL AND (recovery_hash NOT LIKE 'v2:%' OR CAST(substr(recovery_hash,4,10) AS INTEGER)>unixepoch())").bind(user.id).first();
  }
  const news=await db.prepare('SELECT * FROM ht_news WHERE starts<=unixepoch() AND ends>unixepoch() ORDER BY starts DESC LIMIT 20').all();
  return {news:news.results,maintenance:!!p.maintenance,registration:!!p.registration&&!p.maintenance,mode:p.maintenance?0:p.registration};
}
async function housekeeping(db){
  const p=await policy(db);
  if(p.cleanup<Date.now()/1000-3600)await db.batch([
    db.prepare("DELETE FROM ht_events WHERE at<=unixepoch()-7776000"),
    db.prepare("DELETE FROM ht_news WHERE ends<unixepoch()-7776000"),
    db.prepare("UPDATE ht_policy_v3 SET cleanup=unixepoch() WHERE id=1")
  ]);
}


const security83=(()=>{
// Shared by the browser lock and the preview API. Only ES256, verified users.
const wa83=(()=>{
 const enc=new TextEncoder();
 const pack=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 function bytes(s){
   if(typeof s!=='string'||!s.length||s.length>4096||!/^[a-zA-Z0-9_-]+$/.test(s))throw Error('format');
   const v=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
   if(pack(v)!==s)throw Error('encoding');
   return v
 }
 function signature(d){
   if(d[0]!==48||d[1]!==d.length-2)throw Error('signature');
   let i=2;const out=new Uint8Array(64);
   for(let end of [32,64]){
     if(d[i++]!==2)throw Error('integer');
     let n=d[i++];if(n<1||n>33||i+n>d.length||d[i]>127)throw Error('length');
     if(d[i]===0&&n>1){if(d[i+1]<128)throw Error('padding');i++;n--}
     if(n>32)throw Error('size');out.set(d.subarray(i,i+n),end-n);i+=n
   }
   if(i!==d.length)throw Error('extra');return out
 }
 async function verify(record,p,challenge,origin){
   try{
     if(!record||!p||!record.cid||record.cid!==p.cid)return false;
     bytes(p.cid);
     const cd=bytes(p.client),c=JSON.parse(new TextDecoder().decode(cd)),a=bytes(p.auth);
     if(c.type!=='webauthn.get'||c.origin!==origin||c.crossOrigin||c.challenge!==challenge||a.length<37||(a[32]&5)!==5)return false;
     const digest=x=>crypto.subtle.digest('SHA-256',x);
     if(pack(a.slice(0,32))!==pack(await digest(enc.encode(new URL(origin).hostname))))return false;
     const key=await crypto.subtle.importKey('spki',bytes(record.pub),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
     return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature(bytes(p.sig)),new Uint8Array([...a,...new Uint8Array(await digest(cd))]))
   }catch{return false}
 }
 return {pack,bytes,verify}
})();
const enc=new TextEncoder(), COOKIE='__Host-ht_session', MAX_AGE=90*86400;
const hex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
const token=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const normalize=s=>typeof s==='string'?s.replace(/[ -]/g,'').toLowerCase():'';
const fail=(error,status=400)=>json({ok:false,error},status);
const good=x=>json({ok:true,...x});
const time=()=>Math.floor(Date.now()/1000);
const live='EXISTS(SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>unixepoch())';
const keyed='EXISTS(SELECT 1 FROM users WHERE id=? AND password_hash=?)';
function cookie(req){for(const part of (req.headers.get('Cookie')||'').split(';')){const at=part.indexOf('=');if(at>=0&&part.slice(0,at).trim()===COOKIE){const t=part.slice(at+1).trim();return /^[A-Za-z0-9_-]{40,50}$/.test(t)?t:''}}return ''}
async function mac(env,...fields){const k=await crypto.subtle.importKey('raw',enc.encode(env.AUTH_PASSWORD_PEPPER),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(JSON.stringify(['ht83',...fields])))))}
const validPassword=v=>typeof v==='string'&&[...v].length>=8&&[...v].length<=128&&enc.encode(v).length<=512;
const schema=[
 `CREATE TABLE IF NOT EXISTS ht83_kit(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, generation TEXT NOT NULL, binding TEXT NOT NULL, created_at INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS ht83_codes(user_id TEXT NOT NULL REFERENCES ht83_kit(user_id) ON DELETE CASCADE,digest TEXT NOT NULL,used_at INTEGER,PRIMARY KEY(user_id,digest))`,
 `CREATE TABLE IF NOT EXISTS ht83_log(session_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,started INTEGER NOT NULL,device_hash TEXT,platform TEXT,browser TEXT,city TEXT,country TEXT,observed INTEGER,alert INTEGER NOT NULL DEFAULT 0 CHECK(alert IN (0,1,2)))`,
 `CREATE INDEX IF NOT EXISTS ht83_log_user ON ht83_log(user_id,started)`,
 `CREATE TABLE IF NOT EXISTS ht83_devices(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,device_hash TEXT NOT NULL,last_seen INTEGER NOT NULL,PRIMARY KEY(user_id,device_hash))`,
 `CREATE TRIGGER IF NOT EXISTS ht83_session_log AFTER INSERT ON sessions BEGIN INSERT OR IGNORE INTO ht83_log(session_hash,user_id,started,alert) VALUES(NEW.token_hash,NEW.user_id,NEW.created_at,1); END`,
 `INSERT OR IGNORE INTO ht83_log(session_hash,user_id,started,alert) SELECT token_hash,user_id,created_at,0 FROM sessions WHERE expires_at>unixepoch()`
];
async function securitySetup(db){if(await db.prepare("SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='ht83_session_log'").first())return;await db.batch(schema.map(s=>db.prepare(s)))}
function deviceInfo(req,locationAllowed){const ua=(req.headers.get('User-Agent')||'').slice(0,600);const platform=/iPad|iPhone|iPod/.test(ua)?'iOS / iPadOS':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Macintosh|Mac OS X/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'Unknown';const browser=/Edg\//.test(ua)?'Edge':/OPR\//.test(ua)?'Opera':/Chrome\//.test(ua)||/CriOS\//.test(ua)?'Chrome':/Firefox\//.test(ua)||/FxiOS\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Unknown';const city=locationAllowed&&typeof req.cf?.city==='string'?req.cf.city.slice(0,80):null,country=locationAllowed&&typeof req.cf?.country==='string'&&/^[A-Z]{2}$/.test(req.cf.country)?req.cf.country:null;return {platform,browser,city,country}}
async function observe(env,req,id,sid,device,locationAllowed){if(!/^[a-f0-9]{32}$/.test(device||''))return;const db=env.DB,d=await mac(env,'device',id,device),m=deviceInfo(req,locationAllowed);await db.batch([
 db.prepare(`UPDATE ht83_log SET device_hash=?,platform=?,browser=?,city=?,country=?,observed=unixepoch(),alert=CASE WHEN alert=1 AND EXISTS(SELECT 1 FROM ht83_devices WHERE user_id=? AND device_hash=?) THEN 0 ELSE alert END WHERE user_id=? AND session_hash=? AND observed IS NULL AND ${live}`).bind(d,m.platform,m.browser,m.city,m.country,id,d,id,sid,id,sid),
 db.prepare(`INSERT INTO ht83_devices(user_id,device_hash,last_seen) SELECT ?,?,unixepoch() WHERE ${live} ON CONFLICT(user_id,device_hash) DO UPDATE SET last_seen=excluded.last_seen WHERE ht83_devices.last_seen<unixepoch()-3600`).bind(id,d,id,sid)
])}
async function kitInfo(env,id){const row=await env.DB.prepare('SELECT k.generation,k.binding,k.created_at,u.password_hash FROM ht83_kit k JOIN users u ON u.id=k.user_id WHERE k.user_id=?').bind(id).first();if(!row||row.binding!==await mac(env,'binding',id,row.password_hash))return {remaining:0,total:0};const c=await env.DB.prepare('SELECT COUNT(*) total,COALESCE(SUM(used_at IS NULL),0) remaining FROM ht83_codes WHERE user_id=?').bind(id).first();return {remaining:Number(c.remaining),total:Number(c.total),created_at:row.created_at}}
async function list(env,id,sid){const db=env.DB;const rows=(await db.prepare(`SELECT l.session_hash,l.started,l.platform,l.browser,l.city,l.country,l.observed,l.alert,CASE WHEN s.token_hash IS NULL THEN 0 ELSE 1 END active FROM ht83_log l LEFT JOIN sessions s ON s.token_hash=l.session_hash AND s.expires_at>unixepoch() WHERE l.user_id=? AND (l.started>? OR s.token_hash IS NOT NULL) ORDER BY l.started DESC LIMIT 100`).bind(id,time()-MAX_AGE).all()).results;const history=await Promise.all(rows.map(async r=>({key:await sha('ht83:'+r.session_hash),current:r.session_hash===sid,started:r.started,platform:r.platform,browser:r.browser,city:r.city,country:r.country,observed:r.observed,active:!!r.active,alert:r.alert===1&&r.session_hash!==sid})));return {history,kit:await kitInfo(env,id)}}
async function generate(env,req,user,b){const db=env.DB,id=user.id;const check=await recheckPassword(env,req,user,b.password);if(check.error)return check.error;const codes=Array.from({length:10},()=>token().toUpperCase());const generation=token();const binding=await mac(env,'binding',id,check.hash);const digests=await Promise.all(codes.map(c=>mac(env,'code',id,generation,c.toLowerCase())));const guard=`${keyed} AND ${live}`;const args=[id,check.hash,id,check.session];const statements=[
 db.prepare(`DELETE FROM ht83_kit WHERE user_id=? AND ${guard}`).bind(id,...args),
 db.prepare(`INSERT INTO ht83_kit(user_id,generation,binding,created_at) SELECT ?,?,?,unixepoch() WHERE ${guard}`).bind(id,generation,binding,...args),
 ...digests.map(d=>db.prepare('INSERT INTO ht83_codes(user_id,digest) SELECT ?,? WHERE EXISTS(SELECT 1 FROM ht83_kit WHERE user_id=? AND generation=?)').bind(id,d,id,generation))];const result=await db.batch(statements);if(result[1].meta.changes!==1)return fail('account_changed',409);return good({codes:codes.map(c=>c.match(/.{8}/g).join('-')),remaining:10})}
async function rate(env,req,username){const db=env.DB,w=Math.floor(time()/900);const keys=await Promise.all([mac(env,'recover-ip',req.headers.get('CF-Connecting-IP')||'unknown'),mac(env,'recover-user',username)]);const r=await db.batch(keys.map(k=>db.prepare(`INSERT INTO auth_limits(bucket,window,attempts) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN auth_limits.window=excluded.window THEN attempts+1 ELSE 1 END,window=excluded.window RETURNING attempts`).bind('ht83:'+k,w)));return (r[0].results[0]?.attempts||0)>30||(r[1].results[0]?.attempts||0)>8}
async function recover(env,req,b){const db=env.DB,name=typeof b.username==='string'?b.username.trim().toLowerCase():'',code=normalize(b.code);if(!/^[a-z0-9_]{3,32}$/.test(name)||!/^[a-f0-9]{32}$/.test(code)||!validPassword(b.next))return fail('invalid_fields');if(await rate(env,req,name))return fail('try_later',429);const u=await db.prepare('SELECT u.id,u.password_hash,k.generation,k.binding FROM users u LEFT JOIN ht83_kit k ON k.user_id=u.id WHERE u.username=?').bind(name).first();if(!u?.generation||u.binding!==await mac(env,'binding',u.id,u.password_hash))return fail('bad_code');const id=u.id,d=await mac(env,'code',id,u.generation,code);if(!await db.prepare('SELECT 1 FROM ht83_codes WHERE user_id=? AND digest=? AND used_at IS NULL').bind(id,d).first())return fail('bad_code');const hash=await hashPassword(b.next,env.AUTH_PASSWORD_PEPPER),newBinding=await mac(env,'binding',id,hash);const statements=[
 db.prepare(`UPDATE users SET password_hash=? WHERE id=? AND password_hash=? AND EXISTS(SELECT 1 FROM ht83_kit k JOIN ht83_codes c ON c.user_id=k.user_id WHERE k.user_id=? AND k.generation=? AND k.binding=? AND c.digest=? AND c.used_at IS NULL)`).bind(hash,id,u.password_hash,id,u.generation,u.binding,d),
 db.prepare(`UPDATE ht83_codes SET used_at=unixepoch() WHERE user_id=? AND digest=? AND used_at IS NULL AND ${keyed}`).bind(id,d,id,hash),
 db.prepare(`UPDATE ht83_kit SET binding=? WHERE user_id=? AND generation=? AND ${keyed}`).bind(newBinding,id,u.generation,id,hash),
 db.prepare(`DELETE FROM sessions WHERE user_id=? AND ${keyed}`).bind(id,id,hash),
 db.prepare(`UPDATE account_security SET recovery_hash=NULL WHERE user_id=? AND ${keyed}`).bind(id,id,hash),
 db.prepare(`UPDATE ht_people SET must_change=0 WHERE uid=? AND ${keyed}`).bind(id,id,hash)];const result=await db.batch(statements);return result[0].meta.changes===1?good({}):fail('bad_code')}
async function sessionAction(env,id,sid,b){const db=env.DB;if(typeof b.key!=='string'||!/^[a-f0-9]{64}$/.test(b.key))return fail('invalid_fields');const rows=(await db.prepare('SELECT session_hash FROM ht83_log WHERE user_id=? AND session_hash<>? AND started>? ORDER BY started DESC LIMIT 100').bind(id,sid,time()-MAX_AGE).all()).results;let target;for(const r of rows)if(await sha('ht83:'+r.session_hash)===b.key){target=r.session_hash;break}if(!target)return fail('account_changed',409);const stmts=[];if(b.action==='reject_login'||b.action==='end_session')stmts.push(db.prepare(`DELETE FROM sessions WHERE user_id=? AND token_hash=? AND ${live}`).bind(id,target,id,sid));if(b.action==='reject_login'||b.action==='ack_login')stmts.push(db.prepare(`UPDATE ht83_log SET alert=2 WHERE user_id=? AND session_hash=? AND ${live}`).bind(id,target,id,sid));await db.batch(stmts);return good({})}
// Time-limited owner-assisted recovery. Only ordinary accounts; requires owner password and live session.
async function issueRecovery(env,req,owner,b){
 if(owner.role!=='owner')return fail('forbidden',403);
 const name=typeof b.username==='string'?b.username.trim().toLowerCase():'';
 if(!/^[a-z0-9_]{3,32}$/.test(name)||b.confirm!==name)return fail('invalid_fields');
 const check=await recheckPassword(env,req,owner,b.password);if(check.error)return check.error;
 const db=env.DB,target=await db.prepare("SELECT id FROM users WHERE username=? AND role='user'").bind(name).first();if(!target)return fail('invalid_fields');
 const code=hex(crypto.getRandomValues(new Uint8Array(32))).toUpperCase(),expiry=time()+900;
 const digest='v2:'+expiry+':'+await sha('recovery-v2:'+target.id+':'+code);
 const result=await db.batch([
  db.prepare(`INSERT INTO account_security(user_id,recovery_hash) SELECT id,? FROM users WHERE id=? AND username=? AND role='user' AND EXISTS(SELECT 1 FROM users WHERE id=? AND role='owner' AND password_hash=?) AND ${live} ON CONFLICT(user_id) DO UPDATE SET recovery_hash=excluded.recovery_hash`).bind(digest,target.id,name,owner.id,check.hash,owner.id,check.session),
  db.prepare("INSERT INTO ht_events(action,subject) SELECT 'issue_recovery',? WHERE changes()>0").bind(name)
 ]);
 return result[0].meta.changes===1?good({code:code.match(/.{8}/g).join('-'),expires:expiry}):fail('account_changed',409)
}
async function handle({request,env}){
 if(!env?.DB||!env.AUTH_PASSWORD_PEPPER)return fail('not_configured',503);
 if(request.method!=='POST'||!sameOrigin(request)||request.headers.get('Origin')!==new URL(request.url).origin||!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return fail('invalid_request',403);
 try{const raw=await limitedText(request,8192);let b;try{b=JSON.parse(raw)}catch{return fail('invalid_request')};if(!b||typeof b.action!=='string')return fail('invalid_request');await setup(env.DB);if(b.action==='challenge')return await challenge83(env,request,b);
 await init83(env.DB);if(b.action==='recover_kit')return await recover(env,request,b);const user=await currentUser(env.DB,request);if(!user||user.id!==b.account)return fail('not_authenticated',401);const value=cookie(request);if(!value)return fail('not_authenticated',401);const sid=await sha(value),id=user.id;
 if(['enroll','remove'].includes(b.action))return await manage83(env,request,b,user);
 if(b.action==='check'){await observe(env,request,id,sid,b.device,b.location===true);await env.DB.batch([env.DB.prepare('DELETE FROM ht83_log WHERE user_id=? AND started<? AND NOT EXISTS(SELECT 1 FROM sessions WHERE token_hash=ht83_log.session_hash AND expires_at>unixepoch())').bind(id,time()-MAX_AGE),env.DB.prepare('DELETE FROM ht83_devices WHERE user_id=? AND last_seen<?').bind(id,time()-MAX_AGE)]);const key=await getKey(env.DB,id);return good({...await list(env,id,sid),key:key?{cid:key.cid,dual:!!key.dual}:null})}
 if(b.action==='owner_issue_recovery')return await issueRecovery(env,request,user,b);
 if(b.action==='generate_kit'){if(user.role==='user'&&(await flags(env.DB,user)).must_change)return fail('change_required',403);return await generate(env,request,user,b)}
 if(['ack_login','reject_login','end_session'].includes(b.action))return await sessionAction(env,id,sid,b);
 return fail('invalid_request');
 }catch(e){console.error('Security request failed',e?.name==='NotSupportedError'?'crypto_not_supported':'unexpected_error');return fail('server_unavailable',503)}
}
const keys83=[
'CREATE TABLE IF NOT EXISTS ht83_keys(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,cid TEXT UNIQUE NOT NULL,pub TEXT NOT NULL,dual INTEGER NOT NULL)',
'CREATE TABLE IF NOT EXISTS ht83_used(nonce TEXT PRIMARY KEY,expires INTEGER NOT NULL)',
'CREATE TRIGGER IF NOT EXISTS ht83_reset AFTER UPDATE OF password_hash ON users BEGIN DELETE FROM ht83_keys WHERE user_id=NEW.id; END'
];
async function init83(db){
 if(!await db.prepare("SELECT 1 FROM sqlite_master WHERE name='ht83_reset' AND type='trigger'").first())await db.batch(keys83.map(s=>db.prepare(s)));
 await securitySetup(db)
}
async function challenge83(env,req,b){
 const username=String(b.username||'').trim().toLowerCase(),origin=new URL(req.url).origin;
 if(!validUsername(username)||!['login','enroll','remove'].includes(b.use))return fail('invalid_fields');
 const exp=time()+120,nonce=token();
 return good({nonce,exp,challenge:await mac(env,origin,b.use,username,nonce,exp)})
}
async function proof83(env,req,b,user,record,use){
 const {nonce,exp,proof}=b,origin=new URL(req.url).origin;
 if(!Number.isSafeInteger(exp)||exp<time()||exp>time()+120||!/^[a-f0-9]{32}$/.test(nonce))return false;
 const challenge=await mac(env,origin,use,user.username,nonce,exp);
 if(!await wa83.verify(record,proof,challenge,origin))return false;
 const r=await env.DB.batch([env.DB.prepare('DELETE FROM ht83_used WHERE expires<unixepoch()'),env.DB.prepare('INSERT OR IGNORE INTO ht83_used SELECT ?,? WHERE ?>=unixepoch()').bind(nonce,exp,exp)]);
 return r[1].meta.changes===1
}
const getKey=(db,id)=>db.prepare('SELECT cid,pub,dual FROM ht83_keys WHERE user_id=?').bind(id).first();
async function manage83(env,req,b,user){
 const c=await recheckPassword(env,req,user,b.password);if(c.error)return c.error;
 const db=env.DB,id=user.id,existing=await getKey(db,id);
 if((await flags(db,user)).must_change)return fail('change_required',403);
 const guard=live+' AND '+keyed,args=[id,c.session,id,c.hash];
 if(b.action==='remove'){
   if(!existing||!await proof83(env,req,b,user,existing,'remove'))return fail('invalid_credentials',403);
   const r=await db.prepare('DELETE FROM ht83_keys WHERE user_id=? AND cid=? AND '+guard).bind(id,existing.cid,...args).run();
   return r.meta.changes?good({}):fail('account_changed',409)
 }
 if(existing||!b.key||!await proof83(env,req,b,user,b.key,'enroll'))return fail('invalid_credentials',403);
 if(b.dual&&!(await kitInfo(env,id)).remaining)return fail('kit_required');
 const r=await db.prepare('INSERT OR IGNORE INTO ht83_keys SELECT ?,?,?,? WHERE '+guard).bind(id,b.key.cid,b.key.pub,b.dual?1:0,...args).run();
 return r.meta.changes?good({}):fail('account_changed',409)
}

return {handle,init83,getKey,proof83};})();
