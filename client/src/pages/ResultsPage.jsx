import { ArrowLeft, Crown, Trophy, ShieldCheck } from 'lucide-react';
import { formatCr } from '../lib/rules';

export function ResultsPage({ state, onBackHome }) {
  const ranked = [...(state.teams || [])].sort(
    (a, b) => (b.squadStrength || 0) - (a.squadStrength || 0)
  );
  const champion = ranked[0];

  return (
    <div className="min-h-screen px-4 py-8 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest mb-2">
            <Trophy className="w-3.5 h-3.5" />
            Auction Complete • Room {state.roomCode}
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white">
            Final Squad <span className="text-red-500">Standings</span>
          </h1>
          {champion && (
            <p className="text-sm text-zinc-400 mt-1">
              Top-rated squad:{' '}
              <span className="text-amber-400 font-bold">{champion.name}</span> ({champion.squadStrength} rating)
            </p>
          )}
        </div>

        <button
          onClick={onBackHome}
          className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white text-sm font-semibold flex items-center gap-2 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {ranked.map((team, idx) => {
          const stats = team.stats || {
            batCount: (team.squad || []).filter((p) => p.role === 'BAT').length,
            bowlCount: (team.squad || []).filter((p) => p.role === 'BOWL').length,
            allCount: (team.squad || []).filter((p) => p.role === 'ALL').length,
            wkCount: (team.squad || []).filter((p) => p.role === 'WK').length,
            overseasCount: (team.squad || []).filter((p) => p.isOverseas).length
          };

          return (
            <div key={team.code} className="glass-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black px-2 py-0.5 rounded bg-red-600/20 border border-red-500/40 text-red-400">
                      #{idx + 1} {team.code}
                    </span>
                    <span className="text-xs text-zinc-400">{team.ownerName}</span>
                  </div>
                  <h2 className="text-xl font-black text-white mt-1">{team.name}</h2>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Strength</div>
                  <div className="text-2xl font-black text-amber-400">{team.squadStrength || 0}</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mb-4">
                <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-2.5 text-center">
                  <div className="text-[10px] text-zinc-500 uppercase font-semibold">Total Spent</div>
                  <div className="text-sm font-bold text-white mt-0.5">{formatCr(team.totalSpent)}</div>
                </div>
                <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-2.5 text-center">
                  <div className="text-[10px] text-zinc-500 uppercase font-semibold">Remaining</div>
                  <div className="text-sm font-bold text-amber-400 mt-0.5">{formatCr(team.purse)}</div>
                </div>
                <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-2.5 text-center">
                  <div className="text-[10px] text-zinc-500 uppercase font-semibold">Overseas</div>
                  <div className="text-sm font-bold text-white mt-0.5">{stats.overseasCount}/4</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300 mb-4">
                <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">BAT: {stats.batCount}</span>
                <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">BOWL: {stats.bowlCount}</span>
                <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">ALL: {stats.allCount}</span>
                <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">WK: {stats.wkCount}</span>
                <span className="ml-auto inline-flex items-center gap-1 text-zinc-400">
                  <ShieldCheck className="w-3.5 h-3.5" /> {team.squad?.length || 0}/11
                </span>
              </div>

              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {team.squad?.map((p, pIdx) => (
                  <div
                    key={`${p.name}-${pIdx}`}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950/55 border border-white/5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/5 text-zinc-300">
                        {p.role}
                      </span>
                      <span className="font-semibold text-white">{p.name}</span>
                      {p.isGoat && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                          <Crown className="w-2.5 h-2.5" /> GOAT
                        </span>
                      )}
                      {p.isOverseas && <span className="text-[10px] text-red-400 font-bold">OS</span>}
                    </div>
                    <span className="font-bold text-amber-400">
                      {p.isGoat ? 'Retained' : formatCr(p.soldPrice)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
