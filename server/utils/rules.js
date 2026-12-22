export const MAX_SQUAD_SIZE = 11;
export const MAX_OVERSEAS = 4;
export const MIN_SLOT_RESERVE = 20;
export const STARTING_PURSE = 10000;
export const MAX_BAT = 5;
export const MAX_BOWL = 5;
export const MAX_ALL = 4;
export const MIN_BOWLING_OPTIONS = 3;

export function formatLakhs(lakhs) {
  const n = Math.round(Number(lakhs || 0));
  if (n < 100) return `₹${n} L`;
  const cr = n / 100;
  return `₹${cr.toFixed(2).replace(/\.00$/, '')} Cr`;
}

export function getBidIncrement(currentBidLakhs) {
  const v = Math.round(Number(currentBidLakhs || 0));
  if (v < 100) return 10;
  if (v < 200) return 20;
  if (v < 500) return 25;
  if (v < 1000) return 50;
  return 100;
}

export function getTeamStats(team) {
  const squad = team.squad || [];
  let batCount = 0;
  let bowlCount = 0;
  let allCount = 0;
  let wkCount = 0;
  let overseasCount = 0;

  for (const p of squad) {
    if (p.role === 'BAT') batCount += 1;
    else if (p.role === 'BOWL') bowlCount += 1;
    else if (p.role === 'ALL') allCount += 1;
    else if (p.role === 'WK') wkCount += 1;
    if (p.isOverseas) overseasCount += 1;
  }

  return {
    total: squad.length,
    remainingSlots: Math.max(0, MAX_SQUAD_SIZE - squad.length),
    batCount,
    bowlCount,
    allCount,
    wkCount,
    overseasCount,
    bowlingOptions: bowlCount + allCount
  };
}

export function checkDisqualification(team, { finalized = false } = {}) {
  const stats = getTeamStats(team);
  if (stats.total >= MAX_SQUAD_SIZE) {
    return { disqualified: false, reason: '' };
  }
  const minNeeded = stats.remainingSlots * MIN_SLOT_RESERVE;
  if (Math.round(team.purse) < minNeeded) {
    return {
      disqualified: true,
      reason: `Disqualified: Insufficient funds (${formatLakhs(team.purse)}) for ${stats.remainingSlots} remaining slot(s)`
    };
  }
  if (finalized && stats.total < MAX_SQUAD_SIZE) {
    return {
      disqualified: true,
      reason: `Disqualified: Only ${stats.total}/${MAX_SQUAD_SIZE} players drafted`
    };
  }
  return { disqualified: false, reason: '' };
}

