import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../data/catalog';
import { CARD_CLASS_META } from '../../data/leaguesMeta';
import { MarketHotTheme, OwnedCard } from '../../types/game';
import { autoPickAgentMaterials, executeAgentTrade } from '../agent';
import {
  advanceMarketHistory,
  createInitialMarketHistory,
  getCardMarketPrice,
  openPack,
  openPacksBatch,
  rollMarketHotTheme,
  selectCheapestFodderBundle,
  stepMarketTheme,
} from '../market';

function makeOwned(templateId: string, enh = 1, uidSuffix = '', locked = false): OwnedCard {
  return {
    uid: `u_${templateId}${uidSuffix}`,
    templateId,
    enh,
    locked,
    acquiredAt: 1,
    failBonus: 0,
    career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 },
  };
}

describe('Upgraded Market Trends, Fodder Bundles & Agent Card Trade', () => {
  it('applies hot-theme demand bonus strictly to the matching league and tracks 12-round market index', () => {
    const eplCard = CATALOG.find((c) => c.leagueId === 'EPL' && c.cardClass === 'SEASON')!;
    const laligaCard = CATALOG.find((c) => c.leagueId === 'LALIGA' && c.cardClass === 'SEASON')!;
    const hotEpl: MarketHotTheme = {
      leagueId: 'EPL',
      label: 'PL 수요 급등',
      bonusPct: 14,
      roundsLeft: 2,
    };

    const eplBase = getCardMarketPrice(eplCard, 1, {});
    const eplHot = getCardMarketPrice(eplCard, 1, {}, hotEpl);
    const laligaWithEplHot = getCardMarketPrice(laligaCard, 1, {}, hotEpl);
    const laligaBase = getCardMarketPrice(laligaCard, 1, {});

    expect(eplHot).toBeGreaterThan(eplBase);
    expect(laligaWithEplHot).toBe(laligaBase);

    let theme = rollMarketHotTheme(1);
    let history = createInitialMarketHistory({}, theme);
    for (let r = 1; r <= 14; r++) {
      theme = stepMarketTheme(theme, r);
      history = advanceMarketHistory(history, {}, theme, 1, r);
    }
    expect(history.length).toBe(12);
    expect(history[history.length - 1].hotIndex).toBeGreaterThan(history[history.length - 1].avgIndex);
  });

  it('selects 5 cheapest SEASON fodder cards strictly inside the requested OVR bracket', () => {
    const bundle = selectCheapestFodderBundle(80, 83, 5, {});
    expect(bundle.items.length).toBe(5);
    expect(bundle.totalPrice).toBeGreaterThan(0);
    for (const it of bundle.items) {
      expect(it.template.cardClass).toBe('SEASON');
      expect(it.template.ovr).toBeGreaterThanOrEqual(80);
      expect(it.template.ovr).toBeLessThanOrEqual(83);
    }
  });

  it('executes all 4 Agent trade recipes cleanly while protecting locked/equipped cards', () => {
    const pool84 = CATALOG.filter((c) => c.ovr >= 84 && c.cardClass === 'SEASON').slice(0, 6);
    const ownedPool: OwnedCard[] = [
      makeOwned(pool84[0].id, 1, '_locked', true),
      makeOwned(pool84[1].id, 1, '_eq', false),
      makeOwned(pool84[2].id, 4, '_enhA', false),
      makeOwned(pool84[3].id, 4, '_enhB', false),
      makeOwned(pool84[4].id, 2, '_okC', false),
      makeOwned(pool84[5].id, 2, '_okD', false),
    ];
    const equipped = new Set([ownedPool[1].uid]);

    // Codex unowned contract
    const codex: Record<string, number> = {};
    for (const c of ownedPool) codex[c.templateId] = 1;

    const pickCodex = autoPickAgentMaterials('UNOWNED_CODEX', ownedPool, equipped);
    expect(pickCodex.length).toBe(4);
    expect(pickCodex.some((c) => c.locked || equipped.has(c.uid))).toBe(false);
    const outCodex = executeAgentTrade('UNOWNED_CODEX', pickCodex, codex, () => 0.2);
    expect(outCodex?.templates.length).toBe(2);
    for (const tpl of outCodex!.templates) {
      expect(codex[tpl.id]).toBeUndefined();
    }

    // Award promotion contract
    const pickAward = autoPickAgentMaterials('AWARD_PROMOTE', ownedPool, equipped);
    expect(pickAward.length).toBe(3);
    const outAward = executeAgentTrade('AWARD_PROMOTE', pickAward, codex, () => 0.5);
    expect(outAward?.templates.length).toBe(1);
    expect(CARD_CLASS_META[outAward!.templates[0].cardClass].isAwardOrSpecial).toBe(true);
    expect(outAward?.rewardManuals).toBe(2);

    // Protection ticket contract
    const pickProt = autoPickAgentMaterials('PROT_TICKET', ownedPool, equipped);
    expect(pickProt.length).toBe(2);
    const outProt = executeAgentTrade('PROT_TICKET', pickProt, codex);
    expect(outProt?.rewardProt).toBe(1);
    expect(outProt?.rewardBp).toBe(25000);

    // Manual supply contract (needs 5 free non-locked, non-equipped cards -> wait, pool has 4 free! Test insufficient then add 1)
    expect(autoPickAgentMaterials('MANUAL_SUPPLY', ownedPool, equipped).length).toBe(0);
    const pickManual = autoPickAgentMaterials(
      'MANUAL_SUPPLY',
      [...ownedPool, makeOwned(pool84[0].id, 1, '_extra5', false)],
      equipped
    );
    expect(pickManual.length).toBe(5);
    const outManual = executeAgentTrade('MANUAL_SUPPLY', pickManual, codex);
    expect(outManual?.rewardManuals).toBe(5);
    expect(outManual?.rewardBp).toBe(10000);
  });

  it('draws 5 cards strictly from the requested club across eras in CLUB_ALL_TARGET packs', () => {
    const res = openPack('CLUB_ALL_TARGET', { clubId: 'MUN' });
    expect(res.templates.length).toBe(5);
    for (const tpl of res.templates) {
      expect(tpl.clubId).toBe('MUN');
    }
    const eras = new Set(res.templates.map((t) => t.year));
    expect(eras.size).toBeGreaterThanOrEqual(1);
  });

  it('draws 5 cards strictly matching the requested decade in DECADE_ALL_TARGET packs', () => {
    const ranges: { id: '00-09' | '10-19' | '20-29'; minY: number; maxY: number }[] = [
      { id: '00-09', minY: 2000, maxY: 2009 },
      { id: '10-19', minY: 2010, maxY: 2019 },
      { id: '20-29', minY: 2020, maxY: 2030 },
    ];
    for (const r of ranges) {
      const res = openPack('DECADE_ALL_TARGET', { decadeId: r.id });
      expect(res.templates.length).toBe(5);
      for (const tpl of res.templates) {
        expect(tpl.year).toBeGreaterThanOrEqual(r.minY);
        expect(tpl.year).toBeLessThanOrEqual(r.maxY);
      }
    }
  });

  it('opens multi-pack batches sorted by rarity/OVR and triggers AWARD_SPECIAL pity inside 10 packs', () => {
    const batch5 = openPacksBatch('STANDARD_BP', 5);
    expect(batch5.packCount).toBe(5);
    expect(batch5.templates.length).toBe(25);

    const rankOf = (c: (typeof CATALOG)[number]) =>
      c.cardClass === 'ICON'
        ? 5
        : c.cardClass === 'BALLON'
        ? 4
        : c.cardClass === 'PRIME'
        ? 3
        : CARD_CLASS_META[c.cardClass].isAwardOrSpecial
        ? 2
        : 1;
    for (let i = 1; i < batch5.templates.length; i++) {
      const prev = batch5.templates[i - 1];
      const cur = batch5.templates[i];
      const prevR = rankOf(prev);
      const curR = rankOf(cur);
      expect(prevR >= curR).toBe(true);
      if (prevR === curR) expect(prev.ovr).toBeGreaterThanOrEqual(cur.ovr);
    }

    const pityRun = openPacksBatch('AWARD_SPECIAL', 10, { pityCount: 0 });
    expect(pityRun.packCount).toBe(10);
    expect(pityRun.templates.length).toBe(50);
    expect(pityRun.templates.some((t) => t.cardClass === 'ICON')).toBe(true);
    expect(pityRun.nextPity).toBeLessThan(10);
  });

  it('never drops ICONs from FODDER_PACK even with codex luck bonus and rejects duplicate UIDs in Agent Trade', () => {
    for (let i = 0; i < 30; i++) {
      const res = openPack('FODDER_PACK', { awardLuckBonusPct: 15 });
      expect(res.templates.some((t) => t.cardClass === 'ICON')).toBe(false);
    }

    const card84 = CATALOG.find((c) => c.ovr >= 84 && c.cardClass === 'SEASON')!;
    const mat = makeOwned(card84.id, 2, '_dup_only');
    expect(executeAgentTrade('UNOWNED_CODEX', [mat, mat, mat, mat], {})).toBeNull();
  });
});
