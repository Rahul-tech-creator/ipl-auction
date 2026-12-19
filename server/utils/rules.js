export const MAX_SQUAD_SIZE = 11;
export const MAX_OVERSEAS = 4;
export const MIN_SLOT_RESERVE = 0.5;
export const STARTING_PURSE = 100;
export const MAX_BAT = 5;
export const MAX_BOWL = 5;
export const MAX_ALL = 4;
export const MIN_BOWLING_OPTIONS = 3;

export function roundCr(value) {
  return Math.round(value * 100) / 100;
}

export function getBidIncrement(currentBid) {
  if (currentBid < 2) return 0.2;
  if (currentBid < 10) return 0.5;
  return 1.0;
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

export function computeSquadStrength(team) {
  const squad = team.squad || [];
  if (squad.length === 0) return 0;

  const avgRating = squad.reduce((sum, p) => sum + (p.rating || 80), 0) / squad.length;
  const stats = getTeamStats(team);

  let balanceBonus = 0;
  if (stats.wkCount >= 1) balanceBonus += 2;
  if (stats.bowlingOptions >= MIN_BOWLING_OPTIONS) balanceBonus += 2;
  if (stats.batCount >= 3) balanceBonus += 1.5;
  if (stats.allCount >= 1) balanceBonus += 1;
  if (stats.total === MAX_SQUAD_SIZE) balanceBonus += 1.5;

  const penalty = stats.wkCount === 0 ? 4 : 0;
  return Math.min(99, Math.max(0, Math.round((avgRating - 8 + balanceBonus - penalty) * 10) / 10));
}

export function validateBid({ team, player, bidAmount, currentBid, highestBidderCode }) {
  if (!team) {
    return { valid: false, reason: 'You must lock an IPL team first' };
  }
  if (!player) {
    return { valid: false, reason: 'No active player on the block' };
  }

  const amount = roundCr(Number(bidAmount));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { valid: false, reason: 'Invalid bid amount' };
  }

  if (highestBidderCode && highestBidderCode === team.code) {
    return { valid: false, reason: 'You are already the highest bidder' };
  }

  if (!highestBidderCode) {
    if (amount < roundCr(player.basePrice)) {
      return { valid: false, reason: `Bid must be at least base price ₹${player.basePrice} Cr` };
    }
  } else {
    const minNext = roundCr(currentBid + getBidIncrement(currentBid));
    if (amount < minNext) {
      return { valid: false, reason: `Minimum next bid is ₹${minNext} Cr` };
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

  if (amount > roundCr(team.purse)) {
    return { valid: false, reason: `Insufficient purse (₹${roundCr(team.purse)} Cr left)` };
  }

  const minReserveRequired = roundCr(slotsLeftAfter * MIN_SLOT_RESERVE);
  const purseAfter = roundCr(team.purse - amount);
  if (purseAfter < minReserveRequired) {
    return {
      valid: false,
      reason: `Insufficient purse for remaining slots (must keep ₹${minReserveRequired} Cr for ${slotsLeftAfter} slot${slotsLeftAfter === 1 ? '' : 's'})`
    };
  }

  return { valid: true };
}