export function analyzeTeam(team) {
  const squad = team.squad || [];
  const stats = getTeamStats(team);
  const dq = team.disqualified
    ? { disqualified: true, reason: team.disqualifiedReason || 'Disqualified' }
    : checkDisqualification(team);

  if (squad.length === 0) {
    return {
      battingPower: 0,
      bowlingAttack: 0,
      allRounderDepth: 0,
      squadBalance: 0,
      overallPower: 0,
      tier: dq.disqualified ? 'Disqualified' : 'Weak Link',
      strengths: [],
      weaknesses: ['Empty squad'],
      disqualified: dq.disqualified,
      disqualifiedReason: dq.reason
    };
  }

  const batters = squad.filter(
    (p) => p.role === 'BAT' || p.role === 'WK' || (p.role === 'ALL' && (p.rating || 0) >= 70)
  );
  const allRounders = squad.filter((p) => p.role === 'ALL');
  const bowlingPool = squad.filter((p) => p.role === 'BOWL' || p.role === 'ALL');

  const avgBatRating = batters.length
    ? batters.reduce((s, p) => s + (p.rating || 78), 0) / batters.length
    : 70;
  const avgBatSR = batters.length
    ? batters.reduce((s, p) => s + (p.stats?.strikeRate || 125), 0) / batters.length
    : 120;
  const battingPower = Math.min(
    99,
    Math.max(35, Math.round(avgBatRating * 0.65 + Math.min(100, avgBatSR * 0.6) * 0.25 + Math.min(10, batters.length * 1.8)))
  );

  const avgBowlRating = bowlingPool.length
    ? bowlingPool.reduce((s, p) => s + (p.rating || 76), 0) / bowlingPool.length
    : 65;
  const econEntries = bowlingPool
    .filter((b) => (b.stats?.economy || 0) > 0)
    .map((b) => ({ econ: b.stats.economy, weight: b.role === 'BOWL' ? 1.0 : 0.7 }));
  const totalEconWeight = econEntries.reduce((s, e) => s + e.weight, 0);
  const avgEcon = totalEconWeight > 0
    ? econEntries.reduce((s, e) => s + e.econ * e.weight, 0) / totalEconWeight
    : 9.2;
  const econScore = Math.max(40, Math.min(100, Math.round((11.5 - avgEcon) * 22)));
  const bowlingAttack = Math.min(
    99,
    Math.max(30, Math.round(avgBowlRating * 0.62 + econScore * 0.25 + Math.min(13, bowlingPool.length * 2.6)))
  );

  const allRating = allRounders.length
    ? allRounders.reduce((s, p) => s + (p.rating || 78), 0) / allRounders.length
    : 60;
  const allRounderDepth = Math.min(
    99,
    Math.max(25, Math.round(allRounders.length === 0 ? 42 : allRating * 0.72 + Math.min(24, allRounders.length * 7.5)))
  );

  let balanceScore = 50;
  if (stats.wkCount >= 1) balanceScore += 18;
  if (stats.bowlingOptions >= 5) balanceScore += 14;
  else if (stats.bowlingOptions >= 3) balanceScore += 8;
  if (stats.batCount >= 3 && stats.batCount <= 5) balanceScore += 10;
  if (stats.overseasCount === 4) balanceScore += 6;
  else if (stats.overseasCount >= 3) balanceScore += 4;
  if (stats.total === MAX_SQUAD_SIZE) balanceScore += 8;
  if (stats.wkCount === 0) balanceScore -= 20;
  const squadBalance = Math.min(99, Math.max(20, balanceScore));

  const overallPower = Math.round(
    (battingPower * 0.32 + bowlingAttack * 0.32 + allRounderDepth * 0.16 + squadBalance * 0.2) * 10
  ) / 10;

  const strengths = [];
  const weaknesses = [];

  if (battingPower >= 84) strengths.push('Explosive batting unit with strong strike-rate balance');
  else if (battingPower >= 76) strengths.push('Reliable top- and middle-order run scorers');
  else weaknesses.push('Slightly thin batting firepower compared to top rivals');

  if (bowlingAttack >= 84) strengths.push('Potent bowling attack with wicket-taking & economy control');
  else if (avgEcon <= 8.1 && econEntries.length > 0) strengths.push(`Economical bowling unit (${avgEcon.toFixed(2)} avg econ)`);
  else if (bowlingAttack < 74) weaknesses.push('Bowling attack may leak runs in the death overs');

  if (allRounders.length >= 2) strengths.push(`Great flexibility with ${allRounders.length} all-rounders`);
  else if (allRounders.length === 0) weaknesses.push('No specialist all-rounders limits XI combinations');

  if (stats.wkCount === 0) weaknesses.push('Missing a specialist wicketkeeper');
  if (stats.bowlingOptions < 4) weaknesses.push('Limited bowling depth (fewer than 4 BOWL/ALL)');
  if (strengths.length === 0) strengths.push('Balanced value picks across the squad');
  if (weaknesses.length === 0) weaknesses.push('Minor bench depth gap if injuries strike');

  let tier = 'Dark Horse';
  if (dq.disqualified) tier = 'Disqualified';
  else if (overallPower >= 85) tier = 'Title Contender';
  else if (overallPower >= 78) tier = 'Playoff Material';
  else if (overallPower < 70) tier = 'Weak Link';

  return {
    battingPower,
    bowlingAttack,
    allRounderDepth,
    squadBalance,
    overallPower,
    tier,
    strengths: strengths.slice(0, 2),
    weaknesses: weaknesses.slice(0, 2),
    disqualified: dq.disqualified,
    disqualifiedReason: dq.reason
  };
}

export function computeSquadStrength(team) {
  return analyzeTeam(team).overallPower;
}

