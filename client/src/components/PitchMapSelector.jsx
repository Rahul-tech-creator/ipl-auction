const LINES = [
  { id: 'WIDE_OFF', label: 'Wide Off' },
  { id: 'OFF', label: 'Off' },
  { id: 'MIDDLE', label: 'Middle' },
  { id: 'LEG', label: 'Leg' },
  { id: 'WIDE_LEG', label: 'Wide Leg' }
];

const LENGTHS = [
  { id: 'YORKER', label: 'Yorker' },
  { id: 'FULL', label: 'Full' },
  { id: 'GOOD_LENGTH', label: 'Good' },
  { id: 'SHORT', label: 'Short' }
];

export function PitchMapSelector({ line, length, onSelect, disabled = false }) {
  return (
    <div className="bg-zinc-950/70 border border-white/10 rounded-2xl p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
          Tap Pitch Spot (Blind to Batter)
        </span>
        <span className="text-[10px] font-bold text-red-400">
          {line.replace('_', ' ')} • {length.replace('_', ' ')}
        </span>
      </div>

      <div className="w-14 h-1 bg-amber-400 rounded-full mx-auto mb-2 opacity-80" />

      <div className="space-y-1.5">
        {LENGTHS.map((len) => (
          <div key={len.id} className="grid grid-cols-6 gap-1 items-center">
            <span className="text-[9px] font-bold text-zinc-500 uppercase text-right pr-1">
              {len.label}
            </span>
            {LINES.map((ln) => {
              const active = line === ln.id && length === len.id;
              return (
                <button
                  key={`${len.id}-${ln.id}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(ln.id, len.id)}
                  className={`h-8 rounded-lg border text-[9px] font-bold transition flex items-center justify-center ${
                    active
                      ? 'bg-red-600 border-amber-400 text-white shadow-lg shadow-red-900/40 scale-105'
                      : 'bg-[#8f6c47]/25 hover:bg-[#b48a5c]/45 border-white/10 text-zinc-400 hover:text-white'
                  } disabled:opacity-40`}
                  title={`${len.label} - ${ln.label}`}
                >
                  {active ? '●' : ''}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-6 gap-1 mt-1.5 text-[8px] text-zinc-500 uppercase text-center">
        <span />
        {LINES.map((ln) => (
          <span key={ln.id}>{ln.label}</span>
        ))}
      </div>
    </div>
  );
}
