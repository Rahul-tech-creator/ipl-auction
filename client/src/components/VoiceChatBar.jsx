import { Mic, MicOff, Radio, Users, Volume2, VolumeX, Headphones } from 'lucide-react';

export function VoiceChatBar({ voice, compact = false }) {
  if (!voice) return null;
  const {
    muted,
    deafened,
    peers,
    micLevel,
    speakingIds,
    audioBlocked,
    error,
    toggleMute,
    toggleDeafen,
    unlockAudio
  } = voice;

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-zinc-900/90 border border-white/10">
          <button
            type="button"
            onClick={toggleMute}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              muted
                ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                : 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-900/40'
            }`}
            title={muted ? 'Unmute microphone to speak' : 'Mute microphone'}
          >
            {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{muted ? 'Unmute' : 'Live'}</span>
          </button>

          {!muted && (
            <div className="hidden sm:flex w-8 h-1.5 rounded-full bg-zinc-950 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-75"
                style={{ width: `${micLevel}%` }}
              />
            </div>
          )}

          <button
            type="button"
            onClick={toggleDeafen}
            className={`p-1.5 rounded-lg text-xs transition ${
              deafened
                ? 'bg-red-950 text-red-400 border border-red-500/40'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
            }`}
            title={deafened ? 'Unmute room audio' : 'Mute room audio (Deafen)'}
          >
            {deafened ? <VolumeX className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
          </button>

          {audioBlocked && !deafened && (
            <button
              type="button"
              onClick={unlockAudio}
              className="px-2 py-1 rounded-lg bg-amber-500 text-zinc-950 text-[10px] font-black flex items-center gap-1"
            >
              <Volume2 className="w-3 h-3" /> Hear
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
          <Radio className={`w-3.5 h-3.5 ${!muted ? 'text-red-500 animate-pulse' : 'text-amber-400'}`} />
          <span>{muted ? 'Listening (Mic Muted)' : 'Voice Live (Speaking)'}</span>
        </div>
        <span className="text-[10px] text-zinc-400 flex items-center gap-1">
          <Users className="w-3 h-3" /> {peers.length} in room
        </span>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition active:scale-[0.99] ${
              muted
                ? 'bg-zinc-900 border-white/10 text-zinc-200 hover:bg-red-600/20 hover:border-red-500/40'
                : 'bg-red-600 border-red-500 text-white hover:bg-red-500 shadow-lg shadow-red-900/30'
            }`}
          >
            {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{muted ? 'Unmute Mic' : 'Mute Mic'}</span>
          </button>
          <button
            type="button"
            onClick={toggleDeafen}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
              deafened
                ? 'bg-red-950 border-red-500/40 text-red-300'
                : 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'
            }`}
            title={deafened ? 'Unmute room sound' : 'Mute room sound (Deafen)'}
          >
            {deafened ? <VolumeX className="w-4 h-4" /> : <Headphones className="w-4 h-4" />}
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

        {audioBlocked && !deafened && (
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
