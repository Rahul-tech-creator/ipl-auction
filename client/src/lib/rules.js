export const MIN_SQUAD_SIZE = 11;
export const MAX_SQUAD_SIZE = 15;
export const MAX_OVERSEAS = 5;
export const MAX_XI_OVERSEAS = 4;
export const MIN_SLOT_RESERVE = 20;
export const MAX_BAT = 7;
export const MAX_BOWL = 7;
export const MAX_ALL = 5;
export const MIN_BOWLING_OPTIONS = 3;

export function formatCr(lakhs) {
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

export function checkClientBidEligibility({ team, player, bidAmount, currentBid, highestBidderCode }) {
  if (!team || !player) return { ok: false, reason: 'Waiting for player' };
  if (team.disqualified) return { ok: false, reason: team.disqualifiedReason || 'Team is disqualified' };

  const amount = Math.round(Number(bidAmount));
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: 'Enter a valid bid amount' };

  if (highestBidderCode && highestBidderCode === team.code) {
    return { ok: false, reason: 'Already highest bidder' };
  }

  const minNext = highestBidderCode
    ? Math.round(currentBid) + getBidIncrement(currentBid)
    : Math.round(player.basePrice);
  if (amount < minNext) {
    return { ok: false, reason: `Minimum bid is ${formatCr(minNext)}` };
  }

  const stats = team.stats || {
    total: (team.squad || []).length,
    batCount: (team.squad || []).filter((p) => p.role === 'BAT').length,
    bowlCount: (team.squad || []).filter((p) => p.role === 'BOWL').length,
    allCount: (team.squad || []).filter((p) => p.role === 'ALL').length,
    wkCount: (team.squad || []).filter((p) => p.role === 'WK').length,
    overseasCount: (team.squad || []).filter((p) => p.isOverseas).length,
    bowlingOptions: (team.squad || []).filter((p) => p.role === 'BOWL' || p.role === 'ALL').length
  };

  if (stats.total >= MAX_SQUAD_SIZE) return { ok: false, reason: `SQUAD FULL (${MAX_SQUAD_SIZE}/${MAX_SQUAD_SIZE})` };
  if (player.isOverseas && stats.overseasCount >= MAX_OVERSEAS) {
    return { ok: false, reason: `Overseas limit reached (${stats.overseasCount}/${MAX_OVERSEAS})` };
  }
  if (stats.total === MIN_SQUAD_SIZE - 1 && stats.wkCount === 0 && player.role !== 'WK') {
    return { ok: false, reason: 'Mandatory WK required before completing Playing XI' };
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

  const mandatoryLeftAfter = Math.max(0, MIN_SQUAD_SIZE - (stats.total + 1));
  const addedBowling = player.role === 'BOWL' || player.role === 'ALL' ? 1 : 0;
  const neededBowling = Math.max(0, MIN_BOWLING_OPTIONS - (stats.bowlingOptions + addedBowling));
  if (stats.total < MIN_SQUAD_SIZE && neededBowling > mandatoryLeftAfter) {
    return { ok: false, reason: `Need ${neededBowling} BOWL/ALL in remaining ${mandatoryLeftAfter} mandatory slot(s)` };
  }

  const purse = Math.round(team.purse);
  if (amount > purse) {
    return { ok: false, reason: `Insufficient purse (${formatCr(purse)} left)` };
  }

  const minReserve = mandatoryLeftAfter * MIN_SLOT_RESERVE;
  if (purse - amount < minReserve) {
    return {
      ok: false,
      reason: `Insufficient purse for mandatory XI slots (keep ${formatCr(minReserve)})`
    };
  }

  return { ok: true, reason: '' };
}
