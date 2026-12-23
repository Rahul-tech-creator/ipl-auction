import crypto from 'crypto';

export const PITCHES = ['Batting Paradise', 'Pace Bounce', 'Spin Track'];
export const BAT_INTENTS = ['DEFEND', 'ROTATE', 'ATTACK', 'POWER_HIT'];
export const BOWL_DELIVERIES = ['YORKER', 'BOUNCER', 'GOOD_LENGTH', 'SLOWER', 'SPIN'];

const MATCHUP_MATRIX = {
  DEFEND: {
    YORKER: [50, 35, 10, 0, 0, 5],
    BOUNCER: [55, 30, 8, 2, 0, 5],
    GOOD_LENGTH: [58, 32, 6, 0, 0, 4],
    SLOWER: [46, 38, 12, 2, 0, 2],
    SPIN: [52, 34, 10, 1, 0, 3]
  },
  ROTATE: {
    YORKER: [24, 48, 18, 2, 0, 8],
    BOUNCER: [20, 44, 24, 6, 0, 6],
    GOOD_LENGTH: [22, 50, 20, 4, 0, 4],
    SLOWER: [18, 46, 24, 6, 0, 6],
    SPIN: [20, 44, 24, 5, 0, 7]
  },
  ATTACK: {
    YORKER: [18, 18, 14, 18, 10, 22],
    BOUNCER: [10, 12, 14, 30, 20, 14],
    GOOD_LENGTH: [14, 18, 16, 26, 14, 12],
    SLOWER: [12, 16, 14, 24, 14, 20],
    SPIN: [12, 14, 16, 24, 18, 16]
  },
  POWER_HIT: {
    YORKER: [14, 8, 6, 18, 22, 32],
    BOUNCER: [8, 8, 8, 22, 32, 22],
    GOOD_LENGTH: [10, 10, 10, 22, 28, 20],
    SLOWER: [12, 8, 8, 18, 24, 30],
    SPIN: [10, 10, 8, 20, 28, 24]
  }
};

const COMMENTARY = {
  0: [
    'Crisp dot ball! Tight line and zero room to work with.',
    'Straight to the fielder at cover — no run.',
    'Beaten on the outside edge! Superb delivery.'
  ],
  1: [
    'Nudged into the gap for a quick single.',
    'Rotated cleanly down to long-on for 1.',
    'Smart cricket, keeps the scoreboard ticking.'
  ],
  2: [
    'Drilled wide of deep mid-wicket — easy two!',
    'Great running between the wickets, picks up a couple.'
  ],
  4: [
    'FOUR! Pierces the gap like a bullet to the boundary!',
    'CRUNCHED through extra cover for FOUR!',
    'Picked up effortlessly — one bounce and FOUR!'
  ],
  6: [
    'SIX!! Launched deep into the stands!',
    'MASSIVE HIT!! That ball is heading into the second tier!',
    'BOOM! Dispatched straight down the ground for SIX!'
  ],
  W: [
    'WICKET!! Timber! The stumps are shattered!',
    'OUT!! Caught in the deep going for the big one!',
    'GONE!! Trapped right in front — huge breakthrough!'
  ]
};

function pickComment(outcome, batterName, bowlerName) {
  const list = COMMENTARY[outcome] || COMMENTARY[0];
  const line = list[crypto.randomInt(0, list.length)];
  return `${bowlerName} to ${batterName}: ${line}`;
}

export function resolveBallOutcome({ batter, bowler, intent, delivery, pitch, randomRoll = null }) {
  const safeIntent = BAT_INTENTS.includes(intent) ? intent : 'ROTATE';
  const safeDelivery = BOWL_DELIVERIES.includes(delivery) ? delivery : 'GOOD_LENGTH';
  const baseWeights = [...MATCHUP_MATRIX[safeIntent][safeDelivery]];

  const batRating = batter?.rating || 80;
  const bowlRating = bowler?.rating || 78;
  const skillEdge = (batRating - bowlRating) / 2;

  baseWeights[3] = Math.max(1, baseWeights[3] + skillEdge * 0.4);
  baseWeights[4] = Math.max(0, baseWeights[4] + skillEdge * 0.35);
  baseWeights[5] = Math.max(2, baseWeights[5] - skillEdge * 0.45);

  if (pitch === 'Batting Paradise') {
    baseWeights[3] += 8;
    baseWeights[4] += 6;
    baseWeights[5] = Math.max(2, baseWeights[5] - 5);
  } else if (pitch === 'Pace Bounce') {
    if (safeDelivery === 'BOUNCER' || safeDelivery === 'YORKER') {
      baseWeights[5] += 6;
      baseWeights[0] += 4;
    }
  } else if (pitch === 'Spin Track') {
    if (safeDelivery === 'SPIN' || safeDelivery === 'SLOWER') {
      baseWeights[5] += 7;
      baseWeights[0] += 4;
    }
  }

  const outcomes = [0, 1, 2, 4, 6, 'W'];
  const total = baseWeights.reduce((s, w) => s + w, 0);
  const roll = randomRoll !== null ? randomRoll * total : Math.random() * total;

  let acc = 0;
  let result = 0;
  for (let i = 0; i < outcomes.length; i += 1) {
    acc += baseWeights[i];
    if (roll <= acc) {
      result = outcomes[i];
      break;
    }
  }

  return {
    outcome: result,
    runs: result === 'W' ? 0 : result,
    isWicket: result === 'W',
    intent: safeIntent,
    delivery: safeDelivery,
    commentary: pickComment(result, batter?.name || 'Batter', bowler?.name || 'Bowler')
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
      squad: teamA.squad
    },
    teamB: {
      code: teamB.code,
      name: teamB.name,
      ownerId: teamB.ownerId,
      ownerName: teamB.ownerName,
      squad: teamB.squad
    },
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
    strikerId: null,
    nonStrikerId: null,
    outBatterIds: [],
    bowlerId: null,
    lastBowlerId: null,
    pendingIntent: null,
    pendingDelivery: null,
    ballTimer: 10,
    lastBall: null,
    currentOverBalls: [],
    ballLog: [],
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
  match.strikerId = null;
  match.nonStrikerId = null;
  match.outBatterIds = [];
  match.bowlerId = null;
  match.lastBowlerId = null;
  match.pendingIntent = null;
  match.pendingDelivery = null;
  match.currentOverBalls = [];
  match.phase = 'OPENING_PICK';
  match.ballTimer = 10;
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
  startInnings(match, batFirst, bowlFirst, null);
}

