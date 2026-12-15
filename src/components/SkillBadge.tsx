import React from 'react';
import { SKILLS } from '../data/skills';
import { SkillId } from '../types/game';

interface SkillBadgeProps {
  skillId: SkillId;
  level?: number;
  compact?: boolean;
  showCounterHint?: boolean;
}

export const SkillBadge: React.FC<SkillBadgeProps> = ({
  skillId,
  level = 1,
  compact = false,
  showCounterHint = false,
}) => {
  const skill = SKILLS[skillId];
  if (!skill) return null;

  const isAwakened = level >= 4;
  return (
    <span
      className={`skill-pill ${compact ? 'compact' : ''} ${isAwakened ? 'awakened' : ''}`}
      style={{ '--sk-col': skill.color } as React.CSSProperties}
      title={`${skill.name} Lv.${level}${isAwakened ? ' (각성)' : ''} — ${skill.description}`}
    >
      <span className="sk-dot" />
      <span className="sk-name">{compact ? skill.shortTag : skill.name}</span>
      <span className="sk-lv">{isAwakened ? '★각성' : `Lv.${level}`}</span>
      {showCounterHint && skill.counteredBy.length > 0 && (
        <span className="sk-counter-mini">
          주의: {skill.counteredBy.map((id) => SKILLS[id]?.shortTag).join('/')}
        </span>
      )}
    </span>
  );
};
