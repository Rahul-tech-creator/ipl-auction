import assert from 'assert';
import { io } from 'socket.io-client';
import { validateBid, computeSquadStrength } from './utils/rules.js';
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

function testRuleEngineUnit() {
  const kkr = buildTeamState('KKR', 'u1', 'Host');
  assert.strictEqual(kkr.overseasCount, 1, 'KKR starts with 1 overseas GOAT (Sunil Narine)');
  kkr.squad.push(
    { name: 'OS 2', role: 'BAT', isOverseas: true, rating: 88, soldPrice: 5 },
    { name: 'OS 3', role: 'WK', isOverseas: true, rating: 88, soldPrice: 5 },
    { name: 'OS 4', role: 'BOWL', isOverseas: true, rating: 88, soldPrice: 5 }
  );
  const fifthOverseas = { name: 'OS 5', role: 'BAT', isOverseas: true, basePrice: 2.0, rating: 90 };
  const osCheck = validateBid({
    team: kkr,
    player: fifthOverseas,
    bidAmount: 2.0,
    currentBid: 2.0,
    highestBidderCode: null
  });
  assert.strictEqual(osCheck.valid, false, '5th overseas player must be rejected');
  assert.match(osCheck.reason, /Overseas limit reached/i);

  const rcb = buildTeamState('RCB', 'u2', 'Guest');
  for (let i = 0; i < 4; i += 1) rcb.squad.push({ name: `B${i}`, role: 'BAT', isOverseas: false, rating: 82 });
  for (let i = 0; i < 4; i += 1) rcb.squad.push({ name: `W${i}`, role: 'BOWL', isOverseas: false, rating: 82 });
  rcb.squad.push({ name: 'A1', role: 'ALL', isOverseas: false, rating: 82 });
  assert.strictEqual(rcb.squad.length, 10, '1 slot left with 0 WK');
  const wkBlock = validateBid({
    team: rcb,
    player: { name: 'Another Bowl', role: 'BOWL', isOverseas: false, basePrice: 0.5, rating: 80 },
    bidAmount: 0.5,
    currentBid: 0.5,
    highestBidderCode: null
  });
  assert.strictEqual(wkBlock.valid, false, 'Non-WK must be blocked on final slot when 0 WK');
  assert.match(wkBlock.reason, /WK/i);

  const budgetTeam = buildTeamState('MI', 'u3', 'Budget');
  budgetTeam.purse = 5.0;
  const budgetBlock = validateBid({
    team: budgetTeam,
    player: { name: 'Expensive', role: 'BAT', isOverseas: false, basePrice: 1.0, rating: 90 },
    bidAmount: 1.0,
    currentBid: 1.0,
    highestBidderCode: null
  });
  assert.strictEqual(budgetBlock.valid, false, 'Budget guard must reserve 0.5 Cr per remaining slot');
  assert.match(budgetBlock.reason, /Insufficient purse/i);

  assert.ok(computeSquadStrength(kkr) > 0, 'Squad strength must compute positive rating');
  console.log('PASS [Unit]: Overseas limit (4/4 incl. GOAT), mandatory WK, and budget guard verified.');
}

