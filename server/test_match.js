import assert from 'assert';
import { IPL_TEAMS } from './data/teams.js';
import {
  resolveBallOutcome,
  createMatchState,
  resolveMatchToss,
  applyTossDecision,
  autoLockRemainingXIs,
  applyOpeningPair,
  applyBowlerPick,
  finishCurrentDelivery,
  serializeMatch
} from './matchEngine.js';

function mkSquad(code) {
  return Array.from({ length: 11 }, (_, i) => ({
    id: `${code}-${i}`,
    name: `${code} Player ${i}`,
    role: i === 0 ? 'WK' : i < 5 ? 'BAT' : i < 8 ? 'BOWL' : 'ALL',
    country: 'India',
    isOverseas: false,
    rating: 85,
    stats: { strikeRate: 145, economy: 8.1 }
  }));
}

function run() {
  const tA = { code: IPL_TEAMS[0].code, name: IPL_TEAMS[0].name, ownerId: 'u1', ownerName: 'Rahul', squad: mkSquad('RCB') };
  const tB = { code: IPL_TEAMS[1].code, name: IPL_TEAMS[1].name, ownerId: 'u2', ownerName: 'Friend', squad: mkSquad('CSK') };

  const match = createMatchState({ matchId: 'm1', stage: 'Final', teamA: tA, teamB: tB, formatOvers: 2 });
  resolveMatchToss(match, 'HEADS');
  applyTossDecision(match, 'BAT');
  autoLockRemainingXIs(match);
  const batFirst = match.battingCode === 'RCB' ? tA : tB;
  const bowlFirst = match.bowlingCode === 'CSK' ? tB : tA;
  applyOpeningPair(match, batFirst.squad[0].id, batFirst.squad[1].id);
  applyBowlerPick(match, bowlFirst.squad[5].id);

  match.pendingDelivery = 'YORKER';
  match.pendingLine = 'WIDE_OFF';
  match.pendingLength = 'YORKER';
  const blind = serializeMatch(match);
  assert.strictEqual(blind.hasPendingDelivery, true);
  assert.strictEqual(blind.pendingLine, undefined, 'Bowler pitch line MUST be hidden before resolution');
  assert.strictEqual(blind.pendingLength, undefined, 'Bowler pitch length MUST be hidden before resolution');
  assert.strictEqual(blind.pendingDelivery, undefined, 'Bowler delivery MUST be hidden before resolution');
  console.log('PASS [BlindPick]: Bowler pitch spot & delivery are strictly hidden until resolution.');

  const batter = batFirst.squad[0];
  const bowler = bowlFirst.squad[5];
  const wide = resolveBallOutcome({
    batter, bowler, intent: 'DEFEND', direction: 'STRAIGHT', timing: 'GOOD',
    line: 'WIDE_OFF', length: 'FULL', delivery: 'OUTSWINGER', fieldPreset: 'BALANCED',
    extrasRoll: 0.1
  });
  assert.strictEqual(wide.extraType, 'WIDE');
  assert.strictEqual(wide.countsAsBall, false);
  assert.strictEqual(wide.runs, 1);

  const nb = resolveBallOutcome({
    batter, bowler, intent: 'ATTACK', direction: 'COVER', timing: 'GOOD',
    line: 'MIDDLE', length: 'YORKER', delivery: 'FAST_SEAM', fieldPreset: 'BALANCED',
    extrasRoll: 0.99
  });
  assert.strictEqual(nb.extraType, 'NO_BALL');
  assert.strictEqual(nb.countsAsBall, false);
  assert.strictEqual(nb.triggersFreeHit, true);

  const freeHitBall = resolveBallOutcome({
    batter, bowler, intent: 'POWER_HIT', direction: 'STRAIGHT', timing: 'LATE',
    line: 'MIDDLE', length: 'YORKER', delivery: 'FAST_SEAM', fieldPreset: 'ATTACKING',
    isFreeHit: true, randomRoll: 0.999, extrasRoll: 0.5
  });
  assert.strictEqual(freeHitBall.isWicket, false, 'Batter cannot be out on a Free Hit');
  console.log('PASS [Extras+FreeHit]: Wide, No-Ball, and Free Hit wicket protection verified.');

  const sampleGap = [];
  const sampleGuarded = [];
  for (let i = 0; i < 200; i += 1) {
    const r = i / 200;
    sampleGap.push(resolveBallOutcome({
      batter, bowler, intent: 'ATTACK', direction: 'FINE_LEG', timing: 'GOOD',
      line: 'OFF', length: 'GOOD_LENGTH', delivery: 'FAST_SEAM', fieldPreset: 'OFF_TRAP',
      randomRoll: r, extrasRoll: 0.5
    }));
    sampleGuarded.push(resolveBallOutcome({
      batter, bowler, intent: 'ATTACK', direction: 'COVER', timing: 'GOOD',
      line: 'OFF', length: 'GOOD_LENGTH', delivery: 'FAST_SEAM', fieldPreset: 'OFF_TRAP',
      randomRoll: r, extrasRoll: 0.5
    }));
  }
  const gapBoundaries = sampleGap.filter((x) => x.outcome === 4 || x.outcome === 6).length;
  const guardedBoundaries = sampleGuarded.filter((x) => x.outcome === 4 || x.outcome === 6).length;
  const gapWkts = sampleGap.filter((x) => x.isWicket).length;
  const guardedWkts = sampleGuarded.filter((x) => x.isWicket).length;
  assert.ok(gapBoundaries > guardedBoundaries, `Expected open gap (${gapBoundaries}) > guarded (${guardedBoundaries})`);
  assert.ok(guardedWkts > gapWkts, `Expected guarded wickets (${guardedWkts}) > open gap (${gapWkts})`);
  console.log(`PASS [GapVsField]: Open gap boundaries=${gapBoundaries} vs guarded=${guardedBoundaries}; wickets=${gapWkts} vs ${guardedWkts}.`);

  const bowled = resolveBallOutcome({
    batter, bowler, intent: 'POWER_HIT', direction: 'STRAIGHT', timing: 'LATE',
    line: 'MIDDLE', length: 'YORKER', delivery: 'FAST_SEAM', fieldPreset: 'BALANCED',
    randomRoll: 0.99, extrasRoll: 0.5
  });
  assert.strictEqual(bowled.isWicket, true);
  assert.strictEqual(bowled.dismissalType, 'BOWLED');

  const perfectHits = Array.from({ length: 200 }, (_, i) =>
    resolveBallOutcome({
      batter, bowler, intent: 'ATTACK', direction: 'STRAIGHT', timing: 'PERFECT',
      line: 'OFF', length: 'GOOD_LENGTH', delivery: 'FAST_SEAM', fieldPreset: 'BALANCED',
      randomRoll: i / 200, extrasRoll: 0.5
    })
  ).filter((x) => x.outcome === 4 || x.outcome === 6).length;
  const lateHits = Array.from({ length: 200 }, (_, i) =>
    resolveBallOutcome({
      batter, bowler, intent: 'ATTACK', direction: 'STRAIGHT', timing: 'LATE',
      line: 'OFF', length: 'GOOD_LENGTH', delivery: 'FAST_SEAM', fieldPreset: 'BALANCED',
      randomRoll: i / 200, extrasRoll: 0.5
    })
  ).filter((x) => x.outcome === 4 || x.outcome === 6).length;
  assert.ok(perfectHits > lateHits, 'PERFECT timing must yield far more boundaries than LATE');
  console.log(`PASS [Timing+Wickets]: PERFECT=${perfectHits} boundaries vs LATE=${lateHits}; BOWLED dismissal verified.`);

  const m2 = createMatchState({ matchId: 'tie', stage: 'Final', teamA: tA, teamB: tB, formatOvers: 2 });
  resolveMatchToss(m2, 'HEADS');
  applyTossDecision(m2, 'BAT');
  autoLockRemainingXIs(m2);
  const bf = m2.battingCode === 'RCB' ? tA : tB;
  const bw = m2.bowlingCode === 'CSK' ? tB : tA;
  applyOpeningPair(m2, bf.squad[0].id, bf.squad[1].id);
  applyBowlerPick(m2, bw.squad[5].id);
  for (let i = 0; i < 6; i += 1) {
    m2.pendingIntent = 'ROTATE';
    m2.pendingDelivery = 'FAST_SEAM';
    finishCurrentDelivery(m2, { randomRoll: 0.4, extrasRoll: 0.5 });
  }
  applyBowlerPick(m2, bw.squad[6].id);
  for (let i = 0; i < 6; i += 1) {
    m2.pendingIntent = 'ROTATE';
    m2.pendingDelivery = 'FAST_SEAM';
    finishCurrentDelivery(m2, { randomRoll: 0.4, extrasRoll: 0.5 });
  }
  assert.strictEqual(m2.inningsNumber, 2);
  applyOpeningPair(m2, bw.squad[0].id, bw.squad[1].id);
  applyBowlerPick(m2, bf.squad[5].id);
  m2.runs = m2.innings1Summary.runs;
  m2.overs = 1;
  m2.balls = 5;
  m2.pendingIntent = 'DEFEND';
  m2.pendingDelivery = 'FAST_SEAM';
  finishCurrentDelivery(m2, { randomRoll: 0.05, extrasRoll: 0.5 });
  assert.strictEqual(m2.isSuperOver, true, 'Tied match must trigger Super Over');
  console.log('PASS [SuperOver]: Full 2-over innings transition and Super Over tie trigger verified.');
  console.log('ALL INTERACTIVE MATCH ENGINE TESTS PASSED!');
}

run();
