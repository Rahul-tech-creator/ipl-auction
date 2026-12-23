import { Crown, ShieldCheck } from 'lucide-react';
import { formatCr } from '../lib/rules';
import { PlayerAvatar } from './PlayerAvatar';

export function GoatReveal({ teams }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold tracking-widest uppercase mb-4">
          <Crown className="w-3.5 h-3.5" />
          Pre-Auction Icon Reveal
        </div>
        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
          Retained Franchise <span className="text-red-500">GOATs</span>
        </h1>
        <p className="text-sm text-zinc-400 mt-2">
          Starting purse is <span className="text-amber-400 font-semibold">{formatCr(12500)}</span> per franchise. Live bidding begins momentarily.
        </p>
      </div>

      <div className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {teams.map((team) => {
          const goat = team.squad?.[0];
          return (
            <div
              key={team.code}
              className="glass-card rounded-2xl p-5 border-white/10 hover:border-amber-500/30 transition relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/10 rounded-full blur-2xl -mr-8 -mt-8" />
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-1 rounded-lg bg-red-600/20 border border-red-500/40 text-red-400 text-xs font-black tracking-wider">
                  {team.code}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
                  <Crown className="w-3 h-3" /> GOAT
                </span>
              </div>
              <div className="flex items-center gap-3">
                <PlayerAvatar
                  name={goat?.name}
                  imageUrl={goat?.imageUrl}
                  role={goat?.role}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="text-xs text-zinc-400 truncate">{team.ownerName}</div>
                  <div className="text-lg font-extrabold text-white truncate">{goat?.name}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-3 text-xs text-zinc-400">
                <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-semibold text-zinc-200">
                  {goat?.role}
                </span>
                <span>{goat?.isOverseas ? 'Overseas' : 'Indian'}</span>
              </div>
              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-zinc-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" /> Purse Ready
                </span>
                <span className="text-amber-400 font-bold">{formatCr(team.purse)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
