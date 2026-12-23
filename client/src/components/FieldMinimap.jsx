import { useState } from 'react';

const DOTS = {
  ATTACKING: [
    [50, 32], [44, 35], [56, 35], [30, 46], [70, 46],
    [34, 66], [66, 66], [50, 76], [26, 28]
  ],
  BALANCED: [
    [50, 34], [30, 42], [70, 42], [22, 56], [78, 56],
    [30, 72], [70, 72], [18, 80], [82, 80]
  ],
  DEATH_GUARD: [
    [50, 34], [28, 44], [72, 44], [20, 58], [80, 58],
    [50, 90], [84, 78], [16, 78], [88, 48]
  ],
  OFF_TRAP: [
    [50, 34], [64, 38], [76, 44], [84, 56], [78, 70],
    [88, 78], [88, 32], [32, 60], [28, 76]
  ],
  LEG_TRAP: [
    [50, 34], [36, 38], [24, 44], [16, 56], [22, 70],
    [12, 78], [12, 32], [68, 60], [72, 76]
  ]
};

function colorForOutcome(o) {
  if (o === 6) return '#F59E0B';
  if (o === 4) return '#EF4444';
  if (o === 'W') return '#DC2626';
  return '#A1A1AA';
}

export function FieldMinimap({ fieldPreset = 'BALANCED', wagonWheel = [], pitchMap = [] }) {
  const [mode, setMode] = useState('FIELD');
  const dots = DOTS[fieldPreset] || DOTS.BALANCED;
  const lineIndex = { WIDE_OFF: 0.15, OFF: 0.35, MIDDLE: 0.5, LEG: 0.65, WIDE_LEG: 0.85 };
  const lengthIndex = { YORKER: 0.18, FULL: 0.4, GOOD_LENGTH: 0.64, SHORT: 0.86 };

  return (
    <div className="bg-zinc-950/75 backdrop-blur-md border border-white/15 rounded-2xl p-1.5 shadow-2xl w-[108px] sm:w-[126px]">
      <svg viewBox="0 0 100 100" className="w-full h-auto block">
        <circle cx="50" cy="50" r="46" fill="#0c2416" stroke="rgba(245,158,11,0.5)" strokeWidth="1.5" />
        <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1" strokeDasharray="3 2" />
        <rect x="46" y="36" width="8" height="28" rx="1" fill="#b48a5c" opacity="0.85" />

        {mode === 'FIELD' &&
          dots.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3" fill="#EF4444" stroke="#FFFFFF" strokeWidth="0.9" />
          ))}

        {mode === 'WAGON' &&
          wagonWheel.map((s) => {
            const rad = ((s.angle ?? 90) * Math.PI) / 180;
            const r = Math.min(43, (s.distance || 0.3) * 43);
            return (
              <line
                key={s.id}
                x1="50"
                y1="50"
                x2={50 + Math.cos(rad) * r}
                y2={50 + Math.sin(rad) * r}
                stroke={colorForOutcome(s.outcome)}
                strokeWidth={s.outcome === 6 ? 2 : 1.3}
              />
            );
          })}

        {mode === 'PITCH' &&
          pitchMap.map((dot) => (
            <circle
              key={dot.id}
              cx={46 + (lineIndex[dot.line] ?? 0.5) * 8}
              cy={36 + (lengthIndex[dot.length] ?? 0.6) * 28}
              r="2.4"
              fill={colorForOutcome(dot.outcome)}
            />
          ))}
      </svg>

      <div className="grid grid-cols-3 gap-0.5 mt-1">
        {['FIELD', 'WAGON', 'PITCH'].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`text-[7.5px] font-black py-0.5 rounded transition ${
              mode === m ? 'bg-red-600 text-white' : 'bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            {m === 'FIELD' ? 'FLD' : m === 'WAGON' ? 'WGN' : 'PCH'}
          </button>
        ))}
      </div>
    </div>
  );
}
