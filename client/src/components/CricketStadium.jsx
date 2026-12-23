import { useEffect, useState } from 'react';

const ZONES = [
  { id: 'STRAIGHT', label: 'Straight', angle: 90 },
  { id: 'LONG_OFF', label: 'Long-Off', angle: 48 },
  { id: 'COVER', label: 'Cover', angle: 12 },
  { id: 'POINT', label: 'Point', angle: -28 },
  { id: 'BEHIND', label: 'Scoop', angle: -90 },
  { id: 'FINE_LEG', label: 'Fine Leg', angle: -142 },
  { id: 'SQUARE_LEG', label: 'Sq Leg', angle: 175 },
  { id: 'MID_WICKET', label: 'Mid-Wkt', angle: 132 }
];

const FIELDER_PRESETS = {
  ATTACKING: [
    [160, 128], [148, 134], [172, 134], [116, 155], [204, 155],
    [125, 198], [195, 198], [160, 224], [108, 118]
  ],
  BALANCED: [
    [160, 130], [118, 145], [202, 145], [96, 175], [224, 175],
    [118, 212], [202, 212], [72, 232], [248, 232]
  ],
  DEATH_GUARD: [
    [160, 132], [112, 150], [208, 150], [88, 180], [232, 180],
    [160, 286], [246, 250], [74, 250], [268, 168]
  ],
  OFF_TRAP: [
    [160, 128], [192, 138], [218, 145], [236, 172], [222, 206],
    [258, 228], [264, 132], [126, 184], [116, 218]
  ],
  LEG_TRAP: [
    [160, 128], [128, 138], [102, 145], [84, 172], [98, 206],
    [62, 228], [56, 132], [194, 184], [204, 218]
  ]
};

function polarToXY(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r };
}

function outcomeColor(outcome) {
  if (outcome === 6) return '#F59E0B';
  if (outcome === 4) return '#EF4444';
  if (outcome === 'W') return '#DC2626';
  if (outcome === 'WD' || outcome === 'NB') return '#F59E0B';
  return '#A1A1AA';
}

