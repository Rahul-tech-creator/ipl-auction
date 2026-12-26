import crypto from 'crypto';
import { IPL_TEAMS, TEAM_MAP } from '../data/teams.js';
import { SEED_PLAYERS } from '../data/players.js';
import { Player } from '../models/Player.js';
import { AuctionRoom } from '../models/AuctionRoom.js';
import {
  STARTING_PURSE,
  MAX_SQUAD_SIZE,
  getTeamStats,
  getBidIncrement,
  checkDisqualification,
  enrichTeamsWithPredictions
} from './rules.js';

const rooms = new Map();

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  if (rooms.has(code)) return generateRoomCode();
  return code;
}

export function createRoomObject({ roomCode, hostId, hostName }) {
  const room = {
    roomCode,
    hostId,
    hostName,
    status: 'LOBBY',
    participants: new Map([
      [hostId, { id: hostId, socketId: null, name: hostName, teamCode: null, connected: true }]
    ]),
    lockedTeams: new Map(),
    playerPool: [],
    currentIndex: -1,
    currentPlayer: null,
    currentBid: 0,
    highestBidderCode: null,
    highestBidderName: null,
    bidHistory: [],
    round: 1,
    timer: 30,
    timerInterval: null,
    revealTimeout: null,
    persistTimeout: null,
    lastResult: null,
    unsoldPlayers: [],
    soldHistory: [],
    chatLog: [],
    voicePeers: new Map(),
    seasonSimulation: null,
    completedAt: null,
    createdAt: Date.now()
  };

  rooms.set(roomCode, room);
  return room;
}

export function getRoom(roomCode) {
  if (!roomCode) return null;
  return rooms.get(String(roomCode).trim().toUpperCase()) || null;
}

export function deleteRoom(roomCode) {
  const room = rooms.get(roomCode);
  if (room) {
    clearRoomTimers(room);
    rooms.delete(roomCode);
  }
}

export function clearRoomTimers(room) {
  if (room.timerInterval) {
    clearInterval(room.timerInterval);
    room.timerInterval = null;
  }
  if (room.revealTimeout) {
    clearTimeout(room.revealTimeout);
    room.revealTimeout = null;
  }
  if (room.persistTimeout) {
    clearTimeout(room.persistTimeout);
    room.persistTimeout = null;
  }
}

export function buildTeamState(code, ownerId, ownerName) {
  const meta = TEAM_MAP[code];
  if (!meta) return null;
  const goat = { ...meta.goat, stats: { ...meta.goat.stats } };
  return {
    code: meta.code,
    name: meta.name,
    shortName: meta.shortName,
    ownerId,
    ownerName,
    purse: STARTING_PURSE,
    totalSpent: 0,
    overseasCount: goat.isOverseas ? 1 : 0,
    disqualified: false,
    disqualifiedReason: '',
    squad: [goat],
    squadStrength: 0
  };
}

export function fisherYatesShuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function loadPlayerPool(isMongoConnected) {
  let raw = [];
  if (isMongoConnected()) {
    try {
      raw = await Player.find().lean();
    } catch {
      raw = [];
    }
  }
  if (!raw || raw.length < 160) {
    raw = SEED_PLAYERS;
  }

  const mapped = raw.map((p, idx) => ({
    id: p._id ? String(p._id) : `p-${idx + 1}`,
    name: p.name,
    role: p.role,
    country: p.country,
    isOverseas: Boolean(p.isOverseas),
    pool: p.pool || 'Batters',
    basePrice: Math.round(Number(p.basePrice) < 10 ? Number(p.basePrice) * 100 : Number(p.basePrice)),
    rating: Number(p.rating),
    set: Number(p.set || 1),
    imageUrl: p.imageUrl || '',
    stats: {
      matches: p.stats?.matches || 0,
      runs: p.stats?.runs || 0,
      strikeRate: p.stats?.strikeRate || 0,
      average: p.stats?.average || 0,
      wickets: p.stats?.wickets || 0,
      economy: p.stats?.economy || 0
    }
  }));

  return fisherYatesShuffle(mapped);
}

export function updateDisqualifications(room, { finalized = false } = {}) {
  for (const team of room.lockedTeams.values()) {
    if (team.disqualified && !finalized) continue;
    const status = checkDisqualification(team, { finalized });
    if (status.disqualified) {
      team.disqualified = true;
      team.disqualifiedReason = status.reason;
    }
  }
}

export function allActiveTeamsDone(room) {
  const teams = Array.from(room.lockedTeams.values());
  if (teams.length === 0) return true;
  return teams.every((t) => t.squad.length >= MAX_SQUAD_SIZE || t.disqualified);
}

