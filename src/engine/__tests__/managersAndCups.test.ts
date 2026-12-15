import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, CLUB_YEAR_BY_KEY } from '../../data/catalog';
import { CHEMISTRY_RECIPES } from '../../data/chemistryGuide';
import {
  MANAGERS,
  MANAGER_ORDER,
  MAX_MANAGER_LV,
  getManagerEffectiveMods,
  getManagerUpgradeCost,
} from '../../data/managers';
import { LEAGUE_ORDER } from '../../data/leaguesMeta';
import { simulateMatch } from '../matchEngine';
import { aiTeamToSimInput, buildAiTeamEntry, scaleMatchMods } from '../league';
import { combineMatchMods, evaluateSetDecks } from '../setDecks';
import {
  SPECIAL_CUPS,
  applySpecialCupMatchResult,
  checkSpecialCupEligibility,
  createSpecialCupRun,
  getSpecialCupOpponentSim,
} from '../specialCups';
import {
  playClick,
  playEnhanceCharge,
  playEnhanceFail,
  playEnhanceSuccess,
  playGoalHorn,
  playPackFlip,
  playWalkoutReveal,
} from '../sound';
import { OwnedCard } from '../../types/game';

function makeResolvedFromSquad(cyKey: string) {
  const cy = CLUB_YEAR_BY_KEY[cyKey];
  if (!cy) throw new Error(`Missing squad: ${cyKey}`);
  const tpls = cy.cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean).slice(0, 11);
  return tpls.map((tpl, i) => {
    const card: OwnedCard = {
      uid: `test_${cyKey}_${i}`,
      templateId: tpl.id,
      enh: 3,
      locked: false,
      acquiredAt: 1,
      failBonus: 0,
      career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 },
    };
    return { slotId: `s${i}`, slotPos: tpl.pos, card, template: tpl, penalty: 0 };
  });
}

