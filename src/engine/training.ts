import { SKILLS, SKILL_LIST } from '../data/skills';
import { STAT_FOCUSES } from '../data/playerProfiles';
import { TRAIT_LIST, getRecommendedTraitsForPos } from '../data/traits';
import { OwnedCard, PosGroup, SkillId, StatFocusId, TraitId } from '../types/game';

export const MAX_SKILL_TRAIN_LV = 2;
export const MANUAL_PACK_BP_COST = 10000;

export function getSkillTrainCost(currentTrainLv = 0): { bp: number; manuals: number } | null {
  if (currentTrainLv <= 0) return { bp: 15000, manuals: 2 };
  if (currentTrainLv === 1) return { bp: 38000, manuals: 5 };
  return null;
}

export function getSkillChangeCost(): { bp: number; manuals: number } {
  return { bp: 24000, manuals: 3 };
}

export function getCompatibleSkills(posGroup: PosGroup): SkillId[] {
  if (posGroup === 'GK') {
    return SKILL_LIST.filter((s) => s.zone === 'GK').map((s) => s.id);
  }
  if (posGroup === 'DEF') {
    return SKILL_LIST.filter((s) => s.zone === 'DEF').map((s) => s.id);
  }
  if (posGroup === 'MID') {
    return SKILL_LIST.filter((s) => s.zone === 'MID' || s.id === 'MID_VACUUM').map((s) => s.id);
  }
  return SKILL_LIST.filter((s) => s.zone === 'ATK' || s.id === 'KILL_PASS').map((s) => s.id);
}

export function getUnlockedTraitSlots(enh: number): 1 | 2 {
  return enh >= 5 ? 2 : 1;
}

export function getTraitCost(mode: 'RANDOM' | 'TARGET'): { bp: number; manuals: number } {
  return mode === 'RANDOM' ? { bp: 12000, manuals: 1 } : { bp: 45000, manuals: 4 };
}

export function pickRandomTrait(
  posGroup: PosGroup,
  existing: TraitId[] = [],
  rng: () => number = Math.random
): TraitId {
  const existingSet = new Set(existing);
  const rec = getRecommendedTraitsForPos(posGroup).filter((t) => !existingSet.has(t.id));
  const fallback = TRAIT_LIST.filter((t) => !existingSet.has(t.id));
  const pool = rec.length > 0 && rng() < 0.72 ? rec : fallback.length ? fallback : TRAIT_LIST;
  const idx = Math.floor(rng() * pool.length);
  return (pool[idx] || TRAIT_LIST[0]).id;
}

export function applySkillTrainToCard(card: OwnedCard): OwnedCard {
  const nextLv = Math.min(MAX_SKILL_TRAIN_LV, (card.skillTrainLv || 0) + 1);
  return { ...card, skillTrainLv: nextLv };
}

export function applySkillChangeToCard(card: OwnedCard, nextSkillId: SkillId): OwnedCard {
  if (!SKILLS[nextSkillId]) return card;
  return { ...card, trainedSkillId: nextSkillId };
}

export function applyTraitToCard(
  card: OwnedCard,
  slotIndex: 0 | 1,
  traitId: TraitId
): OwnedCard {
  const next: TraitId[] = [...(card.traits || [])];
  if (slotIndex === 1 && !next[0]) {
    return card;
  }
  if (next.includes(traitId)) {
    return card;
  }
  next[slotIndex] = traitId;
  return { ...card, traits: next.filter(Boolean).slice(0, 2) };
}

export function getStatFocusCost(): { bp: number; manuals: number } {
  return { bp: 22000, manuals: 2 };
}

export function applyStatFocusToCard(card: OwnedCard, focusId: StatFocusId): OwnedCard {
  if (!STAT_FOCUSES[focusId]) return card;
  return { ...card, statFocus: focusId };
}
