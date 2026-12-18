import React, { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  storyRing?: boolean;
  storySeen?: boolean;
  online?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { outer: 'w-8 h-8', text: 'text-xs', ring: 'p-[2px]', dot: 'w-2.5 h-2.5' },
  sm: { outer: 'w-10 h-10', text: 'text-sm', ring: 'p-[2px]', dot: 'w-2.5 h-2.5' },
  md: { outer: 'w-12 h-12', text: 'text-base', ring: 'p-[2.5px]', dot: 'w-3 h-3' },
  lg: { outer: 'w-16 h-16', text: 'text-xl', ring: 'p-[3px]', dot: 'w-3.5 h-3.5' },
  xl: { outer: 'w-24 h-24', text: 'text-3xl', ring: 'p-[3.5px]', dot: 'w-4 h-4' },
};

const GRADIENT_PALETTES = [
  'from-emerald-600 to-green-700',
  'from-green-600 to-lime-600',
  'from-teal-600 to-emerald-700',
  'from-emerald-700 to-amber-600',
  'from-lime-600 to-emerald-700',
];

export function Avatar({
  src,
  name,
  size = 'md',
  storyRing = false,
  storySeen = false,
  online = false,
  className = '',
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const spec = SIZE_MAP[size];
  const initial = (name?.trim()?.charAt(0) || 'K').toUpperCase();
  const paletteIndex = (name?.charCodeAt(0) || 0) % GRADIENT_PALETTES.length;
  const fallbackGradient = GRADIENT_PALETTES[paletteIndex];

  const inner = (
    <div
      className={`${
        storyRing ? 'w-full h-full' : spec.outer
      } rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br ${fallbackGradient} text-white font-display font-bold select-none border-2 border-white/85 dark:border-slate-900`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className={spec.text}>{initial}</span>
      )}
    </div>
  );

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {storyRing ? (
        <div
          className={`${spec.outer} ${spec.ring} rounded-full ${
            storySeen
              ? 'bg-slate-300/80 dark:bg-slate-700/80'
              : 'story-ring-gradient shadow-md shadow-emerald-600/25'
          }`}
        >
          {inner}
        </div>
      ) : (
        inner
      )}
      {online && (
        <span
          aria-label="Online"
          className={`absolute bottom-0 right-0 ${spec.dot} rounded-full bg-emerald-400 border-2 border-white dark:border-slate-950`}
        />
      )}
    </div>
  );
}
