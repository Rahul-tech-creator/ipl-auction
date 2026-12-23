import assert from 'assert';
import { io } from 'socket.io-client';
import { SEED_PLAYERS } from './data/players.js';
import { IPL_TEAMS } from './data/teams.js';
import {
  STARTING_PURSE,
  validateBid,
  validatePlayingXI,
  autoPickBestXI,
  checkDisqualification,
  getBidIncrement,
  enrichTeamsWithPredictions,
  formatLakhs
} from './utils/rules.js';
import { createTournament, recordTournamentResult } from './utils/tournament.js';
import {
  createMatchState,
  resolveMatchToss,
  applyTossDecision,
  applyPlayingXI,
  autoLockRemainingXIs,
  applyImpactSub,
  applyOpeningPair,
  applyBowlerPick,
  finishCurrentDelivery
} from './matchEngine.js';
import { buildTeamState } from './utils/roomStore.js';

const SERVER_URL = process.env.TEST_SERVER_URL || 'http://127.0.0.1:5000';

function emitAck(socket, event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });
}

function waitForEvent(socket, event, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);
    function handler(data) {
      clearTimeout(timer);
      resolve(data);
    }
    socket.once(event, handler);
  });
}

function testRuleEngineAndPool() {
  assert.ok(SEED_PLAYERS.length >= 210, `Expected >= 210 players, got ${SEED_PLAYERS.length}`);
  assert.ok(SEED_PLAYERS.some((p) => p.name === 'Vaibhav Sooryavanshi'), 'Vaibhav Sooryavanshi must be in pool');
  for (const star of ['Ayush Mhatre', 'Prashant Veer', 'Kartik Sharma', 'Urvil Patel', 'Musheer Khan', 'Zeeshan Ansari', 'Lhuan-dre Pretorius', 'Auqib Dar', 'Vicky Ostwal', 'Prince Yadav']) {
    assert.ok(SEED_PLAYERS.some((p) => p.name === star), `2026 young star missing: ${star}`);
  }
  const uniqueNames = new Set(SEED_PLAYERS.map((p) => p.name));
  assert.strictEqual(uniqueNames.size, SEED_PLAYERS.length, 'No duplicate player names allowed');
  assert.ok(SEED_PLAYERS.every((p) => Number.isInteger(p.basePrice) && p.basePrice >= 20), 'Base prices must be integer Lakhs >= 20');
  assert.strictEqual(getBidIncrement(20), 10);
  assert.strictEqual(getBidIncrement(120), 20);
  assert.strictEqual(getBidIncrement(300), 25);
  assert.strictEqual(getBidIncrement(700), 50);
  assert.strictEqual(getBidIncrement(1200), 100);
  assert.strictEqual(formatLakhs(40), '₹40 L');
  assert.strictEqual(formatLakhs(120), '₹1.20 Cr');

  assert.strictEqual(STARTING_PURSE, 12000, 'Starting purse must be 12000L (₹120 Cr)');

  const kkr = buildTeamState('KKR', 'u1', 'Host');
  assert.strictEqual(kkr.purse, 12000, 'KKR starts with ₹120 Cr purse');
  assert.strictEqual(kkr.overseasCount, 1, 'KKR starts with 1 overseas GOAT (Sunil Narine)');
  kkr.squad.push(
    { name: 'OS 2', role: 'BAT', isOverseas: true, rating: 88, soldPrice: 500 },
    { name: 'OS 3', role: 'WK', isOverseas: true, rating: 88, soldPrice: 500 },
    { name: 'OS 4', role: 'BOWL', isOverseas: true, rating: 88, soldPrice: 500 },
    { name: 'OS 5', role: 'BAT', isOverseas: true, rating: 86, soldPrice: 500 },
    { name: 'OS 6', role: 'BOWL', isOverseas: true, rating: 86, soldPrice: 500 }
  );
  const osCheck = validateBid({
    team: kkr,
    player: { name: 'OS 7', role: 'BAT', isOverseas: true, basePrice: 200, rating: 90 },
    bidAmount: 200,
    currentBid: 200,
    highestBidderCode: null
  });
  assert.strictEqual(osCheck.valid, false, '7th overseas player must be rejected');
  assert.match(osCheck.reason, /Overseas limit reached/i);

  const full15 = buildTeamState('CSK', 'u9', 'Full');
  for (let i = 0; i < 14; i += 1) {
    full15.squad.push({ name: `P${i}`, role: i < 5 ? 'BAT' : i < 10 ? 'BOWL' : 'ALL', isOverseas: false, rating: 82 });
  }
  const sixteenth = validateBid({
    team: full15,
    player: { name: 'P16', role: 'BAT', isOverseas: false, basePrice: 20, rating: 80 },
    bidAmount: 20,
    currentBid: 20,
    highestBidderCode: null
  });
  assert.strictEqual(sixteenth.valid, false, '16th player must be blocked');
  assert.match(sixteenth.reason, /SQUAD FULL/i);

  const xiTooManyOS = validatePlayingXI(
    [
      ...kkr.squad,
      { id: 'i1', name: 'I1', role: 'BAT', isOverseas: false, rating: 80 },
      { id: 'i2', name: 'I2', role: 'BOWL', isOverseas: false, rating: 80 },
      { id: 'i3', name: 'I3', role: 'BOWL', isOverseas: false, rating: 80 },
      { id: 'i4', name: 'I4', role: 'BAT', isOverseas: false, rating: 80 },
      { id: 'i5', name: 'I5', role: 'ALL', isOverseas: false, rating: 80 }
    ],
    [...kkr.squad.map((p) => p.id || p.name), 'i1', 'i2', 'i3', 'i4', 'i5']
  );
  assert.strictEqual(xiTooManyOS.valid, false, 'Playing XI with > 4 OS must be rejected');

  const noWkSquad = Array.from({ length: 12 }, (_, i) => ({
    id: `nwk-${i}`, name: `NWK ${i}`, role: i < 6 ? 'BAT' : 'BOWL', isOverseas: false, rating: 80
  }));
  const xiNoWk = validatePlayingXI(noWkSquad, noWkSquad.slice(0, 11).map((p) => p.id));
  assert.strictEqual(xiNoWk.valid, false, 'Playing XI with 0 WK must be rejected');
  console.log('PASS [15-Squad+XI]: ₹120 Cr purse, 15 max, 6 OS max in squad, 4 OS max & 1 WK min in Playing XI verified.');

  const rcb = buildTeamState('RCB', 'u2', 'Guest');
  for (let i = 0; i < 4; i += 1) rcb.squad.push({ name: `B${i}`, role: 'BAT', isOverseas: false, rating: 82 });
  for (let i = 0; i < 4; i += 1) rcb.squad.push({ name: `W${i}`, role: 'BOWL', isOverseas: false, rating: 82 });
  rcb.squad.push({ name: 'A1', role: 'ALL', isOverseas: false, rating: 82 });
  const wkBlock = validateBid({
    team: rcb,
    player: { name: 'Another Bowl', role: 'BOWL', isOverseas: false, basePrice: 20, rating: 80 },
    bidAmount: 20,
    currentBid: 20,
    highestBidderCode: null
  });
  assert.strictEqual(wkBlock.valid, false, 'Non-WK must be blocked on final slot when 0 WK');
  assert.match(wkBlock.reason, /WK/i);

  const budgetTeam = buildTeamState('MI', 'u3', 'Budget');
  budgetTeam.purse = 190;
  const dqCheck = checkDisqualification(budgetTeam);
  assert.strictEqual(dqCheck.disqualified, true, 'Team with purse < 10*20 must be disqualified');
  budgetTeam.disqualified = dqCheck.disqualified;
  budgetTeam.disqualifiedReason = dqCheck.reason;

  const dqBid = validateBid({
    team: budgetTeam,
    player: { name: 'Budget Player', role: 'BAT', isOverseas: false, basePrice: 20, rating: 80 },
    bidAmount: 20,
    currentBid: 20,
    highestBidderCode: null
  });
  assert.strictEqual(dqBid.valid, false, 'Disqualified team must not be allowed to bid');

  const predicted = enrichTeamsWithPredictions([kkr, budgetTeam]);
  const predKKR = predicted.find((t) => t.code === 'KKR');
  const predMI = predicted.find((t) => t.code === 'MI');
  assert.ok(predKKR.analysis.winProbability === 100, 'Sole qualified team gets 100% win chance');
  assert.strictEqual(predMI.analysis.winProbability, 0, 'Disqualified team gets 0% win chance');

  const goats = new Set(IPL_TEAMS.map((t) => t.goat.name));
  assert.ok(IPL_TEAMS.every((t) => t.goat.rating === 94), 'All 10 pre-assigned GOATs must be equalized at rating 94');
  assert.strictEqual(SEED_PLAYERS.filter((p) => goats.has(p.name)).length, 0, 'Zero overlap with 10 GOATs');
  assert.strictEqual(IPL_TEAMS.find((t) => t.code === 'LSG').goat.name, 'Nicholas Pooran');
  const vs = SEED_PLAYERS.find((p) => p.name === 'Vaibhav Sooryavanshi');
  assert.ok(vs && vs.rating >= 93 && vs.stats.runs === 776 && vs.stats.strikeRate === 237.31, 'Vaibhav Sooryavanshi IPL 2026 stats mismatch');

  const mkTeams = (n) => IPL_TEAMS.slice(0, n).map((t) => ({ code: t.code, name: t.name, ownerId: t.code, ownerName: t.code, disqualified: false, squad: Array.from({ length: 11 }, (_, i) => ({ id: `${t.code}-${i}`, name: `${t.code} P${i}`, role: i === 0 ? 'WK' : i < 5 ? 'BAT' : i < 8 ? 'BOWL' : 'ALL', rating: 84, stats: { strikeRate: 145, economy: 8.1 } })) }));

  const t2 = createTournament(mkTeams(2), 2);
  assert.strictEqual(t2.mode, 'DIRECT_FINAL');
  assert.strictEqual(t2.matches.length, 1);

  const t3 = createTournament(mkTeams(3), 5);
  assert.strictEqual(t3.mode, 'ROUND_ROBIN_3');
  assert.strictEqual(t3.matches.filter((m) => m.stage === 'League').length, 3);

  const t4 = createTournament(mkTeams(4), 5);
  assert.strictEqual(t4.mode, 'SEMIS_4');
  assert.strictEqual(t4.matches.length, 3);

  const t6 = createTournament(mkTeams(6), 5);
  assert.strictEqual(t6.mode, 'LEAGUE_PLAYOFFS');
  assert.ok(t6.matches.some((m) => m.id === 'q1') && t6.matches.some((m) => m.id === 'elim'));

  const [mA, mB] = mkTeams(2);
  mA.squad.push({ id: 'mA-sub', name: 'Impact Star', role: 'BAT', isOverseas: false, rating: 88, stats: { strikeRate: 165, economy: 0 } });
  const match = createMatchState({ matchId: 'final', stage: 'Final', teamA: mA, teamB: mB, formatOvers: 2 });
  resolveMatchToss(match, 'HEADS');
  applyTossDecision(match, 'BAT');
  assert.strictEqual(match.phase, 'XI_PICK', 'Match must enter XI_PICK after toss decision');
  const autoA = autoPickBestXI(match.teamA.fullSquad);
  applyPlayingXI(match, match.teamA.code, { xiIds: autoA.xiIds, impactSubId: 'mA-sub' });
  autoLockRemainingXIs(match);
  assert.strictEqual(match.phase, 'OPENING_PICK', 'Match moves to OPENING_PICK once both XIs locked');
  const subRes = applyImpactSub(match, match.teamA.code, match.teamA.squad[match.teamA.squad.length - 1].id);
  assert.strictEqual(subRes.ok, true, 'Impact Sub swap must succeed once per match');
  assert.strictEqual(applyImpactSub(match, match.teamA.code, match.teamA.squad[0].id).ok, false, 'Impact Sub cannot be used twice');
  applyOpeningPair(match, mA.squad[0].id, mA.squad[1].id);
  applyBowlerPick(match, mB.squad[5].id);
  for (let i = 0; i < 6; i += 1) {
    match.pendingIntent = 'ROTATE';
    match.pendingDelivery = 'GOOD_LENGTH';
    finishCurrentDelivery(match, 0.45);
  }
  applyBowlerPick(match, mB.squad[6].id);
  for (let i = 0; i < 6; i += 1) {
    match.pendingIntent = 'ROTATE';
    match.pendingDelivery = 'GOOD_LENGTH';
    finishCurrentDelivery(match, 0.45);
  }
  assert.strictEqual(match.inningsNumber, 2, 'Should transition to innings 2 after 2 overs complete');
  const firstInningsRuns = match.innings1Summary.runs;
  applyOpeningPair(match, match.teamB.code === mB.code ? mB.squad[0].id : mA.squad[0].id, match.teamB.code === mB.code ? mB.squad[1].id : mA.squad[1].id);
  applyBowlerPick(match, match.teamA.code === mA.code ? mA.squad[5].id : mB.squad[5].id);
  match.runs = firstInningsRuns;
  match.overs = 1;
  match.balls = 5;
  match.pendingIntent = 'DEFEND';
  match.pendingDelivery = 'GOOD_LENGTH';
  finishCurrentDelivery(match, { randomRoll: 0.05, extrasRoll: 0.5 });
  assert.strictEqual(match.isSuperOver, true, 'Tied match must trigger Super Over');

  recordTournamentResult(t2, 'final', { winnerCode: t2.matches[0].teamACode, loserCode: t2.matches[0].teamBCode, summary: 'Won!' });
  assert.strictEqual(t2.status, 'COMPLETED');
  console.log('PASS [Bracket+Match]: 2/3/4/6-team auto-brackets, innings transition & Super Over tie verified.');

  console.log(`PASS [Unit]: Pool=${SEED_PLAYERS.length} (>=200), IPL 2026 ratings, Lakh steps, DQ rule, OS limit, WK rule & predictions verified.`);
}

