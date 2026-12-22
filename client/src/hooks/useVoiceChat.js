import { useCallback, useEffect, useRef, useState } from 'react';
import { socket } from '../lib/socket';

const TARGET_SAMPLE_RATE = 16000;
const NOISE_GATE_RMS = 0.004;

function downsampleToInt16(float32Buffer, inputRate, outputRate) {
  if (outputRate === inputRate) {
    const out = new Int16Array(float32Buffer.length);
    for (let i = 0; i < float32Buffer.length; i += 1) {
      const s = Math.max(-1, Math.min(1, float32Buffer[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputRate / outputRate;
  const newLength = Math.floor(float32Buffer.length / ratio);
  const out = new Int16Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < newLength) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < float32Buffer.length; i += 1) {
      accum += float32Buffer[i];
      count += 1;
    }
    const sample = count > 0 ? Math.max(-1, Math.min(1, accum / count)) : 0;
    out[offsetResult] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    offsetResult += 1;
    offsetBuffer = nextOffsetBuffer;
  }
  return out;
}

export function useVoiceChat({ roomCode, clientId, initialPeers = [] }) {
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(true);
  const [deafened, setDeafened] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [peers, setPeers] = useState(initialPeers);
  const [micLevel, setMicLevel] = useState(0);
  const [speakingIds, setSpeakingIds] = useState([]);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [error, setError] = useState('');

  const joinedRef = useRef(false);
  const mutedRef = useRef(true);
  const deafenedRef = useRef(false);
  const roomCodeRef = useRef(roomCode);
  const clientIdRef = useRef(clientId);

  const micStreamRef = useRef(null);
  const captureCtxRef = useRef(null);
  const processorRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const playCtxRef = useRef(null);
  const nextPlayTimeRef = useRef(new Map());
  const speakingTimersRef = useRef(new Map());

  useEffect(() => {
    roomCodeRef.current = roomCode;
  }, [roomCode]);

  useEffect(() => {
    clientIdRef.current = clientId;
  }, [clientId]);

  useEffect(() => {
    setPeers(Array.isArray(initialPeers) ? initialPeers : []);
  }, [initialPeers]);

  const ensurePlaybackContext = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!playCtxRef.current || playCtxRef.current.state === 'closed') {
      playCtxRef.current = new AudioCtx();
    }
    if (playCtxRef.current.state === 'suspended') {
      playCtxRef.current
        .resume()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    }
    return playCtxRef.current;
  }, []);

  const unlockAudio = useCallback(() => {
    const ctx = ensurePlaybackContext();
    if (ctx) {
      ctx
        .resume()
        .then(() => setAudioBlocked(false))
        .catch(() => {});
    }
  }, [ensurePlaybackContext]);

  const stopCapture = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {}
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {}
      sourceNodeRef.current = null;
    }
    if (captureCtxRef.current) {
      captureCtxRef.current.close().catch(() => {});
      captureCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setMicReady(false);
    setMicLevel(0);
  }, []);

  const markSpeaking = useCallback((socketId) => {
    if (!socketId) return;
    setSpeakingIds((prev) => (prev.includes(socketId) ? prev : [...prev, socketId]));
    const prevTimer = speakingTimersRef.current.get(socketId);
    if (prevTimer) clearTimeout(prevTimer);
    const t = setTimeout(() => {
      setSpeakingIds((prev) => prev.filter((id) => id !== socketId));
      speakingTimersRef.current.delete(socketId);
    }, 450);
    speakingTimersRef.current.set(socketId, t);
  }, []);

  useEffect(() => {
    const onVoicePeers = (list) => {
      setPeers(Array.isArray(list) ? list : []);
    };

    const onVoiceState = ({ peers: list } = {}) => {
      if (Array.isArray(list)) setPeers(list);
    };

    const onVoiceAudio = ({ fromSocketId, pcm, sampleRate }) => {
      if (!joinedRef.current || deafenedRef.current || !pcm) return;
      const ctx = ensurePlaybackContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        setAudioBlocked(true);
        return;
      }

      try {
        let view;
        if (pcm instanceof ArrayBuffer) {
          view = new Int16Array(pcm);
        } else if (ArrayBuffer.isView(pcm)) {
          view = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 2));
        } else {
          return;
        }
        if (view.length === 0) return;

        const rate = Number(sampleRate) || TARGET_SAMPLE_RATE;
        const buffer = ctx.createBuffer(1, view.length, rate);
        const channelData = buffer.getChannelData(0);
        for (let i = 0; i < view.length; i += 1) {
          channelData[i] = view[i] / 32768;
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);

        const now = ctx.currentTime;
        const prevTime = nextPlayTimeRef.current.get(fromSocketId) || 0;
        const startAt = prevTime < now || prevTime - now > 0.5 ? now + 0.03 : prevTime;
        source.start(startAt);
        nextPlayTimeRef.current.set(fromSocketId, startAt + buffer.duration);

        markSpeaking(fromSocketId);
      } catch {}
    };

    const onPeerLeft = ({ socketId }) => {
      nextPlayTimeRef.current.delete(socketId);
      setSpeakingIds((prev) => prev.filter((id) => id !== socketId));
    };

    socket.on('voice_peers', onVoicePeers);
    socket.on('voice_state', onVoiceState);
    socket.on('voice_audio', onVoiceAudio);
    socket.on('voice_peer_left', onPeerLeft);

    return () => {
      socket.off('voice_peers', onVoicePeers);
      socket.off('voice_state', onVoiceState);
      socket.off('voice_audio', onVoiceAudio);
      socket.off('voice_peer_left', onPeerLeft);
    };
  }, [ensurePlaybackContext, markSpeaking]);

  const leaveVoice = useCallback(() => {
    if (joinedRef.current && roomCodeRef.current) {
      socket.emit('voice_leave', { roomCode: roomCodeRef.current });
    }
    joinedRef.current = false;
    mutedRef.current = true;
    deafenedRef.current = false;
    setJoined(false);
    setMuted(true);
    setDeafened(false);
    setSpeakingIds([]);
    nextPlayTimeRef.current.clear();
    stopCapture();
  }, [stopCapture]);

  useEffect(() => {
    if (!roomCode) {
      if (joinedRef.current) leaveVoice();
      return;
    }

    if (!joinedRef.current) {
      mutedRef.current = true;
      deafenedRef.current = false;
      setMuted(true);
      setDeafened(false);
      ensurePlaybackContext();
      socket.emit(
        'voice_join',
        { roomCode, clientId: clientIdRef.current, muted: true, deafened: false },
        (res) => {
          if (res?.ok) {
            joinedRef.current = true;
            setJoined(true);
          }
        }
      );
    }
  }, [roomCode, ensurePlaybackContext, leaveVoice]);

  const startMicCapture = useCallback(async () => {
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone API not supported. Use HTTPS or localhost.');
      return false;
    }
    const playCtx = ensurePlaybackContext();
    if (playCtx && playCtx.state === 'suspended') {
      playCtx.resume().then(() => setAudioBlocked(false)).catch(() => setAudioBlocked(true));
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1
        }
      });
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const captureCtx = new AudioCtx();
      await captureCtx.resume().catch(() => {});
      captureCtxRef.current = captureCtx;

      const sourceNode = captureCtx.createMediaStreamSource(stream);
      sourceNodeRef.current = sourceNode;

      const processor = captureCtx.createScriptProcessor(2048, 1, 1);
      processorRef.current = processor;

      const silentGain = captureCtx.createGain();
      silentGain.gain.value = 0;

      processor.onaudioprocess = (event) => {
        if (!joinedRef.current || mutedRef.current) {
          setMicLevel(0);
          return;
        }
        const input = event.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let i = 0; i < input.length; i += 1) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / input.length);
        setMicLevel(Math.min(100, Math.round(rms * 500)));

        if (rms < NOISE_GATE_RMS) return;

        const int16 = downsampleToInt16(input, captureCtx.sampleRate, TARGET_SAMPLE_RATE);
        socket.emit('voice_audio', {
          roomCode: roomCodeRef.current,
          clientId: clientIdRef.current,
          pcm: int16.buffer,
          sampleRate: TARGET_SAMPLE_RATE
        });
      };

      sourceNode.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(captureCtx.destination);
      setMicReady(true);
      return true;
    } catch {
      stopCapture();
      setError('Microphone permission denied. Allow mic access to speak.');
      return false;
    }
  }, [ensurePlaybackContext, stopCapture]);

  const toggleMute = useCallback(async () => {
    setError('');
    unlockAudio();

    if (!roomCodeRef.current) return;

    if (mutedRef.current) {
      if (!micStreamRef.current) {
        const ok = await startMicCapture();
        if (!ok) return;
      } else {
        micStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = true;
        });
      }
      mutedRef.current = false;
      setMuted(false);
      socket.emit('voice_state', {
        roomCode: roomCodeRef.current,
        muted: false,
        deafened: deafenedRef.current
      });
    } else {
      mutedRef.current = true;
      setMuted(true);
      setMicLevel(0);
      if (micStreamRef.current) {
        micStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = false;
        });
      }
      socket.emit('voice_state', {
        roomCode: roomCodeRef.current,
        muted: true,
        deafened: deafenedRef.current
      });
    }
  }, [startMicCapture, unlockAudio]);

  const toggleDeafen = useCallback(() => {
    const nextDeafened = !deafenedRef.current;
    deafenedRef.current = nextDeafened;
    setDeafened(nextDeafened);
    if (!nextDeafened) unlockAudio();
    if (roomCodeRef.current) {
      socket.emit('voice_state', {
        roomCode: roomCodeRef.current,
        muted: mutedRef.current,
        deafened: nextDeafened
      });
    }
  }, [unlockAudio]);

  return {
    joined,
    muted,
    deafened,
    micReady,
    peers,
    micLevel,
    speakingIds,
    audioBlocked,
    error,
    leaveVoice,
    toggleMute,
    toggleDeafen,
    unlockAudio
  };
}
