import crypto from 'crypto';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';

export const SESSION_COOKIE_NAME = 'ipl_session';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const memUsers = new Map();
const memSessions = new Map();

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password, salt, storedHash) {
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  const parts = String(cookieHeader).split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

export function getTokenFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) return cookies[SESSION_COOKIE_NAME];
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/'
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  });
}

function publicUser(user) {
  return {
    id: String(user._id || user.id),
    username: user.username,
    displayName: user.displayName,
    role: user.role || 'user',
    createdAt: user.createdAt || new Date().toISOString()
  };
}

export async function createUser({ username, password, displayName }, isMongoConnected) {
  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanName = String(displayName || username || '').trim().slice(0, 24);
  if (!/^[a-z0-9_]{3,24}$/.test(cleanUser)) {
    return { ok: false, status: 400, error: 'Username must be 3-24 chars (letters, numbers, underscore)' };
  }
  if (!password || String(password).length < 6) {
    return { ok: false, status: 400, error: 'Password must be at least 6 characters' };
  }
  if (!cleanName) {
    return { ok: false, status: 400, error: 'Display name is required' };
  }

  const { salt, hash } = hashPassword(password);

  if (isMongoConnected()) {
    const existing = await User.findOne({ username: cleanUser }).lean();
    if (existing) {
      return { ok: false, status: 409, error: 'Username is already taken' };
    }
    const created = await User.create({
      username: cleanUser,
      displayName: cleanName,
      passwordHash: hash,
      passwordSalt: salt,
      role: 'user'
    });
    return { ok: true, user: publicUser(created) };
  }

  if (memUsers.has(cleanUser)) {
    return { ok: false, status: 409, error: 'Username is already taken' };
  }
  const userObj = {
    id: `u-${crypto.randomBytes(6).toString('hex')}`,
    username: cleanUser,
    displayName: cleanName,
    passwordHash: hash,
    passwordSalt: salt,
    role: 'user',
    createdAt: new Date().toISOString()
  };
  memUsers.set(cleanUser, userObj);
  return { ok: true, user: publicUser(userObj) };
}

export async function authenticateUser({ username, password }, isMongoConnected) {
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser || !password) {
    return { ok: false, status: 400, error: 'Username and password are required' };
  }

  let record = null;
  if (isMongoConnected()) {
    record = await User.findOne({ username: cleanUser }).lean();
  } else {
    record = memUsers.get(cleanUser) || null;
  }

  if (!record || !verifyPassword(password, record.passwordSalt, record.passwordHash)) {
    return { ok: false, status: 401, error: 'Invalid username or password' };
  }

  return { ok: true, user: publicUser(record) };
}

export async function createSession(user, isMongoConnected) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const sessionData = {
    token,
    userId: user.id,
    username: user.username,
    displayName: user.displayName,
    expiresAt
  };

  memSessions.set(token, sessionData);
  if (isMongoConnected()) {
    await Session.create(sessionData).catch(() => {});
  }
  return sessionData;
}

export async function getSessionByToken(token, isMongoConnected) {
  if (!token) return null;
  const cached = memSessions.get(token);
  if (cached && cached.expiresAt.getTime() > Date.now()) {
    return cached;
  }
  if (cached) memSessions.delete(token);

  if (isMongoConnected()) {
    const dbSession = await Session.findOne({ token }).lean();
    if (dbSession && new Date(dbSession.expiresAt).getTime() > Date.now()) {
      const normalized = {
        token: dbSession.token,
        userId: dbSession.userId,
        username: dbSession.username,
        displayName: dbSession.displayName,
        expiresAt: new Date(dbSession.expiresAt)
      };
      memSessions.set(token, normalized);
      return normalized;
    }
  }
  return null;
}

export async function destroySession(token, isMongoConnected) {
  if (!token) return;
  memSessions.delete(token);
  if (isMongoConnected()) {
    await Session.deleteOne({ token }).catch(() => {});
  }
}

export async function updateUserDisplayName(userId, username, newName, isMongoConnected) {
  const cleanName = String(newName || '').trim().slice(0, 24);
  if (!cleanName) return { ok: false, error: 'Display name cannot be empty' };

  if (isMongoConnected()) {
    const updated = await User.findByIdAndUpdate(
      userId,
      { $set: { displayName: cleanName } },
      { new: true }
    ).lean();
    if (updated) {
      await Session.updateMany({ userId }, { $set: { displayName: cleanName } }).catch(() => {});
      for (const s of memSessions.values()) {
        if (s.userId === String(userId)) s.displayName = cleanName;
      }
      return { ok: true, user: publicUser(updated) };
    }
  }

  const mem = memUsers.get(String(username || '').toLowerCase());
  if (mem) {
    mem.displayName = cleanName;
    for (const s of memSessions.values()) {
      if (s.userId === String(userId)) s.displayName = cleanName;
    }
    return { ok: true, user: publicUser(mem) };
  }
  return { ok: false, error: 'User not found' };
}

export function createAuthMiddleware(isMongoConnected) {
  return async function requireAuth(req, res, next) {
    const token = getTokenFromRequest(req);
    const session = await getSessionByToken(token, isMongoConnected);
    if (!session) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    req.user = {
      id: session.userId,
      username: session.username,
      displayName: session.displayName
    };
    req.sessionToken = token;
    next();
  };
}
