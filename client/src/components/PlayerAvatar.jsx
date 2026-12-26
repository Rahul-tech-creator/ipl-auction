import { memo, useEffect, useState } from 'react';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IPL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const ROLE_STYLES = {
  BAT: {
    ring: 'border-red-500/50',
    bg: 'from-zinc-800 via-zinc-900 to-red-950/90',
    accent: 'text-red-400',
    bar: 'bg-red-500'
  },
  BOWL: {
    ring: 'border-zinc-300/40',
    bg: 'from-zinc-800 via-zinc-950 to-zinc-900',
    accent: 'text-zinc-300',
    bar: 'bg-zinc-300'
  },
  ALL: {
    ring: 'border-amber-500/50',
    bg: 'from-zinc-800 via-zinc-900 to-amber-950/60',
    accent: 'text-amber-400',
    bar: 'bg-amber-400'
  },
  WK: {
    ring: 'border-amber-400/45',
    bg: 'from-zinc-900 via-zinc-950 to-red-950/80',
    accent: 'text-amber-300',
    bar: 'bg-amber-500'
  }
};

export const PlayerAvatar = memo(function PlayerAvatar({ name, imageUrl, role, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl, name]);

  const sizeMap = {
    xs: 'w-7 h-7 text-[10px] rounded-lg',
    sm: 'w-9 h-9 text-xs rounded-xl',
    md: 'w-12 h-12 text-sm rounded-xl',
    lg: 'w-20 h-20 sm:w-24 sm:h-24 text-2xl sm:text-3xl rounded-2xl'
  };

  const style = ROLE_STYLES[role] || ROLE_STYLES.BAT;
  const showImage = Boolean(imageUrl && !failed);
  const roleBadge = role ? role.slice(0, 4) : '';

  return (
    <div
      className={`relative shrink-0 overflow-hidden border-2 ${style.ring} bg-gradient-to-br ${style.bg} flex items-center justify-center shadow-xl ${
        sizeMap[size] || sizeMap.md
      } ${className}`}
    >
      {showImage ? (
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.12),transparent_55%)] pointer-events-none" />
          <div className={`absolute bottom-0 inset-x-0 h-1 ${style.bar} opacity-80`} />
          <div className="relative flex flex-col items-center justify-center leading-none select-none">
            <span className="font-black tracking-tight text-white drop-shadow-sm">{getInitials(name)}</span>
            {size === 'lg' && roleBadge && (
              <span className={`mt-1.5 px-2 py-0.5 rounded-full bg-black/50 border border-white/10 text-[9px] font-black tracking-widest ${style.accent}`}>
                {roleBadge}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
});
