export const MIN_SQUAD_SIZE = 11;
export const MAX_SQUAD_SIZE = 15;
export const MAX_OVERSEAS = 6;
export const MAX_XI_OVERSEAS = 4;
export const MIN_SLOT_RESERVE = 20;
export const STARTING_PURSE = 12000;
export const MAX_BAT = 7;
export const MAX_BOWL = 7;
export const MAX_ALL = 5;
export const MIN_BOWLING_OPTIONS = 3;
export const MIN_BOWLING_OPTIONS_FULL = 4;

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
    remainingMandatory: Math.max(0, MIN_SQUAD_SIZE - squad.length),
    remainingSlots: Math.max(0, MAX_SQUAD_SIZE - squad.length),
    subsCount: Math.max(0, squad.length - MIN_SQUAD_SIZE),
    qualified: squad.length >= MIN_SQUAD_SIZE,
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
  if (stats.total >= MIN_SQUAD_SIZE) {
    return { disqualified: false, reason: '' };
  }
  const minNeeded = stats.remainingMandatory * MIN_SLOT_RESERVE;
  if (Math.round(team.purse) < minNeeded) {
    return {
      disqualified: true,
      reason: `Disqualified: Insufficient funds (${formatLakhs(team.purse)}) for ${stats.remainingMandatory} mandatory slot(s)`
    };
  }
  if (finalized && stats.total < MIN_SQUAD_SIZE) {
    return {
      disqualified: true,
      reason: `Disqualified: Only ${stats.total}/${MIN_SQUAD_SIZE} players drafted`
    };
  }
  return { disqualified: false, reason: '' };
}

export function validatePlayingXI(squad, selectedIds) {
  const list = Array.isArray(selectedIds) ? selectedIds : [];
  if (list.length !== MIN_SQUAD_SIZE) {
    return { valid: false, reason: `Select exactly ${MIN_SQUAD_SIZE} players (currently ${list.length})` };
  }
  const unique = new Set(list);
  if (unique.size !== MIN_SQUAD_SIZE) {
    return { valid: false, reason: 'Duplicate players selected in Playing XI' };
  }
  const byId = new Map((squad || []).map((p) => [p.id || p.name, p]));
  let osCount = 0;
  let wkCount = 0;
  for (const id of list) {
    const p = byId.get(id);
    if (!p) return { valid: false, reason: 'Invalid player in Playing XI' };
    if (p.isOverseas) osCount += 1;
    if (p.role === 'WK') wkCount += 1;
  }
  if (osCount > MAX_XI_OVERSEAS) {
    return { valid: false, reason: `Max ${MAX_XI_OVERSEAS} Overseas allowed in Playing XI (selected ${osCount})` };
  }
  if (wkCount < 1) {
    return { valid: false, reason: 'Playing XI must include at least 1 Wicketkeeper (WK)' };
  }
  return { valid: true, osCount, wkCount };
}

export function autoPickBestXI(squad) {
  const sorted = [...(squad || [])].sort((a, b) => (b.rating || 75) - (a.rating || 75));
  if (sorted.length <= MIN_SQUAD_SIZE) {
    const ids = sorted.map((p) => p.id || p.name);
    return { xiIds: ids, impactSubId: null };
  }

  const chosen = [];
  const chosenSet = new Set();
  let osCount = 0;

  const canAdd = (p) => {
    const id = p.id || p.name;
    if (chosenSet.has(id) || chosen.length >= MIN_SQUAD_SIZE) return false;
    if (p.isOverseas && osCount >= MAX_XI_OVERSEAS) return false;
    return true;
  };

  const add = (p) => {
    const id = p.id || p.name;
    chosen.push(p);
    chosenSet.add(id);
    if (p.isOverseas) osCount += 1;
  };

  const wk = sorted.find((p) => p.role === 'WK' && canAdd(p));
  if (wk) add(wk);

  for (const p of sorted) {
    if (chosen.length >= MIN_SQUAD_SIZE) break;
    if (canAdd(p)) add(p);
  }

  for (const p of sorted) {
    if (chosen.length >= MIN_SQUAD_SIZE) break;
    const id = p.id || p.name;
    if (!chosenSet.has(id)) {
      chosen.push(p);
      chosenSet.add(id);
    }
  }

  const remaining = sorted.filter((p) => !chosenSet.has(p.id || p.name));
  return {
    xiIds: chosen.map((p) => p.id || p.name),
    impactSubId: remaining[0] ? remaining[0].id || remaining[0].name : null
  };
}