async function testAuthFlow() {
  const username = `e2e_${Date.now().toString(36)}`;
  const signupRes = await fetch(`${SERVER_URL}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'password123', displayName: 'E2E User' })
  });
  assert.strictEqual(signupRes.status, 201, 'Signup should return 201');
  const setCookie = signupRes.headers.get('set-cookie') || '';
  assert.ok(setCookie.includes('ipl_session='), 'Signup must set HttpOnly ipl_session cookie');
  const cookiePair = setCookie.split(';')[0];

  const meRes = await fetch(`${SERVER_URL}/api/auth/me`, {
    headers: { Cookie: cookiePair }
  });
  assert.strictEqual(meRes.status, 200, '/api/auth/me should authenticate via session cookie');
  const meData = await meRes.json();
  assert.strictEqual(meData.user.username, username);

  const logoutRes = await fetch(`${SERVER_URL}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookiePair }
  });
  assert.strictEqual(logoutRes.status, 200, 'Logout should succeed');

  const meAfterLogout = await fetch(`${SERVER_URL}/api/auth/me`, {
    headers: { Cookie: cookiePair }
  });
  assert.strictEqual(meAfterLogout.status, 401, 'Session must be invalidated after logout');

  const loginRes = await fetch(`${SERVER_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'password123' })
  });
  assert.strictEqual(loginRes.status, 200, 'Login should succeed with valid password');
  console.log('PASS [Auth]: Signup, HttpOnly session cookie, /me, logout, and login verified.');
}

async function run() {
  testRuleEngineUnit();
  await testAuthFlow();

  const c1 = io(SERVER_URL, { transports: ['websocket'] });
  const c2 = io(SERVER_URL, { transports: ['websocket'] });

  await Promise.all([
    waitForEvent(c1, 'connect', 5000),
    waitForEvent(c2, 'connect', 5000)
  ]);

  try {
    const createRes = await emitAck(c1, 'create_room', { name: 'Alice', clientId: 'test-alice' });
    assert.strictEqual(createRes.ok, true, 'Room creation failed');
    const roomCode = createRes.roomCode;

    const joinRes = await emitAck(c2, 'join_room', { roomCode, name: 'Bob', clientId: 'test-bob' });
    assert.strictEqual(joinRes.ok, true, 'Room join failed');

    const [lock1, lock2] = await Promise.all([
      emitAck(c1, 'select_team', { roomCode, teamCode: 'RCB', clientId: 'test-alice' }),
      emitAck(c2, 'select_team', { roomCode, teamCode: 'RCB', clientId: 'test-bob' })
    ]);
    const lockSuccesses = [lock1, lock2].filter((r) => r.ok).length;
    const lockFailures = [lock1, lock2].filter((r) => !r.ok).length;
    assert.strictEqual(lockSuccesses, 1, 'Exactly one client should lock RCB');
    assert.strictEqual(lockFailures, 1, 'Second client should be rejected from locking RCB');
    console.log('PASS [1]: Simultaneous team lock race -> only 1 client locked RCB.');

    const rcbLoserClient = lock1.ok ? c2 : c1;
    const rcbLoserId = lock1.ok ? 'test-bob' : 'test-alice';
    const kkrRes = await emitAck(rcbLoserClient, 'select_team', { roomCode, teamCode: 'KKR', clientId: rcbLoserId });
    assert.strictEqual(kkrRes.ok, true, 'Losing client should lock KKR');

    const aliceTeamCode = lock1.ok ? 'RCB' : 'KKR';
    const bobTeamCode = lock1.ok ? 'KKR' : 'RCB';

    const nextPlayerPromise = waitForEvent(c1, 'next_player', 8000);
    const startRes = await emitAck(c1, 'start_auction', { roomCode, clientId: 'test-alice', skipReveal: true });
    assert.strictEqual(startRes.ok, true, `Host should start auction: ${startRes.error || ''}`);
    const liveState = await nextPlayerPromise;
    assert.strictEqual(liveState.status, 'LIVE');
    const activePlayer = liveState.currentPlayer;
    assert.ok(activePlayer, 'Active player must exist');

    const openingBid = activePlayer.basePrice;
    const [bid1, bid2] = await Promise.all([
      emitAck(c1, 'place_bid', { roomCode, amount: openingBid, clientId: 'test-alice' }),
      emitAck(c2, 'place_bid', { roomCode, amount: openingBid, clientId: 'test-bob' })
    ]);
    const bidSuccesses = [bid1, bid2].filter((r) => r.ok).length;
    const bidFailures = [bid1, bid2].filter((r) => !r.ok).length;
    assert.strictEqual(bidSuccesses, 1, 'Exactly one simultaneous equal bid should succeed');
    assert.strictEqual(bidFailures, 1, 'Duplicate simultaneous bid must be rejected');
    console.log(`PASS [2]: Simultaneous equal bid (${openingBid} Cr) -> 1 accepted, 1 rejected.`);

    const winnerClient = bid1.ok ? c1 : c2;
    const winnerId = bid1.ok ? 'test-alice' : 'test-bob';
    const selfBidRes = await emitAck(winnerClient, 'place_bid', {
      roomCode,
      amount: openingBid + 1.0,
      clientId: winnerId
    });
    assert.strictEqual(selfBidRes.ok, false, 'Current highest bidder must not outbid themselves');
    console.log('PASS [2b]: Anti-self-bid verified.');

    const loserClient = bid1.ok ? c2 : c1;
    const loserId = bid1.ok ? 'test-bob' : 'test-alice';
    const loserTeamCode = bid1.ok ? bobTeamCode : aliceTeamCode;

    const tickBefore = await waitForEvent(c1, 'timer_tick', 3000);
    assert.ok(tickBefore.timer < 30, 'Timer must count down below 30');

    const raiseAmount = Math.round((openingBid + 0.5) * 100) / 100;
    const raiseRes = await emitAck(loserClient, 'place_bid', {
      roomCode,
      amount: raiseAmount,
      clientId: loserId
    });
    assert.strictEqual(raiseRes.ok, true, 'Counter-bid should succeed');
    assert.strictEqual(raiseRes.timer, 30, 'Valid new bid must reset timer to 30');
    console.log(`PASS [3]: Server timer reset to 30 on valid bid (was ${tickBefore.timer}s).`);

    c2.disconnect();
    await new Promise((r) => setTimeout(r, 400));
    const c2Reconnect = io(SERVER_URL, { transports: ['websocket'] });
    await waitForEvent(c2Reconnect, 'connect', 5000);
    const syncRes = await emitAck(c2Reconnect, 'sync_state', { roomCode, clientId: loserId });
    assert.strictEqual(syncRes.ok, true, 'sync_state must succeed');
    assert.strictEqual(syncRes.state.currentPlayer.name, activePlayer.name, 'Synced player mismatch');
    assert.strictEqual(syncRes.state.currentBid, raiseAmount, 'Synced bid mismatch');
    assert.strictEqual(syncRes.state.highestBidderCode, loserTeamCode, 'Synced leader mismatch');
    assert.ok(syncRes.state.timer > 0 && syncRes.state.timer <= 30, 'Synced timer must be valid');
    console.log(`PASS [4]: Reconnect sync_state restored exact live state (bid ₹${raiseAmount} Cr, leader ${loserTeamCode}, timer ${syncRes.state.timer}s).`);

    const soldPayload = await waitForEvent(c1, 'player_sold', 36000);
    assert.strictEqual(soldPayload.result.type, 'SOLD');
    assert.strictEqual(soldPayload.result.teamCode, loserTeamCode);
    assert.strictEqual(soldPayload.result.price, raiseAmount);
    const winningTeam = soldPayload.state.teams.find((t) => t.code === loserTeamCode);
    assert.strictEqual(winningTeam.purse, Math.round((100 - raiseAmount) * 100) / 100, 'Purse deduction mismatch');
    assert.ok(winningTeam.squad.some((p) => p.name === activePlayer.name), 'Player must be added to squad');
    console.log(`PASS [5]: SOLD transition at timer=0 deducted purse to ₹${winningTeam.purse} Cr and added ${activePlayer.name} to ${loserTeamCode}.`);

    c1.disconnect();
    c2Reconnect.disconnect();
    console.log('ALL E2E TESTS PASSED!');
    process.exit(0);
  } catch (err) {
    c1.disconnect();
    c2.disconnect();
    console.error('E2E TEST FAILED:', err);
    process.exit(1);
  }
}

run();
