import { useRef } from 'react';

export function AimWheel({ angle = 90, onChangeAngle, disabled = false }) {
  const wheelRef = useRef(null);
  const draggingRef = useRef(false);

  const updateFromPointer = (e) => {
    if (!wheelRef.current || disabled) return;
    const rect = wheelRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    onChangeAngle(Math.round(deg));
  };

  const rad = (angle * Math.PI) / 180;
  const knobX = 50 + Math.cos(rad) * 32;
  const knobY = 50 + Math.sin(rad) * 32;

  return (
    <div
      ref={wheelRef}
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        if (disabled) return;
        draggingRef.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        updateFromPointer(e);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current || disabled) return;
        updateFromPointer(e);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-zinc-950/65 backdrop-blur-md border-2 border-white/20 shadow-2xl select-none ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <div className="absolute inset-3 rounded-full border border-dashed border-white/15 pointer-events-none" />
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none">
        <line x1="50" y1="50" x2={knobX} y2={knobY} stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
        <circle cx="50" cy="50" r="6" fill="#27272A" stroke="#FFFFFF" strokeWidth="1.5" />
        <circle cx={knobX} cy={knobY} r="10" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
      </svg>
      <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[8px] font-black text-zinc-400 pointer-events-none">
        BACK
      </span>
      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] font-black text-amber-300 pointer-events-none">
        STR
      </span>
      <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[8px] font-black text-zinc-400 pointer-events-none">
        LEG
      </span>
      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] font-black text-zinc-400 pointer-events-none">
        OFF
      </span>
    </div>
  );
}
