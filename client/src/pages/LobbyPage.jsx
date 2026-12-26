import { useState } from 'react';
import { Check, Copy, Crown, Lock, Play, Users, LogOut, UserX, Trash2 } from 'lucide-react';
import { ChatPanel } from '../components/ChatPanel';
import { VoiceChatBar } from '../components/VoiceChatBar';
import { PlayerAvatar } from '../components/PlayerAvatar';

export function LobbyPage({
  state,
  clientId,
  voice,
  onSelectTeam,
  onKickPlayer,
  onStartAuction,
  onSendChat,
  onSendReaction,
  onCloseRoom,
  onLeave,
  error
}) {
  const [copied, setCopied] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const isHost = state.hostId === clientId;
  const lockedCount = state.teams?.length || 0;
  const canStart = isHost && lockedCount >= 2;
  const me = state.participants?.find((p) => p.id === clientId);

  const handleCopy = () => {
    navigator.clipboard?.writeText(state.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="min-h-screen px-4 py-6 max-w-7xl mx-auto">
      <div className="glass-card rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-zinc-400 font-semibold">Room Code</div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black font-mono tracking-[0.2em] text-white">{state.roomCode}</span>
              <button
                onClick={handleCopy}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 transition"
                title="Copy room code"
              >
                {copied ? <Check className="w-4 h-4 text-amber-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="h-9 w-px bg-white/10 hidden sm:block" />
          <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-300">
            <Users className="w-4 h-4 text-red-500" />
            <span>
              <strong className="text-white">{lockedCount}</strong> / {state.participants?.length || 0} locked in
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isHost ? (
            <button
              onClick={onStartAuction}
              disabled={!canStart}
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center gap-2 transition shadow-lg shadow-red-900/30 active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Auction</span>
            </button>
          ) : (
            <div className="px-3.5 py-2 rounded-xl bg-zinc-950/60 border border-white/10 text-xs text-zinc-400">
              Waiting for host ({state.hostName}) to start...
            </div>
          )}
          {isHost && onCloseRoom && (
            confirmClose ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setConfirmClose(false); onCloseRoom(); }}
                  className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black transition"
                >
                  Confirm Close
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClose(false)}
                  className="px-2.5 py-2 rounded-xl bg-zinc-800 border border-white/10 text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClose(true)}
                className="px-3.5 py-2.5 rounded-xl bg-red-950/50 hover:bg-red-600/25 border border-red-500/40 text-red-300 text-xs font-bold flex items-center gap-1.5 transition"
                title="Close room for everyone"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Close Room</span>
              </button>
            )
          )}
          <button
            onClick={onLeave}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-red-600/20 border border-white/10 hover:border-red-500/40 text-zinc-300 hover:text-red-300 transition"
            title="Leave room"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-600/15 border border-red-500/40 text-red-300 text-xs font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
              Select Your Franchise (Real-Time Lock)
            </h2>
            {me?.teamCode && (
              <span className="text-xs text-amber-400 font-semibold">
                Your Team: {me.teamCode}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {state.teamLocks?.map((team) => {
              const isMine = team.ownerId === clientId;
              const isTakenByOther = Boolean(team.ownerId && !isMine);

              return (
                <button
                  key={team.code}
                  type="button"
                  disabled={isTakenByOther}
                  onClick={() => onSelectTeam(team.code)}
                  className={`text-left glass-card rounded-2xl p-4 transition relative overflow-hidden active:scale-[0.99] ${
                    isMine
                      ? 'border-red-500 ring-1 ring-red-500/50 bg-red-950/20'
                      : isTakenByOther
                        ? 'opacity-55 cursor-not-allowed border-white/5'
                        : 'hover:border-red-500/50 hover:bg-zinc-900/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-red-600/20 border border-red-500/40 text-red-400 text-xs font-black tracking-wider">
                          {team.code}
                        </span>
                        {isMine && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-600 text-white">
                            LOCKED
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-white mt-2">{team.name}</div>
                    </div>
                    {isTakenByOther && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-zinc-950 border border-white/10 text-zinc-400 shrink-0">
                        <Lock className="w-3 h-3" /> {team.ownerName}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 text-zinc-300 min-w-0">
                      <PlayerAvatar
                        name={team.goat.name}
                        imageUrl={team.goat.imageUrl}
                        role={team.goat.role}
                        size="xs"
                      />
                      <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="font-semibold text-white truncate">{team.goat.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-zinc-400 shrink-0">
                        {team.goat.role}
                      </span>
                    </div>
                    <span className={`text-[10px] font-semibold shrink-0 ${team.goat.isOverseas ? 'text-red-400' : 'text-zinc-400'}`}>
                      {team.goat.isOverseas ? 'OS' : 'IND'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="glass-card rounded-2xl p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 mb-3">
              Lobby Players ({state.participants?.length || 0}/10)
            </h3>
            <div className="space-y-2">
              {state.participants?.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950/60 border border-white/5 text-xs gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${p.connected ? 'bg-red-500' : 'bg-zinc-600'}`}
                      title={p.connected ? 'Online' : 'Offline'}
                    />
                    <span className="font-semibold text-white truncate">{p.name}</span>
                    {!p.connected && (
                      <span className="text-[9px] text-zinc-500 font-semibold">Offline</span>
                    )}
                    {p.id === state.hostId && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                        HOST
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-red-400">{p.teamCode || 'Picking...'}</span>
                    {isHost && p.id !== state.hostId && (
                      <button
                        type="button"
                        onClick={() => onKickPlayer(p.id)}
                        className="p-1 rounded-lg bg-zinc-900 hover:bg-red-600/25 text-zinc-500 hover:text-red-400 border border-white/5 hover:border-red-500/40 transition"
                        title={`Kick ${p.name}`}
                      >
                        <UserX className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <VoiceChatBar voice={voice} />

          <ChatPanel
            messages={state.chatLog || []}
            onSendChat={onSendChat}
            onSendReaction={onSendReaction}
            className="h-[340px]"
          />
        </div>
      </div>
    </div>
  );
}
