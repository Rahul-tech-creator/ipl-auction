import { useState } from 'react';
import {
  Crown,
  FastForward,
  Gavel,
  Globe,
  MessageSquare,
  Pause,
  Play,
  SkipForward,
  AlertCircle,
  Users,
  ShieldAlert,
  ShieldX,
  Clock,
  Volume2,
  VolumeX,
  UserX,
  RotateCcw,
  Trash2
} from 'lucide-react';
import { ChatPanel } from '../components/ChatPanel';
import { StampOverlay } from '../components/StampOverlay';
import { VoiceChatBar } from '../components/VoiceChatBar';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { PlayerStatsGrid } from '../components/PlayerStatsGrid';
import { checkClientBidEligibility, formatCr, getBidIncrement } from '../lib/rules';

const QUICK_JUMPS = [
  { label: '+10L', value: 10 },
  { label: '+20L', value: 20 },
  { label: '+50L', value: 50 },
  { label: '+1 Cr', value: 100 },
  { label: '+2 Cr', value: 200 }
];

export function AuctionRoomPage({
  state,
  clientId,
  voice,
  soundEnabled,
  onToggleSound,
  bidFlashKey,
  floatingReactions,
  stampResult,
  bidError,
  onPlaceBid,
  onSkipTimer,
  onPauseTimer,
  onResumeTimer,
  onSkipPlayer,
  onKickPlayer,
  onStartAcceleratedRound,
  onFinalizeAuction,
  onCloseRoom,
  onSendChat,
  onSendReaction
}) {
  const [activeTab, setActiveTab] = useState('teams');
  const [chatOpen, setChatOpen] = useState(false);
  const [customAmount, setCustomAmount] = useState('');
  const [customUnit, setCustomUnit] = useState('L');
  const [confirmClose, setConfirmClose] = useState(false);

  const isHost = state.hostId === clientId;
  const me = state.participants?.find((p) => p.id === clientId);
  const myTeam = state.teams?.find((t) => t.code === me?.teamCode) || null;
  const player = state.currentPlayer;
  const isPaused = state.status === 'PAUSED';
  const isAcceleratedReady = state.status === 'ACCELERATED_READY';
  const timer = state.timer ?? 0;
  const isTimerWarning = timer <= 10 && timer > 3 && !isPaused;
  const isTimerUrgent = timer > 0 && timer <= 3 && !isPaused;

  const gavelLabel = isPaused
    ? 'PAUSED'
    : timer === 1
      ? 'GOING TWICE!'
      : timer <= 3 && timer > 0
        ? 'GOING ONCE...'
        : isTimerWarning
          ? 'HURRY'
          : 'SEC';

  const currentBid = Math.round(state.currentBid || player?.basePrice || 0);
  const step = getBidIncrement(currentBid);
  const nextMinBid = state.highestBidderCode
    ? currentBid + step
    : Math.round(player?.basePrice || 0);

  const nextCheck = checkClientBidEligibility({
    team: myTeam,
    player,
    bidAmount: nextMinBid,
    currentBid,
    highestBidderCode: state.highestBidderCode
  });

  const handleCustomBidSubmit = (e) => {
    e.preventDefault();
    const numeric = Number(customAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    const lakhs = customUnit === 'Cr' ? Math.round(numeric * 100) : Math.round(numeric);
    onPlaceBid(lakhs);
    setCustomAmount('');
  };

  return (
    <div className="min-h-screen px-3 sm:px-5 py-4 max-w-[1440px] mx-auto relative">
      <StampOverlay result={stampResult} />

      <div className="fixed bottom-20 right-6 z-40 pointer-events-none flex flex-col items-end gap-2">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            className="animate-floatUp px-3 py-1.5 rounded-full bg-zinc-900/90 border border-amber-500/40 text-amber-400 font-bold text-sm shadow-xl"
          >
            {r.reaction}{' '}
            <span className="text-[10px] text-zinc-300 font-normal ml-1">{r.teamCode || r.senderName}</span>
          </div>
        ))}
      </div>

      <header className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center">
            <Gavel className="w-4 h-4 text-red-500" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-black tracking-wide text-white">IPL AUCTION</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-300">
                {state.roomCode}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  isPaused || isAcceleratedReady
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    : 'bg-red-600/20 text-red-400 border-red-500/40'
                }`}
              >
                {isAcceleratedReady ? 'ROUND END' : isPaused ? 'PAUSED' : `ROUND ${state.round || 1} • LIVE`}
              </span>
            </div>
            <div className="text-[11px] text-zinc-400">
              Player {Math.max(1, (state.currentIndex ?? 0) + 1)} of {state.totalPlayers || 0} • Sold: {state.soldHistory?.length || 0} • Unsold: {state.unsoldPlayers?.length || 0}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {myTeam && (
            <div className="hidden sm:flex items-center gap-3 px-3.5 py-2 rounded-xl bg-zinc-950/70 border border-white/10 text-xs">
              <span className="font-black text-red-400">{myTeam.code}</span>
              <span className="text-amber-400 font-bold">{formatCr(myTeam.purse)}</span>
              <span className="text-white font-bold">{myTeam.squad?.length || 0}/15</span>
              {(myTeam.squad?.length || 0) >= 11 && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[9px] font-black">
                  ✓ Qualified
                </span>
              )}
              {(myTeam.squad?.length || 0) > 11 && (
                <span className="text-zinc-400 text-[10px]">
                  Subs: {(myTeam.squad?.length || 0) - 11}/4
                </span>
              )}
              <span className="text-zinc-400">OS {myTeam.stats?.overseasCount ?? 0}/5</span>
              {myTeam.disqualified && (
                <span className="px-1.5 py-0.5 rounded bg-red-600/30 text-red-300 text-[9px] font-black">DQ</span>
              )}
            </div>
          )}

          <VoiceChatBar voice={voice} compact />

          <button
            type="button"
            onClick={onToggleSound}
            className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-200 transition"
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
          </button>

          {isHost && !isAcceleratedReady && (
            <div className="flex items-center gap-1.5">
              {isPaused ? (
                <button
                  onClick={onResumeTimer}
                  className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Resume
                </button>
              ) : (
                <button
                  onClick={onPauseTimer}
                  className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-white text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Pause className="w-3.5 h-3.5" /> Pause
                </button>
              )}
              <button
                onClick={onSkipTimer}
                disabled={!player || isPaused}
                className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition"
                title="Fast-forward timer to 3s (Going Once)"
              >
                <FastForward className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Skip Timer</span>
              </button>
              <button
                onClick={onSkipPlayer}
                disabled={!player}
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 border border-white/10 text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <SkipForward className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Skip</span>
              </button>
            </div>
          )}

          {isHost && onCloseRoom && (
            confirmClose ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setConfirmClose(false); onCloseRoom(); }}
                  className="px-2.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-black transition"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClose(false)}
                  className="px-2 py-2 rounded-xl bg-zinc-800 border border-white/10 text-zinc-300 text-[11px] font-semibold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClose(true)}
                className="px-2.5 py-2 rounded-xl bg-red-950/50 hover:bg-red-600/25 border border-red-500/40 text-red-300 text-xs font-bold flex items-center gap-1 transition"
                title="Close room for everyone"
              >
                <Trash2 className="w-3.5 h-3.5" /> <span className="hidden xl:inline">Close Room</span>
              </button>
            )
          )}

          <button
            onClick={() => setChatOpen(true)}
            className="lg:hidden p-2 rounded-xl bg-zinc-800 border border-white/10 text-white"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>
      </header>

      {isAcceleratedReady && (
        <div className="glass-card rounded-3xl p-6 mb-5 border-amber-500/40 text-center">
          <RotateCcw className="w-8 h-8 text-amber-400 mx-auto mb-2" />
          <h2 className="text-xl sm:text-2xl font-black text-white">
            Main Pool Complete — {state.unsoldPlayers?.length || 0} Unsold Player(s) Remaining
          </h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-lg mx-auto">
            Teams with fewer than 11 players can complete their squads in an Accelerated Round at base price, or finalize now (incomplete teams will be disqualified).
          </p>
          {isHost ? (
            <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
              <button
                onClick={onStartAcceleratedRound}
                className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm flex items-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" /> Start Accelerated Round
              </button>
              <button
                onClick={onFinalizeAuction}
                className="px-5 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-white font-bold text-sm transition"
              >
                Finalize Auction Now
              </button>
            </div>
          ) : (
            <div className="mt-4 text-xs text-amber-300 font-semibold">
              Waiting for host ({state.hostName}) to start the Accelerated Round or finalize...
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 flex flex-col gap-5">
          <div
            key={bidFlashKey}
            className={`glass-card rounded-3xl p-5 sm:p-7 relative overflow-hidden ${bidFlashKey ? 'animate-bidFlash' : ''}`}
          >
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-red-600/15 rounded-full blur-3xl pointer-events-none" />

            {player ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 relative">
                  <div className="flex items-start gap-4 min-w-0">
                    <PlayerAvatar
                      name={player.name}
                      imageUrl={player.imageUrl}
                      role={player.role}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="px-2.5 py-1 rounded-lg bg-red-600/20 border border-red-500/40 text-red-400 text-xs font-black tracking-wider">
                          {player.role}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 ${
                            player.isOverseas
                              ? 'bg-red-950/50 border-red-500/30 text-red-300'
                              : 'bg-white/5 border-white/10 text-zinc-300'
                          }`}
                        >
                          <Globe className="w-3 h-3" />
                          {player.country}
                        </span>
                        {player.pool && (
                          <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-zinc-300 text-xs font-semibold">
                            {player.pool}
                          </span>
                        )}
                      </div>
                      <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                        {player.name}
                      </h2>
                      <div className="text-xs text-zinc-400 mt-1.5">
                        Base Price{' '}
                        <span className="text-amber-400 font-bold">{formatCr(player.basePrice)}</span>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`flex flex-col items-center justify-center w-24 h-24 rounded-2xl border-2 transition shrink-0 ${
                      isTimerUrgent
                        ? 'border-red-500 bg-red-600/25 text-red-400 animate-timerPulse'
                        : isTimerWarning
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                          : isPaused
                            ? 'border-amber-500/50 bg-amber-500/10 text-amber-400'
                            : 'border-white/15 bg-zinc-950/80 text-white'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 mb-0.5 opacity-70" />
                    <span className="text-4xl font-black font-mono leading-none">{timer}</span>
                    <span className="text-[8px] font-black uppercase tracking-wider mt-1 text-center px-1 leading-tight">
                      {gavelLabel}
                    </span>
                  </div>
                </div>

                {player.stats && (
                  <div className="mt-5 relative">
                    <PlayerStatsGrid role={player.role} stats={player.stats} />
                  </div>
                )}

                <div className="mt-5 pt-5 border-t border-white/10 flex flex-col gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <div className="text-[11px] uppercase tracking-widest text-zinc-400 font-semibold">
                        {state.highestBidderCode ? 'Current Highest Bid' : 'Opening Base Price'}
                      </div>
                      <div className="text-4xl sm:text-5xl font-black text-amber-400 tracking-tight mt-0.5">
                        {formatCr(currentBid)}
                      </div>
                      <div className="text-xs text-zinc-300 mt-1">
                        {state.highestBidderCode ? (
                          <span>
                            Leading:{' '}
                            <span className="font-black text-red-400">{state.highestBidderCode}</span>{' '}
                            <span className="text-zinc-400">({state.highestBidderName})</span>
                          </span>
                        ) : (
                          <span className="text-zinc-500">No bids yet — open the floor!</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!nextCheck.ok || isPaused}
                      onClick={() => onPlaceBid(nextMinBid)}
                      className="py-4 px-8 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-35 disabled:cursor-not-allowed text-white font-black text-base transition shadow-xl shadow-red-900/35 active:scale-[0.98] min-w-[210px]"
                    >
                      Bid {formatCr(nextMinBid)}
                      <span className="block text-[10px] font-semibold opacity-85">
                        {state.highestBidderCode ? `+${formatCr(step).replace('₹', '')} step` : 'Opening bid'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {QUICK_JUMPS.map((jump) => {
                      const target = (state.highestBidderCode ? currentBid : Math.round(player.basePrice)) + jump.value;
                      const eligibility = checkClientBidEligibility({
                        team: myTeam,
                        player,
                        bidAmount: target,
                        currentBid,
                        highestBidderCode: state.highestBidderCode
                      });
                      return (
                        <button
                          key={jump.label}
                          type="button"
                          disabled={!eligibility.ok || isPaused}
                          onClick={() => onPlaceBid(target)}
                          className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed border border-white/10 hover:border-amber-500/40 text-amber-400 text-xs font-extrabold transition active:scale-95"
                        >
                          {jump.label}
                          <span className="text-[10px] text-zinc-400 font-medium ml-1">({formatCr(target)})</span>
                        </button>
                      );
                    })}

                    <form onSubmit={handleCustomBidSubmit} className="flex items-center gap-1.5 ml-auto w-full sm:w-auto">
                      <input
                        type="number"
                        step={customUnit === 'Cr' ? '0.05' : '5'}
                        min="0"
                        value={customAmount}
                        onChange={(e) => setCustomAmount(e.target.value)}
                        placeholder={customUnit === 'Cr' ? 'e.g. 3.5' : 'e.g. 80'}
                        className="w-24 bg-zinc-950/80 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500/60"
                      />
                      <select
                        value={customUnit}
                        onChange={(e) => setCustomUnit(e.target.value)}
                        className="bg-zinc-950/80 border border-white/10 rounded-xl px-2 py-2 text-xs text-amber-400 font-bold focus:outline-none"
                      >
                        <option value="L">L</option>
                        <option value="Cr">Cr</option>
                      </select>
                      <button
                        type="submit"
                        disabled={!customAmount || isPaused || myTeam?.disqualified}
                        className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-red-600 disabled:opacity-35 border border-white/10 text-white text-xs font-bold transition"
                      >
                        Bid
                      </button>
                    </form>
                  </div>

                  {(!nextCheck.ok || bidError) && (
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-red-300 bg-red-950/50 border border-red-500/30 rounded-xl px-3 py-2">
                      {nextCheck.reason === 'Already highest bidder' ? (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-red-400" />
                      )}
                      <span>{bidError || nextCheck.reason}</span>
                    </div>
                  )}

                  {state.bidHistory && state.bidHistory.length > 0 && (
                    <div className="pt-3 border-t border-white/5">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold mb-2">
                        Recent Bids (This Player)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {state.bidHistory.map((b, idx) => (
                          <div
                            key={b.id || idx}
                            className={`text-[11px] px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
                              idx === 0
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-bold'
                                : 'bg-zinc-950/60 border-white/10 text-zinc-400'
                            }`}
                          >
                            <span className="font-black text-white">{b.teamCode}</span>
                            <span>{formatCr(b.amount)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-16 text-center">
                <Gavel className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                <div className="text-lg font-bold text-white">
                  {isAcceleratedReady ? 'Round Finished' : 'Preparing next player...'}
                </div>
                <div className="text-xs text-zinc-500 mt-1">
                  {isAcceleratedReady ? 'Choose next step above' : 'Hammer falls in a moment'}
                </div>
              </div>
            )}
          </div>

          <div className="glass-card rounded-3xl overflow-hidden">
            <div className="px-4 pt-3 border-b border-white/10 flex items-center gap-2 overflow-x-auto">
              {[
                { id: 'teams', label: 'All Franchises', icon: Users },
                { id: 'squad', label: 'My Squad', icon: Crown },
                { id: 'unsold', label: `Unsold (${state.unsoldPlayers?.length || 0})`, icon: AlertCircle }
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition whitespace-nowrap ${
                      active
                        ? 'border-red-500 text-white'
                        : 'border-transparent text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-4">
              {activeTab === 'teams' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {state.teams?.map((team) => {
                    const isLeading = state.highestBidderCode === team.code;
                    const ownerParticipant = state.participants?.find((p) => p.id === team.ownerId);
                    const s = team.stats || {};
                    return (
                      <div
                        key={team.code}
                        className={`rounded-2xl p-3.5 border transition ${
                          team.disqualified
                            ? 'bg-red-950/20 border-red-600/50 opacity-75'
                            : isLeading
                              ? 'bg-red-950/25 border-red-500/60'
                              : 'bg-zinc-950/60 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${ownerParticipant?.connected ? 'bg-red-500' : 'bg-zinc-600'}`}
                              title={ownerParticipant?.connected ? 'Online' : 'Offline'}
                            />
                            <span className="font-black text-sm text-white">{team.code}</span>
                            <span className="text-[11px] text-zinc-400 truncate">{team.ownerName}</span>
                            {team.disqualified && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded bg-red-600/30 text-red-300 border border-red-500/40 shrink-0">
                                <ShieldX className="w-2.5 h-2.5" /> DQ
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-black text-amber-400">{formatCr(team.purse)}</span>
                            {isHost && team.ownerId !== state.hostId && ownerParticipant && (
                              <button
                                type="button"
                                onClick={() => onKickPlayer(team.ownerId)}
                                className="p-1 rounded-lg bg-zinc-900 hover:bg-red-600/25 text-zinc-500 hover:text-red-400 border border-white/5"
                                title={`Kick ${team.ownerName}`}
                              >
                                <UserX className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-5 gap-1.5 mt-3 text-center text-[10px]">
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300 font-semibold">{team.squad?.length || 0}/15</div>
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300">BAT {s.batCount ?? 0}</div>
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300">BOWL {s.bowlCount ?? 0}</div>
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300">ALL {s.allCount ?? 0}</div>
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300">WK {s.wkCount ?? 0}</div>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
                          <span>Overseas: <strong className={s.overseasCount >= 5 ? 'text-red-400' : 'text-white'}>{s.overseasCount ?? 0}/5</strong></span>
                          <span>Spent: <strong className="text-zinc-200">{formatCr(team.totalSpent)}</strong></span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'squad' && myTeam && (
                <div className="space-y-2">
                  {myTeam.squad?.map((p) => (
                    <div
                      key={p.id || p.name}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-zinc-950/60 border border-white/10 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar name={p.name} imageUrl={p.imageUrl} role={p.role} size="xs" />
                        <span className="px-2 py-0.5 rounded bg-white/5 text-zinc-200 font-bold shrink-0">{p.role}</span>
                        <span className="font-semibold text-white truncate">{p.name}</span>
                        {p.isGoat && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                            <Crown className="w-2.5 h-2.5" /> GOAT
                          </span>
                        )}
                        {p.isOverseas && (
                          <span className="text-[10px] font-bold text-red-400 shrink-0">OS</span>
                        )}
                      </div>
                      <span className="font-bold text-amber-400 shrink-0 ml-2">
                        {p.isGoat ? 'Retained' : formatCr(p.soldPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'unsold' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(!state.unsoldPlayers || state.unsoldPlayers.length === 0) && (
                    <p className="text-xs text-zinc-500 py-6 col-span-full text-center">No unsold players yet.</p>
                  )}
                  {state.unsoldPlayers?.map((p, idx) => (
                    <div
                      key={`${p.name}-${idx}`}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-zinc-950/60 border border-white/10 text-xs gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <PlayerAvatar name={p.name} imageUrl={p.imageUrl} role={p.role} size="xs" />
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-200 truncate">{p.name}</div>
                          <div className="text-[10px] text-zinc-500">{p.role} • {p.country}</div>
                        </div>
                      </div>
                      <span className="text-zinc-400 font-mono shrink-0">{formatCr(p.basePrice)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="hidden lg:flex lg:col-span-4 flex-col gap-4">
          <ChatPanel
            messages={state.chatLog || []}
            onSendChat={onSendChat}
            onSendReaction={onSendReaction}
            className="h-[calc(100vh-120px)] sticky top-4"
          />
        </div>
      </div>

      {chatOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <ChatPanel
            messages={state.chatLog || []}
            onSendChat={onSendChat}
            onSendReaction={onSendReaction}
            onClose={() => setChatOpen(false)}
            className="w-full max-w-md h-[70vh]"
          />
        </div>
      )}
    </div>
  );
}
