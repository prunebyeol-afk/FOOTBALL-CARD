import React from 'react';
import { Lock } from 'lucide-react';
import { CARD_BY_ID } from '../data/catalog';
import { CARD_CLASS_META, CLUBS } from '../data/leaguesMeta';
import { SKILLS } from '../data/skills';
import { getEffectiveOvr, getEffectiveSkillId, getEffectiveSkillLevel, getEffectiveStats, getEnhTier } from '../engine/cards';
import { getMainStatLabels, getPlayerProfile, getStatTier } from '../engine/statDetails';
import { CardClass, CardTemplate, OwnedCard, Position } from '../types/game';
import { ClubCrest } from './ClubCrest';

interface PlayerCardProps {
  template?: CardTemplate;
  card?: OwnedCard;
  slotPos?: Position;
  setDeckBonus?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  badgeText?: string;
  onClick?: () => void;
}

function getFoilAsset(cardClass: CardClass): string {
  switch (cardClass) {
    case 'ICON':
      return '/art/foil-icon.png';
    case 'BALLON':
    case 'PRIME':
    case 'GOLDEN_GLOVE':
    case 'CAPTAIN':
      return '/art/foil-gold.png';
    case 'TOTS':
    case 'UCL_HERO':
    case 'PLAYMAKER':
    case 'WONDERKID':
      return '/art/foil-blue.png';
    case 'MVP':
    case 'SCORER':
    case 'CLUTCH':
    case 'RETRO':
      return '/art/foil-crimson.png';
    case 'SEASON':
    case 'ROOKIE':
    default:
      return '/art/foil-season.png';
  }
}

