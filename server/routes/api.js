import express from 'express';
import { IPL_TEAMS } from '../data/teams.js';
import { SEED_PLAYERS } from '../data/players.js';
import { Player } from '../models/Player.js';
import { AuctionRoom } from '../models/AuctionRoom.js';
import { getRoom, serializeRoomSummary } from '../utils/roomStore.js';
import {
  createUser,
  authenticateUser,
  createSession,
  getSessionByToken,
  destroySession,
  getTokenFromRequest,
  setSessionCookie,
  clearSessionCookie,
  createAuthMiddleware,
  updateUserDisplayName
} from '../utils/auth.js';

export function createApiRouter({ isMongoConnected }) {
  const router = express.Router();
  const requireAuth = createAuthMiddleware(isMongoConnected);

  router.get('/health', (req, res) => {
    res.json({ ok: true, mongoConnected: isMongoConnected(), timestamp: Date.now() });
  });

  router.post('/auth/signup', async (req, res) => {
    try {
      const { username, password, displayName } = req.body || {};
      const result = await createUser({ username, password, displayName }, isMongoConnected);
      if (!result.ok) {
        return res.status(result.status || 400).json({ error: result.error });
      }
      const session = await createSession(result.user, isMongoConnected);
      setSessionCookie(res, session.token);
      return res.status(201).json({ user: result.user, token: session.token });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Signup failed' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      const { username, password } = req.body || {};
      const result = await authenticateUser({ username, password }, isMongoConnected);
      if (!result.ok) {
        return res.status(result.status || 401).json({ error: result.error });
      }
      const session = await createSession(result.user, isMongoConnected);
      setSessionCookie(res, session.token);
      return res.json({ user: result.user, token: session.token });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Login failed' });
    }
  });

  router.post('/auth/logout', async (req, res) => {
    const token = getTokenFromRequest(req);
    await destroySession(token, isMongoConnected);
    clearSessionCookie(res);
    return res.json({ ok: true });
  });

  router.get('/auth/me', async (req, res) => {
    const token = getTokenFromRequest(req);
    const session = await getSessionByToken(token, isMongoConnected);
    if (!session) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    return res.json({
      user: {
        id: session.userId,
        username: session.username,
        displayName: session.displayName
      }
    });
  });

  router.put('/auth/profile', requireAuth, async (req, res) => {
    try {
      const { displayName } = req.body || {};
      const updated = await updateUserDisplayName(req.user.id, req.user.username, displayName, isMongoConnected);
      if (!updated.ok) {
        return res.status(400).json({ error: updated.error });
      }
      return res.json({ user: updated.user });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  router.get('/teams', (req, res) => {
    res.json(IPL_TEAMS);
  });

  router.get('/players', async (req, res) => {
    try {
      if (isMongoConnected()) {
        const players = await Player.find().sort({ set: 1, rating: -1 }).lean();
        if (players.length > 0) {
          return res.json(players);
        }
      }
      res.json(SEED_PLAYERS.map((p, idx) => ({ ...p, id: `p-${idx + 1}` })));
    } catch {
      res.json(SEED_PLAYERS.map((p, idx) => ({ ...p, id: `p-${idx + 1}` })));
    }
  });

  router.get('/rooms', async (req, res) => {
    try {
      if (!isMongoConnected()) {
        return res.json([]);
      }
      const rooms = await AuctionRoom.find({ status: 'COMPLETED' })
        .sort({ completedAt: -1 })
        .limit(20)
        .select('roomCode hostName status teams completedAt soldHistory totalPlayers')
        .lean();
      res.json(rooms);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/rooms/:roomCode', async (req, res) => {
    const code = String(req.params.roomCode || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'Invalid room code' });
    }

    const liveRoom = getRoom(code);
    if (liveRoom) {
      return res.json(serializeRoomSummary(liveRoom));
    }

    try {
      if (isMongoConnected()) {
        const saved = await AuctionRoom.findOne({ roomCode: code }).lean();
        if (saved) {
          return res.json(saved);
        }
      }
      return res.status(404).json({ error: 'Room not found' });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  return router;
}
