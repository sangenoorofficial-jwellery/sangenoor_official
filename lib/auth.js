'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DATA_DIR, BACKUPS_DIR, writeFileAtomic, readJsonObject } = require('./store');

const SECRET_FILE = path.join(DATA_DIR, '.secret');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const COOKIE_NAME = 'zn_admin';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours absolute maximum
const IDLE_TTL_MS = 30 * 60 * 1000; // 30 minutes without any owner activity
const SESSION_TOUCH_WRITE_MS = 60 * 1000; // persist "last seen" at most once a minute
const DEFAULT_PASSWORD = 'sangenoor6july';
const MAX_FAILURES = 5;
const FAILURE_WINDOW_MS = 10 * 60 * 1000;
const GLOBAL_MAX_FAILURES = 30; // surge guard across all addresses
const MAX_LOCK_FACTOR = 8; // repeat lockouts last 10, 20, 40, 80 minutes
const STRIKE_RESET_MS = 24 * 60 * 60 * 1000; // forget strikes after a calm day
const MAX_SESSIONS = 25;

/*
 * Automatic safety copy of auth.json (inside private data/backups).
 * It mirrors the newest good record after every save, so a recovery can never
 * bring back an old password or a session that was already signed out.
 */
const AUTH_LATEST_BACKUP = 'auth-latest.json';

let secret = null;
// ip -> { times: [failure timestamps], lockUntil, strikes, lastFailure }
const failedLogins = new Map();
// Timestamps of every failed attempt (any address), used for the surge guard.
const globalFailures = [];

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function normalizeAuth(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  if (typeof record.salt !== 'string' || !/^[0-9a-f]{16,128}$/i.test(record.salt)) return null;
  if (typeof record.passwordHash !== 'string' || !/^[0-9a-f]{64,256}$/i.test(record.passwordHash)) return null;
  const out = { ...record };
  out.version = typeof out.version === 'number' && Number.isFinite(out.version) && out.version >= 1 ? Math.floor(out.version) : 1;
  out.isDefaultPassword = out.isDefaultPassword === true;
  out.sessions = out.sessions && typeof out.sessions === 'object' && !Array.isArray(out.sessions) ? out.sessions : {};
  return out;
}

/** Keep a copy of the newest good auth record beside it (never inside public/). */
function writeAuthMirror(record) {
  try {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    writeFileAtomic(path.join(BACKUPS_DIR, AUTH_LATEST_BACKUP), JSON.stringify(normalizeAuth(record), null, 2));
  } catch {
    /* a failed backup must never block a sign-in or password change */
  }
}

function initAuth() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (!fs.existsSync(SECRET_FILE) || fs.statSync(SECRET_FILE).size === 0) {
    fs.writeFileSync(SECRET_FILE, crypto.randomBytes(48).toString('hex'), { encoding: 'utf8', mode: 0o600 });
  }
  secret = fs.readFileSync(SECRET_FILE, 'utf8').trim();

  if (!fs.existsSync(AUTH_FILE)) {
    const salt = crypto.randomBytes(16).toString('hex');
    const record = {
      salt,
      passwordHash: hashPassword(DEFAULT_PASSWORD, salt),
      isDefaultPassword: true,
      version: 1,
      updatedAt: new Date().toISOString(),
      sessions: {},
    };
    writeFileAtomic(AUTH_FILE, JSON.stringify(record, null, 2));
    try {
      fs.chmodSync(AUTH_FILE, 0o600);
    } catch {
      /* Windows does not use POSIX file modes */
    }
    writeAuthMirror(record);
    return;
  }

  // Existing sign-in file without a safety copy yet: create one now.
  const existing = normalizeAuth(readJsonObject(AUTH_FILE));
  if (existing && !fs.existsSync(path.join(BACKUPS_DIR, AUTH_LATEST_BACKUP))) writeAuthMirror(existing);
}

function writeAuth(record) {
  writeFileAtomic(AUTH_FILE, JSON.stringify(record, null, 2));
  writeAuthMirror(record);
  try {
    fs.chmodSync(AUTH_FILE, 0o600);
  } catch {
    /* Windows does not use POSIX file modes */
  }
}

/** Restore the newest valid safety copy when auth.json is damaged. */
function recoverAuth() {
  const restored = normalizeAuth(readJsonObject(path.join(BACKUPS_DIR, AUTH_LATEST_BACKUP)));
  if (!restored) return null;
  try {
    writeFileAtomic(AUTH_FILE, JSON.stringify(restored, null, 2));
  } catch {
    /* still return the recovered record even if it cannot be written back */
  }
  return { record: restored, source: AUTH_LATEST_BACKUP };
}

function readAuth() {
  if (!secret || !fs.existsSync(AUTH_FILE)) initAuth();
  const loaded = normalizeAuth(readJsonObject(AUTH_FILE));
  if (loaded) return loaded;
  const recovered = recoverAuth();
  if (!recovered) {
    throw new Error('The admin sign-in file (data/auth.json) is damaged and no backup could be restored. Restore it from a copy in data/backups.');
  }
  console.warn(`Admin sign-in file was damaged - restored the last good copy from data/backups/${recovered.source}`);
  return recovered.record;
}

