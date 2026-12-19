import { Gavel, Users, Shield, History, User, LogIn } from 'lucide-react';

export function Navbar({ activePage, onNavigate, user }) {
  const items = [
    { id: 'home', label: 'Arena', icon: Gavel },
    { id: 'players', label: 'Players', icon: Users },
    { id: 'teams', label: 'Franchises', icon: Shield },
    { id: 'history', label: 'History', icon: History }
  ];

  return (
    <nav className="sticky top-0 z-40 px-4 pt-3 pb-2">
      <div className="max-w-7xl mx-auto glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center group-hover:bg-red-600/30 transition">
            <Gavel className="w-4 h-4 text-red-500" />
          </div>
          <div className="hidden sm:block">
            <div className="text-sm font-black tracking-wide text-white leading-none">
              IPL <span className="text-red-500">AUCTION</span>
            </div>
            <div className="text-[10px] text-zinc-400 font-medium mt-0.5">Live War Room</div>
          </div>
        </button>

        <div className="flex items-center gap-1 sm:gap-1.5">
          {items.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  active
                    ? 'bg-red-600 text-white shadow-lg shadow-red-900/30'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => onNavigate(user ? 'profile' : 'auth')}
          className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition ${
            user
              ? 'bg-zinc-950/70 border-white/10 hover:border-red-500/40 text-white'
              : 'bg-red-600/15 border-red-500/40 hover:bg-red-600/25 text-red-300'
          }`}
        >
          {user ? (
            <>
              <span className="w-5 h-5 rounded-full bg-red-600 flex items-center justify-center text-[10px] font-black text-white">
                {user.displayName?.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden md:inline max-w-[100px] truncate">{user.displayName}</span>
            </>
          ) : (
            <>
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </>
          )}
        </button>
      </div>
    </nav>
  );
}
