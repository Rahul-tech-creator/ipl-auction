import { useEffect, useState } from 'react';
import axios from 'axios';
import { Crown, Shield, Globe } from 'lucide-react';
import { API_BASE } from '../lib/socket';
import { formatCr } from '../lib/rules';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { PlayerStatsGrid } from '../components/PlayerStatsGrid';

export function TeamsPage() {
  const [teams, setTeams] = useState([]);

  useEffect(() => {
    axios
      .get(`${API_BASE}/api/teams`)
      .then((res) => setTeams(Array.isArray(res.data) ? res.data : []))
      .catch(() => setTeams([]));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-red-400 mb-2">
          <Shield className="w-3.5 h-3.5" />
          10 Official Franchises
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-white">
          Teams & Pre-Assigned <span className="text-red-500">GOATs</span>
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Every franchise starts with a ₹120 Cr purse and 1 retained icon automatically locked into slot #1 (max 15 players: 11 XI + 4 Subs).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {teams.map((team) => {
          const g = team.goat;
          return (
            <div key={team.code} className="glass-card rounded-3xl p-6 relative overflow-hidden">
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-red-600/10 rounded-full blur-2xl" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="px-2.5 py-1 rounded-lg bg-red-600/20 border border-red-500/40 text-red-400 text-xs font-black tracking-wider">
                    {team.code}
                  </span>
                  <h2 className="text-xl font-black text-white mt-2">{team.name}</h2>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase text-zinc-500 font-semibold">Starting Purse</div>
                  <div className="text-lg font-black text-amber-400">{formatCr(12000)}</div>
                </div>
              </div>

              <div className="mt-5 p-4 rounded-2xl bg-zinc-950/70 border border-amber-500/20">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar name={g.name} imageUrl={g.imageUrl} role={g.role} size="md" />
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 uppercase tracking-wider mb-1">
                      <Crown className="w-3 h-3" /> Retained GOAT
                    </div>
                    <div className="text-lg font-extrabold text-white truncate">{g.name}</div>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                      <span className="px-1.5 py-0.5 rounded bg-white/5 text-zinc-200 font-semibold">{g.role}</span>
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3 h-3" /> {g.country}
                      </span>
                      <span className={`text-[10px] font-bold ${g.isOverseas ? 'text-red-400' : 'text-zinc-400'}`}>
                        {g.isOverseas ? 'OS' : 'IND'}
                      </span>
                    </div>
                  </div>
                </div>
                {g.stats && (
                  <div className="mt-3 pt-3 border-t border-white/10">
                    <PlayerStatsGrid role={g.role} stats={g.stats} compact />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