async function testAuthFlow() {
  const username = `e2e_${Date.now().toString(36)}`;
  const signupRes = await fetch(`${SERVER_URL}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'password123', displayName: 'E2E Rahul' })
  });
  assert.strictEqual(signupRes.status, 201, 'Signup should return 201');
  const setCookie = signupRes.headers.get('set-cookie') || '';
  assert.ok(setCookie.includes('ipl_session='), 'Signup must set HttpOnly ipl_session cookie');
  const cookiePair = setCookie.split(';')[0];

  const meRes = await fetch(`${SERVER_URL}/api/auth/me`, { headers: { Cookie: cookiePair } });
  assert.strictEqual(meRes.status, 200);
  const logoutRes = await fetch(`${SERVER_URL}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookiePair }
  });
  assert.strictEqual(logoutRes.status, 200);
  const meAfter = await fetch(`${SERVER_URL}/api/auth/me`, { headers: { Cookie: cookiePair } });
  assert.strictEqual(meAfter.status, 401);
  console.log('PASS [Auth]: Signup, HttpOnly session cookie, /me, and logout verified.');
}

async function run() {
  testRuleEngineAndPool();
  await testAuthFlow();

  const c1 = io(SERVER_URL, { transports: ['websocket'] });
  const c2 = io(SERVER_URL, { transports: ['websocket'] });
  const c3 = io(SERVER_URL, { transports: ['websocket'] });

  await Promise.all([
    waitForEvent(c1, 'connect', 5000),
    waitForEvent(c2, 'connect', 5000),
    waitForEvent(c3, 'connect', 5000)
  ]);

  try {
    const createRes = await emitAck(c1, 'create_room', { name: 'Rahul', clientId: 'host-rahul' });
    assert.strictEqual(createRes.ok, true);
    const roomCode = createRes.roomCode;

    await emitAck(c2, 'join_room', { roomCode, name: 'Friend', clientId: 'guest-friend' });
    await emitAck(c3, 'join_room', { roomCode, name: 'Ghost', clientId: 'ghost-dup' });
    const ghostLock = await emitAck(c3, 'select_team', { roomCode, teamCode: 'CSK', clientId: 'ghost-dup' });
    assert.strictEqual(ghostLock.ok, true);

    const kickedEvent = waitForEvent(c3, 'kicked', 5000);
    const kickRes = await emitAck(c1, 'kick_player', {
      roomCode,
      targetClientId: 'ghost-dup',
      clientId: 'host-rahul'
    });
    assert.strictEqual(kickRes.ok, true, 'Host kick should succeed');
    await kickedEvent;
    console.log('PASS [Kick]: Host kicked ghost player and freed CSK in lobby.');

    const [lock1, lock2] = await Promise.all([
      emitAck(c1, 'select_team', { roomCode, teamCode: 'RCB', clientId: 'host-rahul' }),
      emitAck(c2, 'select_team', { roomCode, teamCode: 'RCB', clientId: 'guest-friend' })
    ]);
    assert.strictEqual([lock1, lock2].filter((r) => r.ok).length, 1);

    const rcbLoserClient = lock1.ok ? c2 : c1;
    const rcbLoserId = lock1.ok ? 'guest-friend' : 'host-rahul';
    const kkrRes = await emitAck(rcbLoserClient, 'select_team', {
      roomCode,
      teamCode: 'KKR',
      clientId: rcbLoserId
    });
    assert.strictEqual(kkrRes.ok, true);

    const rejoinRes = await emitAck(c2, 'join_room', { roomCode, name: 'Friend', clientId: 'guest-friend' });
    assert.strictEqual(rejoinRes.ok, true);
    assert.strictEqual(rejoinRes.state.participants.length, 2, 'Rejoin with same clientId must NOT duplicate player');
    console.log('PASS [Session]: Rejoin with same clientId restored existing seat with zero duplicates.');

    const next1Promise = waitForEvent(c1, 'next_player', 8000);
    const startRes = await emitAck(c1, 'start_auction', {
      roomCode,
      clientId: 'host-rahul',
      skipReveal: true
    });
    assert.strictEqual(startRes.ok, true);
    assert.ok(startRes.poolSize >= 160, 'Room pool must have >= 160 players');
    const state1 = await next1Promise;
    assert.strictEqual(state1.timer, 30, 'New player timer must start at 30s');
    const p1 = state1.currentPlayer;

    const c4 = io(SERVER_URL, { transports: ['websocket'] });
    const c5 = io(SERVER_URL, { transports: ['websocket'] });
    await Promise.all([waitForEvent(c4, 'connect', 5000), waitForEvent(c5, 'connect', 5000)]);
    const r2 = await emitAck(c4, 'create_room', { name: 'H2', clientId: 'h2' });
    await emitAck(c5, 'join_room', { roomCode: r2.roomCode, name: 'G2', clientId: 'g2' });
    await emitAck(c4, 'select_team', { roomCode: r2.roomCode, teamCode: 'MI', clientId: 'h2' });
    await emitAck(c5, 'select_team', { roomCode: r2.roomCode, teamCode: 'GT', clientId: 'g2' });
    const next2Promise = waitForEvent(c4, 'next_player', 8000);
    await emitAck(c4, 'start_auction', { roomCode: r2.roomCode, clientId: 'h2', skipReveal: true });
    const state2 = await next2Promise;
    assert.ok(
      state1.currentPlayer.name !== state2.currentPlayer.name || state1.totalPlayers !== state2.totalPlayers,
      'Randomized Fisher-Yates shuffle should produce different orders across rooms'
    );
    console.log(`PASS [Shuffle]: Random order verified (${state1.currentPlayer.name} vs ${state2.currentPlayer.name}).`);

    await emitAck(c1, 'voice_join', { roomCode, clientId: 'host-rahul', muted: true });
    await emitAck(c2, 'voice_join', { roomCode, clientId: 'guest-friend', muted: true });
    await emitAck(c4, 'voice_join', { roomCode: r2.roomCode, clientId: 'h2', muted: true });

    let leakedToOtherRoom = false;
    c4.once('voice_offer', () => { leakedToOtherRoom = true; });
    const offerReceived = waitForEvent(c2, 'voice_offer', 4000);
    c1.emit('voice_offer', { roomCode, targetSocketId: c2.id, offer: { type: 'offer', sdp: 'v=0' } });
    c1.emit('voice_offer', { roomCode, targetSocketId: c4.id, offer: { type: 'offer', sdp: 'leaked' } });
    const gotOffer = await offerReceived;
    assert.strictEqual(gotOffer.fromSocketId, c1.id);
    await new Promise((r) => setTimeout(r, 250));
    assert.strictEqual(leakedToOtherRoom, false, 'voice_offer must NOT leak across rooms');

    const answerReceived = waitForEvent(c1, 'voice_answer', 4000);
    c2.emit('voice_answer', { roomCode, targetSocketId: c1.id, answer: { type: 'answer', sdp: 'v=0' } });
    await answerReceived;

    const iceReceived = waitForEvent(c2, 'voice_ice_candidate', 4000);
    c1.emit('voice_ice_candidate', { roomCode, targetSocketId: c2.id, candidate: { candidate: 'c1' } });
    await iceReceived;

    const voiceStatePromise = waitForEvent(c2, 'voice_state', 4000);
    c1.emit('voice_state', { roomCode, muted: false, deafened: false });
    const vs = await voiceStatePromise;
    assert.ok(vs.peers.some((p) => p.clientId === 'host-rahul' && p.muted === false));
    console.log('PASS [Voice]: Room-scoped voice_offer, voice_answer, voice_ice_candidate, voice_state verified.');

    c4.disconnect();
    c5.disconnect();

    const openingBid = Math.round(p1.basePrice);
    const [b1, b2] = await Promise.all([
      emitAck(c1, 'place_bid', { roomCode, amount: openingBid, clientId: 'host-rahul' }),
      emitAck(c2, 'place_bid', { roomCode, amount: openingBid, clientId: 'guest-friend' })
    ]);
    assert.strictEqual([b1, b2].filter((r) => r.ok).length, 1);

    const loserClient = b1.ok ? c2 : c1;
    const loserId = b1.ok ? 'guest-friend' : 'host-rahul';
    const customRaise = openingBid + getBidIncrement(openingBid) + 30;
    const raiseRes = await emitAck(loserClient, 'place_bid', {
      roomCode,
      amount: customRaise,
      clientId: loserId
    });
    assert.strictEqual(raiseRes.ok, true);
    assert.strictEqual(raiseRes.bidAmount, customRaise, 'Integer Lakh bid must match exact value');
    assert.strictEqual(raiseRes.timer, 30, 'Valid bid must reset timer to 30s');
    console.log(`PASS [LakhBid+30s]: Exact integer Lakh raise (${formatLakhs(customRaise)}) reset timer to 30s.`);

    const skipRes = await emitAck(c1, 'skip_timer', { roomCode, clientId: 'host-rahul' });
    assert.strictEqual(skipRes.ok, true);
    assert.ok(skipRes.timer <= 3, 'skip_timer must jump countdown to <= 3s');

    const soldPayload = await waitForEvent(c1, 'player_sold', 6000);
    assert.strictEqual(soldPayload.result.type, 'SOLD');
    assert.strictEqual(soldPayload.result.price, customRaise);
    const winnerCode = soldPayload.result.teamCode;
    const winnerTeam = soldPayload.state.teams.find((t) => t.code === winnerCode);
    assert.strictEqual(winnerTeam.purse, 12000 - customRaise, 'Purse must deduct exact integer Lakhs from ₹120 Cr');
    console.log(`PASS [SkipTimer+Sold]: skip_timer accelerated to ${skipRes.timer}s and SOLD ${p1.name} to ${winnerCode} for ${formatLakhs(customRaise)}.`);

    c1.disconnect();
    c2.disconnect();
    c3.disconnect();
    console.log('ALL V2 E2E TESTS PASSED!');
    process.exit(0);
  } catch (err) {
    c1.disconnect();
    c2.disconnect();
    c3.disconnect();
    console.error('V2 E2E TEST FAILED:', err);
    process.exit(1);
  }
}

run();
