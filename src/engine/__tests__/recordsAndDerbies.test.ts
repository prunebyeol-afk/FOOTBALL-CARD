import { describe, expect, it } from 'vitest';
import { CATALOG, CLUB_YEAR_BY_KEY } from '../../data/catalog';
import { findMatchRivalry } from '../../data/rivalries';
import { OwnedCard } from '../../types/game';
import {
  MAX_HOF_SLOTS,
  buildClubCareerRecords,
  checkHallOfFameEligibility,
  createHallOfFameEntry,
  getHallOfFameBonuses,
} from '../hallOfFame';
import { advanceSeasonRound, createSeason, settleCompletedSeason } from '../league';
import { SimTeamInput } from '../matchEngine';

function makeOwned(uid: string, templateId: string, enh: number, career: Partial<OwnedCard['career']>): OwnedCard {
  return {
    uid,
    templateId,
    enh,
    locked: false,
    acquiredAt: 1,
    failBonus: 0,
    career: {
      gp: career.gp ?? 0,
      goals: career.goals ?? 0,
      assists: career.assists ?? 0,
      cleanSheets: career.cleanSheets ?? 0,
      mom: career.mom ?? 0,
      ratingSum: career.ratingSum ?? 0,
    },
  };
}

describe('Rivalries, Hall of Fame, Career Records & Season Best XI', () => {
  it('detects real club/national derbies symmetrically and 1st-vs-2nd title clashes', () => {
    const clasico1 = findMatchRivalry('RMA', 'FCB', 3, 4, 2);
    const clasico2 = findMatchRivalry('FCB', 'RMA', 5, 6, 4);
    expect(clasico1?.name).toBe('엘 클라시코');
    expect(clasico1?.bpBonusPct).toBe(35);
    expect(clasico2?.id).toBe(clasico1?.id);

    const hanil = findMatchRivalry('KOR', 'JPN');
    expect(hanil?.name).toBe('한일전 라이벌 매치');
    expect(hanil?.bonusGems).toBe(30);

    const titleClash = findMatchRivalry('LEI', 'VIL', 1, 2, 10);
    expect(titleClash?.isTitleClash).toBe(true);
    expect(titleClash?.bpBonusPct).toBe(25);

    const nonDerby = findMatchRivalry('LEI', 'VIL', 4, 7, 10);
    expect(nonDerby).toBeUndefined();
  });

  it('validates Hall of Fame eligibility, slot limits, cumulative bonuses, and career leaderboards', () => {
    const fwdTpl = CATALOG.find((c) => c.pos === 'ST' && c.cardClass === 'SEASON')!;
    const gkTpl = CATALOG.find((c) => c.pos === 'GK' && c.cardClass === 'SEASON')!;
    const midTpl = CATALOG.find((c) => c.pos === 'CM' && c.cardClass === 'SEASON')!;

    const rookie = makeOwned('u_rookie', fwdTpl.id, 3, { gp: 2, goals: 1, assists: 0, ratingSum: 13.5 });
    const star = makeOwned('u_star', fwdTpl.id, 5, { gp: 12, goals: 9, assists: 4, mom: 4, ratingSum: 93.6 });
    const keeper = makeOwned('u_gk', gkTpl.id, 4, { gp: 10, cleanSheets: 5, ratingSum: 74.0 });
    const highEnh = makeOwned('u_enh', midTpl.id, 8, { gp: 3, assists: 6, ratingSum: 24.3 });

    expect(checkHallOfFameEligibility(rookie, []).eligible).toBe(false);
    const starCheck = checkHallOfFameEligibility(star, []);
    expect(starCheck.eligible).toBe(true);

    const hof1 = createHallOfFameEntry(star, fwdTpl, 1, starCheck.suggestedTitle);
    const hof2 = createHallOfFameEntry(keeper, gkTpl, 1, '철벽의 수호신');
    const hof3 = createHallOfFameEntry(highEnh, midTpl, 2, '황금 패스 마에스트로');

    expect(checkHallOfFameEligibility(star, [hof1]).alreadyInducted).toBe(true);
    expect(getHallOfFameBonuses([hof1, hof2]).globalOvrBonus).toBe(0);
    expect(getHallOfFameBonuses([hof1, hof2, hof3])).toEqual({
      count: 3,
      matchBpBonusPct: 9,
      globalOvrBonus: 1,
    });

    const sixEntries = [hof1, hof2, hof3, { ...hof1, uid: 'u4' }, { ...hof1, uid: 'u5' }, { ...hof1, uid: 'u6' }];
    expect(getHallOfFameBonuses(sixEntries)).toEqual({
      count: 6,
      matchBpBonusPct: 15,
      globalOvrBonus: 2,
    });

    const full = Array.from({ length: MAX_HOF_SLOTS }, (_, i) => ({ ...hof1, uid: `f${i}` }));
    expect(checkHallOfFameEligibility(keeper, full).slotsFull).toBe(true);

    const records = buildClubCareerRecords([rookie, star, keeper, highEnh]);
    expect(records.topScorers[0].card.uid).toBe('u_star');
    expect(records.topAssisters[0].card.uid).toBe('u_enh');
    expect(records.mostCleanSheets[0].card.uid).toBe('u_gk');
    expect(records.mostApps[0].card.uid).toBe('u_star');
    expect(records.bestAvgRating.every((r) => r.card.career.gp >= 3)).toBe(true);
  });

  it('computes Season MVP, personal awards, and 11-player Best XI at season settlement', () => {
    const cy = CLUB_YEAR_BY_KEY['ARS:01-02'];
    expect(cy).toBeDefined();
    const cards = cy.cardIds.map((id) => CATALOG.find((c) => c.id === id)!).filter(Boolean);
    const used = new Set<string>();
    const starters: SimTeamInput['starters'] = [];
    const pickPos = (pos: SimTeamInput['starters'][number]['slotPos']) => {
      const c =
        cards.find((x) => !used.has(x.playerId) && x.pos === pos) ||
        cards.find((x) => !used.has(x.playerId) && (pos === 'GK') === (x.pos === 'GK')) ||
        cards[0];
      used.add(c.playerId);
      return {
        uid: `p_${c.id}`,
        templateId: c.id,
        enh: 3,
        slotPos: pos,
        group: c.posGroup,
      };
    };
    const positions: SimTeamInput['starters'][number]['slotPos'][] = [
      'LW', 'ST', 'RW', 'CM', 'CAM', 'CM', 'LB', 'CB', 'CB', 'RB', 'GK',
    ];
    for (const p of positions) starters.push(pickPos(p));

    const playerSim: SimTeamInput = {
      name: '아스널 FC',
      clubId: 'ARS',
      tactic: 'POSSESSION',
      formation: '4-3-3',
      setDeckBonus: 5,
      starters,
      bench: [],
      subRule: 'NONE',
    };

    let season = createSeason(1, 0, {
      name: '아스널 FC',
      clubId: 'ARS',
      ovr: 88,
      tactic: 'POSSESSION',
      formation: '4-3-3',
    });

    for (let r = 0; r < 18; r++) {
      season = advanceSeasonRound(season, playerSim).nextSeason;
    }
    expect(season.completed).toBe(true);

    const settlement = settleCompletedSeason(season);
    expect(settlement.awards.mvp).toBeDefined();
    expect(settlement.awards.topScorer).toBeDefined();
    expect(settlement.awards.topAssister).toBeDefined();
    expect(settlement.awards.bestGk).toBeDefined();
    expect(settlement.awards.bestXi.length).toBe(11);
    const uniquePlayers = new Set(settlement.awards.bestXi.map((x) => x.playerId));
    expect(uniquePlayers.size).toBe(11);
  });
});
