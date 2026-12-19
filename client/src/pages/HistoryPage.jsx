import { useEffect, useState } from 'react';
import axios from 'axios';
import { History, Trophy, ArrowRight } from 'lucide-react';
import { API_BASE } from '../lib/socket';
import { formatCr } from '../lib/rules';

export function HistoryPage({ onViewSavedRoom }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get(`${API_BASE}/api/rooms`)
      .then((res) => setRooms(Array.isArray(res.data) ? res.data : []))
      .catch(() => setRooms([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-amber-400 mb-2">
          <History className="w-3.5 h-3.5" />
          Saved Auction Archive
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-white">
          Completed Auctions & <span className="text-red-500">Leaderboard</span>
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Inspect past rooms stored in MongoDB including full squads, total spending, and strength ratings.
        </p>
      </div>

      {loading ? (
        <div className="py-16 text-center text-zinc-400 text-sm">Loading history...</div>
      ) : rooms.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <Trophy className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
          <div className="text-lg font-bold text-white">No completed auctions yet</div>
          <p className="text-xs text-zinc-400 mt-1">
            Finish a live auction room to see standings saved here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((room) => {
            const topTeam = [...(room.teams || [])].sort(
              (a, b) => (b.squadStrength || 0) - (a.squadStrength || 0)
            )[0];
            return (
              <div key={room.roomCode} className="glass-card rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-lg font-black text-white">{room.roomCode}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      COMPLETED
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400">Host: {room.hostName}</div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    {room.teams?.length || 0} Franchises • {room.soldHistory?.length || 0} Players Sold
                  </div>
                  {topTeam && (
                    <div className="mt-4 p-3 rounded-xl bg-zinc-950/70 border border-white/10 text-xs">
                      <div className="text-[10px] text-zinc-500 uppercase font-semibold">Champion Squad</div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="font-bold text-white">{topTeam.name}</span>
                        <span className="font-black text-amber-400">{topTeam.squadStrength}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Purse left: {formatCr(topTeam.purse)}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onViewSavedRoom(room.roomCode)}
                  className="mt-4 w-full py-2.5 rounded-xl bg-red-600/20 hover:bg-red-600 border border-red-500/40 text-red-300 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                >
                  <span>View Standings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