function verifyPassword(password) {
  if (typeof password !== 'string' || password.length === 0 || password.length > 200) return false;
  const auth = readAuth();
  const expected = Buffer.from(auth.passwordHash, 'hex');
  const actual = Buffer.from(hashPassword(password, auth.salt), 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function sessionLastSeen(info) {
  if (!info || typeof info !== 'object') return 0;
  if (typeof info.lastSeenAt === 'number') return info.lastSeenAt;
  return typeof info.createdAt === 'number' ? info.createdAt : 0;
}

function pruneSessions(auth) {
  const now = Date.now();
  const sessions = auth.sessions && typeof auth.sessions === 'object' && !Array.isArray(auth.sessions) ? auth.sessions : {};
  for (const [jti, info] of Object.entries(sessions)) {
    const lastSeen = sessionLastSeen(info);
    if (
      !info ||
      typeof info !== 'object' ||
      typeof info.exp !== 'number' ||
      info.exp <= now ||
      !lastSeen ||
      now - lastSeen > IDLE_TTL_MS
    ) {
      delete sessions[jti];
    }
  }
  auth.sessions = sessions;
  return sessions;
}

function changePassword(currentPassword, newPassword, options = {}) {
  const requireStrong = options.requireStrong !== false;
  const revokeOthers = options.revokeOthers !== false;
  const auth = readAuth();
  if (!verifyPassword(currentPassword)) {
    return { ok: false, error: 'The current password is incorrect.' };
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    return { ok: false, error: 'The new password must be at least 8 characters.' };
  }
  if (newPassword.length > 120) {
    return { ok: false, error: 'The new password is too long.' };
  }
  if (!/^[\x20-\x7e]+$/.test(newPassword)) {
    return { ok: false, error: 'The new password may only contain letters, numbers and keyboard symbols.' };
  }
  if (requireStrong && (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword))) {
    return { ok: false, error: 'The new password must include at least one letter and one number.' };
  }
  if (newPassword === currentPassword) {
    return { ok: false, error: 'The new password must be different from the current password.' };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  writeAuth({
    salt,
    passwordHash: hashPassword(newPassword, salt),
    isDefaultPassword: false,
    version: revokeOthers ? (auth.version || 1) + 1 : auth.version || 1,
    updatedAt: new Date().toISOString(),
    // With the switch ON every existing device is signed out; with it OFF
    // the other active sessions stay valid.
    sessions: revokeOthers ? {} : pruneSessions(auth),
  });
  return { ok: true };
}

function pruneGlobalFailures(now) {
  while (globalFailures.length && now - globalFailures[0] >= FAILURE_WINDOW_MS) globalFailures.shift();
  return globalFailures;
}

function lockDuration(strikes) {
  return FAILURE_WINDOW_MS * Math.pow(2, Math.min(strikes || 0, Math.log2(MAX_LOCK_FACTOR)));
}

/**
 * Login throttling: 5 failed attempts per address inside a 10 minute window.
 * The pause doubles for repeat offenders, and a surge of failures across many
 * addresses (30 in 10 minutes) pauses every address until the window clears.
 */
function loginThrottle(ip) {
  const now = Date.now();
  if (pruneGlobalFailures(now).length >= GLOBAL_MAX_FAILURES) {
    const retryAfter = Math.max(1, Math.ceil((globalFailures[0] + FAILURE_WINDOW_MS - now) / 1000));
    return { blocked: true, retryAfter, remaining: 0 };
  }
  const entry = failedLogins.get(ip);
  if (!entry) return { blocked: false, remaining: MAX_FAILURES };
  if (entry.lockUntil && entry.lockUntil > now) {
    return { blocked: true, retryAfter: Math.max(1, Math.ceil((entry.lockUntil - now) / 1000)), remaining: 0 };
  }
  if (entry.lockUntil && entry.lockUntil <= now) {
    // Pause finished: a fresh count starts, but the strike history stays.
    entry.lockUntil = 0;
    entry.times = [];
  }
  entry.times = (entry.times || []).filter((time) => now - time < FAILURE_WINDOW_MS);
  if (entry.times.length >= MAX_FAILURES) {
    entry.lockUntil = now + lockDuration(entry.strikes);
    entry.strikes = (entry.strikes || 0) + 1;
    failedLogins.set(ip, entry);
    return { blocked: true, retryAfter: Math.max(1, Math.ceil((entry.lockUntil - now) / 1000)), remaining: 0 };
  }
  failedLogins.set(ip, entry);
  return { blocked: false, remaining: MAX_FAILURES - entry.times.length };
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const entry = failedLogins.get(ip) || { times: [], lockUntil: 0, strikes: 0, lastFailure: 0 };
  if (entry.lockUntil && entry.lockUntil <= now) {
    entry.lockUntil = 0;
    entry.times = [];
  }
  if (entry.lastFailure && now - entry.lastFailure > STRIKE_RESET_MS) entry.strikes = 0;
  entry.times = (entry.times || []).filter((time) => now - time < FAILURE_WINDOW_MS);
  entry.times.push(now);
  entry.lastFailure = now;
  if (entry.times.length >= MAX_FAILURES && !(entry.lockUntil > now)) {
    // Lock immediately on the Nth failure; repeat offenders wait longer.
    entry.lockUntil = now + lockDuration(entry.strikes);
    entry.strikes = (entry.strikes || 0) + 1;
  }
  failedLogins.set(ip, entry);

  pruneGlobalFailures(now);
  globalFailures.push(now);
  if (globalFailures.length > GLOBAL_MAX_FAILURES * 2) globalFailures.shift();

  // Keep the in-memory table small so it cannot grow for years.
  if (failedLogins.size > 500) {
    for (const [key, value] of failedLogins) {
      const stale =
        value &&
        !(value.lockUntil > now) &&
        !(value.times || []).some((time) => now - time < FAILURE_WINDOW_MS) &&
        now - (value.lastFailure || 0) > STRIKE_RESET_MS;
      if (stale) failedLogins.delete(key);
    }
  }
}

function clearFailedLogins(ip) {
  failedLogins.delete(ip);
}

function sign(value) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}

function createSessionToken() {
  const auth = readAuth();
  const sessions = pruneSessions(auth);
  const now = Date.now();
  const exp = now + SESSION_TTL_MS;
  const jti = crypto.randomBytes(16).toString('hex');
  const payload = Buffer.from(JSON.stringify({ sub: 'admin', pv: auth.version || 1, exp, jti })).toString('base64url');
  const token = `${payload}.${sign(payload)}`;

  sessions[jti] = { exp, createdAt: now, lastSeenAt: now };
  // Old sessions are dropped first so stale tokens can never pile up.
  const oldestFirst = Object.entries(sessions).sort((a, b) => (a[1].createdAt || 0) - (b[1].createdAt || 0));
  while (oldestFirst.length > MAX_SESSIONS) {
    const [oldJti] = oldestFirst.shift();
    delete sessions[oldJti];
  }
  auth.sessions = sessions;
  writeAuth(auth);
  return token;
}

function signedPayload(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, signature] = parts;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

function verifySessionToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const data = signedPayload(token);
  if (!data) return false;
  const now = Date.now();
  if (data.sub !== 'admin' || typeof data.exp !== 'number' || data.exp <= now || typeof data.jti !== 'string') return false;
  const auth = readAuth();
  if (data.pv !== (auth.version || 1)) return false;
  const session = auth.sessions && auth.sessions[data.jti];
  if (!session || typeof session.exp !== 'number' || session.exp <= now) return false;
  const lastSeen = sessionLastSeen(session);
  if (!lastSeen || now - lastSeen > IDLE_TTL_MS) {
    // Idle too long: end the session on the server as well.
    delete auth.sessions[data.jti];
    try {
      writeAuth(auth);
    } catch {
      /* never fail a request because the cleanup write failed */
    }
    return false;
  }
  if (now - lastSeen >= SESSION_TOUCH_WRITE_MS) {
    session.lastSeenAt = now;
    try {
      writeAuth(auth);
    } catch {
      /* activity tracking must never block the owner */
    }
  }
  return true;
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }
  }
  return cookies;
}