export function analyzeTeam(team) {
  const fullSquad = team.squad || [];
  const bestPick = fullSquad.length > MIN_SQUAD_SIZE ? autoPickBestXI(fullSquad) : null;
  const xiSet = bestPick ? new Set(bestPick.xiIds) : null;
  const xiSquad = xiSet ? fullSquad.filter((p) => xiSet.has(p.id || p.name)) : fullSquad;
  const benchCount = Math.max(0, fullSquad.length - xiSquad.length);

  const stats = getTeamStats(team);
  const xiStats = getTeamStats({ squad: xiSquad });
  const dq = team.disqualified
    ? { disqualified: true, reason: team.disqualifiedReason || 'Disqualified' }
    : checkDisqualification(team);

  if (xiSquad.length === 0) {
    return {
      battingPower: 0,
      bowlingAttack: 0,
      allRounderDepth: 0,
      squadBalance: 0,
      benchDepthBonus: 0,
      overallPower: 0,
      tier: dq.disqualified ? 'Disqualified' : 'Weak Link',
      strengths: [],
      weaknesses: ['Empty squad'],
      disqualified: dq.disqualified,
      disqualifiedReason: dq.reason
    };
  }

  const batters = xiSquad.filter(
    (p) => p.role === 'BAT' || p.role === 'WK' || (p.role === 'ALL' && (p.rating || 0) >= 70)
  );
  const allRounders = xiSquad.filter((p) => p.role === 'ALL');
  const bowlingPool = xiSquad.filter((p) => p.role === 'BOWL' || p.role === 'ALL');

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
  if (xiStats.wkCount >= 1) balanceScore += 18;
  if (xiStats.bowlingOptions >= 5) balanceScore += 14;
  else if (xiStats.bowlingOptions >= 3) balanceScore += 8;
  if (xiStats.batCount >= 3 && xiStats.batCount <= 5) balanceScore += 10;
  if (xiStats.overseasCount === 4) balanceScore += 6;
  else if (xiStats.overseasCount >= 3) balanceScore += 4;
  if (stats.total >= MIN_SQUAD_SIZE) balanceScore += 8;
  if (xiStats.wkCount === 0) balanceScore -= 20;
  const squadBalance = Math.min(99, Math.max(20, balanceScore));

  const benchDepthBonus = Math.min(2.0, benchCount * 0.5);
  const overallPower = Math.min(
    99,
    Math.round(
      (battingPower * 0.32 + bowlingAttack * 0.32 + allRounderDepth * 0.16 + squadBalance * 0.2 + benchDepthBonus) * 10
    ) / 10
  );

  const strengths = [];
  const weaknesses = [];

  if (battingPower >= 84) strengths.push('Explosive Playing XI batting unit with strong strike-rate balance');
  else if (battingPower >= 76) strengths.push('Reliable top- and middle-order run scorers');
  else weaknesses.push('Slightly thin batting firepower compared to top rivals');

  if (bowlingAttack >= 84) strengths.push('Potent bowling attack with wicket-taking & economy control');
  else if (avgEcon <= 8.1 && econEntries.length > 0) strengths.push(`Economical bowling unit (${avgEcon.toFixed(2)} avg econ)`);
  else if (bowlingAttack < 74) weaknesses.push('Bowling attack may leak runs in the death overs');

  if (benchCount >= 2) strengths.push(`Strong bench depth (${benchCount} Impact Sub options)`);
  else if (allRounders.length >= 2) strengths.push(`Great flexibility with ${allRounders.length} all-rounders`);
  else if (allRounders.length === 0) weaknesses.push('No specialist all-rounders limits XI combinations');

  if (xiStats.wkCount === 0) weaknesses.push('Missing a specialist wicketkeeper');
  if (xiStats.bowlingOptions < 4) weaknesses.push('Limited bowling depth (fewer than 4 BOWL/ALL)');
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
    benchDepthBonus,
    overallPower,
    bestXIIds: xiSquad.map((p) => p.id || p.name),
    benchIds: fullSquad.filter((p) => !xiSet || !xiSet.has(p.id || p.name)).map((p) => p.id || p.name),
    tier,
    strengths: strengths.slice(0, 2),
    weaknesses: weaknesses.slice(0, 2),
    disqualified: dq.disqualified,
    disqualifiedReason: dq.reason
  };
}

