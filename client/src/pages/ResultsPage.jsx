import { useState } from 'react';
import { ArrowLeft, Crown, Trophy, ShieldCheck, ShieldX, TrendingUp, AlertTriangle, Play } from 'lucide-react';
import { formatCr } from '../lib/rules';
import { PlayerAvatar } from '../components/PlayerAvatar';

function MetricBar({ label, value, color = 'bg-red-500' }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-zinc-400 font-medium">{label}</span>
        <span className="text-white font-bold">{value}/100</span>
      </div>
      <div className="h-1.5 rounded-full bg-zinc-950 border border-white/5 overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

function tierBadgeStyle(tier) {
  if (tier === 'Title Contender') return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
  if (tier === 'Playoff Material') return 'bg-red-600/20 text-red-300 border-red-500/40';
  if (tier === 'Disqualified') return 'bg-red-950 text-red-400 border-red-600/60';
  return 'bg-white/5 text-zinc-300 border-white/15';
}

export function ResultsPage({ state, clientId, onPlayTournament, onBackHome }) {
  const [formatOvers, setFormatOvers] = useState(5);
  const allTeams = [...(state.teams || [])];
  const qualified = allTeams
    .filter((t) => !t.disqualified)
    .sort((a, b) => (b.analysis?.overallPower ?? b.squadStrength ?? 0) - (a.analysis?.overallPower ?? a.squadStrength ?? 0));
  const disqualified = allTeams.filter((t) => t.disqualified);
  const isHost = state.hostId === clientId;

  const winner = qualified[0];
  const runnerUp = qualified[1];

  return (
    <div className="min-h-screen px-4 py-8 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest mb-2">
            <Trophy className="w-3.5 h-3.5" />
            Auction Complete • Room {state.roomCode}
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white">
            Team Analysis & <span className="text-red-500">Predictions</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Deep cricket projection across Batting Power, Bowling Attack, All-Rounder Depth & Balance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onPlayTournament && isHost && qualified.length >= 2 && (
            <div className="flex items-center gap-2 glass-subtle px-2.5 py-1.5 rounded-xl">
              <select
                value={formatOvers}
                onChange={(e) => setFormatOvers(Number(e.target.value))}
                className="bg-zinc-950 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-amber-400 font-bold"
              >
                <option value={2}>2-Over Blitz</option>
                <option value={5}>5-Over Classic</option>
                <option value={10}>10-Over Full</option>
              </select>
              <button
                onClick={() => onPlayTournament(formatOvers)}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-black flex items-center gap-1.5 transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Play Tournament
              </button>
            </div>
          )}
          <button
            onClick={onBackHome}
            className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white text-sm font-semibold flex items-center gap-2 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>
        </div>
      </div>

      {winner && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <div className="glass-card rounded-3xl p-6 border-amber-500/40 relative overflow-hidden">
            <div className="absolute -top-12 -right-12 w-36 h-36 bg-amber-500/15 rounded-full blur-3xl" />
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-amber-400 mb-2">
              <Crown className="w-4 h-4" /> Predicted League Winner
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{winner.name}</div>
            <div className="text-xs text-zinc-400 mt-1">
              Owned by <strong className="text-white">{winner.ownerName}</strong> • {winner.code}
            </div>
            <div className="flex items-center gap-4 mt-4 pt-4 border-t border-white/10 text-xs">
              <div>
                <div className="text-zinc-500 uppercase text-[10px]">Win Probability</div>
                <div className="text-2xl font-black text-amber-400">{winner.analysis?.winProbability ?? 0}%</div>
              </div>
              <div>
                <div className="text-zinc-500 uppercase text-[10px]">Power Index</div>
                <div className="text-2xl font-black text-white">{winner.analysis?.overallPower ?? winner.squadStrength}</div>
              </div>
            </div>
          </div>

          {runnerUp && (
            <div className="glass-card rounded-3xl p-6 border-red-500/30 relative overflow-hidden">
              <div className="absolute -top-12 -right-12 w-36 h-36 bg-red-600/15 rounded-full blur-3xl" />
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-red-400 mb-2">
                <TrendingUp className="w-4 h-4" /> Predicted Runner-Up
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">{runnerUp.name}</div>
              <div className="text-xs text-zinc-400 mt-1">
                Owned by <strong className="text-white">{runnerUp.ownerName}</strong> • {runnerUp.code}
              </div>
              <div className="flex items-center gap-4 mt-4 pt-4 border-t border-white/10 text-xs">
                <div>
                  <div className="text-zinc-500 uppercase text-[10px]">Win Probability</div>
                  <div className="text-2xl font-black text-red-400">{runnerUp.analysis?.winProbability ?? 0}%</div>
                </div>
                <div>
                  <div className="text-zinc-500 uppercase text-[10px]">Power Index</div>
                  <div className="text-2xl font-black text-white">{runnerUp.analysis?.overallPower ?? runnerUp.squadStrength}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {qualified.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
          {qualified.map((team, idx) => {
            const a = team.analysis || {};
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
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black px-2 py-0.5 rounded bg-red-600/20 border border-red-500/40 text-red-400">
                        #{idx + 1} {team.code}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${tierBadgeStyle(a.tier)}`}>
                        {a.tier || 'Dark Horse'}
                      </span>
                      <span className="text-xs text-zinc-400">{team.ownerName}</span>
                    </div>
                    <h2 className="text-xl font-black text-white mt-1.5">{team.name}</h2>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Win Chance</div>
                    <div className="text-2xl font-black text-amber-400">{a.winProbability ?? 0}%</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 mb-4 p-3.5 rounded-2xl bg-zinc-950/60 border border-white/5">
                  <MetricBar label="Batting Power" value={a.battingPower ?? 0} color="bg-amber-400" />
                  <MetricBar label="Bowling Attack" value={a.bowlingAttack ?? 0} color="bg-red-500" />
                  <MetricBar label="All-Rounder Depth" value={a.allRounderDepth ?? 0} color="bg-red-400" />
                  <MetricBar label="Squad Balance" value={a.squadBalance ?? 0} color="bg-white" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-zinc-950/50 border border-white/5">
                    <div className="text-[10px] uppercase tracking-wider text-amber-400 font-bold mb-1">Strengths</div>
                    {(a.strengths || []).map((s, i) => (
                      <div key={i} className="text-zinc-300 leading-snug">• {s}</div>
                    ))}
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-950/50 border border-white/5">
                    <div className="text-[10px] uppercase tracking-wider text-red-400 font-bold mb-1">Watch-outs</div>
                    {(a.weaknesses || []).map((w, i) => (
                      <div key={i} className="text-zinc-300 leading-snug">• {w}</div>
                    ))}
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
                    <div className="text-sm font-bold text-white mt-0.5">{stats.overseasCount}/6</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300 mb-3">
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">BAT {stats.batCount}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">BOWL {stats.bowlCount}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">ALL {stats.allCount}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">WK {stats.wkCount}</span>
                  {a.benchDepthBonus > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-bold">
                      Bench +{a.benchDepthBonus}
                    </span>
                  )}
                  <span className="ml-auto inline-flex items-center gap-1 text-zinc-400">
                    <ShieldCheck className="w-3.5 h-3.5" /> {team.squad?.length || 0}/15
                  </span>
                </div>

                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {team.squad?.map((p, pIdx) => (
                    <div
                      key={`${p.name}-${pIdx}`}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950/55 border border-white/5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <PlayerAvatar name={p.name} imageUrl={p.imageUrl} role={p.role} size="xs" />
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/5 text-zinc-300 shrink-0">
                          {p.role}
                        </span>
                        <span className="font-semibold text-white truncate">{p.name}</span>
                        {p.isGoat && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                            <Crown className="w-2.5 h-2.5" /> GOAT
                          </span>
                        )}
                        {p.isOverseas && <span className="text-[10px] text-red-400 font-bold shrink-0">OS</span>}
                      </div>
                      <span className="font-bold text-amber-400 shrink-0 ml-2">
                        {p.isGoat ? 'Retained' : formatCr(p.soldPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {disqualified.length > 0 && (
        <div className="mt-8">
          <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-red-400 mb-4">
            <ShieldX className="w-4 h-4" />
            <span>Disqualified Teams ({disqualified.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {disqualified.map((team) => (
              <div
                key={team.code}
                className="glass-card rounded-2xl p-5 border-red-600/50 bg-red-950/15"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black px-2 py-0.5 rounded bg-red-600/30 border border-red-500/50 text-red-300">
                      {team.code}
                    </span>
                    <div className="text-lg font-bold text-white mt-1.5">{team.name}</div>
                    <div className="text-xs text-zinc-400">{team.ownerName}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-red-600/25 border border-red-500/50 text-red-300 text-[10px] font-black uppercase">
                    DISQUALIFIED
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs text-red-300 bg-red-950/50 border border-red-500/30 rounded-xl px-3 py-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{team.disqualifiedReason || 'Incomplete squad (< 11 players)'}</span>
                </div>
                <div className="mt-3 text-xs text-zinc-400 flex items-center justify-between">
                  <span>Squad: <strong className="text-white">{team.squad?.length || 0}/11</strong></span>
                  <span>Purse Left: <strong className="text-amber-400">{formatCr(team.purse)}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
