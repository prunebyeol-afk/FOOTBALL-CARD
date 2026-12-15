import React from 'react';
import { getMainStatLabels, getStatTier } from '../engine/statDetails';
import { PlayerStats, PosGroup } from '../types/game';

interface StatRadarChartProps {
  mainStats: PlayerStats;
  posGroup: PosGroup;
  baseStats?: PlayerStats;
  compareStats?: PlayerStats;
  compareLabel?: string;
  size?: number;
}

export const StatRadarChart: React.FC<StatRadarChartProps> = ({
  mainStats,
  posGroup,
  baseStats,
  compareStats,
  compareLabel,
  size = 210,
}) => {
  const labels = getMainStatLabels(posGroup);
  const allVals = [
    ...Object.values(mainStats),
    ...(baseStats ? Object.values(baseStats) : []),
    ...(compareStats ? Object.values(compareStats) : []),
  ];
  const maxScale = Math.max(115, Math.ceil(Math.max(...allVals) / 5) * 5);
  const minScale = 30;

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.31;

  const valToR = (v: number) => {
    const ratio = Math.max(0.08, Math.min(1, (v - minScale) / Math.max(1, maxScale - minScale)));
    return maxR * ratio;
  };

  const angleFor = (idx: number) => -Math.PI / 2 + (idx * Math.PI * 2) / 6;

  const buildPoly = (statsObj: PlayerStats) =>
    labels
      .map((item, idx) => {
        const a = angleFor(idx);
        const r = valToR(statsObj[item.key]);
        return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
      })
      .join(' ');

  const ringRatios = [0.35, 0.68, 1];

  return (
    <div className="radar-wrap">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="radar-svg" aria-label="능력치 육각 레이더">
        {ringRatios.map((rr, rIdx) => {
          const pts = labels
            .map((_, idx) => {
              const a = angleFor(idx);
              const r = maxR * rr;
              return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={rIdx}
              points={pts}
              fill="none"
              stroke="rgba(15,31,61,0.14)"
              strokeDasharray={rIdx < 2 ? '2 2' : undefined}
              strokeWidth="1"
            />
          );
        })}

        {labels.map((_, idx) => {
          const a = angleFor(idx);
          return (
            <line
              key={idx}
              x1={cx}
              y1={cy}
              x2={(cx + Math.cos(a) * maxR).toFixed(1)}
              y2={(cy + Math.sin(a) * maxR).toFixed(1)}
              stroke="rgba(15,31,61,0.11)"
              strokeWidth="1"
            />
          );
        })}

        {baseStats && (
          <polygon
            points={buildPoly(baseStats)}
            fill="rgba(15,31,61,0.06)"
            stroke="rgba(15,31,61,0.36)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        )}

        <polygon
          points={buildPoly(mainStats)}
          fill="rgba(5, 150, 105, 0.18)"
          stroke="#059669"
          strokeWidth="2"
        />

        {compareStats && (
          <polygon
            points={buildPoly(compareStats)}
            fill="rgba(2, 132, 199, 0.15)"
            stroke="#0284c7"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
        )}

        {labels.map((item, idx) => {
          const a = angleFor(idx);
          const lx = cx + Math.cos(a) * (maxR + 20);
          const ly = cy + Math.sin(a) * (maxR + 18);
          const val = mainStats[item.key];
          const cmpVal = compareStats?.[item.key];
          const tier = getStatTier(val);
          return (
            <g key={item.key} transform={`translate(${lx.toFixed(1)},${ly.toFixed(1)})`}>
              <text
                textAnchor="middle"
                y="-3"
                fontSize="9.5"
                fontWeight="700"
                fill="#334155"
              >
                {item.short}
              </text>
              <text
                textAnchor="middle"
                y="9"
                fontSize="11.5"
                fontWeight="800"
                className={`radar-val ${tier.className}`}
                fill="currentColor"
              >
                {val}
                {cmpVal !== undefined ? `/${cmpVal}` : ''}
              </text>
            </g>
          );
        })}
      </svg>

      {compareStats && (
        <div className="radar-legend">
          <span>
            <i className="rl-dot self" /> 현재 선수
          </span>
          <span>
            <i className="rl-dot cmp" /> {compareLabel || '비교 대상'}
          </span>
        </div>
      )}
    </div>
  );
};
