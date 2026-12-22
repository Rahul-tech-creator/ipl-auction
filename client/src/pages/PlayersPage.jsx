import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Globe, Search, Star, Filter } from 'lucide-react';
import { API_BASE } from '../lib/socket';
import { formatCr } from '../lib/rules';
import { PlayerAvatar } from '../components/PlayerAvatar';

export function PlayersPage() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('ALL_ROLES');
  const [origin, setOrigin] = useState('BOTH');
  const [sortBy, setSortBy] = useState('rating');

  useEffect(() => {
    axios
      .get(`${API_BASE}/api/players`)
      .then((res) => setPlayers(Array.isArray(res.data) ? res.data : []))
      .catch(() => setPlayers([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return players
      .filter((p) => {
        if (role !== 'ALL_ROLES' && p.role !== role) return false;
        if (origin === 'IND' && p.isOverseas) return false;
        if (origin === 'OS' && !p.isOverseas) return false;
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          return p.name.toLowerCase().includes(q) || p.country.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price') return (b.basePrice || 0) - (a.basePrice || 0);
        if (sortBy === 'set') return (a.set || 1) - (b.set || 1);
        return (b.rating || 0) - (a.rating || 0);
      });
  }, [players, query, role, origin, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-red-400 mb-2">
            <Filter className="w-3.5 h-3.5" />
            Auction Player Pool
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">
            Explore <span className="text-red-500">{players.length}+</span> IPL Stars
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Filter by role, nationality, base price, and T20 rating before entering the war room.
          </p>
        </div>
        <div className="text-xs text-zinc-400">
          Showing <strong className="text-white">{filtered.length}</strong> players
        </div>
      </div>

      <div className="glass-card rounded-2xl p-4 mb-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player or country..."
            className="w-full bg-zinc-950/80 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500/60"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'ALL_ROLES', label: 'All' },
            { id: 'BAT', label: 'BAT' },
            { id: 'BOWL', label: 'BOWL' },
            { id: 'ALL', label: 'ALL' },
            { id: 'WK', label: 'WK' }
          ].map((r) => (
            <button
              key={r.id}
              onClick={() => setRole(r.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                role === r.id
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-zinc-950/70 border-white/10 text-zinc-400 hover:text-white'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <select
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
          className="bg-zinc-950/80 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-red-500/60"
        >
          <option value="BOTH">All Nations</option>
          <option value="IND">Indian Only</option>
          <option value="OS">Overseas Only</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="bg-zinc-950/80 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-red-500/60"
        >
          <option value="rating">Sort: Rating</option>
          <option value="price">Sort: Base Price</option>
          <option value="set">Sort: Set Order</option>
        </select>
      </div>

      {loading ? (
        <div className="py-16 text-center text-zinc-400 text-sm">Loading player catalog...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((p) => (
            <div
              key={p._id || p.id || p.name}
              className="glass-card rounded-2xl p-4 hover:border-red-500/40 transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2 py-0.5 rounded bg-red-600/20 border border-red-500/30 text-red-400 text-[10px] font-black">
                    {p.role}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400">
                    <Star className="w-3 h-3 fill-amber-400" /> {p.rating}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <PlayerAvatar name={p.name} imageUrl={p.imageUrl} role={p.role} size="sm" />
                  <div className="min-w-0">
                    <div className="text-base font-extrabold text-white truncate">{p.name}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5">
                      <Globe className="w-3 h-3 shrink-0" />
                      <span className="truncate">{p.country}</span>
                      {p.pool && <span>• {p.pool}</span>}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 mt-4 text-center">
                <div className="bg-zinc-950/70 rounded-lg py-1.5 border border-white/5">
                  <div className="text-[9px] text-zinc-500 uppercase">Mat</div>
                  <div className="text-xs font-bold text-white">{p.stats?.matches ?? 0}</div>
                </div>
                <div className="bg-zinc-950/70 rounded-lg py-1.5 border border-white/5">
                  <div className="text-[9px] text-zinc-500 uppercase">{p.role === 'BOWL' ? 'Wkts' : 'Runs'}</div>
                  <div className="text-xs font-bold text-white">
                    {p.role === 'BOWL' ? p.stats?.wickets ?? 0 : p.stats?.runs ?? 0}
                  </div>
                </div>
                <div className="bg-zinc-950/70 rounded-lg py-1.5 border border-white/5">
                  <div className="text-[9px] text-zinc-500 uppercase">{p.role === 'BOWL' ? 'Econ' : 'SR'}</div>
                  <div className="text-xs font-bold text-white">
                    {p.role === 'BOWL' ? p.stats?.economy ?? 0 : p.stats?.strikeRate ?? 0}
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-zinc-500">Base Price</span>
                <span className="font-black text-amber-400">{formatCr(p.basePrice)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
