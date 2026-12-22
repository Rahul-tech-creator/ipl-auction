import { useEffect, useState } from 'react';
import axios from 'axios';
import { Gavel, ArrowRight, History, Users, Zap, Shield } from 'lucide-react';
import { API_BASE } from '../lib/socket';

export function HomePage({ initialName, onCreateRoom, onJoinRoom, onViewSavedRoom, error }) {
  const [name, setName] = useState(initialName || '');
  const [roomCode, setRoomCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [pastRooms, setPastRooms] = useState([]);

  useEffect(() => {
    if (initialName && !name) setName(initialName);
  }, [initialName]);

  useEffect(() => {
    axios
      .get(`${API_BASE}/api/rooms`)
      .then((res) => setPastRooms(Array.isArray(res.data) ? res.data : []))
      .catch(() => setPastRooms([]));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    await onCreateRoom(name.trim());
    setBusy(false);
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!name.trim() || !roomCode.trim()) return;
    setBusy(true);
    await onJoinRoom(roomCode.trim().toUpperCase(), name.trim());
    setBusy(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-5xl">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-600/15 border border-red-500/30 text-red-400 text-xs font-bold uppercase tracking-widest mb-5">
            <Gavel className="w-3.5 h-3.5" />
            Real-Time Multiplayer War Room
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white">
            IPL Mega <span className="text-red-500">Auction</span>
          </h1>
          <p className="text-zinc-400 text-sm sm:text-base mt-3 max-w-xl mx-auto">
            Draft 11-player squads from 215+ real IPL stars with a ₹100 Cr purse, Lakh-based bidding, auto-listen voice chat, and a server-authoritative 30-second timer.
          </p>
        </div>

        <div className="glass-card rounded-3xl p-5 sm:p-6 mb-6 max-w-xl mx-auto">
          <label htmlFor="display-name-input" className="block text-xs font-semibold text-zinc-300 mb-2">
            Your Display Name
          </label>
          <input
            id="display-name-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rahul"
            maxLength={24}
            required
            className="w-full bg-zinc-950/80 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-red-500/60 transition"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleCreate} className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col">
            <h2 className="text-lg font-bold text-white mb-1">Host a New Room</h2>
            <p className="text-xs text-zinc-400 mb-6">
              Supports 2 to 10 players. Generates a shareable 6-character code.
            </p>

            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="mt-auto w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-red-900/30 active:scale-[0.99]"
            >
              <span>Create Auction Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {!name.trim() && (
              <p className="text-[11px] text-zinc-500 mt-2.5 text-center">Enter your display name above to host.</p>
            )}
          </form>

          <form onSubmit={handleJoin} className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col">
            <h2 className="text-lg font-bold text-white mb-1">Join Existing Room</h2>
            <p className="text-xs text-zinc-400 mb-6">
              Enter the 6-character room code shared by your host.
            </p>

            <label htmlFor="room-code-input" className="text-xs font-semibold text-zinc-300 mb-2">
              Room Code
            </label>
            <input
              id="room-code-input"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="AB12CD"
              maxLength={6}
              required
              className="w-full bg-zinc-950/80 border border-white/10 rounded-xl px-4 py-3 text-sm font-mono tracking-[0.25em] uppercase text-white placeholder-zinc-500 focus:outline-none focus:border-red-500/60 transition"
            />

            <button
              type="submit"
              disabled={busy || !name.trim() || roomCode.trim().length < 4}
              className="mt-6 w-full py-3.5 rounded-xl bg-red-600/80 hover:bg-red-500 disabled:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-white border border-red-500/30 disabled:border-white/10 font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.99]"
            >
              <span>Join Auction Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {(!name.trim() || roomCode.trim().length < 4) && (
              <p className="text-[11px] text-zinc-500 mt-2.5 text-center">
                {!name.trim()
                  ? 'Enter your display name above to join.'
                  : 'Enter a valid room code (at least 4 characters).'}
              </p>
            )}
          </form>
        </div>

        {error && (
          <div className="mt-5 px-4 py-3 rounded-xl bg-red-600/15 border border-red-500/40 text-red-300 text-xs font-medium text-center">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
          <div className="glass-subtle rounded-2xl p-4 flex items-start gap-3">
            <Users className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">10 Official Teams</div>
              <div className="text-[11px] text-zinc-400 mt-0.5">Real-time exclusive locking with 1 retained GOAT each.</div>
            </div>
          </div>
          <div className="glass-subtle rounded-2xl p-4 flex items-start gap-3">
            <Zap className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">30s Timer & Live Mic</div>
              <div className="text-[11px] text-zinc-400 mt-0.5">Synchronous bid engine, 30s countdown & WebRTC voice chat.</div>
            </div>
          </div>
          <div className="glass-subtle rounded-2xl p-4 flex items-start gap-3">
            <Shield className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">Strict Squad Rules</div>
              <div className="text-[11px] text-zinc-400 mt-0.5">Max 4 overseas, mandatory WK, budget guard & role caps.</div>
            </div>
          </div>
        </div>

        {pastRooms.length > 0 && (
          <div className="glass-card rounded-3xl p-6 mt-8">
            <div className="flex items-center gap-2 text-sm font-bold text-white mb-4">
              <History className="w-4 h-4 text-amber-400" />
              <span>Recent Completed Auctions</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {pastRooms.map((room) => (
                <button
                  key={room.roomCode}
                  onClick={() => onViewSavedRoom(room.roomCode)}
                  className="text-left p-3.5 rounded-xl bg-zinc-950/60 hover:bg-zinc-900 border border-white/10 hover:border-red-500/40 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-sm text-white">{room.roomCode}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      COMPLETED
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-1">
                    Host: {room.hostName} • {room.teams?.length || 0} teams
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
