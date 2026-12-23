import { useState } from 'react';
import { Trophy, Clock, ArrowLeft, Flame, Eye } from 'lucide-react';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { VoiceChatBar } from '../components/VoiceChatBar';
import { ChatPanel } from '../components/ChatPanel';

const BAT_OPTIONS = [
  { id: 'DEFEND', label: 'Defend', desc: 'Safe / Low risk' },
  { id: 'ROTATE', label: 'Rotate Strike', desc: 'Steady 1–2s' },
  { id: 'ATTACK', label: 'Attack / Loft', desc: 'Boundary hunt' },
  { id: 'POWER_HIT', label: 'Power Hit (6!)', desc: 'Max risk / SIX' }
];

const BOWL_OPTIONS = [
  { id: 'YORKER', label: 'Yorker', desc: 'Hits toes' },
  { id: 'BOUNCER', label: 'Bouncer', desc: 'Short & fierce' },
  { id: 'GOOD_LENGTH', label: 'Good Length', desc: 'Disciplined' },
  { id: 'SLOWER', label: 'Slower Ball', desc: 'Deceptive pace' },
  { id: 'SPIN', label: 'Spinner / Flight', desc: 'Turn & drift' }
];

function pillStyle(label) {
  if (label === '6') return 'bg-amber-500 text-zinc-950 font-black';
  if (label === '4') return 'bg-red-600 text-white font-black';
  if (label === 'W') return 'bg-red-950 border border-red-500 text-red-400 font-black';
  return 'bg-zinc-900 border border-white/15 text-zinc-200 font-bold';
}

