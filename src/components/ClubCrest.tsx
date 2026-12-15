import React, { useId } from 'react';
import { CLUBS } from '../data/leaguesMeta';

interface ClubCrestProps {
  clubId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 168;
}

export const ClubCrest: React.FC<ClubCrestProps> = ({ clubId, size = 'md' }) => {
  const uid = useId().replace(/:/g, '');
  const club = CLUBS[clubId];
  const primary = club?.primary || '#334155';
  const secondary = club?.secondary || '#e2e8f0';
  const pattern = club?.pattern || 'plain';
  const code = clubId.replace(/_NT$/, '').replace(/_/g, '').slice(0, 3).toUpperCase();
  const lightBase = isLightHex(primary);
  const px = size === 'xs' ? 20 : size === 'sm' ? 26 : size === 'lg' ? 44 : 34;

  const rimGradId = `rim_${uid}`;
  const clipId = `clip_${uid}`;
  const glossId = `gloss_${uid}`;

  return (
    <span
      className={`crest-wrap crest-${size}`}
      style={{ width: px, height: Math.round(px * 1.1) }}
      title={club?.name || clubId}
    >
      <svg viewBox="0 0 40 44" width="100%" height="100%" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M20 3.2 L35 7.4 V20.8 C35 30.2 28.4 36.8 20 40.4 C11.6 36.8 5 30.2 5 20.8 V7.4 Z" />
          </clipPath>
          <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f4e6bd" />
            <stop offset="50%" stopColor="#b9974c" />
            <stop offset="100%" stopColor="#5a6578" />
          </linearGradient>
          <linearGradient id={glossId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="48%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.32" />
          </linearGradient>
        </defs>

        {/* Outer metallic bevel */}
        <path
          d="M20 1.8 L36.6 6.4 V20.8 C36.6 31.2 29.2 38.4 20 42.2 C10.8 38.4 3.4 31.2 3.4 20.8 V6.4 Z"
          fill={primary}
          stroke={`url(#${rimGradId})`}
          strokeWidth="1.9"
        />

        {/* Interior heraldic division */}
        <g clipPath={`url(#${clipId})`}>
          {pattern === 'stripes' ? (
            <>
              <rect x="11" y="0" width="6" height="44" fill={secondary} opacity="0.72" />
              <rect x="23" y="0" width="6" height="44" fill={secondary} opacity="0.72" />
            </>
          ) : pattern === 'hoops' ? (
            <>
              <rect x="0" y="13" width="40" height="5.5" fill={secondary} opacity="0.72" />
              <rect x="0" y="25" width="40" height="5.5" fill={secondary} opacity="0.72" />
            </>
          ) : pattern === 'sash' ? (
            <path d="M-2 33 L34 -2 L42 6 L6 41 Z" fill={secondary} opacity="0.72" />
          ) : (
            <path d="M20 2 H38 V43 H20 Z" fill={secondary} opacity="0.22" />
          )}
          <rect x="0" y="0" width="40" height="44" fill={`url(#${glossId})`} />
        </g>

        {/* Crisp inner hairline rule */}
        <path
          d="M20 3.6 L34.6 7.7 V20.8 C34.6 30 28.2 36.4 20 40 C11.8 36.4 5.4 30 5.4 20.8 V7.7 Z"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="0.75"
        />

        {/* Clean monogram banner */}
        <rect
          x="6.5"
          y="16.2"
          width="27"
          height="11.2"
          rx="2.4"
          fill={lightBase ? 'rgba(255,255,255,0.86)' : 'rgba(9,11,16,0.74)'}
          stroke={lightBase ? 'rgba(15,23,42,0.24)' : 'rgba(255,255,255,0.24)'}
          strokeWidth="0.7"
        />
        <text
          x="20"
          y="24.3"
          textAnchor="middle"
          fill={lightBase ? '#0f172a' : '#f8fafc'}
          fontSize="8.6"
          fontWeight="800"
          letterSpacing="0.55"
          fontFamily="Plus Jakarta Sans, Pretendard, sans-serif"
        >
          {code}
        </text>
      </svg>
    </span>
  );
};
