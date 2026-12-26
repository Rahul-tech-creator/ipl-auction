import { useState } from 'react';
import { ArrowLeft, Crown, Trophy, ShieldCheck, ShieldX, TrendingUp, AlertTriangle, Sparkles, Trash2 } from 'lucide-react';
import { formatCr } from '../lib/rules';
import { PlayerAvatar } from '../components/PlayerAvatar';

function MetricBar({ label, value, weightLabel, color = 'bg-red-500' }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-zinc-400 font-medium">
          {label} {weightLabel && <span className="text-[9px] text-zinc-500">({weightLabel})</span>}
        </span>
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

function RoleGroup({ title, players, badgeColor = 'text-zinc-300' }) {
  if (!players || players.length === 0) return null;
  return (
    <div>
      <div className={`text-[10px] font-black uppercase tracking-wider mb-1.5 ${badgeColor}`}>
        {title} ({players.length})
      </div>
      <div className="space-y-1">
        {players.map((p, idx) => (
          <div
            key={`${p.name}-${idx}`}
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950/55 border border-white/5 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <PlayerAvatar name={p.name} imageUrl={p.imageUrl} role={p.role} size="xs" />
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
}

export function ResultsPage({ state, clientId, onSimulateSeason, onCloseRoom, onBackHome }) {
  const [confirmClose, setConfirmClose] = useState(false);
  const allTeams = [...(state.teams || [])];
  const qualified = allTeams
    .filter((t) => !t.disqualified)
    .sort((a, b) => (b.analysis?.overallPower ?? b.squadStrength ?? 0) - (a.analysis?.overallPower ?? a.squadStrength ?? 0));
  const disqualified = allTeams.filter((t) => t.disqualified);
  const isHost = state.hostId === clientId;

  const winner = qualified[0];
  const runnerUp = qualified[1];
  const sim = state.seasonSimulation;

  return (
    <div className="min-h-screen px-4 py-8 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-widest mb-2">
            <Trophy className="w-3.5 h-3.5" />
            Auction Complete • Room {state.roomCode}
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white">
            Team Analysis & <span className="text-red-500">Winner Predictions</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Evaluated on each team&apos;s best valid Playing XI (max 4 OS, min 1 WK) plus Bench Depth bonus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onSimulateSeason && isHost && qualified.length >= 2 && (
            <button
              onClick={onSimulateSeason}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black flex items-center gap-1.5 transition shadow-lg shadow-amber-900/25 active:scale-95"
            >
              <Sparkles className="w-4 h-4" />
              <span>{sim ? 'Re-Simulate Season' : 'Simulate Season'}</span>
            </button>
          )}
          {isHost && onCloseRoom && (
            confirmClose ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setConfirmClose(false); onCloseRoom(); }}
                  className="px-3 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black transition"
                >
                  Confirm Close
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClose(false)}
                  className="px-2.5 py-2.5 rounded-xl bg-zinc-800 border border-white/10 text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClose(true)}
                className="px-3.5 py-2.5 rounded-xl bg-red-950/50 hover:bg-red-600/25 border border-red-500/40 text-red-300 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Close Room</span>
              </button>
            )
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

      {sim && sim.standings?.length > 0 && (
        <div className="glass-card rounded-3xl p-5 sm:p-6 mb-8 border-amber-500/40">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-black text-white">
                Instant Season Simulation — Champion:{' '}
                <span className="text-amber-400">{sim.championCode}</span>
              </h2>
            </div>
            {sim.runnerUpCode && (
              <span className="text-xs text-zinc-400">
                Runner-Up: <strong className="text-red-400">{sim.runnerUpCode}</strong>
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[10px] uppercase text-zinc-500 border-b border-white/10">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Team</th>
                  <th className="px-2 py-2 text-center">M</th>
                  <th className="px-2 py-2 text-center">W</th>
                  <th className="px-2 py-2 text-center">L</th>
                  <th className="px-2 py-2 text-center">Pts</th>
                  <th className="px-3 py-2 text-right">NRR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sim.standings.map((row, idx) => (
                  <tr key={row.code} className={idx === 0 ? 'bg-amber-500/10' : ''}>
                    <td className="px-3 py-2.5 font-mono text-zinc-400">{idx + 1}</td>
                    <td className="px-3 py-2.5">
                      <span className="font-black text-white">{row.code}</span>
                      <span className="text-zinc-500 text-[10px] ml-2">{row.ownerName}</span>
                    </td>
                    <td className="px-2 py-2.5 text-center text-zinc-300">{row.played}</td>
                    <td className="px-2 py-2.5 text-center text-white font-bold">{row.won}</td>
                    <td className="px-2 py-2.5 text-center text-zinc-400">{row.lost}</td>
                    <td className="px-2 py-2.5 text-center text-amber-400 font-black">{row.pts}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-zinc-300">
                      {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {winner && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <div className="glass-card rounded-3xl p-6 border-amber-500/40 relative overflow-hidden">
            <div className="absolute -top-12 -right-12 w-36 h-36 bg-amber-500/15 rounded-full blur-3xl" />
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-amber-400 mb-2">
              <Crown className="w-4 h-4" /> #1 Predicted Champion
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{winner.name}</div>
            <div className="text-xs text-zinc-400 mt-1">
              Owned by <strong className="text-white">{winner.ownerName}</strong> • {winner.code}
            </div>
            <div className="flex items-center gap-6 mt-4 pt-4 border-t border-white/10 text-xs">
              <div>
                <div className="text-zinc-500 uppercase text-[10px]">Win Probability</div>
                <div className="text-2xl font-black text-amber-400">{winner.analysis?.winProbability ?? 0}%</div>
              </div>
              <div>
                <div className="text-zinc-500 uppercase text-[10px]">Overall Score</div>
                <div className="text-2xl font-black text-white">{winner.analysis?.overallPower ?? winner.squadStrength}</div>
              </div>
            </div>
          </div>

          {runnerUp && (
            <div className="glass-card rounded-3xl p-6 border-red-500/30 relative overflow-hidden">
              <div className="absolute -top-12 -right-12 w-36 h-36 bg-red-600/15 rounded-full blur-3xl" />
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-red-400 mb-2">
                <TrendingUp className="w-4 h-4" /> #2 Runner-Up
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">{runnerUp.name}</div>
              <div className="text-xs text-zinc-400 mt-1">
                Owned by <strong className="text-white">{runnerUp.ownerName}</strong> • {runnerUp.code}
              </div>
              <div className="flex items-center gap-6 mt-4 pt-4 border-t border-white/10 text-xs">
                <div>
                  <div className="text-zinc-500 uppercase text-[10px]">Win Probability</div>
                  <div className="text-2xl font-black text-red-400">{runnerUp.analysis?.winProbability ?? 0}%</div>
                </div>
                <div>
                  <div className="text-zinc-500 uppercase text-[10px]">Overall Score</div>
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
            const squad = team.squad || [];
            const benchSet = new Set(a.benchIds || []);
            const xiSquad = squad.filter((p) => !benchSet.has(p.id || p.name));
            const benchSquad = squad.filter((p) => benchSet.has(p.id || p.name));

            const bats = xiSquad.filter((p) => p.role === 'BAT');
            const wks = xiSquad.filter((p) => p.role === 'WK');
            const alls = xiSquad.filter((p) => p.role === 'ALL');
            const bowls = xiSquad.filter((p) => p.role === 'BOWL');

            const stats = team.stats || {
              batCount: squad.filter((p) => p.role === 'BAT').length,
              bowlCount: squad.filter((p) => p.role === 'BOWL').length,
              allCount: squad.filter((p) => p.role === 'ALL').length,
              wkCount: squad.filter((p) => p.role === 'WK').length,
              overseasCount: squad.filter((p) => p.isOverseas).length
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
                    <div className="text-[10px] text-zinc-400 font-semibold">
                      Score: <span className="text-white">{a.overallPower ?? team.squadStrength}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 mb-4 p-3.5 rounded-2xl bg-zinc-950/60 border border-white/5">
                  <MetricBar label="Batting Power" weightLabel="32%" value={a.battingPower ?? 0} color="bg-amber-400" />
                  <MetricBar label="Bowling Attack" weightLabel="32%" value={a.bowlingAttack ?? 0} color="bg-red-500" />
                  <MetricBar label="All-Rounder Depth" weightLabel="16%" value={a.allRounderDepth ?? 0} color="bg-red-400" />
                  <MetricBar label="Squad Balance" weightLabel="20%" value={a.squadBalance ?? 0} color="bg-white" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-zinc-950/50 border border-white/5">
                    <div className="text-[10px] uppercase tracking-wider text-amber-400 font-bold mb-1">Strengths</div>
                    {(a.strengths || []).map((s, i) => (
                      <div key={i} className="text-zinc-300 leading-snug">• {s}</div>
                    ))}
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-950/50 border border-white/5">
                    <div className="text-[10px] uppercase tracking-wider text-red-400 font-bold mb-1">Weaknesses / Watch-outs</div>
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
                    <div className="text-sm font-bold text-white mt-0.5">{stats.overseasCount}/5</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300 mb-3">
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">BAT {stats.batCount}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">WK {stats.wkCount}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">ALL {stats.allCount}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10">BOWL {stats.bowlCount}</span>
                  {a.benchDepthBonus > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-bold">
                      Bench +{a.benchDepthBonus}
                    </span>
                  )}
                  <span className="ml-auto inline-flex items-center gap-1 text-zinc-400">
                    <ShieldCheck className="w-3.5 h-3.5" /> {squad.length}/15
                  </span>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  <RoleGroup title="Batters" players={bats} badgeColor="text-red-400" />
                  <RoleGroup title="Wicketkeepers" players={wks} badgeColor="text-amber-300" />
                  <RoleGroup title="All-Rounders" players={alls} badgeColor="text-amber-400" />
                  <RoleGroup title="Bowlers" players={bowls} badgeColor="text-zinc-300" />
                  {benchSquad.length > 0 && (
                    <div className="pt-2 border-t border-white/10">
                      <RoleGroup title="Bench / Subs" players={benchSquad} badgeColor="text-zinc-500" />
                    </div>
                  )}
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
                  <span>Squad: <strong className="text-white">{team.squad?.length || 0}/15</strong></span>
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