export function addChatEntry(room, entry) {
  const message = {
    id: `${Date.now()}-${crypto.randomInt(1000, 9999)}`,
    senderName: entry.senderName || 'Auctioneer',
    teamCode: entry.teamCode || null,
    text: String(entry.text || '').slice(0, 300),
    type: entry.type || 'chat',
    timestamp: Date.now()
  };
  room.chatLog.push(message);
  if (room.chatLog.length > 150) {
    room.chatLog = room.chatLog.slice(-150);
  }
  return message;
}

export function serializeTeams(room) {
  const baseTeams = Array.from(room.lockedTeams.values()).map((team) => ({
    ...team,
    purse: Math.round(team.purse),
    totalSpent: Math.round(team.totalSpent),
    stats: getTeamStats(team)
  }));
  return enrichTeamsWithPredictions(baseTeams);
}

export function serializeRoomState(room) {
  const teams = serializeTeams(room);
  const participants = Array.from(room.participants.values()).map((p) => ({
    id: p.id,
    name: p.name,
    teamCode: p.teamCode,
    connected: p.connected
  }));

  const teamLocks = IPL_TEAMS.map((t) => {
    const locked = room.lockedTeams.get(t.code);
    return {
      code: t.code,
      name: t.name,
      shortName: t.shortName,
      goat: t.goat,
      ownerId: locked ? locked.ownerId : null,
      ownerName: locked ? locked.ownerName : null
    };
  });

  const currentBid = Math.round(room.currentBid);
  return {
    roomCode: room.roomCode,
    hostId: room.hostId,
    hostName: room.hostName,
    status: room.status,
    round: room.round || 1,
    participants,
    teamLocks,
    teams,
    currentIndex: room.currentIndex,
    totalPlayers: room.playerPool.length,
    currentPlayer: room.currentPlayer,
    currentBid,
    nextMinBid: room.currentPlayer
      ? room.highestBidderCode
        ? currentBid + getBidIncrement(currentBid)
        : Math.round(room.currentPlayer.basePrice)
      : 0,
    bidIncrement: room.currentPlayer ? getBidIncrement(currentBid || room.currentPlayer.basePrice) : 10,
    highestBidderCode: room.highestBidderCode,
    highestBidderName: room.highestBidderName,
    bidHistory: room.bidHistory || [],
    timer: room.timer,
    lastResult: room.lastResult,
    unsoldPlayers: room.unsoldPlayers,
    soldHistory: room.soldHistory,
    chatLog: room.chatLog,
    voicePeers: Array.from(room.voicePeers?.values() || []),
    seasonSimulation: room.seasonSimulation || null,
    completedAt: room.completedAt
  };
}

export function serializeRoomSummary(room) {
  return {
    roomCode: room.roomCode,
    hostId: room.hostId,
    hostName: room.hostName,
    status: room.status,
    round: room.round || 1,
    teams: serializeTeams(room),
    unsoldPlayers: room.unsoldPlayers,
    soldHistory: room.soldHistory,
    chatLog: room.chatLog,
    currentIndex: room.currentIndex,
    totalPlayers: room.playerPool.length,
    completedAt: room.completedAt
  };
}

export function persistRoomAsync(room, isMongoConnected) {
  if (!isMongoConnected()) return;
  if (room.persistTimeout) {
    clearTimeout(room.persistTimeout);
    room.persistTimeout = null;
  }
  const snapshot = serializeRoomSummary(room);
  AuctionRoom.findOneAndUpdate(
    { roomCode: room.roomCode },
    {
      $set: {
        hostId: snapshot.hostId,
        hostName: snapshot.hostName,
        status: snapshot.status,
        round: snapshot.round,
        teams: snapshot.teams,
        unsoldPlayers: snapshot.unsoldPlayers,
        soldHistory: snapshot.soldHistory,
        chatLog: snapshot.chatLog,
        currentIndex: snapshot.currentIndex,
        totalPlayers: snapshot.totalPlayers,
        completedAt: snapshot.completedAt || (snapshot.status === 'COMPLETED' ? new Date() : undefined)
      }
    },
    { upsert: true, new: true }
  ).catch(() => {});
}

export function schedulePersistRoom(room, isMongoConnected, delayMs = 450) {
  if (!isMongoConnected() || !room) return;
  if (room.persistTimeout) {
    clearTimeout(room.persistTimeout);
  }
  room.persistTimeout = setTimeout(() => {
    room.persistTimeout = null;
    if (!rooms.has(room.roomCode)) return;
    persistRoomAsync(room, isMongoConnected);
  }, delayMs);
}

export function archiveClosedRoomAsync(room, isMongoConnected) {
  if (!isMongoConnected() || !room) return;
  const code = room.roomCode;
  AuctionRoom.findOneAndUpdate(
    { roomCode: code },
    { $set: { status: 'CLOSED', completedAt: new Date() } }
  ).catch(() => {});
}
