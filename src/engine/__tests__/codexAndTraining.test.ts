import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, CATALOG, CLUB_YEAR_BY_KEY, CORE_20_CLUB_IDS, getSeasonEra } from '../../data/catalog';
import { SKILLS } from '../../data/skills';
import { OwnedCard } from '../../types/game';
import { getEffectiveSkillId, getEffectiveSkillLevel } from '../cards';
import { evaluateCodex, getCodexEntryById } from '../codex';
import {
  MAX_SKILL_TRAIN_LV,
  applySkillChangeToCard,
  applySkillTrainToCard,
  applyTraitToCard,
  getCompatibleSkills,
  getSkillTrainCost,
  getUnlockedTraitSlots,
  pickRandomTrait,
} from '../training';

function makeOwned(templateId: string, enh = 1, uid = templateId): OwnedCard {
  return {
    uid,
    templateId,
    enh,
    locked: false,
    acquiredAt: 1,
    failBonus: 0,
    career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 },
  };
}

describe('Multi-Axis Codex & Skill/Trait Training Engines', () => {
  it('computes total, enhancement (+5/+8), and album permanent buffs cleanly', () => {
    const sample16 = CATALOG.slice(0, 16);
    const codex: Record<string, number> = {};
    const codexMaxEnh: Record<string, number> = {};
    const cards: OwnedCard[] = [];

    sample16.forEach((tpl, i) => {
      codex[tpl.id] = 1;
      const enh = i === 0 ? 8 : i <= 3 ? 5 : 1;
      codexMaxEnh[tpl.id] = enh;
      cards.push(makeOwned(tpl.id, enh, `c_${i}`));
    });

    const kor = CLUB_YEAR_BY_KEY['KOR:2002'];
    expect(kor).toBeDefined();

    const stateSlice = {
      codex,
      codexMaxEnh,
      claimedAlbums: ['KOR:2002'],
      claimedCollections: [],
      cards,
    };

    const report = evaluateCodex(stateSlice);
    expect(report.summaryStats.uniqueOwned).toBe(16);
    expect(report.summaryStats.silverRecorded).toBeGreaterThanOrEqual(4);
    expect(report.summaryStats.goldRecorded).toBeGreaterThanOrEqual(1);
    expect(report.summaryStats.albumsDone).toBe(1);

    expect(report.buffs.globalOvrBonus).toBeGreaterThanOrEqual(1);
    expect(report.buffs.enhanceRateBonus).toBeGreaterThan(0);
    expect(report.buffs.matchBpBonusPct).toBeGreaterThanOrEqual(3);
    expect(report.claimableCount).toBeGreaterThanOrEqual(3);

    const entry = getCodexEntryById(stateSlice, 'enh:silver:3');
    expect(entry?.completed).toBe(true);
    expect(entry?.claimed).toBe(false);
  });

  it('trains skill deterministically up to Lv.5 (+8 awakening) and swaps position-compatible skills', () => {
    const tpl = Object.values(CARD_BY_ID).find((t) => t.skillLv === 2 && t.posGroup === 'ATK') || CATALOG[0];
    let card = makeOwned(tpl.id, 8);

    expect(getSkillTrainCost(0)).not.toBeNull();
    card = applySkillTrainToCard(card);
    card = applySkillTrainToCard(card);
    expect(card.skillTrainLv).toBe(MAX_SKILL_TRAIN_LV);
    expect(getSkillTrainCost(card.skillTrainLv)).toBeNull();
    // Base 2 + train 2 + gold(+8) 1 = Lv.5
    expect(getEffectiveSkillLevel(card, tpl)).toBe(5);

    const compat = getCompatibleSkills(tpl.posGroup);
    expect(compat.length).toBeGreaterThanOrEqual(2);
    const altSkill = compat.find((s) => s !== tpl.skillId) || compat[0];
    expect(SKILLS[altSkill]).toBeDefined();

    card = applySkillChangeToCard(card, altSkill);
    expect(getEffectiveSkillId(card, tpl)).toBe(altSkill);
  });

  it('unlocks auxiliary trait slot 2 at +5 은카 and enforces non-duplicate traits', () => {
    expect(getUnlockedTraitSlots(4)).toBe(1);
    expect(getUnlockedTraitSlots(5)).toBe(2);

    const tpl = CATALOG[0];
    let card = makeOwned(tpl.id, 5);
    const first = pickRandomTrait(tpl.posGroup, [], () => 0.1);
    card = applyTraitToCard(card, 0, first);
    expect(card.traits).toEqual([first]);

    // Attempting duplicate trait into slot 1 should ignore cleanly
    const dupIgnored = applyTraitToCard(card, 1, first);
    expect(dupIgnored.traits).toEqual([first]);

    const second = pickRandomTrait(tpl.posGroup, [first], () => 0.9);
    card = applyTraitToCard(card, 1, second);
    expect(card.traits?.length).toBe(2);
    expect(new Set(card.traits).size).toBe(2);

    // Slot 2 must not collapse into Slot 1 when Slot 1 is empty
    const emptyCard = makeOwned(tpl.id, 5, '_empty_traits');
    const slot2Early = applyTraitToCard(emptyCard, 1, second);
    expect(slot2Early.traits).toBeUndefined();
  });

  it('tracks 20 core clubs 4-era Chronicles (90s/00s/10s/20s) and 2500/4000 codex milestones', () => {
    const munCards = CATALOG.filter((c) => c.clubId === 'MUN');
    const codex: Record<string, number> = {};
    const cards: OwnedCard[] = [];
    for (const era of ['90s', '00s', '10s', '20s'] as const) {
      const eraCards = munCards.filter((c) => getSeasonEra(c.season, c.year) === era).slice(0, 3);
      expect(eraCards.length).toBe(3);
      for (const tpl of eraCards) {
        codex[tpl.id] = 1;
        cards.push(makeOwned(tpl.id, 1, `chron_${tpl.id}`));
      }
    }

    const report = evaluateCodex({
      codex,
      codexMaxEnh: {},
      claimedAlbums: [],
      claimedCollections: [],
      cards,
    });

    const chronEntries = report.entries.filter((e) => e.axis === 'CHRONICLE');
    expect(chronEntries.length).toBe(CORE_20_CLUB_IDS.length);
    const munChron = getCodexEntryById(
      { codex, codexMaxEnh: {}, claimedAlbums: [], claimedCollections: [], cards },
      'chron:MUN:4era'
    );
    expect(munChron?.current).toBe(4);
    expect(munChron?.completed).toBe(true);
    expect(report.entries.some((e) => e.id === 'total:2500')).toBe(true);
    expect(report.entries.some((e) => e.id === 'total:4000')).toBe(true);
  });
});