export function CricketStadium({
  fieldPreset = 'BALANCED',
  selectedDirection = 'STRAIGHT',
  onSelectDirection,
  canAim = false,
  lastBall = null,
  wagonWheel = [],
  pitchMap = [],
  isFreeHit = false
}) {
  const [viewMode, setViewMode] = useState('LIVE');
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => {
    if (lastBall?.id) {
      setAnimKey((k) => k + 1);
    }
  }, [lastBall?.id]);

  const cx = 160;
  const cy = 160;
  const boundaryR = 132;
  const innerR = 68;
  const fielders = FIELDER_PRESETS[fieldPreset] || FIELDER_PRESETS.BALANCED;

  const shotTarget = lastBall
    ? polarToXY(cx, cy, Math.min(138, (lastBall.distance || 0.2) * boundaryR), lastBall.angle ?? 90)
    : null;

  const lineIndex = { WIDE_OFF: 0.15, OFF: 0.35, MIDDLE: 0.5, LEG: 0.65, WIDE_LEG: 0.85 };
  const lengthIndex = { YORKER: 0.18, FULL: 0.4, GOOD_LENGTH: 0.64, SHORT: 0.86 };
  const pitchX = lastBall?.line ? 148 + (lineIndex[lastBall.line] ?? 0.5) * 24 : 160;
  const pitchY = lastBall?.length ? 132 + (lengthIndex[lastBall.length] ?? 0.64) * 56 : 168;

  const isBowled = lastBall?.isWicket && lastBall?.dismissalType === 'BOWLED';

  return (
    <div className="glass-card rounded-3xl p-4 sm:p-5 relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-black uppercase tracking-widest text-zinc-300">
            Stadium View
          </span>
          {isFreeHit && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400 text-amber-300 text-[10px] font-black animate-pulse">
              FREE HIT
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 bg-zinc-950/70 p-1 rounded-xl border border-white/10">
          {['LIVE', 'WAGON', 'PITCH'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition ${
                viewMode === mode
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 320 320" className="w-full max-w-[360px] h-auto select-none">
          <defs>
            <radialGradient id="outfieldGrad" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#132a1c" />
              <stop offset="70%" stopColor="#0b1a12" />
              <stop offset="100%" stopColor="#09090B" />
            </radialGradient>
            <radialGradient id="flashGold" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(245,158,11,0.45)" />
              <stop offset="100%" stopColor="rgba(245,158,11,0)" />
            </radialGradient>
          </defs>

          <circle cx={cx} cy={cy} r="150" fill="url(#outfieldGrad)" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
          <circle cx={cx} cy={cy} r={boundaryR} fill="none" stroke="rgba(245,158,11,0.45)" strokeWidth="2.5" strokeDasharray="6 4" />
          <circle cx={cx} cy={cy} r={innerR} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeDasharray="4 4" />

          {lastBall && (lastBall.outcome === 6 || lastBall.outcome === 4) && viewMode === 'LIVE' && (
            <circle key={`flash-${animKey}`} cx={cx} cy={cy} r={boundaryR} fill="url(#flashGold)" opacity="0.55" />
          )}

          {canAim && viewMode === 'LIVE' && ZONES.map((z) => {
            const p = polarToXY(cx, cy, 108, z.angle);
            const active = selectedDirection === z.id;
            return (
              <g
                key={z.id}
                className="cursor-pointer"
                onClick={() => onSelectDirection?.(z.id)}
              >
                <line
                  x1={cx}
                  y1={cy}
                  x2={polarToXY(cx, cy, boundaryR, z.angle).x}
                  y2={polarToXY(cx, cy, boundaryR, z.angle).y}
                  stroke={active ? 'rgba(245,158,11,0.55)' : 'rgba(255,255,255,0.06)'}
                  strokeWidth={active ? 2 : 1}
                  strokeDasharray="3 4"
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={active ? 20 : 16}
                  fill={active ? 'rgba(245,158,11,0.26)' : 'rgba(9,9,11,0.55)'}
                  stroke={active ? '#F59E0B' : 'rgba(255,255,255,0.18)'}
                  strokeWidth={active ? 2 : 1}
                />
                <text
                  x={p.x}
                  y={p.y + 3}
                  textAnchor="middle"
                  fill={active ? '#FDE68A' : '#D4D4D8'}
                  fontSize="7.5"
                  fontWeight="800"
                >
                  {z.label}
                </text>
              </g>
            );
          })}

          <rect x="148" y="128" width="24" height="64" rx="3" fill="#b48a5c" opacity="0.88" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          <line x1="145" y1="138" x2="175" y2="138" stroke="#FFFFFF" strokeWidth="1.2" />
          <line x1="145" y1="182" x2="175" y2="182" stroke="#FFFFFF" strokeWidth="1.2" />

          <g>
            <rect x="155" y="131" width="10" height="2.2" fill={isBowled ? '#EF4444' : '#F59E0B'} transform={isBowled ? 'rotate(-28 160 132)' : undefined} />
            <rect x="155" y="186" width="10" height="2.2" fill="#F59E0B" />
          </g>

          {viewMode === 'LIVE' && fielders.map(([fx, fy], idx) => (
            <circle
              key={`f-${idx}`}
              cx={fx}
              cy={fy}
              r="4.2"
              fill="#EF4444"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              style={{ transition: 'cx 0.35s ease, cy 0.35s ease' }}
            />
          ))}

          {viewMode === 'LIVE' && lastBall && (
            <g key={`traj-${animKey}`}>
              <circle cx={pitchX} cy={pitchY} r="3.5" fill={outcomeColor(lastBall.outcome)} opacity="0.85" />
              {shotTarget && (
                <>
                  <line
                    x1={cx}
                    y1="142"
                    x2={shotTarget.x}
                    y2={shotTarget.y}
                    stroke={outcomeColor(lastBall.outcome)}
                    strokeWidth={lastBall.outcome === 6 ? 3.5 : lastBall.outcome === 4 ? 2.8 : 2}
                    strokeDasharray={lastBall.outcome === 6 ? 'none' : '4 3'}
                    opacity="0.95"
                  />
                  <circle
                    cx={shotTarget.x}
                    cy={shotTarget.y}
                    r={lastBall.outcome === 6 ? 7 : 5}
                    fill={outcomeColor(lastBall.outcome)}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                </>
              )}
            </g>
          )}

          {viewMode === 'WAGON' && wagonWheel.map((shot) => {
            const target = polarToXY(cx, cy, Math.min(130, (shot.distance || 0.25) * boundaryR), shot.angle ?? 90);
            return (
              <g key={shot.id}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={target.x}
                  y2={target.y}
                  stroke={outcomeColor(shot.outcome)}
                  strokeWidth={shot.outcome === 6 ? 2.5 : shot.outcome === 4 ? 2 : 1.2}
                  opacity="0.8"
                />
                <circle cx={target.x} cy={target.y} r="3" fill={outcomeColor(shot.outcome)} />
              </g>
            );
          })}

          {viewMode === 'PITCH' && pitchMap.map((dot) => {
            const x = 148 + (lineIndex[dot.line] ?? 0.5) * 24;
            const y = 132 + (lengthIndex[dot.length] ?? 0.64) * 56;
            return (
              <circle
                key={dot.id}
                cx={x}
                cy={y}
                r="3.2"
                fill={outcomeColor(dot.outcome)}
                stroke="#09090B"
                strokeWidth="0.7"
              />
            );
          })}
        </svg>
      </div>

      {lastBall && (
        <div className="mt-2 px-3 py-2 rounded-xl bg-zinc-950/75 border border-white/10 text-[11px] text-zinc-200 text-center">
          <span className="font-black text-amber-400 mr-1.5">
            {lastBall.isWicket ? `${lastBall.dismissalType || 'WICKET'}!` : lastBall.isExtra ? lastBall.extraType : lastBall.outcome === 6 ? 'SIX!' : lastBall.outcome === 4 ? 'FOUR!' : `${lastBall.runs} Run`}
          </span>
          <span className="text-zinc-300">{lastBall.commentary}</span>
        </div>
      )}
    </div>
  );
}
