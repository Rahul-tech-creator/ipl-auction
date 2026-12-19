import { formatCr } from '../lib/rules';

export function StampOverlay({ result }) {
  if (!result) return null;
  const isSold = result.type === 'SOLD';

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-black/45 backdrop-blur-[2px]">
      <div className="animate-stampSlam flex flex-col items-center text-center">
        <div
          className={`px-10 py-4 rounded-2xl border-4 font-black tracking-[0.22em] text-5xl sm:text-7xl shadow-2xl ${
            isSold
              ? 'border-amber-400 text-amber-400 bg-zinc-950/90 shadow-amber-500/20'
              : 'border-red-500 text-red-500 bg-zinc-950/90 shadow-red-600/20'
          }`}
        >
          {isSold ? 'SOLD' : 'UNSOLD'}
        </div>
        <div className="mt-4 glass-card px-6 py-3 rounded-xl">
          <div className="text-lg sm:text-xl font-bold text-white">{result.playerName}</div>
          {isSold ? (
            <div className="text-sm font-semibold text-amber-400 mt-0.5">
              {result.teamCode} • {formatCr(result.price)}
            </div>
          ) : (
            <div className="text-sm text-zinc-400 mt-0.5">Added to unsold pool</div>
          )}
        </div>
      </div>
    </div>
  );
}