describe('Legendary Managers, Special Cups, AI Builds & Sound Safety', () => {
  it('provides 10 managers with Lv.1-5 scaling and preferred tactic synergy bonuses', () => {
    expect(MANAGER_ORDER.length).toBe(10);
    for (const id of MANAGER_ORDER) {
      const def = MANAGERS[id];
      expect(def).toBeDefined();
      const lv1Mismatch = getManagerEffectiveMods(id, 1, 'COUNTER');
      const lv5Match = getManagerEffectiveMods(id, MAX_MANAGER_LV, def.preferredTactic);
      expect(Object.keys(lv5Match).length).toBeGreaterThanOrEqual(Object.keys(lv1Mismatch).length);
      if (id !== 'DEFAULT_COACH') {
        expect(def.hireCostBp).toBeGreaterThan(0);
      }
    }

    const pepMatched = getManagerEffectiveMods('GUARDIOLA', 5, 'POSSESSION');
    const pepUnmatched = getManagerEffectiveMods('GUARDIOLA', 1, 'LOW_BLOCK');
    expect(pepMatched.midBonus || 0).toBeGreaterThan(pepUnmatched.midBonus || 0);
    expect(pepMatched.tacticEdgeBonus || 0).toBeGreaterThan(0);

    expect(getManagerUpgradeCost(1)).not.toBeNull();
    expect(getManagerUpgradeCost(MAX_MANAGER_LV)).toBeNull();

    const combined = combineMatchMods({ atkBonus: 1.5, staminaDrainMult: 0.9 }, pepMatched);
    expect(combined.atkBonus).toBeCloseTo(1.5);
    expect(combined.midBonus).toBeCloseTo(pepMatched.midBonus || 0);
  });

  it('attaches authentic build passives and scaled modifiers to AI teams', () => {
    const cy = CLUB_YEAR_BY_KEY['LEI:15-16'];
    const entry = buildAiTeamEntry('AI_LEI', cy, 3, '4-4-2', 'LOW_BLOCK');
    expect(entry.roster.length).toBe(11);

    const div0 = aiTeamToSimInput(entry, 0);
    const div5 = aiTeamToSimInput(entry, 5);
    expect(div0.buildTag).toBeDefined();
    expect(div0.matchMods).toBeDefined();
    expect(div5.matchMods).toBeDefined();

    const deckEval = evaluateSetDecks(makeResolvedFromSquad('LEI:15-16'));
    const halfScaled = scaleMatchMods(deckEval.matchMods, 0.5);
    expect((halfScaled.giantKillerBonus || 0)).toBeLessThanOrEqual(deckEval.matchMods.giantKillerBonus || 0);
  });

  it('validates special theme cup eligibility and runs a 3-round knockout tournament', () => {
    expect(SPECIAL_CUPS.length).toBe(5);

    const nationalLineup = makeResolvedFromSquad('FRA:2022');
    const clubLineup = makeResolvedFromSquad('AVL:23-24');
    const underdogLineup = makeResolvedFromSquad('LEI:15-16').map((m) =>
      m.template.cardClass === 'BALLON' || m.template.cardClass === 'ICON'
        ? { ...m, template: { ...m.template, cardClass: 'SEASON' as const } }
        : m
    );
    const classicLineup = makeResolvedFromSquad('DEP:03-04');

    expect(checkSpecialCupEligibility('WORLD_CUP', nationalLineup).eligible).toBe(true);
    expect(checkSpecialCupEligibility('WORLD_CUP', clubLineup).eligible).toBe(false);

    expect(checkSpecialCupEligibility('UCL_LEGENDS', clubLineup).eligible).toBe(true);
    expect(checkSpecialCupEligibility('UCL_LEGENDS', nationalLineup).eligible).toBe(false);

    expect(checkSpecialCupEligibility('PURE_UNDERDOG', underdogLineup).eligible).toBe(true);
    expect(checkSpecialCupEligibility('CLASSIC_2000S', classicLineup).eligible).toBe(true);
    expect(checkSpecialCupEligibility('CLASSIC_2000S', clubLineup).eligible).toBe(false);

    let run = createSpecialCupRun('UCL_LEGENDS', 1);
    expect(run.roundIdx).toBe(0);
    expect(run.opponents.length).toBe(3);

    const pSim = aiTeamToSimInput(buildAiTeamEntry('PLAYER', CLUB_YEAR_BY_KEY['RMA:16-17'], 5, '4-3-3', 'POSSESSION'), 2);
    for (let r = 0; r < 3; r++) {
      const oppSim = getSpecialCupOpponentSim(run, 1);
      const match = simulateMatch(pSim, oppSim, { mode: 'CUP', round: r + 1, isPlayerHome: true, knockout: true });
      const forcedWin = { ...match, isPlayerHome: true, homeScore: 3, awayScore: 1, pkScore: undefined };
      const outcome = applySpecialCupMatchResult(run, forcedWin);
      expect(outcome.wonMatch).toBe(true);
      run = outcome.nextRun;
      if (r === 2) {
        expect(outcome.wonCup).toBe(true);
        expect(run.completed).toBe(true);
        expect(outcome.rewardProt).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('keeps creative chemistry guide valid and Web Audio SFX Node-safe', () => {
    expect(CHEMISTRY_RECIPES.length).toBeGreaterThanOrEqual(20);
    for (const r of CHEMISTRY_RECIPES) {
      expect(r.name.length).toBeGreaterThan(0);
      if (r.marketPreset?.leagueF && r.marketPreset.leagueF !== 'ALL') {
        expect(LEAGUE_ORDER.includes(r.marketPreset.leagueF)).toBe(true);
      }
    }

    expect(() => {
      playClick(true);
      playPackFlip(true);
      playWalkoutReveal(true);
      playEnhanceCharge(true);
      playEnhanceSuccess(8, true);
      playEnhanceFail(false, true);
      playGoalHorn(true);
      playGoalHorn(false);
    }).not.toThrow();
  });
});
