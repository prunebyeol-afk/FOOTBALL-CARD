import { CARD_BY_ID } from '../data/catalog';
import { CARD_CLASS_META } from '../data/leaguesMeta';
import { OwnedCard } from '../types/game';
import { getEffectiveOvr } from './cards';
import { ENH_PRICE_MULT } from './market';

// Target enhancement level N -> N+1 base max probability at full 5.0 gauge
export const ENH_MAX_RATE: Record<number, number> = {
  1: 100, // +1 -> +2 (Safe)
  2: 90,  // +2 -> +3 (Safe)
  3: 80,  // +3 -> +4 (Safe)
  4: 62,  // +4 -> +5 은카 (Risk: drop 1)
  5: 48,  // +5 -> +6 (Risk: drop 1~2)
  6: 36,  // +6 -> +7 (Risk: drop 1~2)
  7: 26,  // +7 -> +8 금카 (Risk: drop 2~3)
  8: 16,  // +8 -> +9 (Risk: drop 2~3)
  9: 10,  // +9 -> +10 (Risk: drop 2~3)
};

export function isSafeEnhance(curEnh: number): boolean {
  return curEnh <= 3;
}

export function getDropRange(curEnh: number): [number, number] {
  if (curEnh <= 3) return [0, 0];
  if (curEnh === 4) return [1, 1];
  if (curEnh <= 6) return [1, 2];
  return [2, 3];
}

// Each material contributes toward a 5.0-bar gauge based on OVR difference vs target effective OVR
export function calcMaterialGaugeSingle(target: OwnedCard, material: OwnedCard): number {
  const tTpl = CARD_BY_ID[target.templateId];
  const mTpl = CARD_BY_ID[material.templateId];
  if (!tTpl || !mTpl) return 0;

  const targetOvr = getEffectiveOvr(target);
  const matOvr = getEffectiveOvr(material);
  const diff = matOvr - targetOvr;

  // At diff = 0 -> ~1.15 bars per card (5 cards easily hit 5.0!).
  // Higher target enh needs slightly better material OVR.
  const levelPenalty = Math.max(0, target.enh - 2) * 0.6;
  const effDiff = diff - levelPenalty;

  let bars = 1.15 * Math.pow(1.13, effDiff);
  if (tTpl.playerId === mTpl.playerId) {
    bars *= 1.5; // Same player material boost!
  }
  return Math.max(0.12, Math.min(2.8, bars));
}

export function calcMaterialGauge(target: OwnedCard, materials: OwnedCard[]): number {
  const total = materials.slice(0, 5).reduce((sum, m) => sum + calcMaterialGaugeSingle(target, m), 0);
  return Math.min(5.0, Math.round(total * 100) / 100);
}

export type EnhanceMaterialStrategy = 'CHEAPEST' | 'SAME_PLAYER' | 'FODDER_ONLY';

export function calcSamePlayerRateBonus(
  target: OwnedCard,
  materials: OwnedCard[],
  gauge?: number
): number {
  const targetTpl = CARD_BY_ID[target.templateId];
  if (!targetTpl || materials.length === 0) return 0;
  const effectiveGauge = gauge ?? calcMaterialGauge(target, materials);
  if (effectiveGauge < 1) return 0;
  const sameCount = materials
    .slice(0, 5)
    .filter((m) => CARD_BY_ID[m.templateId]?.playerId === targetTpl.playerId).length;
  return Math.min(10, sameCount * 2.5);
}

export function calcEnhanceSuccessRate(
  curEnh: number,
  gauge: number,
  failBonus = 0,
  codexRateBonus = 0,
  samePlayerRateBonus = 0
): number {
  const cap = ENH_MAX_RATE[curEnh];
  if (!cap || gauge <= 0) return 0;
  // Curved scale: reaching 5.0 bars gives 100% of cap; partial bars scale down proportionally
  const ratio = Math.min(1, gauge / 5.0);
  const base = cap * Math.pow(ratio, 0.92);
  const bonus = gauge >= 1 ? failBonus + codexRateBonus + samePlayerRateBonus : 0;
  const total = Math.min(100, Math.round((base + bonus) * 10) / 10);
  return Math.max(1, total);
}

export function calcEnhanceFeeBp(target: OwnedCard): number {
  const tpl = CARD_BY_ID[target.templateId];
  if (!tpl) return 1000;
  const base = Math.max(1000, Math.round(tpl.basePrice * 0.14));
  const mult = Math.pow(1.42, target.enh - 1);
  return Math.round((base * mult) / 100) * 100;
}

