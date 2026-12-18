import React, { useId, useState } from 'react';
import { GENERATED_ASSETS } from '../lib/mediaAssets';

interface KiddsupLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

/**
 * Kiddsup Uganda-inspired brand mark:
 * Fresh green banana leaf with a glowing message bubble resting on it.
 */
export function KiddsupLogo({ size = 44, className = '', glow = false }: KiddsupLogoProps) {
  const [failed, setFailed] = useState(false);
  const uid = useId().replace(/:/g, '');
  const gradLeaf = `kidds-leaf-${uid}`;
  const radius = Math.max(8, Math.round(size * 0.24));

  if (!failed) {
    return (
      <div
        style={{ width: size, height: size, borderRadius: radius }}
        className={`relative shrink-0 overflow-hidden bg-[#06140d] border border-emerald-400/25 select-none ${
          glow ? 'shadow-lg shadow-emerald-500/30' : ''
        } ${className}`}
      >
        <img
          src={GENERATED_ASSETS.appIcon}
          alt="Kiddsup banana leaf message icon"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover block scale-[1.08]"
        />
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Kiddsup logo"
    >
      <defs>
        <linearGradient id={gradLeaf} x1="16" y1="80" x2="80" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14532d" />
          <stop offset="55%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#84cc16" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" rx="24" fill="#06140d" />
      <path
        d="M22 76C22 44 42 20 76 18C74 52 54 74 22 76Z"
        fill={`url(#${gradLeaf})`}
      />
      <path d="M22 76L74 20" stroke="#dcfce7" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="28" y="34" width="40" height="26" rx="10" fill="#ffffff" stroke="#facc15" strokeWidth="2.5" />
      <path d="M36 60L33 67L44 60" fill="#ffffff" stroke="#facc15" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="40" cy="47" r="2.6" fill="#15803d" />
      <circle cx="48" cy="47" r="2.6" fill="#15803d" />
      <circle cx="56" cy="47" r="2.6" fill="#15803d" />
    </svg>
  );
}
