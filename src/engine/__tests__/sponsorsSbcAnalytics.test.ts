import { describe, expect, it } from 'vitest';
import { CATALOG, CLUB_YEAR_BY_KEY } from '../../data/catalog';
import { CARD_CLASS_META, FORMATIONS } from '../../data/leaguesMeta';
import { ActiveSponsor, GameState, OwnedCard, SponsorOffer } from '../../types/game';
import {
  buildSeasonScheduleView,
  diagnoseSquadWeaknesses,
  runDeckSeriesSimulation,
} from '../analytics';
import {
  aiTeamToSimInput,
  buildAiTeamEntry,
  createSeason,
  settleCompletedSeason,
  sortStandings,
} from '../league';
import {
  autoPickSbcMaterials,
  executeSbcChallenge,
  SBC_CHALLENGES,
  validateSbcSubmission,
} from '../sbc';
import { evaluateSetDecks } from '../setDecks';
import { evaluateSponsorProgress, rollSponsorOffers } from '../sponsors';

function makeOwned(templateId: string, enh = 1, uidSuffix = ''): OwnedCard {
  return {
    uid: `test_${templateId}_${enh}_${uidSuffix}`,
    templateId,
    enh,
    locked: false,
    acquiredAt: 1,
    failBonus: 0,
    career: { gp: 4, goals: 1, assists: 1, cleanSheets: 0, mom: 0, ratingSum: 28 },
  };
}

function offerToActive(offer: SponsorOffer, seasonNo = 1): ActiveSponsor {
  return {
    ...offer,
    seasonNo,
    signedAt: 1,
  };
}

