import { useEffect, useState } from 'react';
import { Trophy, Clock, ArrowLeft, Flame, Eye, Volume2, VolumeX, Shield, ArrowLeftRight } from 'lucide-react';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { VoiceChatBar } from '../components/VoiceChatBar';
import { ChatPanel } from '../components/ChatPanel';
import { CricketStadium } from '../components/CricketStadium';
import { PitchMapSelector } from '../components/PitchMapSelector';
import { TimingBar } from '../components/TimingBar';
import { PlayingXIPicker } from '../components/PlayingXIPicker';
import { playBatHitSound, playCrowdCheerSound, playWicketSound } from '../lib/sounds';

const BAT_OPTIONS = [
  { id: 'DEFEND', label: 'Defend', desc: 'Safe block' },
  { id: 'ROTATE', label: 'Push / Rotate', desc: 'Gap singles' },
  { id: 'ATTACK', label: 'Loft / Drive', desc: 'Boundaries' },
  { id: 'POWER_HIT', label: 'Slog / Power', desc: 'Max 6s!' }
];

const BOWL_OPTIONS = [
  { id: 'FAST_SEAM', label: 'Fast / Seam' },
  { id: 'OUTSWINGER', label: 'Outswinger' },
  { id: 'INSWINGER', label: 'Inswinger' },
  { id: 'SLOWER', label: 'Slower / Cutter' },
  { id: 'SPIN', label: 'Spin / Googly' }
];

const FIELD_OPTIONS = [
  { id: 'ATTACKING', label: 'Attacking' },
  { id: 'BALANCED', label: 'Balanced' },
  { id: 'DEATH_GUARD', label: 'Death Guard' },
  { id: 'OFF_TRAP', label: 'Off Trap' },
  { id: 'LEG_TRAP', label: 'Leg Trap' }
];

function pillStyle(label) {
  if (label === '6') return 'bg-amber-500 text-zinc-950 font-black';
  if (label === '4') return 'bg-red-600 text-white font-black';
  if (label === 'W') return 'bg-red-950 border border-red-500 text-red-400 font-black';
  if (label === 'WD' || label === 'NB') return 'bg-amber-500/20 border border-amber-400 text-amber-300 font-black text-[9px]';
  return 'bg-zinc-900 border border-white/15 text-zinc-200 font-bold';
}

