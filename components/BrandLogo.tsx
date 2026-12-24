'use client';

import React, { useId } from 'react';

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
}

export default function BrandLogo({ className = '', compact = false }: BrandLogoProps) {
  const uid = useId();
  const arrowId = `ew-arrow-${uid}`;
  const greenId = `ew-green-${uid}`;
  const blueId = `ew-blue-${uid}`;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={compact ? 30 : 34}
        height={compact ? 30 : 34}
        viewBox="0 0 42 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={arrowId} x1="2" y1="31" x2="39" y2="11" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="55%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id={greenId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id={blueId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>

        <rect x="9.5" y="10" width="2" height="4" rx="1" fill="#10B981" />
        <rect x="7" y="13.5" width="7" height="10" rx="1" fill={`url(#${greenId})`} />
        <rect x="7" y="25.5" width="7" height="6.5" rx="1" fill={`url(#${blueId})`} />
        <rect x="9.5" y="32" width="2" height="3" rx="1" fill="#2563EB" />

        <rect x="19" y="6" width="2" height="4" rx="1" fill="#3B82F6" />
        <rect x="16.5" y="9.5" width="7" height="16" rx="1" fill={`url(#${blueId})`} />

        <rect x="28.5" y="2" width="2" height="4.5" rx="1" fill="#10B981" />
        <rect x="26" y="6" width="7" height="16" rx="1" fill={`url(#${greenId})`} />

        <path d="M16.5 29.5L20 33L23.5 29.5V33L20 36.5L16.5 33V29.5Z" fill="#334155" />
        <path d="M26 26.5L33 20.5V25.5L26 31.5V26.5Z" fill="#334155" />

        <path
          d="M3 31.5L13.5 21.5L19.5 26.5L32.5 14L30 12L39.5 9.5L36.8 18.5L34.6 16.4L19.6 30.8L13.4 25.5L3 31.5Z"
          fill={`url(#${arrowId})`}
        />
      </svg>

      {!compact && (
        <span className="text-xl font-extrabold tracking-tight leading-none">
          <span className="text-[var(--foreground)]">Equity</span>
          <span className="text-[#3B82F6]">Wars</span>
        </span>
      )}
    </div>
  );
}
