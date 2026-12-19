export const MAX_SQUAD_SIZE = 11;
export const MAX_OVERSEAS = 4;
export const MIN_SLOT_RESERVE = 0.5;
export const MAX_BAT = 5;
export const MAX_BOWL = 5;
export const MAX_ALL = 4;
export const MIN_BOWLING_OPTIONS = 3;

export function roundCr(v) {
  return Math.round(v * 100) / 100;
}

export function formatCr(v) {
  const n = Number(v || 0);
  return `₹${n % 1 === 0 ? n.toFixed(0) : n.toFixed(2).replace(/0$/, '')} Cr`;
}

export function getBidIncrement(currentBid) {
  if (currentBid < 2) return 0.2;
  if (currentBid < 10) return 0.5;
  return 1.0;
}

export function checkClientBidEligibility({ team, player, bidAmount, currentBid, highestBidderCode }) {
  if (!team || !player) return { ok: false, reason: 'Waiting for player' };
  const amount = roundCr(Number(bidAmount));
  if (highestBidderCode && highestBidderCode === team.code) {
    return { ok: false, reason: 'Already highest bidder' };
  }
  const minNext = highestBidderCode
    ? roundCr(currentBid + getBidIncrement(currentBid))
    : roundCr(player.basePrice);
  if (amount < minNext) {
    return { ok: false, reason: `Minimum bid is ${formatCr(minNext)}` };
  }

  const stats = team.stats || {
    total: (team.squad || []).length,
    remainingSlots: Math.max(0, MAX_SQUAD_SIZE - (team.squad || []).length),
    batCount: (team.squad || []).filter((p) => p.role === 'BAT').length,
    bowlCount: (team.squad || []).filter((p) => p.role === 'BOWL').length,
    allCount: (team.squad || []).filter((p) => p.role === 'ALL').length,
    wkCount: (team.squad || []).filter((p) => p.role === 'WK').length,
    overseasCount: (team.squad || []).filter((p) => p.isOverseas).length,
    bowlingOptions: (team.squad || []).filter((p) => p.role === 'BOWL' || p.role === 'ALL').length
  };

  if (stats.total >= MAX_SQUAD_SIZE) return { ok: false, reason: `Squad full (${MAX_SQUAD_SIZE}/${MAX_SQUAD_SIZE})` };
  if (player.isOverseas && stats.overseasCount >= MAX_OVERSEAS) {
    return { ok: false, reason: `Overseas limit reached (${stats.overseasCount}/${MAX_OVERSEAS})` };
  }
  if (stats.remainingSlots === 1 && stats.wkCount === 0 && player.role !== 'WK') {
    return { ok: false, reason: 'Mandatory WK required for final slot' };
  }
  if (player.role === 'BAT' && stats.batCount >= MAX_BAT) {
    return { ok: false, reason: `Max batters reached (${stats.batCount}/${MAX_BAT})` };
  }
  if (player.role === 'BOWL' && stats.bowlCount >= MAX_BOWL) {
    return { ok: false, reason: `Max bowlers reached (${stats.bowlCount}/${MAX_BOWL})` };
  }
  if (player.role === 'ALL' && stats.allCount >= MAX_ALL) {
    return { ok: false, reason: `Max all-rounders reached (${stats.allCount}/${MAX_ALL})` };
  }

  const slotsLeftAfter = Math.max(0, stats.remainingSlots - 1);
  const addedBowling = player.role === 'BOWL' || player.role === 'ALL' ? 1 : 0;
  const neededBowling = Math.max(0, MIN_BOWLING_OPTIONS - (stats.bowlingOptions + addedBowling));
  if (neededBowling > slotsLeftAfter) {
    return { ok: false, reason: `Need ${neededBowling} BOWL/ALL in remaining ${slotsLeftAfter} slot(s)` };
  }

  const minReserve = roundCr(slotsLeftAfter * MIN_SLOT_RESERVE);
  if (roundCr(team.purse - amount) < minReserve) {
    return { ok: false, reason: 'Insufficient purse for remaining slots' };
  }

  return { ok: true, reason: '' };
}
