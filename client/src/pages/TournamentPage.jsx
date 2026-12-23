import { Crown, Trophy, Play, ArrowLeft, Shield } from 'lucide-react';
import { VoiceChatBar } from '../components/VoiceChatBar';

export function TournamentPage({ state, clientId, voice, onStartMatch, onBackHome }) {
  const tournament = state.tournament;
  const isHost = state.hostId === clientId;

  if (!tournament) return null;

  const groupedRounds = {};
  for (const m of tournament.matches || []) {
    const key = m.stage;
    if (!groupedRounds[key]) groupedRounds[key] = [];
    groupedRounds[key].push(m);
  }

  return (
    <div className="min-h-screen px-4 py-6 max-w-7xl mx-auto">
      <div className="glass-card rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-amber-400">
            <Trophy className="w-3.5 h-3.5" />
            Live Tournament • {tournament.formatOvers}-Over Format
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-0.5">
            Bracket & <span className="text-red-500">Points Table</span>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <VoiceChatBar voice={voice} compact />
          <button
            onClick={onBackHome}
            className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-bold text-white flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Home
          </button>
        </div>
      </div>

      {tournament.championCode && (
        <div className="glass-card rounded-3xl p-8 mb-6 border-amber-500/50 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(245,158,11,0.18),transparent_60%)] pointer-events-none" />
          <Crown className="w-12 h-12 text-amber-400 mx-auto mb-3" />
          <div className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">
            Tournament Champion
          </div>
          <div className="text-4xl sm:text-5xl font-black text-white mt-2">
            {tournament.championCode}
          </div>
          {tournament.runnerUpCode && (
            <div className="text-sm text-zinc-400 mt-2">
              Runner-Up: <strong className="text-red-400">{tournament.runnerUpCode}</strong>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          {Object.entries(groupedRounds).map(([stage, list]) => (
            <div key={stage} className="glass-card rounded-2xl p-5">
              <div className="text-xs font-black uppercase tracking-wider text-zinc-300 mb-3 flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-red-500" />
                <span>{stage}</span>
              </div>
              <div className="space-y-3">
                {list.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
                      m.status === 'COMPLETED'
                        ? 'bg-zinc-950/60 border-white/10'
                        : m.status === 'READY'
                          ? 'bg-red-950/20 border-red-500/40'
                          : 'bg-zinc-950/40 border-white/5 opacity-60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-base font-black text-white">
                        <span className={m.winnerCode === m.teamACode ? 'text-amber-400' : ''}>
                          {m.teamACode || 'TBD'}
                        </span>
                        <span className="text-xs text-zinc-500 font-semibold">VS</span>
                        <span className={m.winnerCode === m.teamBCode ? 'text-amber-400' : ''}>
                          {m.teamBCode || 'TBD'}
                        </span>
                      </div>
                      {m.summary && (
                        <div className="text-[11px] text-amber-400 mt-1 font-semibold">{m.summary}</div>
                      )}
                    </div>

                    <div>
                      {m.status === 'READY' && isHost && (
                        <button
                          onClick={() => onStartMatch(m.id)}
                          className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 transition active:scale-95"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" /> Play Match
                        </button>
                      )}
                      {m.status === 'READY' && !isHost && (
                        <span className="text-[11px] text-zinc-400 font-semibold">Ready (Host starts)</span>
                      )}
                      {m.status === 'COMPLETED' && (
                        <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                          WON: {m.winnerCode}
                        </span>
                      )}
                      {m.status === 'PENDING' && (
                        <span className="text-[10px] text-zinc-500 font-semibold uppercase">Pending</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5">
          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/10 text-xs font-black uppercase tracking-wider text-zinc-300">
              Points Table
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[10px] uppercase text-zinc-500 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-2.5">Team</th>
                    <th className="px-2 py-2.5 text-center">M</th>
                    <th className="px-2 py-2.5 text-center">W</th>
                    <th className="px-2 py-2.5 text-center">L</th>
                    <th className="px-2 py-2.5 text-center">Pts</th>
                    <th className="px-3 py-2.5 text-right">NRR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(tournament.standings || []).map((row, idx) => (
                    <tr key={row.code} className={idx < 4 ? 'bg-red-950/10' : ''}>
                      <td className="px-4 py-3">
                        <div className="font-black text-white">{row.code}</div>
                        <div className="text-[10px] text-zinc-500">{row.ownerName}</div>
                      </td>
                      <td className="px-2 py-3 text-center text-zinc-300">{row.played}</td>
                      <td className="px-2 py-3 text-center text-white font-bold">{row.won}</td>
                      <td className="px-2 py-3 text-center text-zinc-400">{row.lost}</td>
                      <td className="px-2 py-3 text-center text-amber-400 font-black">{row.pts}</td>
                      <td className="px-3 py-3 text-right font-mono text-zinc-300">
                        {row.nrr >= 0 ? `+${row.nrr.toFixed(2)}` : row.nrr.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