function getPoseAsset(tpl: CardTemplate): string {
  if (tpl.posGroup === 'GK' || tpl.pos === 'GK') return '/art/pose-gk.png';
  if (tpl.pos === 'LW' || tpl.pos === 'RW') return '/art/pose-wing.png';
  if (tpl.posGroup === 'ATK') return '/art/pose-st.png';
  if (tpl.posGroup === 'DEF') return '/art/pose-def.png';
  return '/art/pose-mid.png';
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  template: propTpl,
  card,
  slotPos,
  setDeckBonus = 0,
  size = 'md',
  selected = false,
  highlighted = false,
  dimmed = false,
  badgeText,
  onClick,
}) => {
  const tpl = propTpl || (card ? CARD_BY_ID[card.templateId] : undefined);
  if (!tpl) return null;

  const enh = card?.enh ?? 1;
  const enhTier = getEnhTier(enh);
  const clsMeta = CARD_CLASS_META[tpl.cardClass];
  const club = CLUBS[tpl.clubId];
  const clubColor = tpl.posGroup === 'GK' ? club?.gkColor || '#eab308' : club?.primary || '#3b82f6';
  const ovr = getEffectiveOvr({ templateId: tpl.id, enh }, slotPos, setDeckBonus);
  const skillId = getEffectiveSkillId(card, tpl);
  const skill = SKILLS[skillId];
  const skillLv = getEffectiveSkillLevel({ enh, skillTrainLv: card?.skillTrainLv }, tpl);
  const posPen = slotPos && slotPos !== tpl.pos && !tpl.altPos.includes(slotPos);

  const lgStats =
    size === 'lg'
      ? getEffectiveStats(
          { templateId: tpl.id, enh, statFocus: card?.statFocus },
          setDeckBonus,
          slotPos
        )
      : null;
  const lgLabels = size === 'lg' ? getMainStatLabels(tpl.posGroup) : null;
  const lgProfile = size === 'lg' ? getPlayerProfile(tpl) : null;
  const mdTop2 =
    size === 'md'
      ? (() => {
          const effSt = getEffectiveStats(
            { templateId: tpl.id, enh, statFocus: card?.statFocus },
            setDeckBonus,
            slotPos
          );
          return getMainStatLabels(tpl.posGroup)
            .map((m) => ({ short: m.short, val: effSt[m.key] }))
            .sort((a, b) => b.val - a.val)
            .slice(0, 2);
        })()
      : null;

  const foilSrc = getFoilAsset(tpl.cardClass);
  const poseSrc = getPoseAsset(tpl);
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={[
        'fcm-card',
        `sz-${size}`,
        `cls-${tpl.cardClass}`,
        `enh-${enhTier.toLowerCase()}`,
        selected ? 'is-selected' : '',
        highlighted ? 'is-highlighted' : '',
        dimmed ? 'is-dimmed' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={
        {
          '--frame-grad': clsMeta.frameGrad,
          '--club-c': clubColor,
        } as React.CSSProperties
      }
    >
      <div className="fcm-card-shell">
        <div className="fcm-card-inner">
          <img src={foilSrc} alt="" className="fcm-foil-img" draggable={false} />
          <div className="fcm-card-vignette" aria-hidden="true" />
          <div className="fcm-card-sheen" aria-hidden="true" />

          {/* Left rating rail & crest */}
          <div className="fcm-card-top-left">
            <span className={`fcm-ovr ${posPen ? 'pen' : ''}`}>{ovr}</span>
            <span className="fcm-pos">{tpl.pos}</span>
            <span className="fcm-rail-rule" />
            <ClubCrest clubId={tpl.clubId} size={size === 'lg' ? 'sm' : 'xs'} />
            {size === 'lg' && <span className="fcm-nation-mini">{tpl.nation.slice(0, 3)}</span>}
          </div>

          {/* Top right: class tag + enhancement tier + subtle indicators */}
          <div className="fcm-card-top-right">
            <span
              className="fcm-cls-tag"
              style={{ backgroundColor: clsMeta.badgeColor, color: clsMeta.textColor }}
            >
              {clsMeta.shortName}
            </span>
            <span className={`fcm-enh-badge tier-${enhTier.toLowerCase()}`}>+{enh}</span>
            {badgeText && <span className="fcm-float-badge">{badgeText}</span>}
            {card?.locked && (
              <span className="fcm-lock-icon" title="잠금 보호됨">
                <Lock size={10} />
              </span>
            )}
            {(card?.traits?.length || 0) > 0 && (size === 'md' || size === 'lg') && (
              <span className="fcm-traits-pip" title={`보조 특성 ${card?.traits?.length}개 장착`}>
                특성{card?.traits?.length}
              </span>
            )}
          </div>

          {/* Studio sculpted athlete silhouette */}
          <div className="fcm-card-art">
            <img src={poseSrc} alt="" className="fcm-pose-img" draggable={false} />
          </div>

          {/* Unified overlap-proof footer */}
          <div className="fcm-card-footer">
            <div className="fcm-plate">
              <div className="fcm-season-row">
                <span className="fcm-season">{tpl.season}</span>
                {size !== 'xs' && skill && (
                  <span className="fcm-skill-tag" style={{ color: skill.color }}>
                    {skill.shortTag}
                    {skillLv >= 4 ? '★' : ''}
                  </span>
                )}
              </div>
              <div className="fcm-name" title={tpl.name}>
                {tpl.name}
              </div>
            </div>

            {mdTop2 && (
              <div className="fcm-top2-stats">
                {mdTop2.map((it) => (
                  <span key={it.short} className={getStatTier(it.val).className}>
                    {it.short} {it.val}
                  </span>
                ))}
              </div>
            )}

            {lgStats && lgLabels && lgProfile && (
              <div className="fcm-mini-stats">
                <div className="fcm-ms-meta">
                  <span>{lgProfile.preferredFoot === 'LEFT' ? '왼발' : '오른발'} · 약발{lgProfile.weakFoot}★</span>
                  <span>개인기 {lgProfile.skillMoves}★</span>
                </div>
                <div className="fcm-ms-grid">
                  {lgLabels.map((m) => {
                    const v = lgStats[m.key];
                    return (
                      <span key={m.key} className={getStatTier(v).className}>
                        <small>{m.short}</small>
                        <b>{v}</b>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Tag>
  );
};
