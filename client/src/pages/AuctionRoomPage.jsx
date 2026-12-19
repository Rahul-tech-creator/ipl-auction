import { useEffect, useState } from 'react';
import {
  Crown,
  Gavel,
  Globe,
  MessageSquare,
  Pause,
  Play,
  SkipForward,
  AlertCircle,
  Users,
  ShieldAlert,
  Clock
} from 'lucide-react';
import { ChatPanel } from '../components/ChatPanel';
import { StampOverlay } from '../components/StampOverlay';
import { VoiceChatBar } from '../components/VoiceChatBar';
import { checkClientBidEligibility, formatCr, getBidIncrement, roundCr } from '../lib/rules';

export function AuctionRoomPage({
  state,
  clientId,
  bidFlashKey,
  floatingReactions,
  stampResult,
  bidError,
  onPlaceBid,
  onPauseTimer,
  onResumeTimer,
  onSkipPlayer,
  onSendChat,
  onSendReaction
}) {
  const [activeTab, setActiveTab] = useState('teams');
  const [chatOpen, setChatOpen] = useState(false);

  const isHost = state.hostId === clientId;
  const me = state.participants?.find((p) => p.id === clientId);
  const myTeam = state.teams?.find((t) => t.code === me?.teamCode) || null;
  const player = state.currentPlayer;
  const isPaused = state.status === 'PAUSED';
  const timer = state.timer ?? 0;
  const isTimerUrgent = timer > 0 && timer <= 5 && !isPaused;

  const currentBid = state.currentBid || player?.basePrice || 0;
  const step = getBidIncrement(currentBid);
  const nextMinBid = state.highestBidderCode
    ? roundCr(currentBid + step)
    : roundCr(player?.basePrice || 0);
  const jumpBid = roundCr((state.highestBidderCode ? currentBid : player?.basePrice || 0) + 2.0);

  const nextCheck = checkClientBidEligibility({
    team: myTeam,
    player,
    bidAmount: nextMinBid,
    currentBid,
    highestBidderCode: state.highestBidderCode
  });

  const jumpCheck = checkClientBidEligibility({
    team: myTeam,
    player,
    bidAmount: jumpBid,
    currentBid,
    highestBidderCode: state.highestBidderCode
  });

  useEffect(() => {
    if (stampResult) return;
  }, [stampResult]);

  return (
    <div className="min-h-screen px-3 sm:px-5 py-4 max-w-[1440px] mx-auto relative">
      <StampOverlay result={stampResult} />

      <div className="fixed bottom-20 right-6 z-40 pointer-events-none flex flex-col items-end gap-2">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            className="animate-floatUp px-3 py-1.5 rounded-full bg-zinc-900/90 border border-amber-500/40 text-amber-400 font-bold text-sm shadow-xl"
          >
            {r.reaction} <span className="text-[10px] text-zinc-300 font-normal ml-1">{r.teamCode || r.senderName}</span>
          </div>
        ))}
      </div>

      <header className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center">
            <Gavel className="w-4 h-4 text-red-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-wide text-white">IPL AUCTION</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-300">
                {state.roomCode}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  isPaused
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    : 'bg-red-600/20 text-red-400 border-red-500/40'
                }`}
              >
                {isPaused ? 'PAUSED' : 'LIVE'}
              </span>
            </div>
            <div className="text-[11px] text-zinc-400">
              Player {Math.max(1, (state.currentIndex ?? 0) + 1)} of {state.totalPlayers || 0} • Sold: {state.soldHistory?.length || 0} • Unsold: {state.unsoldPlayers?.length || 0}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {myTeam && (
            <div className="hidden sm:flex items-center gap-3 px-3.5 py-2 rounded-xl bg-zinc-950/70 border border-white/10 text-xs">
              <span className="font-black text-red-400">{myTeam.code}</span>
              <span className="text-amber-400 font-bold">{formatCr(myTeam.purse)}</span>
              <span className="text-zinc-400">{myTeam.squad?.length || 0}/11</span>
              <span className="text-zinc-400">OS {myTeam.stats?.overseasCount ?? 0}/4</span>
            </div>
          )}

          <VoiceChatBar
            roomCode={state.roomCode}
            clientId={clientId}
            initialPeers={state.voicePeers || []}
            compact
          />

          {isHost && (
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
                onClick={onSkipPlayer}
                disabled={!player}
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 border border-white/10 text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <SkipForward className="w-3.5 h-3.5" /> Skip
              </button>
            </div>
          )}

          <button
            onClick={() => setChatOpen(true)}
            className="lg:hidden p-2 rounded-xl bg-zinc-800 border border-white/10 text-white"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>
      </header>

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
                  <div>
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
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold">
                        OVR {player.rating}
                      </span>
                    </div>
                    <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                      {player.name}
                    </h2>
                    <div className="text-xs text-zinc-400 mt-1.5">
                      Set {player.set} • Base Price{' '}
                      <span className="text-amber-400 font-bold">{formatCr(player.basePrice)}</span>
                    </div>
                  </div>

                  <div
                    className={`flex flex-col items-center justify-center w-24 h-24 rounded-2xl border-2 transition ${
                      isTimerUrgent
                        ? 'border-red-500 bg-red-600/25 text-red-400 animate-timerPulse'
                        : isPaused
                          ? 'border-amber-500/50 bg-amber-500/10 text-amber-400'
                          : 'border-white/15 bg-zinc-950/80 text-white'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 mb-0.5 opacity-70" />
                    <span className="text-4xl font-black font-mono leading-none">{timer}</span>
                    <span className="text-[9px] font-bold uppercase tracking-widest mt-1 opacity-70">
                      {isPaused ? 'PAUSED' : 'SEC'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 mt-6">
                  {[
                    { label: 'Matches', val: player.stats?.matches ?? 0 },
                    { label: 'Runs', val: player.stats?.runs ?? 0 },
                    { label: 'SR', val: player.stats?.strikeRate ?? 0 },
                    { label: 'Avg', val: player.stats?.average ?? 0 },
                    { label: 'Wickets', val: player.stats?.wickets ?? 0 },
                    { label: 'Econ', val: player.stats?.economy ?? 0 }
                  ].map((stat) => (
                    <div key={stat.label} className="bg-zinc-950/60 border border-white/10 rounded-xl px-3 py-2.5 text-center">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">{stat.label}</div>
                      <div className="text-sm sm:text-base font-bold text-white mt-0.5">{stat.val}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

                  <div className="flex flex-col gap-2 w-full sm:w-auto sm:min-w-[290px]">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={!nextCheck.ok || isPaused}
                        onClick={() => onPlaceBid(nextMinBid)}
                        className="flex-1 py-4 px-5 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-35 disabled:cursor-not-allowed text-white font-black text-sm sm:text-base transition shadow-xl shadow-red-900/35 active:scale-[0.98]"
                      >
                        Bid {formatCr(nextMinBid)}
                        <span className="block text-[10px] font-semibold opacity-80">
                          {state.highestBidderCode ? `+${step} Cr step` : 'Opening bid'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={!jumpCheck.ok || isPaused}
                        onClick={() => onPlaceBid(jumpBid)}
                        className="py-4 px-4 rounded-2xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 disabled:cursor-not-allowed text-amber-400 border border-amber-500/30 font-extrabold text-sm transition active:scale-[0.98]"
                      >
                        +2.0 Cr
                        <span className="block text-[10px] font-semibold text-zinc-300">{formatCr(jumpBid)}</span>
                      </button>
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
                  </div>
                </div>
              </>
            ) : (
              <div className="py-16 text-center">
                <Gavel className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                <div className="text-lg font-bold text-white">Preparing next player...</div>
                <div className="text-xs text-zinc-500 mt-1">Hammer falls in a moment</div>
              </div>
            )}
          </div>

          <div className="glass-card rounded-3xl overflow-hidden">
            <div className="px-4 pt-3 border-b border-white/10 flex items-center gap-2">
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
                    className={`px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition ${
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
                    const s = team.stats || {};
                    return (
                      <div
                        key={team.code}
                        className={`rounded-2xl p-3.5 border transition ${
                          isLeading
                            ? 'bg-red-950/25 border-red-500/60'
                            : 'bg-zinc-950/60 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-white">{team.code}</span>
                            <span className="text-[11px] text-zinc-400">{team.ownerName}</span>
                          </div>
                          <span className="text-sm font-black text-amber-400">{formatCr(team.purse)}</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1.5 mt-3 text-center text-[10px]">
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300 font-semibold">{team.squad?.length || 0}/11</div>
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300">BAT {s.batCount ?? 0}</div>
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300">BOWL {s.bowlCount ?? 0}</div>
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300">ALL {s.allCount ?? 0}</div>
                          <div className="rounded-lg bg-white/5 py-1 text-zinc-300">WK {s.wkCount ?? 0}</div>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
                          <span>Overseas: <strong className={s.overseasCount >= 4 ? 'text-red-400' : 'text-white'}>{s.overseasCount ?? 0}/4</strong></span>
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
                      <div className="flex items-center gap-2.5">
                        <span className="px-2 py-0.5 rounded bg-white/5 text-zinc-200 font-bold">{p.role}</span>
                        <span className="font-semibold text-white">{p.name}</span>
                        {p.isGoat && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            <Crown className="w-2.5 h-2.5" /> GOAT
                          </span>
                        )}
                        {p.isOverseas && (
                          <span className="text-[10px] font-bold text-red-400">OS</span>
                        )}
                      </div>
                      <span className="font-bold text-amber-400">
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
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-zinc-950/60 border border-white/10 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-zinc-200">{p.name}</div>
                        <div className="text-[10px] text-zinc-500">{p.role} • {p.country}</div>
                      </div>
                      <span className="text-zinc-400 font-mono">{formatCr(p.basePrice)}</span>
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
