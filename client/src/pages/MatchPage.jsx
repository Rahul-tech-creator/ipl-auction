import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  List,
  MessageSquare,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { VoiceChatBar } from '../components/VoiceChatBar';
import { ChatPanel } from '../components/ChatPanel';
import { PlayingXIPicker } from '../components/PlayingXIPicker';
import { BroadcastStadiumCanvas } from '../components/BroadcastStadiumCanvas';
import { AimWheel } from '../components/AimWheel';
import { FieldMinimap } from '../components/FieldMinimap';
import { TimingBar } from '../components/TimingBar';
import { playBatHitSound, playCrowdCheerSound, playWicketSound, playExtraSound } from '../lib/sounds';

const SHOT_STYLES = [
  { id: 'PUSH', label: 'PUSH' },
  { id: 'STROKE', label: 'STROKE' },
  { id: 'LOFT', label: 'LOFT' }
];

const BOWL_OPTIONS = [
  { id: 'FAST_SEAM', label: 'Fast' },
  { id: 'OUTSWINGER', label: 'Outswing' },
  { id: 'INSWINGER', label: 'Inswing' },
  { id: 'SLOWER', label: 'Slower' },
  { id: 'SPIN', label: 'Spin' }
];

const FIELD_OPTIONS = [
  { id: 'ATTACKING', label: 'Attack' },
  { id: 'BALANCED', label: 'Balanced' },
  { id: 'DEATH_GUARD', label: 'Death' },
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
  const [shotAngle, setShotAngle] = useState(90);
  const [shotStyle, setShotStyle] = useState('STROKE');
  const [footwork, setFootwork] = useState('FRONT');
  const [batterShift, setBatterShift] = useState(0);
  const [pitchLine, setPitchLine] = useState('OFF');
  const [pitchLength, setPitchLength] = useState('GOOD_LENGTH');
  const [delivery, setDelivery] = useState('FAST_SEAM');
  const [replayKey, setReplayKey] = useState(0);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [voiceDrawerOpen, setVoiceDrawerOpen] = useState(false);
  const [scorecardOpen, setScorecardOpen] = useState(false);

  useEffect(() => {
    const b = match?.lastBall;
    if (!b) return;
    if (soundEnabled) {
      if (b.isWicket) playWicketSound(true);
      else if (b.isExtra) playExtraSound(true);
      else if (b.outcome === 6 || b.outcome === 4) {
        playBatHitSound(true);
        playCrowdCheerSound(true);
      } else {
        playBatHitSound(true);
      }
    }
    if (b.isWicket) navigator.vibrate?.([80, 40, 120]);
    else if (b.outcome === 6) navigator.vibrate?.([60, 30, 60]);
    else if (b.outcome === 4) navigator.vibrate?.(45);
  }, [match?.lastBall?.id]);

  const batTeam = match?.battingCode === match?.teamA?.code ? match?.teamA : match?.teamB;
  const bowlTeam = match?.bowlingCode === match?.teamA?.code ? match?.teamA : match?.teamB;
  const isBattingUser = Boolean(batTeam && batTeam.ownerId === clientId);
  const isBowlingUser = Boolean(bowlTeam && bowlTeam.ownerId === clientId);

  useEffect(() => {
    if (!match || match.phase !== 'BALL_PICK' || !isBattingUser || match.hasPendingIntent) return;
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        setBatterShift((s) => Math.max(-1, Math.round((s - 0.5) * 10) / 10));
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        setBatterShift((s) => Math.min(1, Math.round((s + 0.5) * 10) / 10));
      } else if (e.key === '1') {
        setShotStyle('PUSH');
      } else if (e.key === '2') {
        setShotStyle('STROKE');
      } else if (e.key === '3') {
        setShotStyle('LOFT');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [match?.phase, isBattingUser, match?.hasPendingIntent]);

  if (!match) return null;

  const isCaller = match.teamA.ownerId === clientId || isHost;
  const tossWinnerTeam = match.toss?.winnerCode === match.teamA.code ? match.teamA : match.teamB;
  const isTossWinner = tossWinnerTeam?.ownerId === clientId || isHost;
  const isSpectator = match.teamA.ownerId !== clientId && match.teamB.ownerId !== clientId;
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

  const handleLockShot = (timingGrade) => {
    if (match.hasPendingIntent) return;
    navigator.vibrate?.(25);
    onPickBall({
      shotStyle,
      footwork,
      batterShift,
      shotAngle,
      timing: timingGrade
    });
  };

  const handleQuickFootwork = (fw) => {
    setFootwork(fw);
    if (fw === 'LEAVE') {
      onPickBall({
        shotStyle: 'PUSH',
        footwork: 'LEAVE',
        batterShift,
        shotAngle,
        timing: 'GOOD'
      });
    }
  };

  const handleBowlBall = () => {
    if (match.hasPendingDelivery) return;
    navigator.vibrate?.(25);
    onPickBall({
      delivery,
      line: pitchLine,
      length: pitchLength,
      fieldPreset: match.fieldPreset
    });
  };

  if (match.phase === 'XI_PICK') {
    return (
      <div className="min-h-[100dvh] px-4 py-6 max-w-5xl mx-auto flex flex-col justify-center">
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
    );
  }

  return (
    <div className="fixed inset-0 h-[100dvh] w-screen overflow-hidden bg-[#09090B] select-none">
      <BroadcastStadiumCanvas
        battingCode={match.battingCode || match.teamA.code}
        bowlingCode={match.bowlingCode || match.teamB.code}
        fieldPreset={match.fieldPreset}
        batterShift={batterShift}
        shotAngle={shotAngle}
        footwork={footwork}
        canBowlerPlacePitch={match.phase === 'BALL_PICK' && isBowlingUser && !match.hasPendingDelivery}
        pitchLine={pitchLine}
        pitchLength={pitchLength}
        onSelectPitchSpot={(ln, len) => {
          setPitchLine(ln);
          setPitchLength(len);
        }}
        lastBall={match.lastBall}
        replayKey={replayKey}
        isFreeHit={match.isFreeHit}
      />

      <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-2">
        <FieldMinimap
          fieldPreset={match.fieldPreset}
          wagonWheel={match.wagonWheel || []}
          pitchMap={match.pitchMap || []}
        />
        <div className="px-2.5 py-1 rounded-full bg-zinc-950/75 backdrop-blur-md border border-white/10 text-[10px] font-bold text-amber-400">
          {match.isSuperOver ? 'SUPER OVER' : match.stage} • {match.pitch}
        </div>
        {isSpectator && (
          <div className="px-2 py-0.5 rounded-full bg-zinc-950/75 border border-white/10 text-[10px] text-zinc-300 font-bold flex items-center gap-1">
            <Eye className="w-3 h-3" /> Spectator
          </div>
        )}
      </div>

      <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5">
          {match.lastBall && (
            <button
              type="button"
              onClick={() => setReplayKey((k) => k + 1)}
              className="p-2 rounded-xl bg-zinc-950/75 hover:bg-zinc-900 backdrop-blur-md border border-white/15 text-zinc-200 transition"
              title="Replay Last Ball"
              style={{ touchAction: 'manipulation' }}
            >
              <RotateCcw className="w-4 h-4 text-amber-400" />
            </button>
          )}
          {canUseImpactSub && (
            <button
              type="button"
              onClick={() => onUseImpactSub(myMatchTeam.squad[myMatchTeam.squad.length - 1]?.id)}
              className="px-2.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-300 text-[11px] font-black flex items-center gap-1"
              style={{ touchAction: 'manipulation' }}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Sub</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setScorecardOpen((v) => !v)}
            className="p-2 rounded-xl bg-zinc-950/75 hover:bg-zinc-900 backdrop-blur-md border border-white/15 text-zinc-200"
            title="Full Scorecard & Commentary"
            style={{ touchAction: 'manipulation' }}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setVoiceDrawerOpen((v) => !v)}
            className="px-2.5 py-2 rounded-xl bg-zinc-950/75 hover:bg-zinc-900 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white"
            style={{ touchAction: 'manipulation' }}
          >
            Mic
          </button>
          <button
            type="button"
            onClick={() => setChatDrawerOpen((v) => !v)}
            className="p-2 rounded-xl bg-zinc-950/75 hover:bg-zinc-900 backdrop-blur-md border border-white/15 text-zinc-200"
            style={{ touchAction: 'manipulation' }}
          >
            <MessageSquare className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="p-2 rounded-xl bg-zinc-950/75 hover:bg-zinc-900 backdrop-blur-md border border-white/15 text-zinc-200"
            style={{ touchAction: 'manipulation' }}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
          </button>
          {isHost && match.phase === 'COMPLETED' && (
            <button
              onClick={onBackToBracket}
              className="px-3 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-black flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Bracket
            </button>
          )}
        </div>

        {match.phase === 'BALL_PICK' && isBattingUser && (
          <div className="w-[210px] sm:w-[250px]">
            <TimingBar
              active={!match.hasPendingIntent}
              disabled={match.hasPendingIntent}
              onLockTiming={handleLockShot}
            />
          </div>
        )}
      </div>

      {match.lastImpactSub && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400 text-amber-300 text-xs font-black backdrop-blur-md">
          IMPACT SUB: {match.lastImpactSub.inName} IN • {match.lastImpactSub.outName} OUT
        </div>
      )}

      {match.phase === 'BALL_PICK' && isBattingUser && !match.hasPendingIntent && (
        <>
          <div className="absolute bottom-[96px] sm:bottom-[86px] left-3 sm:left-5 z-20 flex flex-col items-center gap-2">
            <div className="flex items-center gap-1.5 bg-zinc-950/70 backdrop-blur-md border border-white/15 rounded-full p-1">
              <button
                type="button"
                onClick={() => setBatterShift((s) => Math.max(-1, Math.round((s - 0.5) * 10) / 10))}
                className="w-9 h-9 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white flex items-center justify-center"
                style={{ touchAction: 'manipulation' }}
                title="Move Batter Left (A)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[9px] font-black uppercase text-zinc-400 px-1">Move</span>
              <button
                type="button"
                onClick={() => setBatterShift((s) => Math.min(1, Math.round((s + 0.5) * 10) / 10))}
                className="w-9 h-9 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white flex items-center justify-center"
                style={{ touchAction: 'manipulation' }}
                title="Move Batter Right (D)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <AimWheel angle={shotAngle} onChangeAngle={setShotAngle} disabled={match.hasPendingIntent} />
          </div>

          <div className="absolute bottom-[96px] sm:bottom-[86px] right-3 sm:right-5 z-20 flex flex-col items-end gap-2">
            <div className="flex items-center gap-1 bg-zinc-950/70 backdrop-blur-md border border-white/15 rounded-full p-1">
              {SHOT_STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setShotStyle(s.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-black transition ${
                    shotStyle === s.id ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300 hover:text-white'
                  }`}
                  style={{ touchAction: 'manipulation' }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 w-[200px] sm:w-[228px]">
              {[
                { id: 'FRONT', label: 'FRONT FOOT' },
                { id: 'BACK', label: 'BACK FOOT' },
                { id: 'SPECIAL', label: 'SPECIAL / SLOG' },
                { id: 'LEAVE', label: 'LEAVE' }
              ].map((fw) => (
                <button
                  key={fw.id}
                  type="button"
                  onClick={() => handleQuickFootwork(fw.id)}
                  className={`min-h-[48px] px-2 rounded-xl border text-[10px] font-black uppercase tracking-wide backdrop-blur-md transition active:scale-95 ${
                    footwork === fw.id
                      ? 'bg-red-600/90 border-amber-400 text-white shadow-lg shadow-red-900/40'
                      : 'bg-zinc-950/75 border-white/15 text-zinc-200 hover:border-white/30'
                  }`}
                  style={{ touchAction: 'manipulation' }}
                >
                  {fw.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {match.phase === 'BALL_PICK' && isBowlingUser && (
        <div className="absolute bottom-[96px] sm:bottom-[86px] right-3 sm:right-5 z-20 flex flex-col items-end gap-2 max-w-[230px]">
          <div className="text-[10px] font-bold text-amber-300 bg-zinc-950/75 px-2.5 py-1 rounded-full border border-white/10">
            Tap pitch: {pitchLine.replace('_', ' ')} • {pitchLength.replace('_', ' ')}
          </div>
          <div className="flex flex-wrap justify-end gap-1">
            {BOWL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={match.hasPendingDelivery}
                onClick={() => setDelivery(opt.id)}
                className={`px-2.5 py-2 rounded-xl border text-[11px] font-black backdrop-blur-md transition ${
                  delivery === opt.id
                    ? 'bg-red-600 border-amber-400 text-white'
                    : 'bg-zinc-950/75 border-white/15 text-zinc-300'
                }`}
                style={{ touchAction: 'manipulation' }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-1">
            {FIELD_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onSetField(f.id)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-bold backdrop-blur-md ${
                  match.fieldPreset === f.id
                    ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                    : 'bg-zinc-950/70 border-white/10 text-zinc-400'
                }`}
                style={{ touchAction: 'manipulation' }}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={match.hasPendingDelivery}
            onClick={handleBowlBall}
            className="w-full min-h-[48px] px-6 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-black text-sm shadow-xl shadow-red-900/40"
            style={{ touchAction: 'manipulation' }}
          >
            {match.hasPendingDelivery ? 'WAITING...' : 'BOWL BALL'}
          </button>
        </div>
      )}

      {(match.phase === 'TOSS' || match.phase === 'TOSS_DECISION' || match.phase === 'OPENING_PICK' || match.phase === 'BOWLER_PICK' || match.phase === 'NEXT_BATTER' || match.phase === 'COMPLETED') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]">
          <div className="glass-card rounded-3xl p-6 w-full max-w-md text-center">
            {match.phase === 'TOSS' && (
              <>
                <div className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-2">Coin Toss</div>
                <h2 className="text-2xl font-black text-white mb-5">{match.teamA.code} ({match.teamA.ownerName}) calls!</h2>
                {isCaller ? (
                  <div className="flex justify-center gap-3">
                    <button onClick={() => onTossCall('HEADS')} className="px-8 py-3.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black">HEADS</button>
                    <button onClick={() => onTossCall('TAILS')} className="px-8 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black">TAILS</button>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">Waiting for {match.teamA.ownerName}...</p>
                )}
              </>
            )}

            {match.phase === 'TOSS_DECISION' && (
              <>
                <div className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-2">Landed {match.toss.coinResult}!</div>
                <h2 className="text-2xl font-black text-white mb-5">{match.toss.winnerCode} won the toss!</h2>
                {isTossWinner ? (
                  <div className="flex justify-center gap-3">
                    <button onClick={() => onTossDecision('BAT')} className="px-7 py-3.5 rounded-2xl bg-amber-500 text-zinc-950 font-black">BAT FIRST</button>
                    <button onClick={() => onTossDecision('BOWL')} className="px-7 py-3.5 rounded-2xl bg-red-600 text-white font-black">BOWL FIRST</button>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">Waiting for {match.toss.winnerCode}...</p>
                )}
              </>
            )}

            {match.phase === 'OPENING_PICK' && (
              <>
                <h2 className="text-lg font-black text-white mb-4">{match.battingCode}: Opening Pair</h2>
                {isBattingUser || isHost ? (
                  <div className="space-y-3 text-left">
                    <select value={opener1} onChange={(e) => setOpener1(e.target.value)} className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white">
                      <option value="">Select Striker...</option>
                      {batTeam.squad.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.role})</option>)}
                    </select>
                    <select value={opener2} onChange={(e) => setOpener2(e.target.value)} className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white">
                      <option value="">Select Non-Striker...</option>
                      {batTeam.squad.filter((p) => p.id !== opener1).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.role})</option>)}
                    </select>
                    <button onClick={() => onSelectOpeners(opener1 || batTeam.squad[0].id, opener2 || batTeam.squad[1].id)} className="w-full py-3 rounded-xl bg-red-600 text-white text-xs font-black">
                      Send Openers
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">Waiting for {match.battingCode}...</p>
                )}
              </>
            )}

            {match.phase === 'BOWLER_PICK' && (
              <>
                <h2 className="text-lg font-black text-white mb-3">{match.bowlingCode}: Over {match.overs + 1} Bowler</h2>
                {isBowlingUser || isHost ? (
                  <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto text-left">
                    {availableBowlers.map((p) => (
                      <button key={p.id} onClick={() => onSelectBowler(p.id)} className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-950 hover:bg-red-600/20 border border-white/10">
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
              </>
            )}

            {match.phase === 'NEXT_BATTER' && (
              <>
                <h2 className="text-lg font-black text-white mb-3">WICKET! Next Batter ({match.battingCode})</h2>
                {isBattingUser || isHost ? (
                  <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto text-left">
                    {availableBatters.map((p) => (
                      <button key={p.id} onClick={() => onSelectNextBatter(p.id)} className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-950 hover:bg-amber-500/20 border border-white/10">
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
              </>
            )}

            {match.phase === 'COMPLETED' && (
              <>
                <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-3" />
                <div className="text-xs font-black uppercase tracking-widest text-amber-400">Match Result</div>
                <h2 className="text-2xl font-black text-white mt-1">{match.resultSummary}</h2>
                {isHost && (
                  <button onClick={onBackToBracket} className="mt-5 px-6 py-3 rounded-xl bg-amber-500 text-zinc-950 font-black text-sm">
                    Return to Tournament Bracket
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {voiceDrawerOpen && (
        <div className="absolute top-16 right-3 z-40 w-72">
          <div className="relative">
            <button onClick={() => setVoiceDrawerOpen(false)} className="absolute -top-2 -right-2 p-1 rounded-full bg-zinc-900 border border-white/20 text-zinc-300 z-10">
              <X className="w-3.5 h-3.5" />
            </button>
            <VoiceChatBar voice={voice} />
          </div>
        </div>
      )}

      {scorecardOpen && (
        <div className="fixed inset-y-0 left-0 z-40 w-full max-w-sm p-3 bg-black/55 backdrop-blur-sm">
          <div className="glass-card rounded-2xl h-full flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-white">Scorecard & Commentary</span>
              <button onClick={() => setScorecardOpen(false)} className="p-1 rounded-lg text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto space-y-3 flex-1">
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase text-amber-400">{batTeam?.code} Batting</div>
                {(batTeam?.squad || []).map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-zinc-950/60 border border-white/5">
                    <span className={match.outBatterIds?.includes(p.id) ? 'text-zinc-500 line-through' : 'text-white font-semibold'}>{p.name}</span>
                    <span className="font-mono text-amber-400">{p.matchRuns}({p.matchBalls})</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <div className="text-[10px] font-bold uppercase text-red-400">Ball-by-Ball</div>
                {(match.ballLog || []).slice(0, 12).map((b) => (
                  <div key={b.id} className="flex items-start gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-zinc-950/60 border border-white/5">
                    <span className="font-mono text-zinc-500 shrink-0">{b.overLabel}</span>
                    <span className="text-zinc-200">{b.commentary}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {chatDrawerOpen && (
        <div className="fixed inset-y-0 right-0 z-40 w-full max-w-sm p-3 bg-black/50 backdrop-blur-sm">
          <ChatPanel
            messages={state.chatLog || []}
            onSendChat={onSendChat}
            onSendReaction={onSendReaction}
            onClose={() => setChatDrawerOpen(false)}
            className="h-full"
          />
        </div>
      )}

      <footer className="absolute bottom-0 inset-x-0 z-20 px-2 sm:px-4 pb-2 pt-1 pointer-events-none">
        <div className="pointer-events-auto max-w-6xl mx-auto bg-zinc-950/85 backdrop-blur-xl border border-white/15 rounded-2xl px-3 sm:px-4 py-2 flex items-center justify-between gap-2 shadow-2xl">
          <div className="hidden md:flex items-center gap-3 min-w-0">
            {match.striker && (
              <div className="flex items-center gap-2 min-w-0">
                <PlayerAvatar name={match.striker.name} imageUrl={match.striker.imageUrl} role={match.striker.role} size="xs" />
                <div className="leading-tight min-w-0">
                  <div className="text-[11px] font-black text-white truncate max-w-[100px]">{match.striker.name}*</div>
                  <div className="text-[10px] font-mono text-amber-400">{match.striker.matchRuns}({match.striker.matchBalls})</div>
                </div>
              </div>
            )}
            {match.nonStriker && (
              <div className="flex items-center gap-2 min-w-0 opacity-75">
                <PlayerAvatar name={match.nonStriker.name} imageUrl={match.nonStriker.imageUrl} role={match.nonStriker.role} size="xs" />
                <div className="leading-tight min-w-0">
                  <div className="text-[11px] font-bold text-zinc-200 truncate max-w-[100px]">{match.nonStriker.name}</div>
                  <div className="text-[10px] font-mono text-zinc-400">{match.nonStriker.matchRuns}({match.nonStriker.matchBalls})</div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 mx-auto">
            <div className="text-center">
              <div className="flex items-baseline gap-2 justify-center">
                <span className="text-xs font-black text-red-400">{match.battingCode || match.teamA.code}</span>
                <span className="text-xl sm:text-2xl font-black text-white leading-none">{match.runs}/{match.wickets}</span>
                <span className="text-xs font-mono text-amber-400">{match.oversText}/{match.formatOvers}</span>
              </div>
              <div className="flex items-center justify-center gap-2 text-[10px] text-zinc-400 mt-0.5">
                <span>CRR {match.crr}</span>
                {match.target !== null && <span className="text-amber-300">Need {match.runsNeeded} ({match.ballsLeft}b)</span>}
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1">
              {(match.currentOverBalls || []).slice(-6).map((b, i) => (
                <span key={i} className={`min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center text-[9px] ${pillStyle(b)}`}>
                  {b}
                </span>
              ))}
            </div>

            {match.phase === 'BALL_PICK' && (
              <div className={`w-9 h-9 rounded-xl border flex flex-col items-center justify-center shrink-0 ${
                match.ballTimer <= 3 ? 'border-red-500 bg-red-600/25 text-red-400 animate-timerPulse' : 'border-white/15 bg-zinc-900 text-white'
              }`}>
                <Clock className="w-2.5 h-2.5 opacity-60" />
                <span className="text-xs font-black font-mono leading-none">{match.ballTimer}</span>
              </div>
            )}
          </div>

          <div className="hidden md:flex items-center gap-2 min-w-0 justify-end">
            {match.bowler && (
              <div className="flex items-center gap-2 min-w-0">
                <div className="leading-tight text-right min-w-0">
                  <div className="text-[11px] font-black text-white truncate max-w-[100px]">{match.bowler.name}</div>
                  <div className="text-[10px] font-mono text-red-400">
                    {match.bowler.bowlWickets ?? 0}-{match.bowler.bowlRuns ?? 0} ({match.bowler.bowlOvers || '0.0'})
                  </div>
                </div>
                <PlayerAvatar name={match.bowler.name} imageUrl={match.bowler.imageUrl} role={match.bowler.role} size="xs" />
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
