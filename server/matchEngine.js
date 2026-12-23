import crypto from 'crypto';
import { validatePlayingXI, autoPickBestXI } from './utils/rules.js';

export const PITCHES = ['Batting Paradise', 'Pace Bounce', 'Spin Track'];
export const BAT_INTENTS = ['DEFEND', 'ROTATE', 'ATTACK', 'POWER_HIT'];
export const SHOT_STYLES = ['PUSH', 'STROKE', 'LOFT'];
export const FOOTWORK_TYPES = ['FRONT', 'BACK', 'SPECIAL', 'LEAVE'];
export const SHOT_DIRECTIONS = [
  'STRAIGHT',
  'LONG_OFF',
  'COVER',
  'POINT',
  'BEHIND',
  'FINE_LEG',
  'SQUARE_LEG',
  'MID_WICKET'
];
export const TIMING_GRADES = ['EARLY', 'GOOD', 'PERFECT', 'LATE'];
export const PITCH_LINES = ['WIDE_OFF', 'OFF', 'MIDDLE', 'LEG', 'WIDE_LEG'];
export const PITCH_LENGTHS = ['YORKER', 'FULL', 'GOOD_LENGTH', 'SHORT'];
export const BOWL_DELIVERIES = ['FAST_SEAM', 'OUTSWINGER', 'INSWINGER', 'SLOWER', 'SPIN'];
export const FIELD_PRESETS = {
  ATTACKING: {
    label: 'Attacking',
    guarded: ['BEHIND', 'POINT', 'COVER'],
    deepCount: 0,
    wicketBonus: 7,
    boundaryPenalty: 6
  },
  BALANCED: {
    label: 'Balanced',
    guarded: ['COVER', 'SQUARE_LEG', 'MID_WICKET'],
    deepCount: 2,
    wicketBonus: 1,
    boundaryPenalty: 0
  },
  DEATH_GUARD: {
    label: 'Death Guard',
    guarded: ['STRAIGHT', 'LONG_OFF', 'MID_WICKET', 'SQUARE_LEG'],
    deepCount: 5,
    wicketBonus: -2,
    boundaryPenalty: -10
  },
  OFF_TRAP: {
    label: 'Off-Side Trap',
    guarded: ['LONG_OFF', 'COVER', 'POINT', 'BEHIND'],
    deepCount: 3,
    wicketBonus: 3,
    boundaryPenalty: -4
  },
  LEG_TRAP: {
    label: 'Leg-Side Trap',
    guarded: ['MID_WICKET', 'SQUARE_LEG', 'FINE_LEG'],
    deepCount: 3,
    wicketBonus: 3,
    boundaryPenalty: -4
  }
};

export const DIRECTION_ANGLES = {
  STRAIGHT: 90,
  LONG_OFF: 48,
  COVER: 12,
  POINT: -28,
  BEHIND: -90,
  FINE_LEG: -142,
  SQUARE_LEG: 175,
  MID_WICKET: 132
};

export const DIRECTION_LABELS = {
  STRAIGHT: 'straight down the ground',
  LONG_OFF: 'long-off',
  COVER: 'extra cover',
  POINT: 'backward point',
  BEHIND: 'third man / scoop',
  FINE_LEG: 'fine leg',
  SQUARE_LEG: 'deep square leg',
  MID_WICKET: 'cow corner / mid-wicket'
};

const MATCHUP_BASE = {
  DEFEND: [50, 32, 10, 2, 0, 6],
  ROTATE: [20, 46, 20, 6, 1, 7],
  ATTACK: [12, 16, 14, 28, 16, 14],
  POWER_HIT: [10, 8, 6, 20, 30, 26]
};

