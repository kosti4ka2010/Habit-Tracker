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

async function newSession(db, userId, expectedHash) {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const expires = now + SESSION_SECONDS;
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run();
  const added=await db.prepare(
    `INSERT INTO sessions (token_hash,user_id,created_at,expires_at) SELECT ?,id,?,? FROM users WHERE id=? AND password_hash=? AND (role='owner' OR ${allowedLogin})`
  ).bind(tokenHash,now,expires,userId,expectedHash).run();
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
      return json({ ok: true, user, ...state }, 200, token && !user ? sessionCookie('', 0) : null);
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

  const body = await readBody(request);
  if (!body || typeof body.action !== 'string') {
    return json({ ok: false, error: 'invalid_request' }, 400);
  }

  try {
    if (body.action.startsWith('account_'))return await accountAction(env,request,body);
    if (body.action === 'logout') {
      const token = cookieValue(request, COOKIE);
      if (token && /^[A-Za-z0-9_-]{40,50}$/.test(token)) {
        await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?')
          .bind(await sha256Hex(token)).run();
      }
      return json({ ok: true }, 200, sessionCookie('', 0));
    }

    if (body.action !== 'login' && body.action !== 'register') {
      return json({ ok: false, error: 'invalid_request' }, 400);
    }

    const usernameInput = typeof body.username === 'string' ? body.username.trim() : '';
    if (!validUsername(usernameInput) || !validPassword(body.password)) {
      return json({
        ok: false,
        error: body.action === 'login' ? 'invalid_credentials' : 'invalid_fields'
      }, body.action === 'login' ? 401 : 400);
    }

    const username = usernameInput.toLowerCase();
    if (await applyRateLimit(env.DB, request, username, env.AUTH_PASSWORD_PEPPER)) {
      return json({ ok: false, error: 'try_later' }, 429);
    }

    if (body.action === 'register') {
      const p=await policy(env.DB);
      if(!p.registration||p.maintenance)return fail('registration_closed',403);
      if (cookieValue(request, COOKIE) && await currentUser(env.DB, request)) {
        return json({ ok: false, error: 'sign_out_first' }, 409);
      }
      const displayName = typeof body.display_name === 'string'
        ? body.display_name.trim().replace(/\s+/g, ' ') : '';
      if (!displayName || [...displayName].length > 60 ||
          typeof body.invitation !== 'string') {
        return json({ ok: false, error: 'invalid_fields' }, 400);
      }
      const digest = await invitationDigest(body.invitation);
      if (!/^HT[A-F0-9]{32}$/.test(body.invitation.trim().toUpperCase().replace(/[ -]/g,'')) ||
          !(await invitationsReady(env.DB)) ||
          !(await env.DB.prepare('SELECT id FROM invitations WHERE '+usableInvitation).bind(digest).first())) {
        return json({ ok: false, error: 'invalid_invitation' }, 403);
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
            SELECT ?,?,?,?,'user',? FROM invitations WHERE ${usableInvitation}
              AND EXISTS(SELECT 1 FROM ht_policy_v3 WHERE registration=1 AND maintenance=0
              AND (users_cap=0 OR (SELECT count(*) FROM users)<users_cap))`)
            .bind(userId,username,displayName,passwordHash,now,digest),
          env.DB.prepare(`INSERT INTO invitation_uses(invite_id,user_id,used_at)
            SELECT i.id,u.id,unixepoch() FROM invitations i JOIN users u ON u.id=? WHERE i.code_hash=?`)
            .bind(userId,digest),
          env.DB.prepare('INSERT INTO sync_accounts(user_id,revision) SELECT id,0 FROM users WHERE id=?').bind(userId),
          env.DB.prepare('INSERT INTO sessions(token_hash,user_id,created_at,expires_at) SELECT ?,id,?,? FROM users WHERE id=?')
            .bind(tokenHash,now,now+SESSION_SECONDS,userId)
        ]);
        if (!result[0].meta.changes) return json({ok:false,error:'invalid_invitation'},403);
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
      await derivePassword(body.password, env.AUTH_PASSWORD_PEPPER, dummySalt);
      return json({ ok: false, error: 'invalid_credentials' }, 401);
    }
    if (!(await verifyPassword(body.password, user.password_hash, env.AUTH_PASSWORD_PEPPER))) {
      return json({ ok: false, error: 'invalid_credentials' }, 401);
    }

    if(user.role!=='owner'&&(await flags(env.DB,user)).blocked>Date.now()/1000)return fail('suspended',403);
    const token = await newSession(env.DB, user.id, user.password_hash);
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
    return json({ok:true,user,backup:!!sec?.recovery_hash&&(!sec.recovery_hash.startsWith('v2:')||+sec.recovery_hash.split(':')[1]>Date.now()/1000),sessions});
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
    return done(await run(`UPDATE users SET display_name=? WHERE id=? AND ${live}`,name,id,id,session));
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
  if(await db.prepare("SELECT 1 FROM sqlite_master WHERE name='ht_policy_v3' AND type='table'").first())return;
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
  await db.batch(sql.map(q=>db.prepare(q)));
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
  return {news:news.results,maintenance:!!p.maintenance,registration:!!p.registration&&!p.maintenance};
}
async function housekeeping(db){
  const p=await policy(db);
  if(p.cleanup<Date.now()/1000-3600)await db.batch([
    db.prepare("DELETE FROM ht_events WHERE at<=unixepoch()-7776000"),
    db.prepare("DELETE FROM ht_news WHERE ends<unixepoch()-7776000"),
    db.prepare("UPDATE ht_policy_v3 SET cleanup=unixepoch() WHERE id=1")
  ]);
}