export function MatchPage({
  state,
  clientId,
  voice,
  onTossCall,
  onTossDecision,
  onSelectOpeners,
  onSelectBowler,
  onSelectNextBatter,
  onPickBall,
  onBackToBracket,
  onSendChat,
  onSendReaction
}) {
  const match = state.activeMatch;
  const isHost = state.hostId === clientId;
  const [opener1, setOpener1] = useState('');
  const [opener2, setOpener2] = useState('');

  if (!match) return null;

  const batTeam = match.battingCode === match.teamA.code ? match.teamA : match.teamB;
  const bowlTeam = match.bowlingCode === match.teamA.code ? match.teamA : match.teamB;
  const isBattingUser = batTeam?.ownerId === clientId;
  const isBowlingUser = bowlTeam?.ownerId === clientId;
  const isCaller = match.teamA.ownerId === clientId || isHost;
  const tossWinnerTeam = match.toss?.winnerCode === match.teamA.code ? match.teamA : match.teamB;
  const isTossWinner = tossWinnerTeam?.ownerId === clientId || isHost;
  const isSpectator =
    match.teamA.ownerId !== clientId && match.teamB.ownerId !== clientId;

  const availableBatters = (batTeam?.squad || []).filter(
    (p) => !match.outBatterIds?.includes(p.id) && p.id !== match.nonStriker?.id
  );
  const availableBowlers = (bowlTeam?.squad || []).filter((p) => p.id !== match.lastBowlerId);

  const last = match.lastBall;
  const flashBig =
    last && (last.outcome === 6 || last.outcome === 4 || last.isWicket);

  return (
    <div className="min-h-screen px-3 sm:px-5 py-4 max-w-[1440px] mx-auto">
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 rounded-lg bg-red-600/20 border border-red-500/40 text-red-400 text-xs font-black uppercase">
            {match.isSuperOver ? 'SUPER OVER' : match.stage}
          </div>
          <div className="text-xs text-zinc-300 font-semibold">
            {match.teamA.code} vs {match.teamB.code} • {match.formatOvers} Overs •{' '}
            <span className="text-amber-400">{match.pitch}</span>
          </div>
          {isSpectator && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-zinc-300 font-bold">
              <Eye className="w-3 h-3" /> Spectator
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <VoiceChatBar voice={voice} compact />
          {isHost && match.phase === 'COMPLETED' && (
            <button
              onClick={onBackToBracket}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Bracket
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 flex flex-col gap-5">
          {match.phase !== 'TOSS' && match.phase !== 'TOSS_DECISION' && (
            <div className="glass-card rounded-3xl p-5 sm:p-6 relative overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-zinc-400 font-bold">
                    {match.battingCode} Batting • Innings {match.inningsNumber}
                  </div>
                  <div className="flex items-baseline gap-3 mt-1">
                    <span className="text-5xl font-black text-white tracking-tight">
                      {match.runs}/{match.wickets}
                    </span>
                    <span className="text-lg font-mono font-bold text-amber-400">
                      ({match.oversText} / {match.formatOvers})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 mt-1.5">
                    <span>CRR: <strong className="text-white">{match.crr}</strong></span>
                    {match.target !== null && (
                      <>
                        <span>Target: <strong className="text-amber-400">{match.target}</strong></span>
                        <span>Need <strong className="text-white">{match.runsNeeded}</strong> in <strong className="text-white">{match.ballsLeft}</strong>b (RRR {match.rrr})</span>
                      </>
                    )}
                  </div>
                </div>

                {match.phase === 'BALL_PICK' && (
                  <div className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center ${
                    match.ballTimer <= 3 ? 'border-red-500 bg-red-600/20 text-red-400 animate-timerPulse' : 'border-white/15 bg-zinc-950/80 text-white'
                  }`}>
                    <Clock className="w-3 h-3 opacity-70" />
                    <span className="text-2xl font-black font-mono leading-none">{match.ballTimer}</span>
                  </div>
                )}
              </div>

              {(match.striker || match.bowler) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-5 pt-4 border-t border-white/10">
                  {match.striker && (
                    <div className="flex items-center gap-2.5 bg-zinc-950/60 border border-amber-500/30 rounded-xl px-3 py-2">
                      <PlayerAvatar name={match.striker.name} imageUrl={match.striker.imageUrl} role={match.striker.role} size="xs" />
                      <div className="min-w-0">
                        <div className="text-[9px] text-amber-400 uppercase font-bold">On Strike *</div>
                        <div className="text-xs font-bold text-white truncate">{match.striker.name}</div>
                      </div>
                    </div>
                  )}
                  {match.nonStriker && (
                    <div className="flex items-center gap-2.5 bg-zinc-950/60 border border-white/10 rounded-xl px-3 py-2">
                      <PlayerAvatar name={match.nonStriker.name} imageUrl={match.nonStriker.imageUrl} role={match.nonStriker.role} size="xs" />
                      <div className="min-w-0">
                        <div className="text-[9px] text-zinc-500 uppercase font-bold">Non-Striker</div>
                        <div className="text-xs font-bold text-zinc-200 truncate">{match.nonStriker.name}</div>
                      </div>
                    </div>
                  )}
                  {match.bowler && (
                    <div className="flex items-center gap-2.5 bg-zinc-950/60 border border-red-500/30 rounded-xl px-3 py-2">
                      <PlayerAvatar name={match.bowler.name} imageUrl={match.bowler.imageUrl} role={match.bowler.role} size="xs" />
                      <div className="min-w-0">
                        <div className="text-[9px] text-red-400 uppercase font-bold">Bowling</div>
                        <div className="text-xs font-bold text-white truncate">{match.bowler.name}</div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold mr-1">This Over:</span>
                {(match.currentOverBalls || []).length === 0 && (
                  <span className="text-[11px] text-zinc-600">New over</span>
                )}
                {(match.currentOverBalls || []).map((b, i) => (
                  <span key={i} className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${pillStyle(b)}`}>
                    {b}
                  </span>
                ))}
              </div>
            </div>
          )}

          {flashBig && last && (
            <div className={`rounded-2xl px-5 py-3 border text-center font-black tracking-wider text-lg ${
              last.isWicket
                ? 'bg-red-950/80 border-red-500 text-red-400'
                : last.outcome === 6
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-red-600/20 border-red-500 text-white'
            }`}>
              <Flame className="w-4 h-4 inline mr-2" />
              {last.isWicket ? 'WICKET!' : last.outcome === 6 ? 'MASSIVE SIX!' : 'CRACKING FOUR!'}
            </div>
          )}

          <div className="glass-card rounded-3xl p-6">
            {match.phase === 'TOSS' && (
              <div className="text-center py-6">
                <div className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-2">Coin Toss</div>
                <h2 className="text-2xl font-black text-white mb-4">
                  {match.teamA.code} ({match.teamA.ownerName}) calls the toss!
                </h2>
                {isCaller ? (
                  <div className="flex items-center justify-center gap-4">
                    <button onClick={() => onTossCall('HEADS')} className="px-8 py-3.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-sm">HEADS</button>
                    <button onClick={() => onTossCall('TAILS')} className="px-8 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm">TAILS</button>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">Waiting for {match.teamA.ownerName} to call Heads or Tails...</p>
                )}
              </div>
            )}

            {match.phase === 'TOSS_DECISION' && (
              <div className="text-center py-6">
                <div className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-2">
                  Coin landed {match.toss.coinResult}!
                </div>
                <h2 className="text-2xl font-black text-white mb-4">
                  {match.toss.winnerCode} won the toss! Choose to:
                </h2>
                {isTossWinner ? (
                  <div className="flex items-center justify-center gap-4">
                    <button onClick={() => onTossDecision('BAT')} className="px-8 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm">BAT FIRST</button>
                    <button onClick={() => onTossDecision('BOWL')} className="px-8 py-3.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-sm">BOWL FIRST</button>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">Waiting for {match.toss.winnerCode} decision...</p>
                )}
              </div>
            )}

            {match.phase === 'OPENING_PICK' && (
              <div>
                <h2 className="text-lg font-black text-white mb-3">
                  {match.battingCode}: Select Opening Pair
                </h2>
                {isBattingUser || isHost ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={opener1}
                        onChange={(e) => setOpener1(e.target.value)}
                        className="bg-zinc-950 border border-white/10 rounded-xl px-3 py-3 text-xs text-white"
                      >
                        <option value="">Select Striker...</option>
                        {batTeam.squad.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.role})</option>
                        ))}
                      </select>
                      <select
                        value={opener2}
                        onChange={(e) => setOpener2(e.target.value)}
                        className="bg-zinc-950 border border-white/10 rounded-xl px-3 py-3 text-xs text-white"
                      >
                        <option value="">Select Non-Striker...</option>
                        {batTeam.squad.filter((p) => p.id !== opener1).map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.role})</option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={() => onSelectOpeners(opener1 || batTeam.squad[0].id, opener2 || batTeam.squad[1].id)}
                      className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black"
                    >
                      Send Openers to Crease
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">Waiting for {match.battingCode} to select openers...</p>
                )}
              </div>
            )}

            {match.phase === 'BOWLER_PICK' && (
              <div>
                <h2 className="text-lg font-black text-white mb-3">
                  {match.bowlingCode}: Choose Bowler for Over {match.overs + 1}
                </h2>
                {isBowlingUser || isHost ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {availableBowlers.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => onSelectBowler(p.id)}
                        className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-950/70 hover:bg-red-600/20 border border-white/10 hover:border-red-500/40 text-left transition"
                      >
                        <PlayerAvatar name={p.name} imageUrl={p.imageUrl} role={p.role} size="xs" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{p.name}</div>
                          <div className="text-[10px] text-zinc-400">{p.role}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">Waiting for {match.bowlingCode} to choose a bowler...</p>
                )}
              </div>
            )}

            {match.phase === 'NEXT_BATTER' && (
              <div>
                <h2 className="text-lg font-black text-white mb-3">
                  WICKET! {match.battingCode}: Choose Next Batter
                </h2>
                {isBattingUser || isHost ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {availableBatters.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => onSelectNextBatter(p.id)}
                        className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-950/70 hover:bg-amber-500/20 border border-white/10 hover:border-amber-500/40 text-left transition"
                      >
                        <PlayerAvatar name={p.name} imageUrl={p.imageUrl} role={p.role} size="xs" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{p.name}</div>
                          <div className="text-[10px] text-zinc-400">{p.role}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">Waiting for {match.battingCode} to send next batter...</p>
                )}
              </div>
            )}

            {match.phase === 'BALL_PICK' && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="text-sm font-black uppercase tracking-wider text-white">
                    Choose Next Ball Tactics (Simultaneous Lock)
                  </h2>
                  <div className="flex items-center gap-2 text-[10px] font-bold">
                    <span className={`px-2 py-0.5 rounded-full border ${match.hasPendingIntent ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-white/5 border-white/10 text-zinc-500'}`}>
                      BAT: {match.hasPendingIntent ? 'LOCKED' : 'PICKING'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full border ${match.hasPendingDelivery ? 'bg-red-600/20 border-red-400 text-red-300' : 'bg-white/5 border-white/10 text-zinc-500'}`}>
                      BOWL: {match.hasPendingDelivery ? 'LOCKED' : 'PICKING'}
                    </span>
                  </div>
                </div>

                {isBattingUser && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {BAT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        disabled={match.hasPendingIntent}
                        onClick={() => onPickBall({ intent: opt.id })}
                        className="p-3.5 rounded-2xl bg-zinc-950/80 hover:bg-amber-500/20 disabled:opacity-40 border border-white/10 hover:border-amber-500/50 text-left transition active:scale-95"
                      >
                        <div className="text-xs font-black text-amber-400">{opt.label}</div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                )}

                {isBowlingUser && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {BOWL_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        disabled={match.hasPendingDelivery}
                        onClick={() => onPickBall({ delivery: opt.id })}
                        className="p-3.5 rounded-2xl bg-zinc-950/80 hover:bg-red-600/25 disabled:opacity-40 border border-white/10 hover:border-red-500/50 text-left transition active:scale-95"
                      >
                        <div className="text-xs font-black text-red-400">{opt.label}</div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                )}

                {isSpectator && (
                  <p className="text-xs text-zinc-400 text-center py-4">
                    Watching {match.battingCode} vs {match.bowlingCode} live — players are locking tactics!
                  </p>
                )}
              </div>
            )}

            {match.phase === 'COMPLETED' && (
              <div className="text-center py-6">
                <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-3" />
                <div className="text-xs font-black uppercase tracking-widest text-amber-400">Match Result</div>
                <h2 className="text-3xl font-black text-white mt-1">{match.resultSummary}</h2>
                {isHost && (
                  <button
                    onClick={onBackToBracket}
                    className="mt-5 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm"
                  >
                    Return to Tournament Bracket
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="glass-card rounded-3xl p-5">
            <div className="text-xs font-black uppercase tracking-wider text-zinc-300 mb-3">
              Live Ball-by-Ball Commentary
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(match.ballLog || []).length === 0 && (
                <p className="text-xs text-zinc-500 text-center py-4">No deliveries bowled yet.</p>
              )}
              {(match.ballLog || []).map((b) => (
                <div key={b.id} className="flex items-start gap-3 px-3 py-2 rounded-xl bg-zinc-950/60 border border-white/5 text-xs">
                  <span className="font-mono text-zinc-500 shrink-0">{b.overLabel}</span>
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] shrink-0 ${pillStyle(b.isWicket ? 'W' : String(b.runs))}`}>
                    {b.isWicket ? 'W' : b.runs}
                  </span>
                  <span className="text-zinc-200 leading-snug">{b.commentary}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <ChatPanel
            messages={state.chatLog || []}
            onSendChat={onSendChat}
            onSendReaction={onSendReaction}
            className="h-[calc(100vh-120px)] sticky top-4"
          />
        </div>
      </div>
    </div>
  );
}
