import { useEffect, useState } from 'react';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IPL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PlayerAvatar({ name, imageUrl, role, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl, name]);

  const sizeMap = {
    xs: 'w-7 h-7 text-[10px] rounded-lg',
    sm: 'w-9 h-9 text-xs rounded-xl',
    md: 'w-12 h-12 text-sm rounded-xl',
    lg: 'w-20 h-20 sm:w-24 sm:h-24 text-2xl rounded-2xl'
  };

  const showImage = Boolean(imageUrl && !failed);
  const roleBadge = role ? role.slice(0, 3) : '';

  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-white/15 bg-gradient-to-br from-zinc-800 via-zinc-900 to-red-950 flex items-center justify-center shadow-lg ${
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
        <div className="flex flex-col items-center justify-center leading-none select-none">
          <span className="font-black tracking-tight text-white">{getInitials(name)}</span>
          {size === 'lg' && roleBadge && (
            <span className="text-[10px] font-bold tracking-widest text-red-400 mt-1">{roleBadge}</span>
          )}
        </div>
      )}
    </div>
  );
}