export function enrichTeamsWithPredictions(teams) {
  const analyzed = teams.map((team) => {
    const analysis = analyzeTeam(team);
    return {
      ...team,
      squadStrength: analysis.overallPower,
      disqualified: analysis.disqualified,
      disqualifiedReason: analysis.disqualifiedReason,
      analysis
    };
  });

  const qualified = analyzed.filter((t) => !t.disqualified);
  if (qualified.length > 0) {
    const maxP = Math.max(...qualified.map((t) => t.analysis.overallPower));
    const weights = qualified.map((t) => Math.exp((t.analysis.overallPower - maxP) / 5.5));
    const totalWeight = weights.reduce((s, w) => s + w, 0);

    let runningPct = 0;
    qualified.forEach((team, idx) => {
      if (idx === qualified.length - 1) {
        team.analysis.winProbability = Math.max(1, Math.round((100 - runningPct) * 10) / 10);
      } else {
        const pct = Math.round((weights[idx] / totalWeight) * 1000) / 10;
        team.analysis.winProbability = pct;
        runningPct += pct;
      }
    });
  }

  analyzed
    .filter((t) => t.disqualified)
    .forEach((team) => {
      team.analysis.winProbability = 0;
    });

  return analyzed;
}

export function validateBid({ team, player, bidAmount, currentBid, highestBidderCode }) {
  if (!team) {
    return { valid: false, reason: 'You must lock an IPL team first' };
  }
  if (team.disqualified) {
    return { valid: false, reason: team.disqualifiedReason || 'Team is disqualified' };
  }
  if (!player) {
    return { valid: false, reason: 'No active player on the block' };
  }

  const amount = Math.round(Number(bidAmount));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { valid: false, reason: 'Invalid bid amount' };
  }

  if (highestBidderCode && highestBidderCode === team.code) {
    return { valid: false, reason: 'You are already the highest bidder' };
  }

  if (!highestBidderCode) {
    if (amount < Math.round(player.basePrice)) {
      return { valid: false, reason: `Bid must be at least base price ${formatLakhs(player.basePrice)}` };
    }
  } else {
    const minNext = Math.round(currentBid) + getBidIncrement(currentBid);
    if (amount < minNext) {
      return { valid: false, reason: `Minimum next bid is ${formatLakhs(minNext)}` };
    }
  }

  const stats = getTeamStats(team);

  if (stats.total >= MAX_SQUAD_SIZE) {
    return { valid: false, reason: `Squad is full (${MAX_SQUAD_SIZE}/${MAX_SQUAD_SIZE})` };
  }

  if (player.isOverseas && stats.overseasCount >= MAX_OVERSEAS) {
    return { valid: false, reason: `Overseas limit reached (${stats.overseasCount}/${MAX_OVERSEAS})` };
  }

  if (stats.remainingSlots === 1 && stats.wkCount === 0 && player.role !== 'WK') {
    return { valid: false, reason: 'Mandatory WK required for final slot' };
  }

  if (player.role === 'BAT' && stats.batCount >= MAX_BAT) {
    return { valid: false, reason: `Max batters reached (${stats.batCount}/${MAX_BAT})` };
  }
  if (player.role === 'BOWL' && stats.bowlCount >= MAX_BOWL) {
    return { valid: false, reason: `Max bowlers reached (${stats.bowlCount}/${MAX_BOWL})` };
  }
  if (player.role === 'ALL' && stats.allCount >= MAX_ALL) {
    return { valid: false, reason: `Max all-rounders reached (${stats.allCount}/${MAX_ALL})` };
  }

  const slotsLeftAfter = Math.max(0, stats.remainingSlots - 1);
  const addedBowling = player.role === 'BOWL' || player.role === 'ALL' ? 1 : 0;
  const neededBowlingAfter = Math.max(0, MIN_BOWLING_OPTIONS - (stats.bowlingOptions + addedBowling));
  if (neededBowlingAfter > slotsLeftAfter) {
    return { valid: false, reason: `Need ${neededBowlingAfter} BOWL/ALL in remaining ${slotsLeftAfter} slot(s)` };
  }

  const purse = Math.round(team.purse);
  if (amount > purse) {
    return { valid: false, reason: `Insufficient purse (${formatLakhs(purse)} left)` };
  }

  const minReserveRequired = slotsLeftAfter * MIN_SLOT_RESERVE;
  const purseAfter = purse - amount;
  if (purseAfter < minReserveRequired) {
    return {
      valid: false,
      reason: `Insufficient purse for remaining slots (must keep ${formatLakhs(minReserveRequired)} for ${slotsLeftAfter} slot${slotsLeftAfter === 1 ? '' : 's'})`
    };
  }

  return { valid: true };
}