export function simulateSeason(teams) {
  const enriched = enrichTeamsWithPredictions(teams || []);
  const qualified = enriched.filter((t) => !t.disqualified);
  if (qualified.length < 2) {
    return { standings: [], matches: [], championCode: null, runnerUpCode: null };
  }

  const rows = new Map(
    qualified.map((t) => [
      t.code,
      {
        code: t.code,
        name: t.name,
        ownerName: t.ownerName,
        played: 0,
        won: 0,
        lost: 0,
        pts: 0,
        runsFor: 0,
        runsAgainst: 0,
        nrr: 0
      }
    ])
  );

  const matches = [];
  for (let i = 0; i < qualified.length; i += 1) {
    for (let j = i + 1; j < qualified.length; j += 1) {
      const a = qualified[i];
      const b = qualified[j];
      const pA = a.analysis?.overallPower ?? 75;
      const pB = b.analysis?.overallPower ?? 75;
      const winProbA = 1 / (1 + Math.exp(-(pA - pB) / 5.0));
      const aWins = Math.random() < winProbA;
      const winner = aWins ? a : b;
      const loser = aWins ? b : a;

      const baseScore = 165 + Math.round((Math.max(pA, pB) - 75) * 1.4);
      const margin = 4 + Math.floor(Math.random() * 28);
      const winRuns = Math.max(130, baseScore + Math.floor(Math.random() * 22));
      const loseRuns = Math.max(105, winRuns - margin);

      const rW = rows.get(winner.code);
      const rL = rows.get(loser.code);
      rW.played += 1; rW.won += 1; rW.pts += 2; rW.runsFor += winRuns; rW.runsAgainst += loseRuns;
      rL.played += 1; rL.lost += 1; rL.runsFor += loseRuns; rL.runsAgainst += winRuns;

      matches.push({
        id: `${a.code}-${b.code}`,
        teamACode: a.code,
        teamBCode: b.code,
        winnerCode: winner.code,
        loserCode: loser.code,
        summary: `${winner.code} beat ${loser.code} by ${margin} runs`
      });
    }
  }

  const standings = Array.from(rows.values())
    .map((r) => ({
      ...r,
      nrr: r.played > 0 ? Math.round(((r.runsFor - r.runsAgainst) / (r.played * 20)) * 1000) / 1000 : 0
    }))
    .sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.nrr !== a.nrr) return b.nrr - a.nrr;
      return b.won - a.won;
    });

  return {
    standings,
    matches,
    championCode: standings[0]?.code || null,
    runnerUpCode: standings[1]?.code || null,
    simulatedAt: Date.now()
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
    return { valid: false, reason: `SQUAD FULL (${MAX_SQUAD_SIZE}/${MAX_SQUAD_SIZE})` };
  }

  if (player.isOverseas && stats.overseasCount >= MAX_OVERSEAS) {
    return { valid: false, reason: `Overseas limit reached (${stats.overseasCount}/${MAX_OVERSEAS})` };
  }

  if (stats.total === MIN_SQUAD_SIZE - 1 && stats.wkCount === 0 && player.role !== 'WK') {
    return { valid: false, reason: 'Mandatory WK required before completing Playing XI (slot 11)' };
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

  const mandatoryLeftAfter = Math.max(0, MIN_SQUAD_SIZE - (stats.total + 1));
  const addedBowling = player.role === 'BOWL' || player.role === 'ALL' ? 1 : 0;
  const neededBowlingForXI = Math.max(0, MIN_BOWLING_OPTIONS - (stats.bowlingOptions + addedBowling));
  if (mandatoryLeftAfter >= 0 && neededBowlingForXI > mandatoryLeftAfter && stats.total < MIN_SQUAD_SIZE) {
    return { valid: false, reason: `Need ${neededBowlingForXI} BOWL/ALL in remaining ${mandatoryLeftAfter} mandatory slot(s)` };
  }

  const purse = Math.round(team.purse);
  if (amount > purse) {
    return { valid: false, reason: `Insufficient purse (${formatLakhs(purse)} left)` };
  }

  const minReserveRequired = mandatoryLeftAfter * MIN_SLOT_RESERVE;
  const purseAfter = purse - amount;
  if (purseAfter < minReserveRequired) {
    return {
      valid: false,
      reason: `Insufficient purse for mandatory XI slots (must keep ${formatLakhs(minReserveRequired)} for ${mandatoryLeftAfter} slot${mandatoryLeftAfter === 1 ? '' : 's'})`
    };
  }

  return { valid: true };
}
