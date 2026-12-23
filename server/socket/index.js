import {
  generateRoomCode,
  createRoomObject,
  getRoom,
  clearRoomTimers,
  buildTeamState,
  loadPlayerPool,
  fisherYatesShuffle,
  updateDisqualifications,
  allActiveTeamsDone,
  addChatEntry,
  serializeRoomState,
  persistRoomAsync
} from '../utils/roomStore.js';
import { TEAM_MAP } from '../data/teams.js';
import { validateBid, formatLakhs, getTeamStats, computeSquadStrength } from '../utils/rules.js';
import { parseCookies, SESSION_COOKIE_NAME, getSessionByToken } from '../utils/auth.js';
import { createTournament, recordTournamentResult } from '../utils/tournament.js';
import {
  createMatchState,
  resolveMatchToss,
  applyTossDecision,
  applyPlayingXI,
  autoLockRemainingXIs,
  applyImpactSub,
  applyOpeningPair,
  applyBowlerPick,
  applyNextBatter,
  finishCurrentDelivery,
  serializeMatch
} from '../matchEngine.js';
import { autoPickBestXI } from '../utils/rules.js';

const TIMER_SECONDS = 30;
const REVEAL_MS = 3200;
const STAMP_DELAY_MS = 1600;

export function registerSocketHandlers(io, { isMongoConnected }) {
  function emitRoomState(room) {
    io.to(room.roomCode).emit('sync_state', serializeRoomState(room));
  }

  function emitSystemMessage(room, text) {
    const msg = addChatEntry(room, { senderName: 'Auctioneer', text, type: 'system' });
    io.to(room.roomCode).emit('chat_message', msg);
  }

  function finishAuction(room) {
    clearRoomTimers(room);
    updateDisqualifications(room, { finalized: true });
    room.status = 'COMPLETED';
    room.currentPlayer = null;
    room.currentBid = 0;
    room.highestBidderCode = null;
    room.highestBidderName = null;
    room.bidHistory = [];
    room.timer = 0;
    room.completedAt = new Date();
    emitSystemMessage(room, 'Auction complete! Full team analysis & predictions are now live.');
    io.to(room.roomCode).emit('auction_completed', serializeRoomState(room));
    persistRoomAsync(room, isMongoConnected);
  }

  function startCountdown(room) {
    clearRoomTimers(room);
    room.timerInterval = setInterval(() => {
      if (room.status !== 'LIVE') return;
      room.timer -= 1;
      io.to(room.roomCode).emit('timer_tick', { timer: Math.max(0, room.timer) });

      if (room.timer <= 0) {
        clearRoomTimers(room);
        settleCurrentPlayer(room);
      }
    }, 1000);
  }

  function settleCurrentPlayer(room) {
    if (!room.currentPlayer) return;
    const player = room.currentPlayer;

    if (room.highestBidderCode && room.lockedTeams.has(room.highestBidderCode)) {
      const winner = room.lockedTeams.get(room.highestBidderCode);
      const soldPrice = Math.round(room.currentBid);
      const purchased = {
        ...player,
        soldPrice,
        isGoat: false
      };
      winner.squad.push(purchased);
      winner.purse = Math.round(winner.purse - soldPrice);
      winner.totalSpent = Math.round(winner.totalSpent + soldPrice);
      winner.overseasCount = getTeamStats(winner).overseasCount;
      winner.squadStrength = computeSquadStrength(winner);

      updateDisqualifications(room, { finalized: false });

      const sale = {
        playerName: player.name,
        role: player.role,
        isOverseas: player.isOverseas,
        teamCode: winner.code,
        teamName: winner.name,
        soldPrice,
        timestamp: Date.now()
      };
      room.soldHistory.unshift(sale);
      room.lastResult = {
        type: 'SOLD',
        playerName: player.name,
        role: player.role,
        teamCode: winner.code,
        teamName: winner.name,
        price: soldPrice,
        timestamp: Date.now()
      };

      emitSystemMessage(room, `${player.name} SOLD to ${winner.code} for ${formatLakhs(soldPrice)}!`);
      io.to(room.roomCode).emit('player_sold', {
        result: room.lastResult,
        state: serializeRoomState(room)
      });
    } else {
      room.unsoldPlayers.push({ ...player, soldPrice: 0, isGoat: false });
      room.lastResult = {
        type: 'UNSOLD',
        playerName: player.name,
        role: player.role,
        teamCode: null,
        teamName: null,
        price: 0,
        timestamp: Date.now()
      };

      emitSystemMessage(room, `${player.name} went UNSOLD.`);
      io.to(room.roomCode).emit('player_unsold', {
        result: room.lastResult,
        state: serializeRoomState(room)
      });
    }

    room.currentPlayer = null;
    room.currentBid = 0;
    room.highestBidderCode = null;
    room.highestBidderName = null;
    room.bidHistory = [];
    persistRoomAsync(room, isMongoConnected);

    if (allActiveTeamsDone(room)) {
      room.revealTimeout = setTimeout(() => finishAuction(room), STAMP_DELAY_MS);
      return;
    }

    room.revealTimeout = setTimeout(() => advanceToNextPlayer(room), STAMP_DELAY_MS);
  }

  function advanceToNextPlayer(room) {
    if (room.status === 'COMPLETED' || room.status === 'PAUSED' || room.status === 'ACCELERATED_READY') return;

    room.currentIndex += 1;
    if (room.currentIndex >= room.playerPool.length) {
      if (room.unsoldPlayers.length > 0 && !allActiveTeamsDone(room)) {
        clearRoomTimers(room);
        room.status = 'ACCELERATED_READY';
        room.currentPlayer = null;
        emitSystemMessage(
          room,
          `Round ${room.round} complete! ${room.unsoldPlayers.length} unsold player(s) ready for Accelerated Round.`
        );
        emitRoomState(room);
        persistRoomAsync(room, isMongoConnected);
        return;
      }
      finishAuction(room);
      return;
    }

    const nextPlayer = room.playerPool[room.currentIndex];
    room.currentPlayer = nextPlayer;
    room.currentBid = Math.round(nextPlayer.basePrice);
    room.highestBidderCode = null;
    room.highestBidderName = null;
    room.bidHistory = [];
    room.timer = TIMER_SECONDS;
    room.status = 'LIVE';
    room.lastResult = null;

    io.to(room.roomCode).emit('next_player', serializeRoomState(room));
    startCountdown(room);
    persistRoomAsync(room, isMongoConnected);
  }

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token = cookies[SESSION_COOKIE_NAME] || socket.handshake.auth?.token || null;
      if (token) {
        const session = await getSessionByToken(token, isMongoConnected);
        if (session) {
          socket.data.authUser = {
            id: session.userId,
            username: session.username,
            displayName: session.displayName
          };
        }
      }
    } catch {}
    next();
  });

  io.on('connection', (socket) => {
    socket.on('create_room', ({ name, clientId } = {}, ack) => {
      const displayName = String(name || '').trim().slice(0, 24);
      const playerId = String(clientId || socket.id).trim();
      if (!displayName) {
        return ack?.({ ok: false, error: 'Enter a valid display name' });
      }

      const roomCode = generateRoomCode();
      const room = createRoomObject({ roomCode, hostId: playerId, hostName: displayName });
      const participant = room.participants.get(playerId);
      participant.socketId = socket.id;

      socket.join(roomCode);
      socket.data.roomCode = roomCode;
      socket.data.clientId = playerId;

      emitSystemMessage(room, `${displayName} created room ${roomCode}.`);
      persistRoomAsync(room, isMongoConnected);

      const state = serializeRoomState(room);
      ack?.({ ok: true, roomCode, clientId: playerId, state });
      emitRoomState(room);
    });

    socket.on('join_room', ({ roomCode, name, clientId } = {}, ack) => {
      const code = String(roomCode || '').trim().toUpperCase();
      const displayName = String(name || '').trim().slice(0, 24);
      const playerId = String(clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) {
        return ack?.({ ok: false, error: 'Room not found' });
      }

      let participant = room.participants.get(playerId);
      if (!participant) {
        if (!displayName) {
          return ack?.({ ok: false, error: 'Enter a valid display name' });
        }
        if (room.status !== 'LOBBY') {
          return ack?.({ ok: false, error: 'Auction already in progress' });
        }
        if (room.participants.size >= 10) {
          return ack?.({ ok: false, error: 'Room is full (10/10 players)' });
        }
        participant = {
          id: playerId,
          socketId: socket.id,
          name: displayName,
          teamCode: null,
          connected: true
        };
        room.participants.set(playerId, participant);
        emitSystemMessage(room, `${displayName} joined the lobby.`);
      } else {
        participant.socketId = socket.id;
        participant.connected = true;
        if (displayName) participant.name = displayName;
        emitSystemMessage(room, `${participant.name} reconnected to their seat.`);
      }

      socket.join(code);
      socket.data.roomCode = code;
      socket.data.clientId = playerId;

      const state = serializeRoomState(room);
      ack?.({ ok: true, roomCode: code, clientId: playerId, state });
      emitRoomState(room);
      persistRoomAsync(room, isMongoConnected);
    });

    socket.on('select_team', ({ roomCode, teamCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const targetTeam = String(teamCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.status !== 'LOBBY') return ack?.({ ok: false, error: 'Teams are locked after start' });
      if (!TEAM_MAP[targetTeam]) return ack?.({ ok: false, error: 'Invalid IPL franchise' });

      const participant = room.participants.get(playerId);
      if (!participant) return ack?.({ ok: false, error: 'Join the room first' });

      const existingOwner = room.lockedTeams.get(targetTeam);
      if (existingOwner && existingOwner.ownerId !== playerId) {
        return ack?.({ ok: false, error: `Taken by ${existingOwner.ownerName}` });
      }

      if (participant.teamCode && participant.teamCode !== targetTeam) {
        room.lockedTeams.delete(participant.teamCode);
      }

      participant.teamCode = targetTeam;
      if (!existingOwner) {
        const teamState = buildTeamState(targetTeam, playerId, participant.name);
        room.lockedTeams.set(targetTeam, teamState);
        emitSystemMessage(room, `${participant.name} locked ${targetTeam} (${TEAM_MAP[targetTeam].goat.name} retained).`);
      }

      const state = serializeRoomState(room);
      ack?.({ ok: true, teamCode: targetTeam, state });
      emitRoomState(room);
      persistRoomAsync(room, isMongoConnected);
    });

    socket.on('kick_player', ({ roomCode, targetClientId, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const requesterId = String(clientId || socket.data.clientId || socket.id).trim();
      const targetId = String(targetClientId || '').trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== requesterId) return ack?.({ ok: false, error: 'Only the host can kick players' });
      if (!targetId || targetId === room.hostId) return ack?.({ ok: false, error: 'Cannot kick the host' });

      const target = room.participants.get(targetId);
      if (!target) return ack?.({ ok: false, error: 'Player not found in room' });

      if (target.teamCode && room.lockedTeams.has(target.teamCode)) {
        if (room.status === 'LOBBY') {
          room.lockedTeams.delete(target.teamCode);
        } else {
          const team = room.lockedTeams.get(target.teamCode);
          team.disqualified = true;
          team.disqualifiedReason = 'Disqualified: Removed by host';
        }
      }

      if (target.socketId && room.voicePeers.has(target.socketId)) {
        room.voicePeers.delete(target.socketId);
        io.to(code).emit('voice_peer_left', { socketId: target.socketId });
        io.to(code).emit('voice_peers', Array.from(room.voicePeers.values()));
      }

      const kickedSocketId = target.socketId;
      const kickedName = target.name;
      room.participants.delete(targetId);

      if (kickedSocketId) {
        const targetSocket = io.sockets.sockets.get(kickedSocketId);
        if (targetSocket) {
          targetSocket.emit('kicked', { reason: 'You were removed from the room by the host.' });
          targetSocket.leave(code);
          targetSocket.data.roomCode = null;
        }
      }

      emitSystemMessage(room, `${kickedName} was removed from the room by the host.`);
      emitRoomState(room);
      persistRoomAsync(room, isMongoConnected);
      ack?.({ ok: true });
    });

    socket.on('start_auction', async ({ roomCode, clientId, skipReveal } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only the host can start the auction' });
      if (room.status !== 'LOBBY') return ack?.({ ok: false, error: 'Auction already started' });
      if (room.lockedTeams.size < 2) {
        return ack?.({ ok: false, error: 'At least 2 players must lock teams to start' });
      }

      room.playerPool = await loadPlayerPool(isMongoConnected);
      room.currentIndex = -1;
      room.round = 1;
      room.status = 'REVEAL';
      room.lastResult = null;
      emitSystemMessage(room, `GOAT Reveal! ${room.playerPool.length} players shuffled randomly for auction.`);
      emitRoomState(room);
      persistRoomAsync(room, isMongoConnected);

      ack?.({ ok: true, poolSize: room.playerPool.length });

      if (skipReveal) {
        advanceToNextPlayer(room);
      } else {
        room.revealTimeout = setTimeout(() => {
          advanceToNextPlayer(room);
        }, REVEAL_MS);
      }
    });

    socket.on('start_accelerated_round', ({ roomCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can start accelerated round' });
      if (room.status !== 'ACCELERATED_READY') return ack?.({ ok: false, error: 'Accelerated round not available' });
      if (room.unsoldPlayers.length === 0) {
        finishAuction(room);
        return ack?.({ ok: true });
      }

      room.playerPool = fisherYatesShuffle(room.unsoldPlayers);
      room.unsoldPlayers = [];
      room.currentIndex = -1;
      room.round += 1;
      room.status = 'LIVE';
      emitSystemMessage(room, `Accelerated Round ${room.round} started with ${room.playerPool.length} unsold players!`);
      advanceToNextPlayer(room);
      ack?.({ ok: true });
    });

    socket.on('finalize_auction', ({ roomCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can finalize auction' });
      finishAuction(room);
      ack?.({ ok: true });
    });

    socket.on('place_bid', ({ roomCode, amount, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.status !== 'LIVE') return ack?.({ ok: false, error: 'Bidding is not active right now' });

      const participant = room.participants.get(playerId);
      const team = participant?.teamCode ? room.lockedTeams.get(participant.teamCode) : null;

      const check = validateBid({
        team,
        player: room.currentPlayer,
        bidAmount: amount,
        currentBid: room.currentBid,
        highestBidderCode: room.highestBidderCode
      });

      if (!check.valid) {
        return ack?.({ ok: false, error: check.reason });
      }

      const bidValue = Math.round(Number(amount));
      room.currentBid = bidValue;
      room.highestBidderCode = team.code;
      room.highestBidderName = team.name;
      room.timer = TIMER_SECONDS;
      room.bidHistory.unshift({
        id: `${Date.now()}-${team.code}-${bidValue}`,
        teamCode: team.code,
        teamName: team.name,
        ownerName: participant.name,
        amount: bidValue,
        timestamp: Date.now()
      });
      if (room.bidHistory.length > 5) {
        room.bidHistory = room.bidHistory.slice(0, 5);
      }

      const state = serializeRoomState(room);
      io.to(room.roomCode).emit('bid_updated', {
        bidAmount: bidValue,
        teamCode: team.code,
        teamName: team.name,
        ownerName: participant.name,
        timer: TIMER_SECONDS,
        state
      });

      ack?.({ ok: true, bidAmount: bidValue, timer: TIMER_SECONDS });
      persistRoomAsync(room, isMongoConnected);
    });

    socket.on('skip_timer', ({ roomCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can skip timer' });
      if (room.status !== 'LIVE' || !room.currentPlayer) {
        return ack?.({ ok: false, error: 'No active countdown to skip' });
      }

      room.timer = room.timer > 3 ? 3 : 1;
      io.to(room.roomCode).emit('timer_tick', { timer: room.timer });
      ack?.({ ok: true, timer: room.timer });
    });

    socket.on('pause_timer', ({ roomCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can pause' });
      if (room.status !== 'LIVE') return ack?.({ ok: false, error: 'Auction is not live' });

      clearRoomTimers(room);
      room.status = 'PAUSED';
      emitSystemMessage(room, 'Auction paused by host.');
      emitRoomState(room);
      ack?.({ ok: true });
    });

    socket.on('resume_timer', ({ roomCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can resume' });
      if (room.status !== 'PAUSED') return ack?.({ ok: false, error: 'Auction is not paused' });

      room.status = 'LIVE';
      emitSystemMessage(room, 'Auction resumed.');
      emitRoomState(room);
      if (room.currentPlayer) {
        startCountdown(room);
      } else {
        advanceToNextPlayer(room);
      }
      ack?.({ ok: true });
    });

    socket.on('skip_player', ({ roomCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);

      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can skip' });
      if (!room.currentPlayer) return ack?.({ ok: false, error: 'No active player to skip' });

      clearRoomTimers(room);
      const skipped = room.currentPlayer;
      room.unsoldPlayers.push({ ...skipped, soldPrice: 0, isGoat: false });
      room.lastResult = {
        type: 'UNSOLD',
        playerName: skipped.name,
        role: skipped.role,
        teamCode: null,
        teamName: null,
        price: 0,
        timestamp: Date.now()
      };
      emitSystemMessage(room, `${skipped.name} skipped by host (UNSOLD).`);
      room.currentPlayer = null;
      room.currentBid = 0;
      room.highestBidderCode = null;
      room.highestBidderName = null;
      room.bidHistory = [];
      room.status = 'LIVE';

      io.to(room.roomCode).emit('player_unsold', {
        result: room.lastResult,
        state: serializeRoomState(room)
      });

      room.revealTimeout = setTimeout(() => advanceToNextPlayer(room), STAMP_DELAY_MS);
      persistRoomAsync(room, isMongoConnected);
      ack?.({ ok: true });
    });

    socket.on('send_chat', ({ roomCode, text, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      if (!room) return ack?.({ ok: false, error: 'Room not found' });

      const clean = String(text || '').trim().slice(0, 260);
      if (!clean) return ack?.({ ok: false, error: 'Empty message' });

      const participant = room.participants.get(playerId);
      const msg = addChatEntry(room, {
        senderName: participant?.name || 'Guest',
        teamCode: participant?.teamCode || null,
        text: clean,
        type: 'chat'
      });

      io.to(room.roomCode).emit('chat_message', msg);
      ack?.({ ok: true, message: msg });
    });

    socket.on('send_reaction', ({ roomCode, reaction, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      if (!room) return ack?.({ ok: false, error: 'Room not found' });

      const allowed = ['🔥', '💀', '🔨', 'STEAL!', 'OVERPAY!'];
      if (!allowed.includes(reaction)) return ack?.({ ok: false, error: 'Invalid reaction' });

      const participant = room.participants.get(playerId);
      const msg = addChatEntry(room, {
        senderName: participant?.name || 'Guest',
        teamCode: participant?.teamCode || null,
        text: reaction,
        type: 'reaction'
      });

      io.to(room.roomCode).emit('chat_message', msg);
      io.to(room.roomCode).emit('reaction_burst', {
        id: msg.id,
        reaction,
        teamCode: participant?.teamCode || null,
        senderName: participant?.name || 'Guest'
      });
      ack?.({ ok: true });
    });

    socket.on('sync_state', ({ roomCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      if (!room) {
        return ack?.({ ok: false, error: 'Room not found or expired' });
      }

      const participant = room.participants.get(playerId);
      if (participant) {
        participant.socketId = socket.id;
        participant.connected = true;
      }

      socket.join(code);
      socket.data.roomCode = code;
      socket.data.clientId = playerId;

      const state = serializeRoomState(room);
      socket.emit('sync_state', state);
      ack?.({ ok: true, state });
    });

    socket.on('voice_join', ({ roomCode, clientId, muted = true, deafened = false } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      if (!room) return ack?.({ ok: false, error: 'Room not found' });

      const participant = room.participants.get(playerId);
      const peer = {
        socketId: socket.id,
        clientId: playerId,
        name: participant?.name || socket.data.authUser?.displayName || 'Guest',
        teamCode: participant?.teamCode || null,
        muted: Boolean(muted),
        deafened: Boolean(deafened)
      };

      const existingPeers = Array.from(room.voicePeers.values()).filter((p) => p.socketId !== socket.id);
      room.voicePeers.set(socket.id, peer);
      const peerList = Array.from(room.voicePeers.values());

      socket.to(code).emit('voice_peer_joined', peer);
      io.to(code).emit('voice_peers', peerList);
      io.to(code).emit('voice_state', { peers: peerList });
      ack?.({ ok: true, peers: existingPeers });
    });

    socket.on('voice_leave', ({ roomCode } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const room = getRoom(code);
      if (room && room.voicePeers.has(socket.id)) {
        room.voicePeers.delete(socket.id);
        const peerList = Array.from(room.voicePeers.values());
        socket.to(code).emit('voice_peer_left', { socketId: socket.id });
        io.to(code).emit('voice_peers', peerList);
        io.to(code).emit('voice_state', { peers: peerList });
      }
      ack?.({ ok: true });
    });

    socket.on('voice_mute_status', ({ roomCode, muted } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const room = getRoom(code);
      if (!room) return;
      const peer = room.voicePeers.get(socket.id);
      if (peer) {
        peer.muted = Boolean(muted);
        const peerList = Array.from(room.voicePeers.values());
        io.to(code).emit('voice_peers', peerList);
        io.to(code).emit('voice_state', { peers: peerList });
      }
    });

    socket.on('voice_state', ({ roomCode, muted, deafened } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const room = getRoom(code);
      if (!room) return;
      const peer = room.voicePeers.get(socket.id);
      if (peer) {
        if (typeof muted === 'boolean') peer.muted = muted;
        if (typeof deafened === 'boolean') peer.deafened = deafened;
        const peerList = Array.from(room.voicePeers.values());
        io.to(code).emit('voice_peers', peerList);
        io.to(code).emit('voice_state', { peers: peerList });
      }
    });

    socket.on('voice_offer', ({ roomCode, targetSocketId, offer } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !targetSocketId || !offer) return;
      const room = getRoom(code);
      if (!room || !room.voicePeers.has(socket.id) || !room.voicePeers.has(targetSocketId)) return;
      io.to(targetSocketId).emit('voice_offer', { fromSocketId: socket.id, roomCode: code, offer });
    });

    socket.on('voice_answer', ({ roomCode, targetSocketId, answer } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !targetSocketId || !answer) return;
      const room = getRoom(code);
      if (!room || !room.voicePeers.has(socket.id) || !room.voicePeers.has(targetSocketId)) return;
      io.to(targetSocketId).emit('voice_answer', { fromSocketId: socket.id, roomCode: code, answer });
    });

    socket.on('voice_ice_candidate', ({ roomCode, targetSocketId, candidate } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !targetSocketId || !candidate) return;
      const room = getRoom(code);
      if (!room || !room.voicePeers.has(socket.id) || !room.voicePeers.has(targetSocketId)) return;
      io.to(targetSocketId).emit('voice_ice_candidate', { fromSocketId: socket.id, roomCode: code, candidate });
    });

    socket.on('voice_audio', ({ roomCode, clientId, pcm, sampleRate } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !pcm) return;
      const room = getRoom(code);
      if (!room) return;
      const peer = room.voicePeers.get(socket.id);
      if (peer && peer.muted) return;
      socket.to(code).emit('voice_audio', {
        fromSocketId: socket.id,
        clientId: clientId || socket.data.clientId || null,
        pcm,
        sampleRate: Number(sampleRate) || 16000
      });
    });

    function clearMatchTimer(room) {
      if (room.matchTimerInterval) {
        clearInterval(room.matchTimerInterval);
        room.matchTimerInterval = null;
      }
    }

    function finalizeLiveMatch(room, match) {
      clearMatchTimer(room);
      if (room.tournament) {
        const s1 = match.innings1Summary;
        const s2 = match.innings2Summary;
        const statsByCode = {};
        if (s1) statsByCode[s1.teamCode] = s1;
        if (s2) statsByCode[s2.teamCode] = s2;
        recordTournamentResult(room.tournament, match.matchId, {
          winnerCode: match.winnerCode,
          loserCode: match.loserCode,
          summary: match.resultSummary,
          teamAStats: statsByCode[match.teamA.code],
          teamBStats: statsByCode[match.teamB.code]
        });
      }
      emitSystemMessage(room, `MATCH OVER: ${match.resultSummary}`);
      persistRoomAsync(room, isMongoConnected);
    }

    function emitMatchUpdate(room, ballEntry = null) {
      io.to(room.roomCode).emit('match_updated', {
        match: serializeMatch(room.activeMatch),
        tournament: room.tournament,
        lastBall: ballEntry
      });
    }

    function startBallTimer(room) {
      clearMatchTimer(room);
      const match = room.activeMatch;
      if (!match || match.phase !== 'BALL_PICK') return;
      match.ballTimer = 12;
      room.matchTimerInterval = setInterval(() => {
        if (!room.activeMatch || room.activeMatch.phase !== 'BALL_PICK') {
          clearMatchTimer(room);
          return;
        }
        room.activeMatch.ballTimer -= 1;
        io.to(room.roomCode).emit('match_timer_tick', { timer: Math.max(0, room.activeMatch.ballTimer) });
        if (room.activeMatch.ballTimer <= 0) {
          clearMatchTimer(room);
          const entry = finishCurrentDelivery(room.activeMatch);
          if (room.activeMatch.phase === 'COMPLETED') {
            finalizeLiveMatch(room, room.activeMatch);
          } else if (room.activeMatch.phase === 'BALL_PICK') {
            startBallTimer(room);
          }
          emitMatchUpdate(room, entry);
        }
      }, 1000);
    }

    socket.on('create_tournament', ({ roomCode, clientId, formatOvers = 5 } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can start tournament' });
      const teams = Array.from(room.lockedTeams.values());
      const qualified = teams.filter((t) => !t.disqualified);
      if (qualified.length < 2) {
        return ack?.({ ok: false, error: 'Need at least 2 qualified (11/11) teams to play tournament' });
      }
      room.tournament = createTournament(teams, formatOvers);
      room.activeMatch = null;
      emitSystemMessage(room, `Tournament bracket created (${formatOvers}-Over format, ${qualified.length} teams)!`);
      emitRoomState(room);
      ack?.({ ok: true, tournament: room.tournament });
    });

    socket.on('start_match', ({ roomCode, matchId, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      if (!room || !room.tournament) return ack?.({ ok: false, error: 'Tournament not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can launch matches' });
      const fixture = room.tournament.matches.find((m) => m.id === matchId);
      if (!fixture || fixture.status !== 'READY') return ack?.({ ok: false, error: 'Fixture is not ready' });
      const teamA = room.lockedTeams.get(fixture.teamACode);
      const teamB = room.lockedTeams.get(fixture.teamBCode);
      if (!teamA || !teamB) return ack?.({ ok: false, error: 'Teams missing' });

      clearMatchTimer(room);
      room.activeMatch = createMatchState({
        matchId: fixture.id,
        stage: fixture.stage,
        teamA,
        teamB,
        formatOvers: room.tournament.formatOvers
      });
      room.tournament.activeMatchId = fixture.id;
      fixture.status = 'LIVE';
      emitSystemMessage(room, `${fixture.stage}: ${teamA.code} vs ${teamB.code} is LIVE (${room.activeMatch.pitch})!`);
      emitRoomState(room);
      ack?.({ ok: true, match: serializeMatch(room.activeMatch) });
    });

    socket.on('match_toss_call', ({ roomCode, call, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase !== 'TOSS') return ack?.({ ok: false, error: 'Toss not active' });
      if (match.teamA.ownerId !== playerId && room.hostId !== playerId) {
        return ack?.({ ok: false, error: 'Waiting for calling captain' });
      }
      const toss = resolveMatchToss(match, call);
      emitSystemMessage(room, `Toss: ${match.teamA.code} called ${toss.call}, landed ${toss.coinResult} — ${toss.winnerCode} won the toss!`);
      emitMatchUpdate(room);
      ack?.({ ok: true, toss });
    });

    function startXITimer(room) {
      clearMatchTimer(room);
      const match = room.activeMatch;
      if (!match || match.phase !== 'XI_PICK') return;
      match.xiTimer = 30;
      room.matchTimerInterval = setInterval(() => {
        if (!room.activeMatch || room.activeMatch.phase !== 'XI_PICK') {
          clearMatchTimer(room);
          return;
        }
        room.activeMatch.xiTimer -= 1;
        io.to(room.roomCode).emit('match_xi_timer_tick', { timer: Math.max(0, room.activeMatch.xiTimer) });
        if (room.activeMatch.xiTimer <= 0) {
          clearMatchTimer(room);
          autoLockRemainingXIs(room.activeMatch);
          emitSystemMessage(room, 'Playing XIs locked! Openers heading to the crease.');
          emitMatchUpdate(room);
        }
      }, 1000);
    }

    socket.on('match_toss_decision', ({ roomCode, decision, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase !== 'TOSS_DECISION') return ack?.({ ok: false, error: 'Toss decision not active' });
      const winnerTeam = match.toss.winnerCode === match.teamA.code ? match.teamA : match.teamB;
      if (winnerTeam.ownerId !== playerId && room.hostId !== playerId) {
        return ack?.({ ok: false, error: 'Waiting for toss winner' });
      }
      applyTossDecision(match, decision);
      startXITimer(room);
      emitSystemMessage(room, `${match.toss.winnerCode} elected to ${match.toss.decision} first. Select your Playing XI!`);
      emitMatchUpdate(room);
      ack?.({ ok: true });
    });

    socket.on('match_select_xi', ({ roomCode, teamCode, xiIds, impactSubId, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase !== 'XI_PICK') return ack?.({ ok: false, error: 'XI selection not active' });

      const targetCode = String(teamCode || '').trim().toUpperCase() || (match.teamA.ownerId === playerId ? match.teamA.code : match.teamB.code);
      const team = match.teamA.code === targetCode ? match.teamA : match.teamB;
      if (team.ownerId !== playerId && room.hostId !== playerId) {
        return ack?.({ ok: false, error: 'Only that team captain can lock Playing XI' });
      }

      const result = applyPlayingXI(match, team.code, { xiIds, impactSubId });
      if (!result.ok) return ack?.({ ok: false, error: result.error });

      if (match.phase === 'OPENING_PICK') {
        clearMatchTimer(room);
        emitSystemMessage(room, 'Both Playing XIs locked! Select opening pair.');
      } else {
        emitSystemMessage(room, `${team.code} locked their Playing XI!`);
      }
      emitMatchUpdate(room);
      ack?.({ ok: true });
    });

    socket.on('match_auto_pick_xi', ({ roomCode, teamCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase !== 'XI_PICK') return ack?.({ ok: false, error: 'XI selection not active' });

      const targetCode = String(teamCode || '').trim().toUpperCase() || (match.teamA.ownerId === playerId ? match.teamA.code : match.teamB.code);
      const team = match.teamA.code === targetCode ? match.teamA : match.teamB;
      if (team.ownerId !== playerId && room.hostId !== playerId) {
        return ack?.({ ok: false, error: 'Only that team captain can lock Playing XI' });
      }

      const auto = autoPickBestXI(team.fullSquad || team.squad);
      const result = applyPlayingXI(match, team.code, auto);
      if (!result.ok) return ack?.({ ok: false, error: result.error });

      if (match.phase === 'OPENING_PICK') {
        clearMatchTimer(room);
        emitSystemMessage(room, 'Both Playing XIs locked! Select opening pair.');
      }
      emitMatchUpdate(room);
      ack?.({ ok: true, ...auto });
    });

    socket.on('match_use_impact_sub', ({ roomCode, outPlayerId, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase === 'COMPLETED' || match.phase === 'TOSS' || match.phase === 'XI_PICK') {
        return ack?.({ ok: false, error: 'Impact Sub not available right now' });
      }

      const team = match.teamA.ownerId === playerId ? match.teamA : match.teamB.ownerId === playerId ? match.teamB : null;
      if (!team) return ack?.({ ok: false, error: 'Only playing captains can use Impact Sub' });

      const result = applyImpactSub(match, team.code, outPlayerId);
      if (!result.ok) return ack?.({ ok: false, error: result.error });

      emitSystemMessage(room, `IMPACT SUB! ${team.code} brings in ${result.sub.inName} for ${result.sub.outName}!`);
      emitMatchUpdate(room);
      ack?.({ ok: true, sub: result.sub });
    });

    socket.on('match_select_openers', ({ roomCode, strikerId, nonStrikerId, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase !== 'OPENING_PICK') return ack?.({ ok: false, error: 'Not selecting openers' });
      const batTeam = match.battingCode === match.teamA.code ? match.teamA : match.teamB;
      if (batTeam.ownerId !== playerId && room.hostId !== playerId) {
        return ack?.({ ok: false, error: 'Waiting for batting captain' });
      }
      applyOpeningPair(match, strikerId, nonStrikerId);
      emitMatchUpdate(room);
      ack?.({ ok: true });
    });

    socket.on('match_select_bowler', ({ roomCode, bowlerId, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase !== 'BOWLER_PICK') return ack?.({ ok: false, error: 'Not selecting bowler' });
      const bowlTeam = match.bowlingCode === match.teamA.code ? match.teamA : match.teamB;
      if (bowlTeam.ownerId !== playerId && room.hostId !== playerId) {
        return ack?.({ ok: false, error: 'Waiting for bowling captain' });
      }
      applyBowlerPick(match, bowlerId);
      startBallTimer(room);
      emitMatchUpdate(room);
      ack?.({ ok: true });
    });

    socket.on('match_select_next_batter', ({ roomCode, batterId, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase !== 'NEXT_BATTER') return ack?.({ ok: false, error: 'Not selecting next batter' });
      const batTeam = match.battingCode === match.teamA.code ? match.teamA : match.teamB;
      if (batTeam.ownerId !== playerId && room.hostId !== playerId) {
        return ack?.({ ok: false, error: 'Waiting for batting captain' });
      }
      applyNextBatter(match, batterId);
      if (match.phase === 'BALL_PICK') startBallTimer(room);
      emitMatchUpdate(room);
      ack?.({ ok: true });
    });

    socket.on('match_set_field', ({ roomCode, fieldPreset, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match) return ack?.({ ok: false, error: 'Match not active' });
      const bowlTeam = match.bowlingCode === match.teamA.code ? match.teamA : match.teamB;
      if (bowlTeam.ownerId !== playerId && room.hostId !== playerId) {
        return ack?.({ ok: false, error: 'Only bowling captain can change field' });
      }
      const allowed = ['ATTACKING', 'BALANCED', 'DEATH_GUARD', 'OFF_TRAP', 'LEG_TRAP'];
      const cleanPreset = String(fieldPreset || 'BALANCED').toUpperCase();
      if (!allowed.includes(cleanPreset)) return ack?.({ ok: false, error: 'Invalid field preset' });
      match.fieldPreset = cleanPreset;
      emitMatchUpdate(room);
      ack?.({ ok: true, fieldPreset: cleanPreset });
    });

    socket.on('match_pick_ball', ({ roomCode, intent, shotStyle, footwork, batterShift, direction, shotAngle, timing, delivery, line, length, fieldPreset, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      const match = room?.activeMatch;
      if (!match || match.phase !== 'BALL_PICK') return ack?.({ ok: false, error: 'Ball not active' });

      const batTeam = match.battingCode === match.teamA.code ? match.teamA : match.teamB;
      const bowlTeam = match.bowlingCode === match.teamA.code ? match.teamA : match.teamB;

      if ((intent || shotStyle || footwork) && batTeam.ownerId === playerId) {
        match.pendingIntent = String(intent || 'ROTATE').toUpperCase();
        if (shotStyle) match.pendingShotStyle = String(shotStyle).toUpperCase();
        if (footwork) match.pendingFootwork = String(footwork).toUpperCase();
        if (batterShift !== undefined) match.pendingBatterShift = Number(batterShift) || 0;
        if (direction) match.pendingDirection = String(direction).toUpperCase();
        if (shotAngle !== undefined && shotAngle !== null) match.pendingShotAngle = Number(shotAngle);
        if (timing) match.pendingTiming = String(timing).toUpperCase();
      }
      if (delivery && bowlTeam.ownerId === playerId) {
        match.pendingDelivery = String(delivery).toUpperCase();
        if (line) match.pendingLine = String(line).toUpperCase();
        if (length) match.pendingLength = String(length).toUpperCase();
        if (fieldPreset) match.fieldPreset = String(fieldPreset).toUpperCase();
      }

      if (match.pendingIntent && match.pendingDelivery) {
        clearMatchTimer(room);
        const entry = finishCurrentDelivery(match);
        if (match.phase === 'COMPLETED') {
          finalizeLiveMatch(room, match);
        } else if (match.phase === 'BALL_PICK') {
          startBallTimer(room);
        }
        emitMatchUpdate(room, entry);
      } else {
        emitMatchUpdate(room);
      }
      ack?.({ ok: true });
    });

    socket.on('match_back_to_bracket', ({ roomCode, clientId } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const playerId = String(clientId || socket.data.clientId || socket.id).trim();
      const room = getRoom(code);
      if (!room) return ack?.({ ok: false, error: 'Room not found' });
      if (room.hostId !== playerId) return ack?.({ ok: false, error: 'Only host can return to bracket' });
      clearMatchTimer(room);
      room.activeMatch = null;
      emitRoomState(room);
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      const code = socket.data.roomCode;
      const playerId = socket.data.clientId;
      if (!code) return;
      const room = getRoom(code);
      if (!room) return;
      if (room.voicePeers.has(socket.id)) {
        room.voicePeers.delete(socket.id);
        socket.to(code).emit('voice_peer_left', { socketId: socket.id });
        io.to(code).emit('voice_peers', Array.from(room.voicePeers.values()));
      }
      if (!playerId) return;
      const participant = room.participants.get(playerId);
      if (participant && participant.socketId === socket.id) {
        participant.connected = false;
        emitRoomState(room);
      }
    });
  });
}
