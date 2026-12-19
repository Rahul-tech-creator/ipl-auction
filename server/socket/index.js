import {
  generateRoomCode,
  createRoomObject,
  getRoom,
  clearRoomTimers,
  buildTeamState,
  loadPlayerPool,
  allTeamsFull,
  addChatEntry,
  serializeRoomState,
  persistRoomAsync
} from '../utils/roomStore.js';
import { TEAM_MAP } from '../data/teams.js';
import { roundCr, validateBid, computeSquadStrength, getTeamStats } from '../utils/rules.js';
import { parseCookies, SESSION_COOKIE_NAME, getSessionByToken } from '../utils/auth.js';

const TIMER_SECONDS = 30;
const REVEAL_MS = 3500;
const STAMP_DELAY_MS = 1800;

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
    room.status = 'COMPLETED';
    room.currentPlayer = null;
    room.currentBid = 0;
    room.highestBidderCode = null;
    room.highestBidderName = null;
    room.timer = 0;
    room.completedAt = new Date();
    emitSystemMessage(room, 'Auction complete! Final squads and ratings are now live.');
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
      const soldPrice = roundCr(room.currentBid);
      const purchased = {
        ...player,
        soldPrice,
        isGoat: false
      };
      winner.squad.push(purchased);
      winner.purse = roundCr(winner.purse - soldPrice);
      winner.totalSpent = roundCr(winner.totalSpent + soldPrice);
      winner.overseasCount = getTeamStats(winner).overseasCount;
      winner.squadStrength = computeSquadStrength(winner);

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

      emitSystemMessage(room, `${player.name} SOLD to ${winner.code} for ₹${soldPrice} Cr!`);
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
    persistRoomAsync(room, isMongoConnected);

    if (allTeamsFull(room)) {
      room.revealTimeout = setTimeout(() => finishAuction(room), STAMP_DELAY_MS);
      return;
    }

    room.revealTimeout = setTimeout(() => advanceToNextPlayer(room), STAMP_DELAY_MS);
  }

  function advanceToNextPlayer(room) {
    if (room.status === 'COMPLETED' || room.status === 'PAUSED') return;

    room.currentIndex += 1;
    if (room.currentIndex >= room.playerPool.length) {
      finishAuction(room);
      return;
    }

    const nextPlayer = room.playerPool[room.currentIndex];
    room.currentPlayer = nextPlayer;
    room.currentBid = roundCr(nextPlayer.basePrice);
    room.highestBidderCode = null;
    room.highestBidderName = null;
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
      room.status = 'REVEAL';
      room.lastResult = null;
      emitSystemMessage(room, 'GOAT Reveal! Reviewing pre-assigned franchise icons...');
      emitRoomState(room);
      persistRoomAsync(room, isMongoConnected);

      ack?.({ ok: true });

      if (skipReveal) {
        advanceToNextPlayer(room);
      } else {
        room.revealTimeout = setTimeout(() => {
          advanceToNextPlayer(room);
        }, REVEAL_MS);
      }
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

      const bidValue = roundCr(Number(amount));
      room.currentBid = bidValue;
      room.highestBidderCode = team.code;
      room.highestBidderName = team.name;
      room.timer = TIMER_SECONDS;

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

    socket.on('voice_join', ({ roomCode, clientId, muted = false } = {}, ack) => {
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
        muted: Boolean(muted)
      };

      const existingPeers = Array.from(room.voicePeers.values()).filter((p) => p.socketId !== socket.id);
      room.voicePeers.set(socket.id, peer);

      socket.to(code).emit('voice_peer_joined', peer);
      io.to(code).emit('voice_peers', Array.from(room.voicePeers.values()));
      ack?.({ ok: true, peers: existingPeers });
    });

    socket.on('voice_leave', ({ roomCode } = {}, ack) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const room = getRoom(code);
      if (room && room.voicePeers.has(socket.id)) {
        room.voicePeers.delete(socket.id);
        socket.to(code).emit('voice_peer_left', { socketId: socket.id });
        io.to(code).emit('voice_peers', Array.from(room.voicePeers.values()));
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
        io.to(code).emit('voice_peers', Array.from(room.voicePeers.values()));
      }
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

    socket.on('voice_offer', ({ targetSocketId, offer }) => {
      if (!targetSocketId || !offer) return;
      io.to(targetSocketId).emit('voice_offer', { fromSocketId: socket.id, offer });
    });

    socket.on('voice_answer', ({ targetSocketId, answer }) => {
      if (!targetSocketId || !answer) return;
      io.to(targetSocketId).emit('voice_answer', { fromSocketId: socket.id, answer });
    });

    socket.on('voice_ice_candidate', ({ targetSocketId, candidate }) => {
      if (!targetSocketId || !candidate) return;
      io.to(targetSocketId).emit('voice_ice_candidate', { fromSocketId: socket.id, candidate });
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