export function applyOpeningPair(match, strikerId, nonStrikerId) {
  const batTeam = getTeamByCode(match, match.battingCode);
  const valid = batTeam.squad.map((p) => p.id || p.name);
  const s = valid.includes(strikerId) ? strikerId : valid[0];
  let ns = valid.includes(nonStrikerId) && nonStrikerId !== s ? nonStrikerId : valid.find((id) => id !== s);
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
  match.pendingDelivery = null;
  match.phase = 'BALL_PICK';
  match.ballTimer = 10;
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
  const overComplete = match.balls === 0 && match.overs > 0 && match.overs < match.formatOvers;
  match.phase = overComplete ? 'BOWLER_PICK' : 'BALL_PICK';
  match.ballTimer = 10;
}

export function finishCurrentDelivery(match, randomRoll = null) {
  const batTeam = getTeamByCode(match, match.battingCode);
  const bowlTeam = getTeamByCode(match, match.bowlingCode);
  const batter = getPlayerById(batTeam, match.strikerId);
  const bowler = getPlayerById(bowlTeam, match.bowlerId);

  const intent = match.pendingIntent || 'ROTATE';
  const delivery = match.pendingDelivery || 'GOOD_LENGTH';
  const ballResult = resolveBallOutcome({
    batter,
    bowler,
    intent,
    delivery,
    pitch: match.pitch,
    randomRoll
  });

  match.pendingIntent = null;
  match.pendingDelivery = null;
  match.runs += ballResult.runs;
  if (ballResult.isWicket) {
    match.wickets += 1;
    match.outBatterIds.push(match.strikerId);
  }
  match.balls += 1;
  const label = ballResult.isWicket ? 'W' : String(ballResult.runs);
  match.currentOverBalls.push(label);

  const ballEntry = {
    id: `${Date.now()}-${match.overs}-${match.balls}`,
    overLabel: `${match.overs}.${match.balls}`,
    innings: match.inningsNumber,
    batterName: batter?.name || 'Batter',
    bowlerName: bowler?.name || 'Bowler',
    outcome: ballResult.outcome,
    runs: ballResult.runs,
    isWicket: ballResult.isWicket,
    intent,
    delivery,
    commentary: ballResult.commentary,
    timestamp: Date.now()
  };
  match.lastBall = ballEntry;
  match.ballLog.unshift(ballEntry);
  if (match.ballLog.length > 30) match.ballLog = match.ballLog.slice(0, 30);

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

  if (ballResult.runs % 2 === 1 && !ballResult.isWicket) {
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
  match.ballTimer = 10;
  return ballEntry;
}

export function serializeMatch(match) {
  if (!match) return null;
  const batTeam = getTeamByCode(match, match.battingCode);
  const bowlTeam = getTeamByCode(match, match.bowlingCode);
  const sanitizePlayer = (p) =>
    p
      ? {
          id: p.id || p.name,
          name: p.name,
          role: p.role,
          country: p.country,
          isOverseas: p.isOverseas,
          imageUrl: p.imageUrl || '',
          isGoat: Boolean(p.isGoat)
        }
      : null;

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
    phase: match.phase,
    teamA: {
      code: match.teamA.code,
      name: match.teamA.name,
      ownerId: match.teamA.ownerId,
      ownerName: match.teamA.ownerName,
      squad: match.teamA.squad.map(sanitizePlayer)
    },
    teamB: {
      code: match.teamB.code,
      name: match.teamB.name,
      ownerId: match.teamB.ownerId,
      ownerName: match.teamB.ownerName,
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
    innings1Summary: match.innings1Summary,
    innings2Summary: match.innings2Summary,
    winnerCode: match.winnerCode,
    loserCode: match.loserCode,
    resultSummary: match.resultSummary
  };
}
