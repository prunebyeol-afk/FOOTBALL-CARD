import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../data/catalog';
import { OwnedCard } from '../../types/game';
import {
  calcEnhanceSuccessRate,
  calcMaterialGauge,
  calcMaterialGaugeSingle,
  calcSamePlayerRateBonus,
  executeEnhance,
  isSafeEnhance,
  suggestEnhanceMaterials,
} from '../enhance';
import { ENH_PRICE_MULT, getCardMarketPrice } from '../market';

function makeOwned(templateId: string, enh = 1, uid = templateId, failBonus = 0): OwnedCard {
  return {
    uid,
    templateId,
    enh,
    locked: false,
    acquiredAt: 1,
    failBonus,
    career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 },
  };
}

describe('Enhancement & Market Value Engine (FC Online Style)', () => {
  const highOvrTpl = CATALOG.find((c) => c.ovr >= 88 && c.cardClass === 'SEASON') || CATALOG[0];
  const samePidVariants = CATALOG.filter((c) => c.playerId === highOvrTpl.playerId);
  const diffPidSameOvr =
    CATALOG.find((c) => c.playerId !== highOvrTpl.playerId && Math.abs(c.ovr - highOvrTpl.ovr) <= 1) ||
    CATALOG[1];

  it('caps material gauge at 5.0 and applies 1.5x boost for same-player fodder', () => {
    const target = makeOwned(highOvrTpl.id, 3, 'target');
    const sameMat = makeOwned(samePidVariants[0].id, 1, 'm_same');
    const diffMat = makeOwned(diffPidSameOvr.id, 1, 'm_diff');

    expect(calcMaterialGaugeSingle(target, sameMat)).toBeGreaterThan(
      calcMaterialGaugeSingle(target, diffMat)
    );

    const fiveMats = Array.from({ length: 5 }, (_, i) => makeOwned(highOvrTpl.id, 4, `f_${i}`));
    expect(calcMaterialGauge(target, fiveMats)).toBeLessThanOrEqual(5);
  });

  it('protects +1~+3 from dropping on fail and accumulates fail bonus', () => {
    expect(isSafeEnhance(1)).toBe(true);
    expect(isSafeEnhance(3)).toBe(true);
    expect(isSafeEnhance(4)).toBe(false);

    const target = makeOwned(highOvrTpl.id, 3, 'target', 0);
    const mats = [makeOwned(diffPidSameOvr.id, 1, 'm1')];

    const failOutcome = executeEnhance(target, mats, false, () => 0.99);
    expect(failOutcome.success).toBe(false);
    expect(failOutcome.nextEnh).toBe(3);
    expect(failOutcome.droppedBy).toBe(0);
    expect(failOutcome.newFailBonus).toBe(5);
  });

  it('drops on risk-zone (+4->+5 은카 / +7->+8 금카) failure unless protection ticket is used', () => {
    const target = makeOwned(highOvrTpl.id, 4, 't_silver');
    const mats = Array.from({ length: 5 }, (_, i) => makeOwned(highOvrTpl.id, 2, `m_${i}`));

    const rateFull = calcEnhanceSuccessRate(4, calcMaterialGauge(target, mats), 0);
    expect(rateFull).toBe(62);

    const rawFail = executeEnhance(target, mats, false, () => 0.99);
    expect(rawFail.success).toBe(false);
    expect(rawFail.droppedBy).toBe(1);
    expect(rawFail.nextEnh).toBe(3);
    expect(rawFail.canRecover).toBe(true);
    expect(rawFail.recoveryCostBp).toBeGreaterThan(0);

    const protFail = executeEnhance(target, mats, true, () => 0.99);
    expect(protFail.success).toBe(false);
    expect(protFail.protectedUsed).toBe(true);
    expect(protFail.droppedBy).toBe(0);
    expect(protFail.nextEnh).toBe(4);
  });

  it('scales transfer market value exponentially at +5 (은카) and +8 (금카)', () => {
    const p1 = getCardMarketPrice(highOvrTpl, 1);
    const p5 = getCardMarketPrice(highOvrTpl, 5);
    const p8 = getCardMarketPrice(highOvrTpl, 8);
    expect(ENH_PRICE_MULT[5]).toBe(8.5);
    expect(ENH_PRICE_MULT[8]).toBe(56);
    expect(p5).toBeGreaterThan(p1 * 8);
    expect(p8).toBeGreaterThan(p5 * 6);
  });

  it('grants cross-season same-player rate bonus up to +10% and filters material strategies cleanly', () => {
    const playerWithVariants = CATALOG.filter((c) => c.playerId === highOvrTpl.playerId);
    const target = makeOwned(playerWithVariants[0].id, 4, 'sp_target');

    // 4 same-player materials (>=1 gauge) => +10% max bonus
    const fourSameMats = Array.from({ length: 4 }, (_, i) => {
      const tpl = playerWithVariants[i % playerWithVariants.length];
      return makeOwned(tpl.id, 1, `sp_m_${i}`);
    });
    const bonus4 = calcSamePlayerRateBonus(target, fourSameMats);
    expect(bonus4).toBe(10);

    const outcome = executeEnhance(target, fourSameMats, false, () => 0.99);
    expect(outcome.samePlayerBonusUsed).toBe(10);
    const gauge4 = calcMaterialGauge(target, fourSameMats);
    const rateNoBonus = calcEnhanceSuccessRate(4, gauge4, 0, 0, 0);
    const rateWithBonus = calcEnhanceSuccessRate(4, gauge4, 0, 0, bonus4);
    expect(rateWithBonus).toBeCloseTo(Math.min(100, rateNoBonus + 10), 1);

    const iconTpl = CATALOG.find((c) => c.cardClass === 'ICON' && c.playerId !== highOvrTpl.playerId) || CATALOG[2];
    const seasonFodderTpl =
      CATALOG.find((c) => c.cardClass === 'SEASON' && c.playerId !== highOvrTpl.playerId && c.ovr <= 84) ||
      diffPidSameOvr;

    const pool: OwnedCard[] = [
      target,
      makeOwned(iconTpl.id, 1, 'pool_icon'),
      makeOwned(seasonFodderTpl.id, 5, 'pool_silver_fodder'),
      makeOwned(seasonFodderTpl.id, 1, 'pool_low_fodder'),
      makeOwned(playerWithVariants[playerWithVariants.length - 1].id, 1, 'pool_same_player'),
    ];

    const samePicked = suggestEnhanceMaterials(target, pool, new Set(), 'SAME_PLAYER');
    expect(samePicked[0]?.uid).toBe('pool_same_player');

    const fodderOnly = suggestEnhanceMaterials(target, pool, new Set(), 'FODDER_ONLY');
    expect(fodderOnly.some((c) => c.uid === 'pool_icon')).toBe(false);
    expect(fodderOnly.some((c) => c.uid === 'pool_silver_fodder')).toBe(false);
    expect(fodderOnly.some((c) => c.uid === 'pool_same_player')).toBe(false);
    expect(fodderOnly.some((c) => c.uid === 'pool_low_fodder')).toBe(true);
  });

  it('prefers +1 fodder over high-enhanced +8 cards in CHEAPEST and excludes real MVP/TOTS classes in FODDER_ONLY', () => {
    const lowTpl =
      CATALOG.find((c) => c.cardClass === 'SEASON' && c.playerId !== highOvrTpl.playerId && c.ovr === 80) ||
      diffPidSameOvr;
    const mvpTpl = CATALOG.find((c) => c.cardClass === 'MVP' && c.playerId !== highOvrTpl.playerId)!;
    const totsTpl = CATALOG.find((c) => c.cardClass === 'TOTS' && c.playerId !== highOvrTpl.playerId)!;
    const target = makeOwned(highOvrTpl.id, 3, 'cheap_tgt');

    const goldPlus8 = makeOwned(lowTpl.id, 8, 'expensive_gold_8');
    const cheapPlus1 = makeOwned(diffPidSameOvr.id, 1, 'cheap_plus_1');
    const mvpCard = makeOwned(mvpTpl.id, 1, 'mvp_protected');
    const totsCard = makeOwned(totsTpl.id, 1, 'tots_protected');

    const cheapestPicked = suggestEnhanceMaterials(target, [target, goldPlus8, cheapPlus1], new Set(), 'CHEAPEST');
    expect(cheapestPicked[0]?.uid).toBe('cheap_plus_1');

    const fodderOnly = suggestEnhanceMaterials(
      target,
      [target, mvpCard, totsCard, cheapPlus1],
      new Set(),
      'FODDER_ONLY'
    );
    expect(fodderOnly.some((c) => c.uid === 'mvp_protected' || c.uid === 'tots_protected')).toBe(false);
    expect(fodderOnly.some((c) => c.uid === 'cheap_plus_1')).toBe(true);
  });
});