export function suggestEnhanceMaterials(
  target: OwnedCard,
  pool: OwnedCard[],
  equippedUids: Set<string>,
  strategy: EnhanceMaterialStrategy = 'CHEAPEST'
): OwnedCard[] {
  const targetTpl = CARD_BY_ID[target.templateId];
  const candidates = pool
    .filter((c) => {
      if (c.uid === target.uid || c.locked || equippedUids.has(c.uid)) return false;
      const tpl = CARD_BY_ID[c.templateId];
      if (!tpl) return false;
      if (strategy === 'FODDER_ONLY') {
        if (tpl.playerId === targetTpl?.playerId) return false;
        if (CARD_CLASS_META[tpl.cardClass]?.isAwardOrSpecial) return false;
        if (c.enh >= 5) return false;
      }
      return true;
    })
    .map((c) => {
      const tpl = CARD_BY_ID[c.templateId]!;
      const enhMult = ENH_PRICE_MULT[Math.max(1, Math.min(10, Math.round(c.enh)))] ?? 1;
      return {
        card: c,
        bars: calcMaterialGaugeSingle(target, c),
        val: (tpl.basePrice || 1000) * enhMult,
        ovr: getEffectiveOvr(c),
        isSame: Boolean(targetTpl && tpl.playerId === targetTpl.playerId),
      };
    })
    .sort((a, b) => {
      if (strategy === 'SAME_PLAYER') {
        if (a.isSame !== b.isSame) return a.isSame ? -1 : 1;
        return a.val - b.val || b.bars - a.bars;
      }
      if (strategy === 'FODDER_ONLY') {
        return a.ovr - b.ovr || a.val - b.val || b.bars - a.bars;
      }
      return a.val - b.val || b.bars - a.bars;
    });

  const picked: OwnedCard[] = [];
  let gauge = 0;
  for (const item of candidates) {
    if (picked.length >= 5 || gauge >= 4.95) break;
    picked.push(item.card);
    gauge = Math.min(5, gauge + item.bars);
  }
  return picked;
}

export interface EnhanceOutcome {
  success: boolean;
  prevEnh: number;
  nextEnh: number;
  droppedBy: number;
  protectedUsed: boolean;
  newFailBonus: number;
  canRecover: boolean;
  recoveryTargetEnh: number;
  recoveryCostBp: number;
  rateUsed: number;
  samePlayerBonusUsed?: number;
  consumedUids: string[];
}

export function executeEnhance(
  target: OwnedCard,
  materials: OwnedCard[],
  useProtection: boolean,
  rollFn: () => number = Math.random,
  codexRateBonus = 0
): EnhanceOutcome {
  const seenUids = new Set<string>();
  const uniqueMaterials: OwnedCard[] = [];
  for (const m of materials) {
    if (m.uid === target.uid || seenUids.has(m.uid)) continue;
    seenUids.add(m.uid);
    uniqueMaterials.push(m);
    if (uniqueMaterials.length >= 5) break;
  }

  const prevEnh = target.enh;
  const gauge = calcMaterialGauge(target, uniqueMaterials);
  const samePlayerRateBonus = calcSamePlayerRateBonus(target, uniqueMaterials, gauge);
  const rate = calcEnhanceSuccessRate(
    prevEnh,
    gauge,
    target.failBonus || 0,
    codexRateBonus,
    samePlayerRateBonus
  );
  const success = rollFn() * 100 < rate;
  const consumedUids = uniqueMaterials.map((m) => m.uid);

  if (success) {
    return {
      success: true,
      prevEnh,
      nextEnh: Math.min(10, prevEnh + 1),
      droppedBy: 0,
      protectedUsed: false,
      newFailBonus: 0,
      canRecover: false,
      recoveryTargetEnh: prevEnh + 1,
      recoveryCostBp: 0,
      rateUsed: rate,
      samePlayerBonusUsed: samePlayerRateBonus,
      consumedUids,
    };
  }

  // Failed
  if (isSafeEnhance(prevEnh)) {
    return {
      success: false,
      prevEnh,
      nextEnh: prevEnh,
      droppedBy: 0,
      protectedUsed: false,
      newFailBonus: Math.min(20, (target.failBonus || 0) + 5),
      canRecover: false,
      recoveryTargetEnh: prevEnh,
      recoveryCostBp: 0,
      rateUsed: rate,
      samePlayerBonusUsed: samePlayerRateBonus,
      consumedUids,
    };
  }

  if (useProtection) {
    return {
      success: false,
      prevEnh,
      nextEnh: prevEnh,
      droppedBy: 0,
      protectedUsed: true,
      newFailBonus: Math.min(15, (target.failBonus || 0) + 3),
      canRecover: false,
      recoveryTargetEnh: prevEnh,
      recoveryCostBp: 0,
      rateUsed: rate,
      samePlayerBonusUsed: samePlayerRateBonus,
      consumedUids,
    };
  }

  const [minDrop, maxDrop] = getDropRange(prevEnh);
  const dropAmt = minDrop === maxDrop ? minDrop : minDrop + Math.floor(rollFn() * (maxDrop - minDrop + 1));
  const nextEnh = Math.max(1, prevEnh - dropAmt);
  const tpl = CARD_BY_ID[target.templateId];
  const recoveryCostBp = Math.round(((tpl?.basePrice || 4000) * Math.pow(1.55, prevEnh - 2)) / 100) * 100;

  return {
    success: false,
    prevEnh,
    nextEnh,
    droppedBy: prevEnh - nextEnh,
    protectedUsed: false,
    newFailBonus: Math.min(15, (target.failBonus || 0) + 4),
    canRecover: prevEnh - nextEnh >= 1,
    recoveryTargetEnh: Math.min(prevEnh, nextEnh + 1),
    recoveryCostBp,
    rateUsed: rate,
    samePlayerBonusUsed: samePlayerRateBonus,
    consumedUids,
  };
}
