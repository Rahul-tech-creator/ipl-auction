import { memo } from 'react';

function StatCell({ label, value, highlight = false }) {
  return (
    <div className="rounded-xl bg-zinc-950/70 border border-white/10 px-2.5 py-2 text-center">
      <div className="text-[9px] uppercase tracking-wider text-zinc-500 font-semibold">{label}</div>
      <div className={`text-xs sm:text-sm font-black mt-0.5 tabular-nums ${highlight ? 'text-amber-400' : 'text-white'}`}>
        {value}
      </div>
    </div>
  );
}

export const PlayerStatsGrid = memo(function PlayerStatsGrid({ role, stats, compact = false }) {
  if (!stats) return null;

  const matches = stats.matches ?? 0;
  const runs = stats.runs ?? 0;
  const avg = stats.average ? Number(stats.average).toFixed(1) : '—';
  const sr = stats.strikeRate ? Number(stats.strikeRate).toFixed(1) : '—';
  const wickets = stats.wickets ?? 0;
  const econ = stats.economy ? Number(stats.economy).toFixed(2) : '—';

  const showBatting = role === 'BAT' || role === 'WK' || role === 'ALL';
  const showBowling = role === 'BOWL' || role === 'ALL';

  const items = [];
  items.push({ label: compact ? 'MAT' : 'Matches', value: matches });

  if (showBatting) {
    items.push({ label: 'Runs', value: runs, highlight: role === 'BAT' || role === 'WK' });
    items.push({ label: 'Avg', value: avg });
    items.push({ label: 'SR', value: sr });
  }

  if (showBowling) {
    items.push({ label: compact ? 'WKTS' : 'Wickets', value: wickets, highlight: role === 'BOWL' });
    items.push({ label: compact ? 'ECON' : 'Economy', value: econ });
  }

  const gridCols =
    items.length >= 6
      ? 'grid-cols-3 sm:grid-cols-6'
      : items.length === 4
        ? 'grid-cols-4'
        : 'grid-cols-3';

  return (
    <div className={`grid ${gridCols} gap-2`}>
      {items.map((item) => (
        <StatCell key={item.label} label={item.label} value={item.value} highlight={item.highlight} />
      ))}
    </div>
  );
});