function isAuthenticated(req) {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[COOKIE_NAME]);
}

/** Remove one session from the server list so a signed-out cookie is dead for good. */
function revokeSessionFromRequest(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  const data = signedPayload(token);
  if (!data || typeof data.jti !== 'string') return;
  try {
    const auth = readAuth();
    pruneSessions(auth);
    if (auth.sessions[data.jti]) {
      delete auth.sessions[data.jti];
      writeAuth(auth);
    }
  } catch {
    /* an unreadable auth file must never crash sign-out */
  }
}

function sessionCookie(req, token) {
  const secure = Boolean(req.socket && req.socket.encrypted) || (req.headers && req.headers['x-forwarded-proto'] === 'https');
  // Deliberately no Max-Age/Expires: the browser drops the cookie when Chrome
  // closes, while the server also enforces the 12 hour / 30 minute idle limits.
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
}

function clearSessionCookie(req) {
  const secure = Boolean(req.socket && req.socket.encrypted) || (req.headers && req.headers['x-forwarded-proto'] === 'https');
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}

function isDefaultPassword() {
  return readAuth().isDefaultPassword === true;
}

module.exports = {
  initAuth,
  verifyPassword,
  changePassword,
  loginThrottle,
  recordFailedLogin,
  clearFailedLogins,
  createSessionToken,
  isAuthenticated,
  revokeSessionFromRequest,
  sessionCookie,
  clearSessionCookie,
  isDefaultPassword,
  DEFAULT_PASSWORD,
};