describe('Sponsors, SBC, Analytics & Promotion Playoff Systems', () => {
  it('rolls 3 distinct-tier sponsor offers and tracks GOAL_MACHINE / SILVER_CORE / CHAMPION progress', () => {
    const offers = rollSponsorOffers(1, 2);
    expect(offers.length).toBe(3);
    expect(offers.map((o) => o.tier)).toEqual(['SAFE', 'CHALLENGE', 'HIGH_RISK']);
    for (const o of offers) {
      expect(o.offerId.length).toBeGreaterThan(0);
      expect(o.rewardBp).toBeGreaterThan(0);
      expect(o.rewardGems).toBeGreaterThan(0);
    }

    const season = createSeason(1, 0, {
      name: '테스터 FC',
      clubId: 'MCI',
      ovr: 86,
      tactic: 'GEGENPRESS',
      formation: '4-3-3',
    });

    const sortedBefore = sortStandings(season.standings);
    for (const s of sortedBefore) {
      s.played = 18;
      s.points = s.teamId === 'PLAYER' ? 48 : 20;
      s.gf = s.teamId === 'PLAYER' ? 35 : 15;
      s.ga = s.teamId === 'PLAYER' ? 12 : 30;
    }
    season.completed = true;

    const sampleCards = CATALOG.slice(0, 6).map((c, idx) => makeOwned(c.id, idx < 5 ? 5 : 1, `${idx}`));
    const starters: Record<string, string> = {};
    sampleCards.forEach((c, i) => {
      starters[`S${i}`] = c.uid;
    });
    const mockState = { season, cards: sampleCards, starters } as unknown as GameState;

    const goalMachine = offerToActive({
      offerId: 't_gm',
      sponsorName: '메트로 에어라인',
      tagline: '공격 축구 파트너',
      tier: 'SAFE',
      goalId: 'GOAL_MACHINE',
      goalLabel: '득점 32+',
      target: 32,
      rewardBp: 80000,
      rewardGems: 65,
      rewardProt: 0,
      rewardManuals: 4,
    });
    expect(evaluateSponsorProgress(goalMachine, mockState).achieved).toBe(true);
    expect(evaluateSponsorProgress(goalMachine, mockState).current).toBe(35);

    const silverCore = offerToActive({
      offerId: 't_sc',
      sponsorName: '아펙스 스포츠 기어',
      tagline: '은카 육성 파트너',
      tier: 'CHALLENGE',
      goalId: 'SILVER_CORE',
      goalLabel: '주전 +5강 5명',
      target: 5,
      rewardBp: 105000,
      rewardGems: 85,
      rewardProt: 2,
      rewardManuals: 3,
    });
    expect(evaluateSponsorProgress(silverCore, mockState).achieved).toBe(true);
    expect(evaluateSponsorProgress(silverCore, mockState).current).toBe(5);

    const champion = offerToActive({
      offerId: 't_ch',
      sponsorName: '임페리얼 글로벌 그룹',
      tagline: '우승 파트너',
      tier: 'HIGH_RISK',
      goalId: 'CHAMPION',
      goalLabel: '1위 우승',
      target: 1,
      rewardBp: 165000,
      rewardGems: 140,
      rewardProt: 2,
      rewardManuals: 5,
    });
    expect(evaluateSponsorProgress(champion, mockState).achieved).toBe(true);
  });

  it('validates, auto-picks, and executes SBC challenges including +5 Silver Craft and ICON Shrine', () => {
    expect(SBC_CHALLENGES.length).toBe(5);

    const sparePool: OwnedCard[] = [];
    const seenIds = new Set<string>();
    const addBy = (pred: (t: (typeof CATALOG)[number]) => boolean, enh: number, limit: number) => {
      let count = 0;
      for (const t of CATALOG) {
        if (count >= limit) break;
        if (seenIds.has(t.id) || !pred(t)) continue;
        seenIds.add(t.id);
        sparePool.push(makeOwned(t.id, enh, `sbc_${sparePool.length}`));
        count++;
      }
    };

    addBy((t) => t.leagueId === 'EPL' && t.ovr >= 88 && CARD_CLASS_META[t.cardClass].isAwardOrSpecial, 3, 2);
    addBy((t) => t.leagueId === 'LALIGA' && t.ovr >= 88 && CARD_CLASS_META[t.cardClass].isAwardOrSpecial, 3, 2);
    addBy((t) => t.leagueId === 'BUNDES' && t.ovr >= 87, 3, 2);
    addBy((t) => t.leagueId === 'SERIE' && t.ovr >= 87, 3, 2);
    addBy((t) => t.leagueId === 'LIGUE1' && t.ovr >= 87, 2, 2);

    const silverPicked = autoPickSbcMaterials('SILVER_CRAFT_5', sparePool, new Set());
    expect(silverPicked.length).toBe(3);
    expect(validateSbcSubmission('SILVER_CRAFT_5', silverPicked).valid).toBe(true);
    const silverOutcome = executeSbcChallenge('SILVER_CRAFT_5', silverPicked, {}, () => 0.25);
    expect(silverOutcome).not.toBeNull();
    expect(silverOutcome!.grantedEnh).toBe(5);
    expect(silverOutcome!.templates[0].ovr).toBeGreaterThanOrEqual(85);

    const iconPicked = autoPickSbcMaterials('ICON_SHRINE', sparePool, new Set());
    expect(iconPicked.length).toBe(5);
    expect(validateSbcSubmission('ICON_SHRINE', iconPicked).valid).toBe(true);
    const iconOutcome = executeSbcChallenge('ICON_SHRINE', iconPicked, {}, () => 0.42);
    expect(iconOutcome).not.toBeNull();
    expect(iconOutcome!.templates[0].cardClass).toBe('ICON');
    expect(iconOutcome!.rewardProt).toBe(1);
  });

  it('builds 18-round schedule view, diagnoses weakest squad slot, and runs 10-game deck simulation', () => {
    const mciCy = CLUB_YEAR_BY_KEY['MCI:22-23'];
    expect(mciCy).toBeDefined();

    const season = createSeason(2, 1, {
      name: '시티 테스트',
      clubId: 'MCI',
      ovr: 88,
      tactic: 'POSSESSION',
      formation: '4-3-3',
    });

    const scheduleView = buildSeasonScheduleView(season);
    expect(scheduleView.length).toBe(18);
    expect(scheduleView[5].cupCheckpointLabel).toBe('컵 8강');
    expect(scheduleView[11].cupCheckpointLabel).toBe('컵 4강');
    expect(scheduleView[17].cupCheckpointLabel).toBe('컵 결승');

    const aiEntry = buildAiTeamEntry('PLAYER_SIM', mciCy, 4, '4-3-3', 'POSSESSION');
    const resolved = aiEntry.roster.map((r, idx) => ({
      slotId: FORMATIONS['4-3-3'].slots[idx].slotId,
      slotPos: r.slotPos,
      card: makeOwned(r.templateId, idx === 0 ? 1 : 5, `diag_${idx}`),
      template: CATALOG.find((c) => c.id === r.templateId)!,
    }));
    const deck = evaluateSetDecks(resolved);
    const analytics = diagnoseSquadWeaknesses(
      resolved,
      deck,
      'COUNTER',
      { TEST_OPP: { clubId: 'RMA', name: '레알 23-24', played: 2, won: 1, drawn: 0, lost: 1, gf: 3, ga: 3 } },
      { POSSESSION: { played: 2, won: 1, drawn: 0, lost: 1 } }
    );
    expect(analytics.slots.length).toBe(11);
    expect(analytics.weakestSlot).not.toBeNull();
    expect(analytics.recommendedNextTactic?.tacticId).toBe('WING_PLAY');
    expect(analytics.h2hTop.length).toBe(1);

    const playerSim = aiTeamToSimInput(aiEntry, 1);
    const simResult = runDeckSeriesSimulation(playerSim, 'RMA:23-24', 4, 1, 10);
    expect(simResult).not.toBeNull();
    expect(simResult!.games).toBe(10);
    expect(simResult!.wins + simResult!.draws + simResult!.losses).toBe(10);
    expect(simResult!.scores.length).toBe(10);
  });

  it('marks 3rd and 4th place finishes in non-top divisions as promotion playoff eligible', () => {
    const season = createSeason(1, 0, {
      name: '플레이오프 테스트',
      clubId: 'MCI',
      ovr: 85,
      tactic: 'GEGENPRESS',
      formation: '4-3-3',
    });
    const teamIds = Object.keys(season.standings);
    teamIds.forEach((id, idx) => {
      const s = season.standings[id];
      s.played = 18;
      if (id === 'PLAYER') s.points = 36;
      else if (idx <= 2) s.points = 45 - idx * 2;
      else s.points = Math.max(5, 34 - idx * 2);
    });

    const settlement = settleCompletedSeason(season);
    expect(settlement.rank).toBe(3);
    expect(settlement.playoffEligible).toBe(true);
    expect(settlement.playoffOpponentId).toBeTruthy();
    expect(settlement.promoted).toBe(false);

    season.playoff = {
      opponentId: settlement.playoffOpponentId!,
      opponentName: settlement.playoffOpponentName || '상대팀',
      myScore: 2,
      oppScore: 1,
      won: true,
    };
    const afterPlayoff = settleCompletedSeason(season);
    expect(afterPlayoff.promoted).toBe(true);
    expect(afterPlayoff.nextDivisionIdx).toBe(1);
  });

  it('rotates SAFE/CHALLENGE sponsor offers across seasons and rejects duplicate UIDs in SBC', () => {
    const s1 = rollSponsorOffers(1, 0).map((o) => o.goalId);
    const s2 = rollSponsorOffers(2, 0).map((o) => o.goalId);
    const s3 = rollSponsorOffers(3, 0).map((o) => o.goalId);
    expect(new Set([s1[0], s2[0], s3[0]]).size).toBe(3);
    expect(new Set([s1[1], s2[1], s3[1]]).size).toBe(3);

    const plus3Card = makeOwned(CATALOG.find((c) => c.ovr >= 85)!.id, 3, '_dup_sbc');
    expect(validateSbcSubmission('SILVER_CRAFT_5', [plus3Card, plus3Card, plus3Card]).valid).toBe(false);
  });
});
