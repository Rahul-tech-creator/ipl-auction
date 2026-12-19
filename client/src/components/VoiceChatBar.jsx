import { Mic, MicOff, PhoneOff, Radio, Users, Volume2 } from 'lucide-react';

export function VoiceChatBar({ voice, compact = false }) {
  if (!voice) return null;
  const {
    joined,
    muted,
    peers,
    micLevel,
    speakingIds,
    audioBlocked,
    error,
    joinVoice,
    leaveVoice,
    toggleMute,
    unlockAudio
  } = voice;

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        {!joined ? (
          <button
            type="button"
            onClick={joinVoice}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-red-600/25 border border-white/10 hover:border-red-500/40 text-zinc-200 hover:text-white text-xs font-bold flex items-center gap-1.5 transition"
            title="Enable mic & join voice chat"
          >
            <Mic className="w-3.5 h-3.5 text-red-400" />
            <span className="hidden sm:inline">Mic</span>
            {peers.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-600/30 text-red-300">
                {peers.length}
              </span>
            )}
          </button>
        ) : (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-red-950/50 border border-red-500/40">
            <button
              type="button"
              onClick={toggleMute}
              className={`p-1.5 rounded-lg text-xs font-bold transition ${
                muted ? 'bg-zinc-800 text-zinc-400' : 'bg-red-600 text-white'
              }`}
              title={muted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <div className="hidden sm:flex items-center gap-1">
              <div className="w-8 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${muted ? 0 : micLevel}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-red-300">{peers.length}</span>
            </div>
            {audioBlocked && (
              <button
                type="button"
                onClick={unlockAudio}
                className="px-2 py-1 rounded-lg bg-amber-500 text-zinc-950 text-[10px] font-black flex items-center gap-1"
              >
                <Volume2 className="w-3 h-3" /> Hear
              </button>
            )}
            <button
              type="button"
              onClick={leaveVoice}
              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition"
              title="Leave voice chat"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
          <Radio className={`w-3.5 h-3.5 ${joined ? 'text-red-500 animate-pulse' : 'text-zinc-500'}`} />
          <span>Voice Room (Mic)</span>
        </div>
        <span className="text-[10px] text-zinc-400 flex items-center gap-1">
          <Users className="w-3 h-3" /> {peers.length} connected
        </span>
      </div>

      {!joined ? (
        <button
          type="button"
          onClick={joinVoice}
          className="w-full py-2.5 rounded-xl bg-red-600/20 hover:bg-red-600/35 border border-red-500/40 text-red-300 hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.99]"
        >
          <Mic className="w-4 h-4" />
          <span>Enable Mic & Join Voice</span>
        </button>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition ${
                muted
                  ? 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'
                  : 'bg-red-600 border-red-500 text-white hover:bg-red-500'
              }`}
            >
              {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{muted ? 'Unmute' : 'Mic Live'}</span>
            </button>
            <button
              type="button"
              onClick={leaveVoice}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 transition"
              title="Leave voice"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-zinc-400">Mic</span>
            <div className="flex-1 h-1.5 rounded-full bg-zinc-950 border border-white/10 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-75"
                style={{ width: `${muted ? 0 : micLevel}%` }}
              />
            </div>
          </div>

          {audioBlocked && (
            <button
              type="button"
              onClick={unlockAudio}
              className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black flex items-center justify-center gap-1.5 transition"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Tap to Enable Speaker Audio</span>
            </button>
          )}
        </div>
      )}

      {peers.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {peers.map((p) => {
            const isSpeaking = speakingIds.includes(p.socketId);
            return (
              <span
                key={p.socketId}
                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full border transition ${
                  p.muted
                    ? 'bg-zinc-950/60 border-white/10 text-zinc-500'
                    : isSpeaking
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-400/50'
                      : 'bg-red-600/15 border-red-500/30 text-red-300'
                }`}
              >
                {p.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
                {p.name}
              </span>
            );
          })}
        </div>
      )}

      {error && (
        <p className="mt-2.5 text-[11px] text-red-400 bg-red-950/40 border border-red-500/30 rounded-lg px-2.5 py-1.5">
          {error}
        </p>
      )}
    </div>
  );
}
