import { useState } from 'react';
import axios from 'axios';
import { LogOut, ShieldCheck, User, Save, Check } from 'lucide-react';
import { API_BASE } from '../lib/socket';

export function ProfilePage({ user, onUserUpdated, onLogout }) {
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const res = await axios.put(
        `${API_BASE}/api/auth/profile`,
        { displayName: displayName.trim() },
        { withCredentials: true }
      );
      onUserUpdated(res.data.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="glass-card rounded-3xl p-6 sm:p-8 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-2xl font-black text-red-400">
              {user?.displayName?.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-black text-white">{user?.displayName}</h1>
              <div className="text-xs text-zinc-400 flex items-center gap-2">
                <User className="w-3 h-3" /> @{user?.username}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" /> Session Active
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-red-600/20 border border-white/10 hover:border-red-500/40 text-zinc-300 hover:text-red-300 text-xs font-bold flex items-center gap-2 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Display Name</label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={24}
              required
              className="w-full bg-zinc-950/80 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-red-500/60"
            />
          </div>

          {error && <div className="text-xs text-red-400">{error}</div>}

          <button
            type="submit"
            disabled={saving || !displayName.trim()}
            className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 transition"
          >
            {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{saved ? 'Saved!' : saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </form>
      </div>

      <div className="glass-card rounded-3xl p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300 mb-3">
          Official War Room Rules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-300">
          <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/5">
            <strong className="text-amber-400">₹100 Cr Purse</strong> — After pre-assigned GOAT retention.
          </div>
          <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/5">
            <strong className="text-red-400">30s Countdown</strong> — Resets on every valid live bid.
          </div>
          <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/5">
            <strong className="text-white">Max 4 Overseas</strong> — Includes Narine/Cummins if retained.
          </div>
          <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/5">
            <strong className="text-white">Live Mic Voice Chat</strong> — Built-in WebRTC audio in lobby & war room.
          </div>
        </div>
      </div>
    </div>
  );
}
