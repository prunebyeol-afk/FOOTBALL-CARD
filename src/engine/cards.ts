import { CARD_BY_ID } from '../data/catalog';
import { getPosGroup } from '../data/leagues/builder';
import { STAT_FOCUSES } from '../data/playerProfiles';
import {
  CardTemplate,
  OwnedCard,
  PlayerStatBreakdown,
  PlayerStats,
  Position,
  SkillId,
  StatBreakdownItem,
} from '../types/game';

// Index 1..10: +1 has +0 OVR, +5 (은카) has +7, +8 (금카) has +16, +10 has +23
export const ENH_OVR_BONUS = [0, 0, 1, 2, 4, 7, 9, 12, 16, 19, 23] as const;

export function getEnhOvrBonus(enh: number): number {
  const clamped = Math.max(1, Math.min(10, Math.round(enh)));
  return ENH_OVR_BONUS[clamped] ?? 0;
}

export function getStatFocusMultiplier(enh: number): number {
  if (enh >= 8) return 1.5;
  if (enh >= 5) return 1.25;
  return 1.0;
}

const POS_CORE_MAP: Record<
  Position,
  { primary: [keyof PlayerStats, keyof PlayerStats]; secondary: keyof PlayerStats }
> = {
  ST: { primary: ['sho', 'pac'], secondary: 'phy' },
  LW: { primary: ['pac', 'dri'], secondary: 'sho' },
  RW: { primary: ['pac', 'dri'], secondary: 'sho' },
  CAM: { primary: ['pas', 'dri'], secondary: 'sho' },
  CM: { primary: ['pas', 'dri'], secondary: 'phy' },
  CDM: { primary: ['def', 'phy'], secondary: 'pas' },
  LB: { primary: ['pac', 'def'], secondary: 'pas' },
  RB: { primary: ['pac', 'def'], secondary: 'pas' },
  CB: { primary: ['def', 'phy'], secondary: 'pac' },
  GK: { primary: ['def', 'pac'], secondary: 'dri' },
};

/** Extra position-core stat jump unlocked at Silver (+5), Gold (+8), Master (+10). */
export function getEnhPositionBonus(pos: Position, enh: number): Partial<PlayerStats> {
  const clamped = Math.max(1, Math.min(10, Math.round(enh)));
  if (clamped < 5) return {};
  const map = POS_CORE_MAP[pos] || POS_CORE_MAP.CM;
  const pri = clamped >= 10 ? 4 : clamped >= 8 ? 3 : 2;
  const sec = clamped >= 10 ? 3 : clamped >= 8 ? 2 : 0;
  const out: Partial<PlayerStats> = {
    [map.primary[0]]: pri,
    [map.primary[1]]: pri,
  };
  if (sec > 0) out[map.secondary] = sec;
  return out;
}

export function getEnhTier(enh: number): 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' {
  if (enh >= 10) return 'PLATINUM';
  if (enh >= 8) return 'GOLD';
  if (enh >= 5) return 'SILVER';
  return 'BRONZE';
}

export function getEnhTierLabel(enh: number): string {
  if (enh >= 10) return '마스터';
  if (enh >= 8) return '금카';
  if (enh >= 5) return '은카';
  return '일반';
}

export function getPositionPenalty(template: CardTemplate, slotPos?: Position): number {
  if (!slotPos) return 0;
  if (template.pos === slotPos || template.altPos.includes(slotPos)) return 0;
  if (getPosGroup(template.pos) === getPosGroup(slotPos)) return 2;
  return 5;
}

export function getEffectiveOvr(
  card: Pick<OwnedCard, 'templateId' | 'enh'>,
  slotPos?: Position,
  setDeckBonus = 0
): number {
  const tpl = CARD_BY_ID[card.templateId];
  if (!tpl) return 70;
  const penalty = getPositionPenalty(tpl, slotPos);
  return Math.max(40, tpl.ovr + getEnhOvrBonus(card.enh) + setDeckBonus - penalty);
}

/** Return exact per-source breakdown for all 6 main attributes so UI and simulation share one formula. */
export function getStatBreakdown(
  card: Pick<OwnedCard, 'templateId' | 'enh' | 'statFocus'>,
  setDeckBonus = 0,
  slotPos?: Position
): PlayerStatBreakdown {
  const tpl = CARD_BY_ID[card.templateId];
  const fallback = (): StatBreakdownItem => ({
    base: 70,
    enhScaled: 0,
    posCore: 0,
    focus: 0,
    deckNet: 0,
    total: 70,
  });
  if (!tpl) {
    return {
      pac: fallback(),
      sho: fallback(),
      pas: fallback(),
      dri: fallback(),
      def: fallback(),
      phy: fallback(),
    };
  }

  const enhBonus = getEnhOvrBonus(card.enh);
  const deckNet = setDeckBonus - getPositionPenalty(tpl, slotPos);
  const posExtra = getEnhPositionBonus(tpl.pos, card.enh);
  const posCore = POS_CORE_MAP[tpl.pos] || POS_CORE_MAP.CM;
  const coreSet = new Set<keyof PlayerStats>([posCore.primary[0], posCore.primary[1], posCore.secondary]);
  const focusDef = card.statFocus ? STAT_FOCUSES[card.statFocus] : undefined;
  const focusMult = getStatFocusMultiplier(card.enh);

  const build = (k: keyof PlayerStats): StatBreakdownItem => {
    const base = tpl.stats[k];
    const enhWeight = coreSet.has(k) || base >= 75 ? 1.0 : base >= 62 ? 0.82 : 0.58;
    const enhScaled = Math.round(enhBonus * enhWeight);
    const posCoreVal = posExtra[k] || 0;
    const focus = focusDef?.mainBonus[k] ? Math.round((focusDef.mainBonus[k] || 0) * focusMult) : 0;
    const total = Math.max(30, Math.min(140, base + enhScaled + deckNet + posCoreVal + focus));
    return { base, enhScaled, posCore: posCoreVal, focus, deckNet, total };
  };

  return {
    pac: build('pac'),
    sho: build('sho'),
    pas: build('pas'),
    dri: build('dri'),
    def: build('def'),
    phy: build('phy'),
  };
}

export function getEffectiveStats(
  card: Pick<OwnedCard, 'templateId' | 'enh' | 'statFocus'>,
  setDeckBonus = 0,
  slotPos?: Position
): PlayerStats {
  const b = getStatBreakdown(card, setDeckBonus, slotPos);
  return {
    pac: b.pac.total,
    sho: b.sho.total,
    pas: b.pas.total,
    dri: b.dri.total,
    def: b.def.total,
    phy: b.phy.total,
  };
}

export function getEffectiveSkillId(
  card: Pick<OwnedCard, 'trainedSkillId'> | undefined,
  template: Pick<CardTemplate, 'skillId'>
): SkillId {
  return card?.trainedSkillId || template.skillId;
}

export function getEffectiveSkillLevel(
  card: Pick<OwnedCard, 'enh' | 'skillTrainLv'>,
  template: Pick<CardTemplate, 'skillLv'>
): number {
  // Gold +8 unlocks Skill Awakening (+1 level); Training adds up to +2 (max Lv.5)
  const train = Math.max(0, Math.min(2, card.skillTrainLv || 0));
  return Math.min(5, template.skillLv + train + (card.enh >= 8 ? 1 : 0));
}