export function MatchPage({
  state,
  clientId,
  voice,
  soundEnabled,
  onToggleSound,
  onTossCall,
  onTossDecision,
  onSelectOpeners,
  onSelectBowler,
  onSelectNextBatter,
  onSelectXI,
  onAutoPickXI,
  onUseImpactSub,
  onSetField,
  onPickBall,
  onBackToBracket,
  onSendChat,
  onSendReaction
}) {
  const match = state.activeMatch;
  const isHost = state.hostId === clientId;

  const [opener1, setOpener1] = useState('');
  const [opener2, setOpener2] = useState('');
  const [shotDirection, setShotDirection] = useState('STRAIGHT');
  const [shotIntent, setShotIntent] = useState('ROTATE');
  const [pitchLine, setPitchLine] = useState('OFF');
  const [pitchLength, setPitchLength] = useState('GOOD_LENGTH');
  const [delivery, setDelivery] = useState('FAST_SEAM');

  useEffect(() => {
    const b = match?.lastBall;
    if (!b || !soundEnabled) return;
    if (b.isWicket) playWicketSound(soundEnabled);
    else if (b.outcome === 6 || b.outcome === 4) {
      playBatHitSound(soundEnabled);
      playCrowdCheerSound(soundEnabled);
    } else if (!b.isExtra) {
      playBatHitSound(soundEnabled);
    }
  }, [match?.lastBall?.id]);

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
  const myMatchTeam =
    match.teamA.ownerId === clientId ? match.teamA : match.teamB.ownerId === clientId ? match.teamB : null;
  const canUseImpactSub = Boolean(
    myMatchTeam &&
      myMatchTeam.impactSubId &&
      !myMatchTeam.impactSubUsed &&
      match.phase !== 'TOSS' &&
      match.phase !== 'TOSS_DECISION' &&
      match.phase !== 'XI_PICK' &&
      match.phase !== 'COMPLETED'
  );

  const availableBatters = (batTeam?.squad || []).filter(
    (p) => !match.outBatterIds?.includes(p.id) && p.id !== match.nonStriker?.id
  );
  const availableBowlers = (bowlTeam?.squad || []).filter((p) => p.id !== match.lastBowlerId);

  const last = match.lastBall;
  const flashBig = last && (last.outcome === 6 || last.outcome === 4 || last.isWicket || last.extraType === 'NO_BALL');

  const handleLockShot = (timingGrade) => {
    if (match.hasPendingIntent) return;
    onPickBall({
      intent: shotIntent,
      direction: shotDirection,
      timing: timingGrade
    });
  };

  const handleBowlBall = () => {
    if (match.hasPendingDelivery) return;
    onPickBall({
      delivery,
      line: pitchLine,
      length: pitchLength,
      fieldPreset: match.fieldPreset
    });
  };

  return (
    <div className="min-h-screen px-3 sm:px-5 py-4 max-w-[1440px] mx-auto">
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-2.5 py-1 rounded-lg bg-red-600/20 border border-red-500/40 text-red-400 text-xs font-black uppercase">
            {match.isSuperOver ? 'SUPER OVER' : match.stage}
          </div>
          <div className="text-xs text-zinc-300 font-semibold">
            {match.teamA.code} vs {match.teamB.code} • {match.formatOvers} Ov •{' '}
            <span className="text-amber-400">{match.pitch}</span>
          </div>
          {match.isFreeHit && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-zinc-950 text-[10px] font-black animate-pulse">
              FREE HIT
            </span>
          )}
          {isSpectator && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-zinc-300 font-bold">
              <Eye className="w-3 h-3" /> Spectator
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canUseImpactSub && (
            <button
              type="button"
              onClick={() => onUseImpactSub(myMatchTeam.squad[myMatchTeam.squad.length - 1]?.id)}
              className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 text-xs font-black flex items-center gap-1.5 transition"
              title="Swap in your designated Impact Sub"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Impact Sub
            </button>
          )}
          <VoiceChatBar voice={voice} compact />
          <button
            type="button"
            onClick={onToggleSound}
            className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 transition"
            title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
          </button>
          {isHost && match.phase === 'COMPLETED' && (
            <button
              onClick={onBackToBracket}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Bracket
            </button>
          )}
        </div>
      </div>

      {match.phase === 'XI_PICK' ? (
        <div className="max-w-5xl mx-auto">
          {myMatchTeam ? (
            <PlayingXIPicker
              team={myMatchTeam}
              pitch={match.pitch}
              xiTimer={match.xiTimer ?? 30}
              onLockXI={(payload) => onSelectXI({ teamCode: myMatchTeam.code, ...payload })}
              onAutoPick={() => onAutoPickXI(myMatchTeam.code)}
            />
          ) : (
            <div className="glass-card rounded-3xl p-10 text-center">
              <h2 className="text-xl font-black text-white">Captains are selecting Playing XIs & Impact Subs...</h2>
              <p className="text-xs text-zinc-400 mt-1">Pitch: {match.pitch} • {match.xiTimer ?? 30}s left</p>
            </div>
          )}
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 flex flex-col gap-4">
          {match.phase !== 'TOSS' && match.phase !== 'TOSS_DECISION' && (
            <div className="glass-card rounded-3xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">
                    {match.battingCode} Batting • Inn {match.inningsNumber} • P&apos;ship {match.partnershipRuns}({match.partnershipBalls})
                  </div>
                  <div className="flex items-baseline gap-3 mt-0.5">
                    <span className="text-4xl sm:text-5xl font-black text-white tracking-tight">
                      {match.runs}/{match.wickets}
                    </span>
                    <span className="text-base sm:text-lg font-mono font-bold text-amber-400">
                      ({match.oversText} / {match.formatOvers})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 mt-1">
                    <span>CRR <strong className="text-white">{match.crr}</strong></span>
                    {match.target !== null && (
                      <>
                        <span>Target <strong className="text-amber-400">{match.target}</strong></span>
                        <span>Need <strong className="text-white">{match.runsNeeded}</strong> in <strong className="text-white">{match.ballsLeft}</strong>b (RRR {match.rrr})</span>
                      </>
                    )}
                  </div>
                </div>

                {match.phase === 'BALL_PICK' && (
                  <div className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 ${
                    match.ballTimer <= 3 ? 'border-red-500 bg-red-600/20 text-red-400 animate-timerPulse' : 'border-white/15 bg-zinc-950/80 text-white'
                  }`}>
                    <Clock className="w-3 h-3 opacity-70" />
                    <span className="text-2xl font-black font-mono leading-none">{match.ballTimer}</span>
                  </div>
                )}
              </div>

              {(match.striker || match.bowler) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/10">
                  {match.striker && (
                    <div className="flex items-center justify-between gap-2 bg-zinc-950/60 border border-amber-500/30 rounded-xl px-2.5 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <PlayerAvatar name={match.striker.name} imageUrl={match.striker.imageUrl} role={match.striker.role} size="xs" />
                        <div className="min-w-0">
                          <div className="text-[9px] text-amber-400 uppercase font-bold">Strike *</div>
                          <div className="text-xs font-bold text-white truncate">{match.striker.name}</div>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-amber-400 shrink-0">
                        {match.striker.matchRuns}({match.striker.matchBalls})
                      </span>
                    </div>
                  )}
                  {match.nonStriker && (
                    <div className="flex items-center justify-between gap-2 bg-zinc-950/60 border border-white/10 rounded-xl px-2.5 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <PlayerAvatar name={match.nonStriker.name} imageUrl={match.nonStriker.imageUrl} role={match.nonStriker.role} size="xs" />
                        <div className="min-w-0">
                          <div className="text-[9px] text-zinc-500 uppercase font-bold">Non-Striker</div>
                          <div className="text-xs font-bold text-zinc-200 truncate">{match.nonStriker.name}</div>
                        </div>
                      </div>
                      <span className="text-xs font-mono text-zinc-400 shrink-0">
                        {match.nonStriker.matchRuns}({match.nonStriker.matchBalls})
                      </span>
                    </div>
                  )}
                  {match.bowler && (
                    <div className="flex items-center gap-2 bg-zinc-950/60 border border-red-500/30 rounded-xl px-2.5 py-2">
                      <PlayerAvatar name={match.bowler.name} imageUrl={match.bowler.imageUrl} role={match.bowler.role} size="xs" />
                      <div className="min-w-0">
                        <div className="text-[9px] text-red-400 uppercase font-bold">Bowling</div>
                        <div className="text-xs font-bold text-white truncate">{match.bowler.name}</div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold mr-1">Over:</span>
                {(match.currentOverBalls || []).length === 0 && (
                  <span className="text-[11px] text-zinc-600">New over</span>
                )}
                {(match.currentOverBalls || []).map((b, i) => (
                  <span key={i} className={`min-w-[26px] h-6 px-1 rounded-full flex items-center justify-center text-[11px] ${pillStyle(b)}`}>
                    {b}
                  </span>
                ))}
              </div>
            </div>
          )}

          {match.lastImpactSub && (
            <div className="rounded-2xl px-5 py-2 border border-amber-400/60 bg-amber-500/15 text-amber-300 text-center text-xs font-black tracking-wider">
              <ArrowLeftRight className="w-3.5 h-3.5 inline mr-1.5" />
              IMPACT SUB: {match.lastImpactSub.teamCode} brings in {match.lastImpactSub.inName} for {match.lastImpactSub.outName}!
            </div>
          )}

          {flashBig && last && (
            <div className={`rounded-2xl px-5 py-2.5 border text-center font-black tracking-wider text-base ${
              last.isWicket
                ? 'bg-red-950/85 border-red-500 text-red-400'
                : last.outcome === 6 || last.extraType === 'NO_BALL'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-red-600/20 border-red-500 text-white'
            }`}>
              <Flame className="w-4 h-4 inline mr-1.5" />
              {last.isWicket
                ? `${last.dismissalType || 'WICKET'}!`
                : last.extraType === 'NO_BALL'
                  ? 'NO BALL! FREE HIT NEXT!'
                  : last.outcome === 6
                    ? 'MASSIVE SIX!'
                    : 'CRACKING FOUR!'}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-6">
              <CricketStadium
                fieldPreset={match.fieldPreset}
                selectedDirection={shotDirection}
                onSelectDirection={setShotDirection}
                canAim={match.phase === 'BALL_PICK' && isBattingUser && !match.hasPendingIntent}
                lastBall={last}
                wagonWheel={match.wagonWheel || []}
                pitchMap={match.pitchMap || []}
                isFreeHit={match.isFreeHit}
              />
            </div>

            <div className="xl:col-span-6 glass-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between">
              {match.phase === 'TOSS' && (
                <div className="text-center py-8">
                  <div className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-2">Coin Toss</div>
                  <h2 className="text-xl font-black text-white mb-4">
                    {match.teamA.code} ({match.teamA.ownerName}) calls!
                  </h2>
                  {isCaller ? (
                    <div className="flex items-center justify-center gap-3">
                      <button onClick={() => onTossCall('HEADS')} className="px-7 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-sm">HEADS</button>
                      <button onClick={() => onTossCall('TAILS')} className="px-7 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm">TAILS</button>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-400">Waiting for {match.teamA.ownerName} to call...</p>
                  )}
                </div>
              )}

              {match.phase === 'TOSS_DECISION' && (
                <div className="text-center py-8">
                  <div className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-2">
                    Landed {match.toss.coinResult}!
                  </div>
                  <h2 className="text-xl font-black text-white mb-4">
                    {match.toss.winnerCode} won the toss!
                  </h2>
                  {isTossWinner ? (
                    <div className="flex items-center justify-center gap-3">
                      <button onClick={() => onTossDecision('BAT')} className="px-7 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm">BAT FIRST</button>
                      <button onClick={() => onTossDecision('BOWL')} className="px-7 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-sm">BOWL FIRST</button>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-400">Waiting for {match.toss.winnerCode}...</p>
                  )}
                </div>
              )}

              {match.phase === 'OPENING_PICK' && (
                <div>
                  <h2 className="text-base font-black text-white mb-3">
                    {match.battingCode}: Select Opening Pair
                  </h2>
                  {isBattingUser || isHost ? (
                    <div className="space-y-3">
                      <select
                        value={opener1}
                        onChange={(e) => setOpener1(e.target.value)}
                        className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
                      >
                        <option value="">Select Striker...</option>
                        {batTeam.squad.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.role})</option>
                        ))}
                      </select>
                      <select
                        value={opener2}
                        onChange={(e) => setOpener2(e.target.value)}
                        className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
                      >
                        <option value="">Select Non-Striker...</option>
                        {batTeam.squad.filter((p) => p.id !== opener1).map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.role})</option>
                        ))}
                      </select>
                      <button
                        onClick={() => onSelectOpeners(opener1 || batTeam.squad[0].id, opener2 || batTeam.squad[1].id)}
                        className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black"
                      >
                        Send Openers to Crease
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-400">Waiting for {match.battingCode}...</p>
                  )}
                </div>
              )}

              {match.phase === 'BOWLER_PICK' && (
                <div>
                  <h2 className="text-base font-black text-white mb-3">
                    {match.bowlingCode}: Pick Bowler (Over {match.overs + 1})
                  </h2>
                  {isBowlingUser || isHost ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                      {availableBowlers.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => onSelectBowler(p.id)}
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-950/70 hover:bg-red-600/20 border border-white/10 hover:border-red-500/40 text-left transition"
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
                    <p className="text-xs text-zinc-400">Waiting for {match.bowlingCode}...</p>
                  )}
                </div>
              )}

              {match.phase === 'NEXT_BATTER' && (
                <div>
                  <h2 className="text-base font-black text-white mb-3">
                    WICKET! {match.battingCode}: Pick Next Batter
                  </h2>
                  {isBattingUser || isHost ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                      {availableBatters.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => onSelectNextBatter(p.id)}
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-950/70 hover:bg-amber-500/20 border border-white/10 hover:border-amber-500/40 text-left transition"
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
                    <p className="text-xs text-zinc-400">Waiting for {match.battingCode}...</p>
                  )}
                </div>
              )}

              {match.phase === 'BALL_PICK' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                    <span className="uppercase tracking-wider text-zinc-400">Blind Tactical Lock</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full border ${match.hasPendingIntent ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-white/5 border-white/10 text-zinc-500'}`}>
                        BAT {match.hasPendingIntent ? '✓' : '...'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full border ${match.hasPendingDelivery ? 'bg-red-600/20 border-red-400 text-red-300' : 'bg-white/5 border-white/10 text-zinc-500'}`}>
                        BOWL {match.hasPendingDelivery ? '✓' : '...'}
                      </span>
                    </div>
                  </div>

                  {isBattingUser && (
                    <div className="space-y-3">
                      <div className="text-[11px] text-amber-300 font-semibold">
                        1. Tap direction on the stadium → <strong>{shotDirection.replace('_', ' ')}</strong>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {BAT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={match.hasPendingIntent}
                            onClick={() => setShotIntent(opt.id)}
                            className={`p-2.5 rounded-xl border text-left transition ${
                              shotIntent === opt.id
                                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                                : 'bg-zinc-950/70 border-white/10 text-zinc-300 hover:border-white/25'
                            } disabled:opacity-40`}
                          >
                            <div className="text-xs font-black">{opt.label}</div>
                            <div className="text-[10px] text-zinc-400">{opt.desc}</div>
                          </button>
                        ))}
                      </div>
                      <TimingBar
                        active={!match.hasPendingIntent}
                        disabled={match.hasPendingIntent}
                        onLockTiming={handleLockShot}
                      />
                    </div>
                  )}

                  {isBowlingUser && (
                    <div className="space-y-3">
                      <PitchMapSelector
                        line={pitchLine}
                        length={pitchLength}
                        disabled={match.hasPendingDelivery}
                        onSelect={(ln, len) => {
                          setPitchLine(ln);
                          setPitchLength(len);
                        }}
                      />

                      <div className="flex flex-wrap gap-1.5">
                        {BOWL_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={match.hasPendingDelivery}
                            onClick={() => setDelivery(opt.id)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                              delivery === opt.id
                                ? 'bg-red-600 border-red-400 text-white'
                                : 'bg-zinc-950/70 border-white/10 text-zinc-400 hover:text-white'
                            } disabled:opacity-40`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <div>
                        <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-zinc-500 mb-1.5">
                          <Shield className="w-3 h-3" /> Field Preset
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {FIELD_OPTIONS.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => onSetField(f.id)}
                              className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition ${
                                match.fieldPreset === f.id
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                                  : 'bg-zinc-950/60 border-white/10 text-zinc-400 hover:text-white'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={match.hasPendingDelivery}
                        onClick={handleBowlBall}
                        className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-black text-sm tracking-wide transition active:scale-[0.98]"
                      >
                        {match.hasPendingDelivery ? 'WAITING FOR BATTER...' : 'BOWL DELIVERY'}
                      </button>
                    </div>
                  )}

                  {isSpectator && (
                    <p className="text-xs text-zinc-400 text-center py-8">
                      Watching {match.battingCode} vs {match.bowlingCode} live — captains are locking tactics!
                    </p>
                  )}
                </div>
              )}

              {match.phase === 'COMPLETED' && (
                <div className="text-center py-8">
                  <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-3" />
                  <div className="text-xs font-black uppercase tracking-widest text-amber-400">Match Result</div>
                  <h2 className="text-2xl font-black text-white mt-1">{match.resultSummary}</h2>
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
          </div>

          <div className="glass-card rounded-3xl p-4">
            <div className="text-xs font-black uppercase tracking-wider text-zinc-300 mb-2.5">
              Live Ball-by-Ball Commentary
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {(match.ballLog || []).length === 0 && (
                <p className="text-xs text-zinc-500 text-center py-3">No deliveries bowled yet.</p>
              )}
              {(match.ballLog || []).map((b) => (
                <div key={b.id} className="flex items-start gap-2.5 px-3 py-2 rounded-xl bg-zinc-950/60 border border-white/5 text-xs">
                  <span className="font-mono text-zinc-500 shrink-0">{b.overLabel}</span>
                  <span className={`min-w-[24px] h-6 px-1 rounded-full flex items-center justify-center text-[10px] shrink-0 ${pillStyle(b.isExtra ? b.outcome : b.isWicket ? 'W' : String(b.runs))}`}>
                    {b.isExtra ? b.outcome : b.isWicket ? 'W' : b.runs}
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
      )}
    </div>
  );
}
