import { useEffect, useRef, useState } from 'react';

export function gradeTiming(pos) {
  const dist = Math.abs(pos - 50);
  if (dist <= 9) return 'PERFECT';
  if (dist <= 22) return 'GOOD';
  return pos < 50 ? 'EARLY' : 'LATE';
}

export function TimingBar({ active, onLockTiming, disabled = false }) {
  const [pos, setPos] = useState(50);
  const posRef = useRef(50);
  const dirRef = useRef(1);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!active || disabled) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(40, now - last);
      last = now;
      let next = posRef.current + dirRef.current * dt * 0.14;
      if (next >= 96) {
        next = 96;
        dirRef.current = -1;
      } else if (next <= 4) {
        next = 4;
        dirRef.current = 1;
      }
      posRef.current = next;
      setPos(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [active, disabled]);

  useEffect(() => {
    if (!active || disabled) return;
    const onKeyDown = (e) => {
      if (e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        e.preventDefault();
        onLockTiming(gradeTiming(posRef.current));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, disabled, onLockTiming]);

  const currentGrade = gradeTiming(pos);

  return (
    <div className="bg-zinc-950/75 border border-white/10 rounded-2xl p-3">
      <div className="flex items-center justify-between text-[10px] mb-2">
        <span className="font-black uppercase tracking-wider text-zinc-400">
          Shot Timing (Click or Spacebar)
        </span>
        <span
          className={`font-black px-2 py-0.5 rounded-full ${
            currentGrade === 'PERFECT'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
              : currentGrade === 'GOOD'
                ? 'bg-white/10 text-zinc-200'
                : 'bg-red-950 text-red-400'
          }`}
        >
          {currentGrade}
        </span>
      </div>

      <div className="relative h-5 rounded-full bg-zinc-900 border border-white/10 overflow-hidden">
        <div className="absolute inset-y-0 left-[28%] right-[28%] bg-zinc-700/40" />
        <div className="absolute inset-y-0 left-[41%] right-[41%] bg-amber-500/45 border-x border-amber-400/70" />
        <div
          className="absolute top-0 bottom-0 w-2 -ml-1 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)]"
          style={{ left: `${pos}%` }}
        />
      </div>

      <div className="flex justify-between text-[9px] text-zinc-500 font-semibold mt-1 uppercase">
        <span>Early</span>
        <span className="text-amber-400">Perfect</span>
        <span>Late</span>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onLockTiming(gradeTiming(posRef.current))}
        className="mt-2.5 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 font-black text-sm tracking-wide transition active:scale-[0.98]"
      >
        PLAY SHOT
      </button>
    </div>
  );
}
