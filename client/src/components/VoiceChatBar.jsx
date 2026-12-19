import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Radio, Users, Volume2 } from 'lucide-react';
import { socket } from '../lib/socket';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ]
};

export function VoiceChatBar({ roomCode, clientId, initialPeers = [], compact = false }) {
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(false);
  const [peers, setPeers] = useState(initialPeers);
  const [connectedCount, setConnectedCount] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [error, setError] = useState('');

  const joinedRef = useRef(false);
  const roomCodeRef = useRef(roomCode);
  const localStreamRef = useRef(null);
  const pcsRef = useRef(new Map());
  const iceQueuesRef = useRef(new Map());
  const audioElsRef = useRef(new Map());

  useEffect(() => {
    roomCodeRef.current = roomCode;
  }, [roomCode]);

  const updateConnectedCount = () => {
    let count = 0;
    for (const pc of pcsRef.current.values()) {
      if (pc.connectionState === 'connected' || pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        count += 1;
      }
    }
    setConnectedCount(count);
  };

  const tryPlayAudio = (audio) => {
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => setAudioBlocked(false)).catch(() => {
        setAudioBlocked(true);
      });
    }
  };

  const unlockAllAudio = () => {
    for (const audio of audioElsRef.current.values()) {
      audio.muted = false;
      audio.volume = 1.0;
      tryPlayAudio(audio);
    }
    setAudioBlocked(false);
  };

  const flushIceQueue = async (socketId, pc) => {
    const queue = iceQueuesRef.current.get(socketId);
    if (!queue || queue.length === 0) return;
    iceQueuesRef.current.set(socketId, []);
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {}
    }
  };

  const cleanupPeer = (socketId) => {
    const pc = pcsRef.current.get(socketId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      pc.close();
      pcsRef.current.delete(socketId);
    }
    iceQueuesRef.current.delete(socketId);
    const audio = audioElsRef.current.get(socketId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      audioElsRef.current.delete(socketId);
    }
    updateConnectedCount();
  };

  const cleanupAll = () => {
    for (const sid of Array.from(pcsRef.current.keys())) {
      cleanupPeer(sid);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setAudioBlocked(false);
    setConnectedCount(0);
  };

  const createPeerConnection = (remoteSocketId) => {
    const existing = pcsRef.current.get(remoteSocketId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(ICE_CONFIG);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('voice_ice_candidate', {
          targetSocketId: remoteSocketId,
          candidate: event.candidate
        });
      }
    };

    pc.ontrack = (event) => {
      let audio = audioElsRef.current.get(remoteSocketId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.playsInline = true;
        audio.muted = false;
        audio.volume = 1.0;
        audio.style.display = 'none';
        document.body.appendChild(audio);
        audioElsRef.current.set(remoteSocketId, audio);
      }
      const stream = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
      audio.srcObject = stream;
      tryPlayAudio(audio);
    };

    pc.onconnectionstatechange = () => {
      updateConnectedCount();
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        cleanupPeer(remoteSocketId);
      }
    };

    pc.oniceconnectionstatechange = () => {
      updateConnectedCount();
    };

    pcsRef.current.set(remoteSocketId, pc);
    if (!iceQueuesRef.current.has(remoteSocketId)) {
      iceQueuesRef.current.set(remoteSocketId, []);
    }
    return pc;
  };

  useEffect(() => {
    setPeers(initialPeers || []);
  }, [initialPeers]);

  useEffect(() => {
    const onVoicePeers = (list) => {
      setPeers(Array.isArray(list) ? list : []);
    };

    const onVoiceOffer = async ({ fromSocketId, offer }) => {
      if (!localStreamRef.current) return;
      try {
        const pc = createPeerConnection(fromSocketId);
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        await flushIceQueue(fromSocketId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('voice_answer', { targetSocketId: fromSocketId, answer });
      } catch (err) {
        setError(`Voice offer error: ${err.message}`);
      }
    };

    const onVoiceAnswer = async ({ fromSocketId, answer }) => {
      const pc = pcsRef.current.get(fromSocketId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        await flushIceQueue(fromSocketId, pc);
      } catch (err) {
        setError(`Voice answer error: ${err.message}`);
      }
    };

    const onVoiceIce = async ({ fromSocketId, candidate }) => {
      if (!candidate) return;
      const pc = pcsRef.current.get(fromSocketId);
      if (!pc || !pc.remoteDescription || !pc.remoteDescription.type) {
        const q = iceQueuesRef.current.get(fromSocketId) || [];
        q.push(candidate);
        iceQueuesRef.current.set(fromSocketId, q);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {}
    };

    const onPeerLeft = ({ socketId }) => {
      cleanupPeer(socketId);
    };

    socket.on('voice_peers', onVoicePeers);
    socket.on('voice_offer', onVoiceOffer);
    socket.on('voice_answer', onVoiceAnswer);
    socket.on('voice_ice_candidate', onVoiceIce);
    socket.on('voice_peer_left', onPeerLeft);

    return () => {
      socket.off('voice_peers', onVoicePeers);
      socket.off('voice_offer', onVoiceOffer);
      socket.off('voice_answer', onVoiceAnswer);
      socket.off('voice_ice_candidate', onVoiceIce);
      socket.off('voice_peer_left', onPeerLeft);
      if (joinedRef.current) {
        socket.emit('voice_leave', { roomCode: roomCodeRef.current });
        joinedRef.current = false;
      }
      cleanupAll();
    };
  }, []);

  const handleJoinVoice = async () => {
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone API not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      localStreamRef.current = stream;
      setMuted(false);

      socket.emit('voice_join', { roomCode, clientId, muted: false }, async (res) => {
        if (!res?.ok) {
          cleanupAll();
          setError(res?.error || 'Could not join voice chat');
          return;
        }
        joinedRef.current = true;
        setJoined(true);
        const existing = res.peers || [];
        for (const peer of existing) {
          try {
            const pc = createPeerConnection(peer.socketId);
            const offer = await pc.createOffer({ offerToReceiveAudio: true });
            await pc.setLocalDescription(offer);
            socket.emit('voice_offer', { targetSocketId: peer.socketId, offer });
          } catch (err) {
            setError(`Voice connect error: ${err.message}`);
          }
        }
      });
    } catch {
      setError('Microphone permission denied. Allow mic access to talk.');
    }
  };

  const handleLeaveVoice = () => {
    socket.emit('voice_leave', { roomCode });
    joinedRef.current = false;
    cleanupAll();
    setJoined(false);
    setMuted(false);
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }
    setMuted(nextMuted);
    socket.emit('voice_mute_status', { roomCode, muted: nextMuted });
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        {!joined ? (
          <button
            type="button"
            onClick={handleJoinVoice}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-red-600/25 border border-white/10 hover:border-red-500/40 text-zinc-200 hover:text-white text-xs font-bold flex items-center gap-1.5 transition"
            title="Join live voice chat"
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
              onClick={handleToggleMute}
              className={`p-1.5 rounded-lg text-xs font-bold transition ${
                muted ? 'bg-zinc-800 text-zinc-400' : 'bg-red-600 text-white'
              }`}
              title={muted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <span className="text-[10px] font-bold text-red-300 hidden sm:inline">
              {connectedCount > 0 ? `${connectedCount} audio` : `${peers.length} live`}
            </span>
            {audioBlocked && (
              <button
                type="button"
                onClick={unlockAllAudio}
                className="px-2 py-1 rounded-lg bg-amber-500 text-zinc-950 text-[10px] font-black flex items-center gap-1"
              >
                <Volume2 className="w-3 h-3" /> Hear
              </button>
            )}
            <button
              type="button"
              onClick={handleLeaveVoice}
              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition"
              title="Leave voice chat"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {error && <span className="text-[10px] text-red-400 hidden xl:inline">{error}</span>}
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
          <Users className="w-3 h-3" /> {peers.length} in voice
          {joined && connectedCount > 0 ? ` • ${connectedCount} linked` : ''}
        </span>
      </div>

      {!joined ? (
        <button
          type="button"
          onClick={handleJoinVoice}
          className="w-full py-2.5 rounded-xl bg-red-600/20 hover:bg-red-600/35 border border-red-500/40 text-red-300 hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.99]"
        >
          <Mic className="w-4 h-4" />
          <span>Enable Mic & Join Voice</span>
        </button>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMute}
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
              onClick={handleLeaveVoice}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 transition"
              title="Leave voice"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
          {audioBlocked && (
            <button
              type="button"
              onClick={unlockAllAudio}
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
          {peers.map((p) => (
            <span
              key={p.socketId}
              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full border ${
                p.muted
                  ? 'bg-zinc-950/60 border-white/10 text-zinc-500'
                  : 'bg-red-600/15 border-red-500/30 text-red-300'
              }`}
            >
              {p.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
              {p.name}
            </span>
          ))}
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