export function angleToDirection(angleDeg) {
  const norm = ((Number(angleDeg) % 360) + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return 'COVER';
  if (norm < 67.5) return 'LONG_OFF';
  if (norm < 112.5) return 'STRAIGHT';
  if (norm < 157.5) return 'MID_WICKET';
  if (norm < 202.5) return 'SQUARE_LEG';
  if (norm < 247.5) return 'FINE_LEG';
  if (norm < 292.5) return 'BEHIND';
  return 'POINT';
}

export function resolveBallOutcome({
  batter,
  bowler,
  intent = 'ROTATE',
  shotStyle = null,
  footwork = 'FRONT',
  batterShift = 0,
  direction = 'STRAIGHT',
  shotAngle = null,
  timing = 'GOOD',
  line = 'OFF',
  length = 'GOOD_LENGTH',
  delivery = 'FAST_SEAM',
  fieldPreset = 'BALANCED',
  pitch = 'Batting Paradise',
  isFreeHit = false,
  batterBallsFaced = 0,
  isDeathOvers = false,
  randomRoll = null,
  extrasRoll = null
}) {
  const safeStyle = SHOT_STYLES.includes(shotStyle) ? shotStyle : null;
  const safeFootwork = FOOTWORK_TYPES.includes(footwork) ? footwork : 'FRONT';
  const safeShift = Math.max(-1, Math.min(1, Number(batterShift) || 0));
  const derivedIntent = safeFootwork === 'LEAVE'
    ? 'DEFEND'
    : safeFootwork === 'SPECIAL'
      ? 'POWER_HIT'
      : safeStyle === 'PUSH'
        ? 'ROTATE'
        : safeStyle === 'LOFT'
          ? 'POWER_HIT'
          : safeStyle === 'STROKE'
            ? 'ATTACK'
            : intent;
  const safeIntent = BAT_INTENTS.includes(derivedIntent) ? derivedIntent : 'ROTATE';
  const safeDir = shotAngle !== null && Number.isFinite(Number(shotAngle))
    ? angleToDirection(shotAngle)
    : SHOT_DIRECTIONS.includes(direction)
      ? direction
      : 'STRAIGHT';
  const finalAngle = shotAngle !== null && Number.isFinite(Number(shotAngle))
    ? ((Number(shotAngle) % 360) + 360) % 360
    : DIRECTION_ANGLES[safeDir];
  const safeTiming = TIMING_GRADES.includes(timing) ? timing : 'GOOD';
  const safeLine = PITCH_LINES.includes(line) ? line : 'OFF';
  const safeLength = PITCH_LENGTHS.includes(length) ? length : 'GOOD_LENGTH';
  const safeDelivery = BOWL_DELIVERIES.includes(delivery) ? delivery : 'FAST_SEAM';
  const presetKey = FIELD_PRESETS[fieldPreset] ? fieldPreset : 'BALANCED';
  const preset = FIELD_PRESETS[presetKey];

  const batterName = batter?.name || 'Batter';
  const bowlerName = bowler?.name || 'Bowler';
  const eRoll = extrasRoll !== null ? extrasRoll : Math.random();

  if (!isFreeHit && (safeLine === 'WIDE_OFF' || safeLine === 'WIDE_LEG')) {
    const wideChance = safeFootwork === 'LEAVE' || safeIntent === 'DEFEND' || safeIntent === 'ROTATE' ? 0.62 : 0.3;
    if (eRoll < wideChance) {
      return {
        outcome: 'WD',
        runs: 1,
        isExtra: true,
        extraType: 'WIDE',
        isWicket: false,
        dismissalType: null,
        countsAsBall: false,
        direction: safeDir,
        angle: finalAngle,
        distance: 0.45,
        intent: safeIntent,
        shotStyle: safeStyle,
        footwork: safeFootwork,
        batterShift: safeShift,
        timing: safeTiming,
        line: safeLine,
        length: safeLength,
        delivery: safeDelivery,
        fieldPreset: presetKey,
        commentary: `${bowlerName} sprays it ${safeLine === 'WIDE_OFF' ? 'wide outside off' : 'down leg'} — WIDE (+1 run)!`
      };
    }
  }

  if (!isFreeHit && safeLength === 'YORKER' && eRoll > 0.945) {
    return {
      outcome: 'NB',
      runs: 1,
      isExtra: true,
      extraType: 'NO_BALL',
      isWicket: false,
      dismissalType: null,
      countsAsBall: false,
      triggersFreeHit: true,
      direction: safeDir,
      angle: finalAngle,
      distance: 0.3,
      intent: safeIntent,
      shotStyle: safeStyle,
      footwork: safeFootwork,
      batterShift: safeShift,
      timing: safeTiming,
      line: safeLine,
      length: safeLength,
      delivery: safeDelivery,
      fieldPreset: presetKey,
      commentary: `NO BALL! ${bowlerName} oversteps the crease! +1 run & FREE HIT next ball!`
    };
  }

  if (safeFootwork === 'LEAVE') {
    const safeLeave = safeLine === 'WIDE_OFF' || safeLine === 'WIDE_LEG' || safeLine === 'OFF';
    const bowledChance = safeLeave ? 0 : 0.35;
    if (!isFreeHit && (randomRoll !== null ? randomRoll : Math.random()) < bowledChance) {
      return {
        outcome: 'W',
        runs: 0,
        isExtra: false,
        extraType: null,
        isWicket: true,
        dismissalType: safeLength === 'FULL' ? 'LBW' : 'BOWLED',
        countsAsBall: true,
        direction: safeDir,
        angle: finalAngle,
        distance: 0.08,
        intent: safeIntent,
        shotStyle: safeStyle,
        footwork: safeFootwork,
        batterShift: safeShift,
        timing: safeTiming,
        line: safeLine,
        length: safeLength,
        delivery: safeDelivery,
        fieldPreset: presetKey,
        commentary: `${safeLength === 'FULL' ? 'LBW' : 'BOWLED'}!! ${batterName} shoulders arms and pays the price off ${bowlerName}!`
      };
    }
    return {
      outcome: 0,
      runs: 0,
      isExtra: false,
      extraType: null,
      isWicket: false,
      dismissalType: null,
      countsAsBall: true,
      direction: safeDir,
      angle: finalAngle,
      distance: 0.14,
      intent: safeIntent,
      shotStyle: safeStyle,
      footwork: safeFootwork,
      batterShift: safeShift,
      timing: safeTiming,
      line: safeLine,
      length: safeLength,
      delivery: safeDelivery,
      fieldPreset: presetKey,
      commentary: `${batterName} leaves it alone cleanly outside the stumps. Dot ball.`
    };
  }

  const w = [...MATCHUP_BASE[safeIntent]];

  const batSkill = ((batter?.rating || 82) - 80) * 0.5;
  const bowlSkill = ((bowler?.rating || 80) - 80) * 0.5;
  const netSkill = batSkill - bowlSkill;
  w[3] = Math.max(1, w[3] + netSkill * 1.1);
  w[4] = Math.max(0, w[4] + netSkill * 0.9);
  w[5] = Math.max(1, w[5] - netSkill * 0.9);

  if (batterBallsFaced >= 6) {
    w[3] += 4;
    w[4] += 3;
    w[5] = Math.max(1, w[5] - 3);
  }

  if (safeTiming === 'PERFECT') {
    w[0] = Math.max(2, w[0] - 8);
    w[3] += 14;
    w[4] += 14;
    w[5] = Math.max(1, w[5] - 10);
  } else if (safeTiming === 'GOOD') {
    w[3] += 3;
    w[4] += 2;
  } else if (safeTiming === 'EARLY' || safeTiming === 'LATE') {
    w[3] = Math.max(1, w[3] - 8);
    w[4] = Math.max(0, w[4] - 9);
    w[5] += 12;
  }

  const isGuarded = preset.guarded.includes(safeDir);
  if (isGuarded) {
    w[3] = Math.max(1, w[3] - 11 + preset.boundaryPenalty * 0.4);
    w[4] = Math.max(0, w[4] - 8);
    w[5] += 9 + Math.max(0, preset.wicketBonus * 0.5);
    w[1] += 4;
  } else {
    w[3] += 10;
    w[4] += 7;
    w[5] = Math.max(1, w[5] - 5);
  }

  if (pitch === 'Batting Paradise') {
    w[3] += 8;
    w[4] += 6;
    w[5] = Math.max(1, w[5] - 4);
  } else if (pitch === 'Pace Bounce' && (safeLength === 'SHORT' || safeDelivery === 'FAST_SEAM' || safeDelivery === 'OUTSWINGER')) {
    w[5] += 6;
    w[0] += 4;
  } else if (pitch === 'Spin Track' && (safeDelivery === 'SPIN' || safeDelivery === 'SLOWER')) {
    w[5] += 7;
    w[0] += 4;
  }

  if (safeLength === 'YORKER' && safeIntent === 'POWER_HIT') w[5] += 8;
  if (safeLength === 'SHORT' && safeFootwork === 'BACK') {
    w[3] += 7;
    w[4] += 5;
    w[5] = Math.max(1, w[5] - 5);
  } else if (safeLength === 'SHORT' && safeFootwork === 'FRONT') {
    w[5] += 8;
    w[3] = Math.max(1, w[3] - 4);
  }
  if ((safeLength === 'FULL' || safeLength === 'YORKER') && safeFootwork === 'FRONT') {
    w[3] += 6;
    w[5] = Math.max(1, w[5] - 4);
  } else if (safeLength === 'YORKER' && safeFootwork === 'BACK') {
    w[5] += 9;
  }
  if (safeShift > 0.3 && (safeLine === 'LEG' || safeLine === 'WIDE_LEG')) {
    w[3] += 6;
    w[4] += 4;
  } else if (safeShift < -0.3 && (safeLine === 'OFF' || safeLine === 'WIDE_OFF')) {
    w[3] += 6;
    w[4] += 4;
  }
  if (safeLength === 'SHORT' && safeDir === 'BEHIND') w[4] += 5;
  if (isDeathOvers) {
    w[4] += 4;
    w[5] += 3;
  }

  if (isFreeHit) {
    w[5] = 0;
  }

  const outcomes = [0, 1, 2, 4, 6, 'W'];
  const total = w.reduce((s, val) => s + Math.max(0, val), 0);
  const roll = randomRoll !== null ? randomRoll * total : Math.random() * total;

  let acc = 0;
  let result = 0;
  for (let i = 0; i < outcomes.length; i += 1) {
    acc += Math.max(0, w[i]);
    if (roll <= acc) {
      result = outcomes[i];
      break;
    }
  }

  let dismissalType = null;
  if (result === 'W') {
    if (safeLength === 'YORKER' && safeLine === 'MIDDLE') dismissalType = 'BOWLED';
    else if (safeLength === 'FULL' && safeLine === 'MIDDLE') dismissalType = 'LBW';
    else if (safeDelivery === 'SPIN' && (safeIntent === 'ATTACK' || safeIntent === 'POWER_HIT')) dismissalType = 'STUMPED';
    else if (safeDir === 'BEHIND' || safeDelivery === 'OUTSWINGER') dismissalType = 'CAUGHT BEHIND';
    else dismissalType = 'CAUGHT';
  }

  const dirLabel = DIRECTION_LABELS[safeDir];
  let commentary = '';
  let distance = 0.2;
  if (result === 'W') {
    distance = dismissalType === 'BOWLED' || dismissalType === 'LBW' || dismissalType === 'STUMPED' ? 0.08 : 0.72;
    if (dismissalType === 'BOWLED') {
      commentary = `BOWLED!! ${bowlerName} shatters the stumps! ${batterName} departs!`;
    } else if (dismissalType === 'LBW') {
      commentary = `LBW!! Trapped plumb in front by ${bowlerName}! ${batterName} has to walk!`;
    } else if (dismissalType === 'STUMPED') {
      commentary = `STUMPED! Beaten in the flight off ${bowlerName} — sharp work behind the stumps!`;
    } else if (dismissalType === 'CAUGHT BEHIND') {
      commentary = `EDGED & GONE! Thin edge off ${bowlerName} carried safely to the keeper!`;
    } else {
      commentary = `CAUGHT at ${dirLabel}! ${batterName} mistimes the ${safeIntent.toLowerCase()} (${safeTiming}) straight to the fielder!`;
    }
  } else if (result === 6) {
    distance = 1.12;
    commentary = `SIX!! ${batterName} (${safeTiming} timing!) launches ${bowlerName} over ${dirLabel} into the stands!`;
  } else if (result === 4) {
    distance = 0.96;
    commentary = isGuarded
      ? `FOUR! ${batterName} splits the ${preset.label} field through ${dirLabel}!`
      : `FOUR!! Open gap at ${dirLabel} — ${batterName} crunches it cleanly to the rope!`;
  } else if (result === 2) {
    distance = 0.62;
    commentary = `${batterName} pushes ${bowlerName} into the gap at ${dirLabel} for a quick TWO.`;
  } else if (result === 1) {
    distance = 0.42;
    commentary = `Worked neatly toward ${dirLabel} for a single.`;
  } else {
    distance = 0.16;
    commentary = `${bowlerName} beats ${batterName} with a sharp ${safeLength.toLowerCase().replace('_', ' ')} ${safeDelivery.toLowerCase().replace('_', ' ')}. Dot ball!`;
  }

  return {
    outcome: result,
    runs: result === 'W' ? 0 : result,
    isExtra: false,
    extraType: null,
    isWicket: result === 'W',
    dismissalType,
    countsAsBall: true,
    direction: safeDir,
    angle: finalAngle,
    distance,
    intent: safeIntent,
    shotStyle: safeStyle,
    footwork: safeFootwork,
    batterShift: safeShift,
    timing: safeTiming,
    line: safeLine,
    length: safeLength,
    delivery: safeDelivery,
    fieldPreset: presetKey,
    commentary
  };
}

export function createMatchState({ matchId, stage, teamA, teamB, formatOvers = 5 }) {
  const pitch = PITCHES[crypto.randomInt(0, PITCHES.length)];
  const totalOvers = [2, 5, 10].includes(Number(formatOvers)) ? Number(formatOvers) : 5;

  return {
    matchId,
    stage,
    formatOvers: totalOvers,
    maxWickets: 10,
    pitch,
    isSuperOver: false,
    phase: 'TOSS',
    teamA: {
      code: teamA.code,
      name: teamA.name,
      ownerId: teamA.ownerId,
      ownerName: teamA.ownerName,
      fullSquad: teamA.squad,
      squad: teamA.squad.slice(0, 11),
      xiLocked: false,
      impactSubId: null,
      impactSubUsed: false
    },
    teamB: {
      code: teamB.code,
      name: teamB.name,
      ownerId: teamB.ownerId,
      ownerName: teamB.ownerName,
      fullSquad: teamB.squad,
      squad: teamB.squad.slice(0, 11),
      xiLocked: false,
      impactSubId: null,
      impactSubUsed: false
    },
    xiTimer: 30,
    lastImpactSub: null,
    toss: {
      callerCode: teamA.code,
      call: null,
      coinResult: null,
      winnerCode: null,
      decision: null
    },
    inningsNumber: 1,
    battingCode: null,
    bowlingCode: null,
    target: null,
    runs: 0,
    wickets: 0,
    overs: 0,
    balls: 0,
    isFreeHit: false,
    fieldPreset: 'BALANCED',
    partnershipRuns: 0,
    partnershipBalls: 0,
    batterStats: {},
    bowlerStats: {},
    strikerId: null,
    nonStrikerId: null,
    outBatterIds: [],
    bowlerId: null,
    lastBowlerId: null,
    pendingIntent: null,
    pendingDirection: null,
    pendingShotAngle: null,
    pendingShotStyle: null,
    pendingFootwork: null,
    pendingBatterShift: 0,
    pendingTiming: null,
    pendingDelivery: null,
    pendingLine: null,
    pendingLength: null,
    ballTimer: 12,
    lastBall: null,
    currentOverBalls: [],
    ballLog: [],
    wagonWheel: [],
    pitchMap: [],
    innings1Summary: null,
    innings2Summary: null,
    winnerCode: null,
    loserCode: null,
    resultSummary: ''
  };
}

export function getTeamByCode(match, code) {
  if (!match) return null;
  if (match.teamA.code === code) return match.teamA;
  if (match.teamB.code === code) return match.teamB;
  return null;
}

export function getPlayerById(team, id) {
  if (!team || !id) return null;
  return team.squad.find((p) => (p.id || p.name) === id) || null;
}

export function formatOversString(overs, balls) {
  return `${overs}.${balls}`;
}

export function getRunRate(runs, overs, balls) {
  const totalOvers = overs + balls / 6;
  if (totalOvers <= 0) return '0.00';
  return (runs / totalOvers).toFixed(2);
}

export function startInnings(match, battingCode, bowlingCode, target = null) {
  match.battingCode = battingCode;
  match.bowlingCode = bowlingCode;
  match.target = target;
  match.runs = 0;
  match.wickets = 0;
  match.overs = 0;
  match.balls = 0;
  match.isFreeHit = false;
  match.fieldPreset = 'BALANCED';
  match.partnershipRuns = 0;
  match.partnershipBalls = 0;
  match.batterStats = {};
  match.strikerId = null;
  match.nonStrikerId = null;
  match.outBatterIds = [];
  match.bowlerId = null;
  match.lastBowlerId = null;
  match.pendingIntent = null;
  match.pendingDirection = null;
  match.pendingTiming = null;
  match.pendingDelivery = null;
  match.pendingLine = null;
  match.pendingLength = null;
  match.currentOverBalls = [];
  match.wagonWheel = [];
  match.pitchMap = [];
  match.phase = 'OPENING_PICK';
  match.ballTimer = 12;
}

export function resolveMatchToss(match, call) {
  const cleanCall = String(call || 'HEADS').toUpperCase() === 'TAILS' ? 'TAILS' : 'HEADS';
  const coin = crypto.randomInt(0, 2) === 0 ? 'HEADS' : 'TAILS';
  const winnerCode = cleanCall === coin ? match.teamA.code : match.teamB.code;
  match.toss.call = cleanCall;
  match.toss.coinResult = coin;
  match.toss.winnerCode = winnerCode;
  match.phase = 'TOSS_DECISION';
  return match.toss;
}

export function applyTossDecision(match, decision) {
  const chooseBat = String(decision || 'BAT').toUpperCase() !== 'BOWL';
  const winner = match.toss.winnerCode;
  const loser = winner === match.teamA.code ? match.teamB.code : match.teamA.code;
  match.toss.decision = chooseBat ? 'BAT' : 'BOWL';
  const batFirst = chooseBat ? winner : loser;
  const bowlFirst = chooseBat ? loser : winner;
  match.inningsNumber = 1;
  match.battingCode = batFirst;
  match.bowlingCode = bowlFirst;
  match.phase = 'XI_PICK';
  match.xiTimer = 30;
}

export function applyPlayingXI(match, teamCode, { xiIds, impactSubId } = {}) {
  const team = getTeamByCode(match, teamCode);
  if (!team) return { ok: false, error: 'Team not found' };

  const sourceSquad = team.fullSquad || team.squad;
  const check = validatePlayingXI(sourceSquad, xiIds);
  if (!check.valid) return { ok: false, error: check.reason };

  const xiSet = new Set(xiIds);
  const pickedXI = sourceSquad.filter((p) => xiSet.has(p.id || p.name));
  const bench = sourceSquad.filter((p) => !xiSet.has(p.id || p.name));
  const validSub = bench.find((p) => (p.id || p.name) === impactSubId) || bench[0] || null;

  team.squad = pickedXI;
  team.xiLocked = true;
  team.impactSubId = validSub ? validSub.id || validSub.name : null;

  if (match.teamA.xiLocked && match.teamB.xiLocked) {
    startInnings(match, match.battingCode, match.bowlingCode, null);
  }
  return { ok: true, impactSubId: team.impactSubId };
}

export function autoLockRemainingXIs(match) {
  for (const team of [match.teamA, match.teamB]) {
    if (!team.xiLocked) {
      const auto = autoPickBestXI(team.fullSquad || team.squad);
      applyPlayingXI(match, team.code, auto);
    }
  }
  if (match.phase === 'XI_PICK') {
    startInnings(match, match.battingCode, match.bowlingCode, null);
  }
}

export function applyImpactSub(match, teamCode, outPlayerId) {
  const team = getTeamByCode(match, teamCode);
  if (!team) return { ok: false, error: 'Team not found' };
  if (team.impactSubUsed) return { ok: false, error: 'Impact Sub already used in this match' };
  if (!team.impactSubId) return { ok: false, error: 'No Impact Sub designated on bench' };

  const sourceSquad = team.fullSquad || team.squad;
  const subPlayer = sourceSquad.find((p) => (p.id || p.name) === team.impactSubId);
  if (!subPlayer) return { ok: false, error: 'Impact Sub not found' };

  const outIdx = team.squad.findIndex((p) => (p.id || p.name) === outPlayerId);
  const targetIdx = outIdx >= 0 ? outIdx : team.squad.length - 1;
  const outPlayer = team.squad[targetIdx];
  const outId = outPlayer?.id || outPlayer?.name;

  team.squad[targetIdx] = subPlayer;
  team.impactSubUsed = true;

  if (match.strikerId === outId) match.strikerId = subPlayer.id || subPlayer.name;
  if (match.nonStrikerId === outId) match.nonStrikerId = subPlayer.id || subPlayer.name;
  if (match.bowlerId === outId) match.bowlerId = subPlayer.id || subPlayer.name;

  match.lastImpactSub = {
    teamCode: team.code,
    inName: subPlayer.name,
    outName: outPlayer?.name || 'Player',
    timestamp: Date.now()
  };

  match.ballLog.unshift({
    id: `impact-${Date.now()}`,
    overLabel: `${match.overs}.${match.balls}`,
    innings: match.inningsNumber,
    batterName: subPlayer.name,
    bowlerName: outPlayer?.name || '',
    outcome: 'SUB',
    runs: 0,
    isExtra: false,
    isWicket: false,
    commentary: `IMPACT SUB! ${team.code} brings in ${subPlayer.name} for ${outPlayer?.name || 'player'}!`,
    timestamp: Date.now()
  });

  return { ok: true, sub: match.lastImpactSub };
}

export function applyOpeningPair(match, strikerId, nonStrikerId) {
  const batTeam = getTeamByCode(match, match.battingCode);
  const valid = batTeam.squad.map((p) => p.id || p.name);
  const s = valid.includes(strikerId) ? strikerId : valid[0];
  const ns = valid.includes(nonStrikerId) && nonStrikerId !== s ? nonStrikerId : valid.find((id) => id !== s);
  match.strikerId = s;
  match.nonStrikerId = ns;
  match.phase = 'BOWLER_PICK';
}

export function applyBowlerPick(match, bowlerId) {
  const bowlTeam = getTeamByCode(match, match.bowlingCode);
  const candidates = bowlTeam.squad.filter((p) => (p.id || p.name) !== match.lastBowlerId);
  const picked = candidates.find((p) => (p.id || p.name) === bowlerId) || candidates[0] || bowlTeam.squad[0];
  match.bowlerId = picked.id || picked.name;
  match.pendingIntent = null;
  match.pendingDirection = null;
  match.pendingTiming = null;
  match.pendingDelivery = null;
  match.pendingLine = null;
  match.pendingLength = null;
  match.phase = 'BALL_PICK';
  match.ballTimer = 12;
}

export function applyNextBatter(match, batterId) {
  const batTeam = getTeamByCode(match, match.battingCode);
  const available = batTeam.squad.filter(
    (p) => !match.outBatterIds.includes(p.id || p.name) && (p.id || p.name) !== match.nonStrikerId
  );
  const picked = available.find((p) => (p.id || p.name) === batterId) || available[0];
  if (picked) {
    match.strikerId = picked.id || picked.name;
  }
  match.partnershipRuns = 0;
  match.partnershipBalls = 0;
  const overComplete = match.balls === 0 && match.overs > 0 && match.overs < match.formatOvers;
  match.phase = overComplete ? 'BOWLER_PICK' : 'BALL_PICK';
  match.ballTimer = 12;
}

export function finishCurrentDelivery(match, { randomRoll = null, extrasRoll = null } = {}) {
  const batTeam = getTeamByCode(match, match.battingCode);
  const bowlTeam = getTeamByCode(match, match.bowlingCode);
  const batter = getPlayerById(batTeam, match.strikerId);
  const bowler = getPlayerById(bowlTeam, match.bowlerId);

  const bStat = match.batterStats[match.strikerId] || { runs: 0, balls: 0 };
  const isDeathOvers = match.overs >= Math.max(1, match.formatOvers - 1);

  const ballResult = resolveBallOutcome({
    batter,
    bowler,
    intent: match.pendingIntent || 'ROTATE',
    shotStyle: match.pendingShotStyle || null,
    footwork: match.pendingFootwork || 'FRONT',
    batterShift: match.pendingBatterShift || 0,
    direction: match.pendingDirection || 'STRAIGHT',
    shotAngle: match.pendingShotAngle,
    timing: match.pendingTiming || 'GOOD',
    line: match.pendingLine || 'OFF',
    length: match.pendingLength || 'GOOD_LENGTH',
    delivery: match.pendingDelivery || 'FAST_SEAM',
    fieldPreset: match.fieldPreset || 'BALANCED',
    pitch: match.pitch,
    isFreeHit: match.isFreeHit,
    batterBallsFaced: bStat.balls,
    isDeathOvers,
    randomRoll,
    extrasRoll
  });

  match.pendingIntent = null;
  match.pendingDirection = null;
  match.pendingShotAngle = null;
  match.pendingShotStyle = null;
  match.pendingFootwork = null;
  match.pendingBatterShift = 0;
  match.pendingTiming = null;
  match.pendingDelivery = null;
  match.pendingLine = null;
  match.pendingLength = null;

  if (!match.bowlerStats) match.bowlerStats = {};
  const bwStat = match.bowlerStats[match.bowlerId] || { runs: 0, wickets: 0, balls: 0 };
  bwStat.runs += ballResult.runs;
  if (ballResult.countsAsBall) bwStat.balls += 1;
  if (ballResult.isWicket) bwStat.wickets += 1;
  match.bowlerStats[match.bowlerId] = bwStat;

  match.runs += ballResult.runs;
  match.partnershipRuns += ballResult.runs;

  if (ballResult.countsAsBall) {
    match.balls += 1;
    match.partnershipBalls += 1;
    bStat.balls += 1;
    bStat.runs += ballResult.runs;
    match.batterStats[match.strikerId] = bStat;
    match.isFreeHit = false;
  } else if (ballResult.triggersFreeHit) {
    match.isFreeHit = true;
  }

  if (ballResult.isWicket) {
    match.wickets += 1;
    match.outBatterIds.push(match.strikerId);
  }

  const label = ballResult.isExtra
    ? ballResult.outcome
    : ballResult.isWicket
      ? 'W'
      : String(ballResult.runs);
  match.currentOverBalls.push(label);

  const ballEntry = {
    id: `${Date.now()}-${match.overs}-${match.balls}-${crypto.randomInt(100, 999)}`,
    overLabel: ballResult.countsAsBall ? `${match.overs}.${match.balls}` : `${match.overs}.${match.balls}*`,
    innings: match.inningsNumber,
    batterName: batter?.name || 'Batter',
    bowlerName: bowler?.name || 'Bowler',
    outcome: ballResult.outcome,
    runs: ballResult.runs,
    isExtra: ballResult.isExtra,
    extraType: ballResult.extraType,
    isWicket: ballResult.isWicket,
    dismissalType: ballResult.dismissalType,
    direction: ballResult.direction,
    angle: ballResult.angle,
    distance: ballResult.distance,
    intent: ballResult.intent,
    timing: ballResult.timing,
    line: ballResult.line,
    length: ballResult.length,
    delivery: ballResult.delivery,
    fieldPreset: ballResult.fieldPreset,
    commentary: ballResult.commentary,
    timestamp: Date.now()
  };

  match.lastBall = ballEntry;
  match.ballLog.unshift(ballEntry);
  if (match.ballLog.length > 36) match.ballLog = match.ballLog.slice(0, 36);

  if (!ballResult.isExtra) {
    match.wagonWheel.push({
      id: ballEntry.id,
      outcome: ballResult.outcome,
      runs: ballResult.runs,
      isWicket: ballResult.isWicket,
      direction: ballResult.direction,
      angle: ballResult.angle,
      distance: ballResult.distance
    });
  }
  match.pitchMap.push({
    id: ballEntry.id,
    line: ballResult.line,
    length: ballResult.length,
    outcome: ballResult.outcome,
    isWicket: ballResult.isWicket,
    isExtra: ballResult.isExtra
  });

  let overEnded = false;
  if (match.balls >= 6) {
    match.overs += 1;
    match.balls = 0;
    overEnded = true;
    match.lastBowlerId = match.bowlerId;
    match.bowlerId = null;
    match.currentOverBalls = [];
  }

  const maxWkts = match.isSuperOver ? 2 : match.maxWickets;
  const chased = match.inningsNumber === 2 && match.target !== null && match.runs >= match.target;
  const allOut = match.wickets >= maxWkts;
  const oversDone = match.overs >= match.formatOvers;

  if (!ballResult.isExtra && ballResult.runs % 2 === 1 && !ballResult.isWicket) {
    const tmp = match.strikerId;
    match.strikerId = match.nonStrikerId;
    match.nonStrikerId = tmp;
  }
  if (overEnded && !ballResult.isWicket) {
    const tmp = match.strikerId;
    match.strikerId = match.nonStrikerId;
    match.nonStrikerId = tmp;
  }

  if (chased) {
    match.innings2Summary = {
      teamCode: match.battingCode,
      runs: match.runs,
      wickets: match.wickets,
      overs: match.overs,
      balls: match.balls,
      oversDecimal: match.overs + match.balls / 6
    };
    match.winnerCode = match.battingCode;
    match.loserCode = match.bowlingCode;
    match.resultSummary = `${match.battingCode} won by ${Math.max(1, maxWkts - match.wickets)} wicket(s)!`;
    match.phase = 'COMPLETED';
    return ballEntry;
  }

  if (allOut || oversDone) {
    const summary = {
      teamCode: match.battingCode,
      runs: match.runs,
      wickets: match.wickets,
      overs: match.overs,
      balls: match.balls,
      oversDecimal: allOut ? match.formatOvers : match.overs + match.balls / 6
    };

    if (match.inningsNumber === 1) {
      match.innings1Summary = summary;
      match.inningsNumber = 2;
      startInnings(match, match.bowlingCode, match.battingCode, summary.runs + 1);
      return ballEntry;
    }

    match.innings2Summary = summary;
    const targetRuns = match.innings1Summary.runs;
    if (match.runs < targetRuns) {
      match.winnerCode = match.bowlingCode;
      match.loserCode = match.battingCode;
      match.resultSummary = `${match.bowlingCode} won by ${targetRuns - match.runs} run(s)!`;
      match.phase = 'COMPLETED';
      return ballEntry;
    }

    match.isSuperOver = true;
    match.formatOvers = 1;
    match.inningsNumber = 1;
    match.resultSummary = 'TIE! SUPER OVER!';
    startInnings(match, match.battingCode, match.bowlingCode, null);
    match.phase = 'OPENING_PICK';
    return ballEntry;
  }

  if (ballResult.isWicket) {
    match.phase = 'NEXT_BATTER';
  } else if (overEnded) {
    match.phase = 'BOWLER_PICK';
  } else {
    match.phase = 'BALL_PICK';
  }
  match.ballTimer = 12;
  return ballEntry;
}

export function serializeMatch(match) {
  if (!match) return null;
  const batTeam = getTeamByCode(match, match.battingCode);
  const bowlTeam = getTeamByCode(match, match.bowlingCode);
  const sanitizePlayer = (p) => {
    if (!p) return null;
    const id = p.id || p.name;
    const bs = match.batterStats?.[id] || { runs: 0, balls: 0 };
    const bw = match.bowlerStats?.[id] || { runs: 0, wickets: 0, balls: 0 };
    return {
      id,
      name: p.name,
      role: p.role,
      country: p.country,
      isOverseas: p.isOverseas,
      imageUrl: p.imageUrl || '',
      isGoat: Boolean(p.isGoat),
      matchRuns: bs.runs,
      matchBalls: bs.balls,
      bowlRuns: bw.runs,
      bowlWickets: bw.wickets,
      bowlOvers: `${Math.floor(bw.balls / 6)}.${bw.balls % 6}`
    };
  };

  const totalBallsBowled = match.overs * 6 + match.balls;
  const maxBalls = match.formatOvers * 6;
  const ballsLeft = Math.max(0, maxBalls - totalBallsBowled);
  const runsNeeded = match.target !== null ? Math.max(0, match.target - match.runs) : null;
  const rrr =
    runsNeeded !== null && ballsLeft > 0
      ? ((runsNeeded / ballsLeft) * 6).toFixed(2)
      : '0.00';

  return {
    matchId: match.matchId,
    stage: match.stage,
    formatOvers: match.formatOvers,
    pitch: match.pitch,
    isSuperOver: match.isSuperOver,
    isFreeHit: match.isFreeHit,
    fieldPreset: match.fieldPreset || 'BALANCED',
    partnershipRuns: match.partnershipRuns || 0,
    partnershipBalls: match.partnershipBalls || 0,
    xiTimer: match.xiTimer ?? 30,
    lastImpactSub: match.lastImpactSub || null,
    phase: match.phase,
    teamA: {
      code: match.teamA.code,
      name: match.teamA.name,
      ownerId: match.teamA.ownerId,
      ownerName: match.teamA.ownerName,
      xiLocked: Boolean(match.teamA.xiLocked),
      impactSubId: match.teamA.impactSubId || null,
      impactSubUsed: Boolean(match.teamA.impactSubUsed),
      fullSquad: (match.teamA.fullSquad || match.teamA.squad).map(sanitizePlayer),
      squad: match.teamA.squad.map(sanitizePlayer)
    },
    teamB: {
      code: match.teamB.code,
      name: match.teamB.name,
      ownerId: match.teamB.ownerId,
      ownerName: match.teamB.ownerName,
      xiLocked: Boolean(match.teamB.xiLocked),
      impactSubId: match.teamB.impactSubId || null,
      impactSubUsed: Boolean(match.teamB.impactSubUsed),
      fullSquad: (match.teamB.fullSquad || match.teamB.squad).map(sanitizePlayer),
      squad: match.teamB.squad.map(sanitizePlayer)
    },
    toss: match.toss,
    inningsNumber: match.inningsNumber,
    battingCode: match.battingCode,
    bowlingCode: match.bowlingCode,
    target: match.target,
    runsNeeded,
    ballsLeft,
    runs: match.runs,
    wickets: match.wickets,
    overs: match.overs,
    balls: match.balls,
    oversText: formatOversString(match.overs, match.balls),
    crr: getRunRate(match.runs, match.overs, match.balls),
    rrr,
    striker: sanitizePlayer(getPlayerById(batTeam, match.strikerId)),
    nonStriker: sanitizePlayer(getPlayerById(batTeam, match.nonStrikerId)),
    bowler: sanitizePlayer(getPlayerById(bowlTeam, match.bowlerId)),
    outBatterIds: match.outBatterIds,
    lastBowlerId: match.lastBowlerId,
    hasPendingIntent: Boolean(match.pendingIntent),
    hasPendingDelivery: Boolean(match.pendingDelivery),
    ballTimer: match.ballTimer,
    lastBall: match.lastBall,
    currentOverBalls: match.currentOverBalls,
    ballLog: match.ballLog,
    wagonWheel: match.wagonWheel,
    pitchMap: match.pitchMap,
    innings1Summary: match.innings1Summary,
    innings2Summary: match.innings2Summary,
    winnerCode: match.winnerCode,
    loserCode: match.loserCode,
    resultSummary: match.resultSummary
  };
}
