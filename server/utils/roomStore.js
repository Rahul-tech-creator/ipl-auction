import crypto from 'crypto';
import { IPL_TEAMS, TEAM_MAP } from '../data/teams.js';
import { SEED_PLAYERS } from '../data/players.js';
import { Player } from '../models/Player.js';
import { AuctionRoom } from '../models/AuctionRoom.js';
import {
  STARTING_PURSE,
  MAX_SQUAD_SIZE,
  roundCr,
  getTeamStats,
  computeSquadStrength,
  getBidIncrement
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
    timer: 30,
    timerInterval: null,
    revealTimeout: null,
    lastResult: null,
    unsoldPlayers: [],
    soldHistory: [],
    chatLog: [],
    voicePeers: new Map(),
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
}

export function buildTeamState(code, ownerId, ownerName) {
  const meta = TEAM_MAP[code];
  if (!meta) return null;
  const goat = { ...meta.goat, stats: { ...meta.goat.stats } };
  const team = {
    code: meta.code,
    name: meta.name,
    shortName: meta.shortName,
    ownerId,
    ownerName,
    purse: STARTING_PURSE,
    totalSpent: 0,
    overseasCount: goat.isOverseas ? 1 : 0,
    squad: [goat],
    squadStrength: 0
  };
  team.squadStrength = computeSquadStrength(team);
  return team;
}

export function shufflePlayers(players) {
  const grouped = new Map();
  for (const p of players) {
    const key = p.set || 1;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(p);
  }

  const ordered = [];
  const sets = Array.from(grouped.keys()).sort((a, b) => a - b);
  for (const s of sets) {
    const list = [...grouped.get(s)];
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = crypto.randomInt(0, i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    ordered.push(...list);
  }
  return ordered;
}

export async function loadPlayerPool(isMongoConnected) {
  let raw = [];
  if (isMongoConnected()) {
    try {
      raw = await Player.find().sort({ set: 1, rating: -1 }).lean();
    } catch {
      raw = [];
    }
  }
  if (!raw || raw.length === 0) {
    raw = SEED_PLAYERS;
  }

  const mapped = raw.map((p, idx) => ({
    id: p._id ? String(p._id) : `p-${idx + 1}`,
    name: p.name,
    role: p.role,
    country: p.country,
    isOverseas: Boolean(p.isOverseas),
    basePrice: Number(p.basePrice),
    rating: Number(p.rating),
    set: Number(p.set || 1),
    stats: {
      matches: p.stats?.matches || 0,
      runs: p.stats?.runs || 0,
      strikeRate: p.stats?.strikeRate || 0,
      average: p.stats?.average || 0,
      wickets: p.stats?.wickets || 0,
      economy: p.stats?.economy || 0
    }
  }));

  return shufflePlayers(mapped);
}

export function allTeamsFull(room) {
  const teams = Array.from(room.lockedTeams.values());
  return teams.length > 0 && teams.every((t) => t.squad.length >= MAX_SQUAD_SIZE);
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
  return Array.from(room.lockedTeams.values()).map((team) => ({
    ...team,
    purse: roundCr(team.purse),
    totalSpent: roundCr(team.totalSpent),
    stats: getTeamStats(team),
    squadStrength: computeSquadStrength(team)
  }));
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

  return {
    roomCode: room.roomCode,
    hostId: room.hostId,
    hostName: room.hostName,
    status: room.status,
    participants,
    teamLocks,
    teams,
    currentIndex: room.currentIndex,
    totalPlayers: room.playerPool.length,
    currentPlayer: room.currentPlayer,
    currentBid: roundCr(room.currentBid),
    nextMinBid: room.currentPlayer
      ? room.highestBidderCode
        ? roundCr(room.currentBid + getBidIncrement(room.currentBid))
        : roundCr(room.currentPlayer.basePrice)
      : 0,
    bidIncrement: room.currentPlayer ? getBidIncrement(room.currentBid || room.currentPlayer.basePrice) : 0.2,
    highestBidderCode: room.highestBidderCode,
    highestBidderName: room.highestBidderName,
    timer: room.timer,
    lastResult: room.lastResult,
    unsoldPlayers: room.unsoldPlayers,
    soldHistory: room.soldHistory,
    chatLog: room.chatLog,
    voicePeers: Array.from(room.voicePeers?.values() || []),
    completedAt: room.completedAt
  };
}

export function serializeRoomSummary(room) {
  return {
    roomCode: room.roomCode,
    hostId: room.hostId,
    hostName: room.hostName,
    status: room.status,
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
  const snapshot = serializeRoomSummary(room);
  AuctionRoom.findOneAndUpdate(
    { roomCode: room.roomCode },
    {
      $set: {
        hostId: snapshot.hostId,
        hostName: snapshot.hostName,
        status: snapshot.status,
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
