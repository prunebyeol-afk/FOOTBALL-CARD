import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, CLUB_YEAR_BY_KEY } from '../../data/catalog';
import { FORMATIONS } from '../../data/leaguesMeta';
import { doesSkillCounter } from '../../data/skills';
import {
  advanceSeasonRound,
  createSeason,
  findPlayerNextMatch,
  settleCompletedSeason,
  sortStandings,
} from '../league';
import {
  LIVE_TACTIC_CARDS,
  SimParticipant,
  SimTeamInput,
  applyLiveTacticCard,
  simulateMatch,
} from '../matchEngine';

function buildTeamFromCy(cyKey: string, enh = 3, tactic: SimTeamInput['tactic'] = 'POSSESSION'): SimTeamInput {
  const cy = CLUB_YEAR_BY_KEY[cyKey];
  const cards = cy.cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
  const used = new Set<string>();
  const starters: SimParticipant[] = [];

  for (const slot of FORMATIONS['4-3-3'].slots) {
    const pick =
      cards.find((c) => !used.has(c.playerId) && c.pos === slot.pos) ||
      cards.find((c) => !used.has(c.playerId) && (slot.pos === 'GK') === (c.pos === 'GK')) ||
      cards.find((c) => !used.has(c.playerId))!;
    used.add(pick.playerId);
    starters.push({
      uid: `p_${pick.id}_${slot.slotId}`,
      templateId: pick.id,
      enh,
      slotPos: slot.pos,
      group: slot.group,
      traits: slot.group === 'ATK' ? ['CLUTCH_FINISHER', 'BIG_MATCH'] : ['IRON_LUNGS'],
    });
  }

  return {
    name: cy.title,
    clubId: cy.clubId,
    tactic,
    formation: '4-3-3',
    setDeckBonus: 8,
    starters,
    bench: cards.slice(11, 13).map((b) => ({
      uid: `b_${b.id}`,
      templateId: b.id,
      enh,
      slotPos: b.pos,
      group: b.posGroup,
      traits: ['SUPER_SUB'],
    })),
    subRule: 'AUTO_STAMINA',
  };
}

describe('Skill Counter Match Engine & 18R League / Cup Progression', () => {
  it('enforces 9UP-style skill counter pairs', () => {
    expect(doesSkillCounter('BACKSPACE_COVER', 'LINE_BREAKER')).toBe(true);
    expect(doesSkillCounter('SWEEPER_KEEPER', 'LINE_BREAKER')).toBe(true);
    expect(doesSkillCounter('SUPER_SAVE', 'FINESSE_CURVE')).toBe(true);
    expect(doesSkillCounter('AERIAL_FORTRESS', 'TARGET_HEADER')).toBe(true);
    expect(doesSkillCounter('MID_VACUUM', 'KILL_PASS')).toBe(true);
  });

  it('produces consistent box-score stats, goal events, and valid possession split', () => {
    const home = buildTeamFromCy('MUN:07-08', 5, 'COUNTER');
    const away = buildTeamFromCy('FCB:08-09', 5, 'POSSESSION');
    const result = simulateMatch(home, away, { mode: 'FRIENDLY', isPlayerHome: true });

    expect(result.homeStats.possession + result.awayStats.possession).toBe(100);
    expect(result.homePlayers.length).toBeGreaterThanOrEqual(11);
    expect(result.awayPlayers.length).toBeGreaterThanOrEqual(11);
    expect(result.events[result.events.length - 1].type).toBe('FULLTIME');

    const goalEvents = result.events.filter((e) => e.type === 'GOAL');
    expect(goalEvents.length).toBe(result.homeScore + result.awayScore);
    expect(result.mom.rating).toBeGreaterThanOrEqual(5);
  });

  it('runs a full 18-round season, settles QF/SF/Final Cup matches, and computes promotion/relegation', () => {
    const playerSim = buildTeamFromCy('LIV:18-19', 6, 'GEGENPRESS');
    let season = createSeason(1, 0, {
      name: '다이너스티 FC',
      clubId: 'LIV',
      ovr: 95,
      tactic: 'GEGENPRESS',
      formation: '4-3-3',
    });

    expect(findPlayerNextMatch(season)?.round).toBe(1);

    for (let r = 0; r < 18; r++) {
      const step = advanceSeasonRound(season, playerSim);
      season = step.nextSeason;
    }

    expect(season.completed).toBe(true);
    expect(season.round).toBe(18);
    expect(season.cup.championId).toBeDefined();

    const sorted = sortStandings(season.standings);
    expect(sorted.length).toBe(10);
    for (const s of sorted) {
      expect(s.played).toBe(18);
    }

    const settlement = settleCompletedSeason(season);
    expect(settlement.rank).toBeGreaterThanOrEqual(1);
    expect(settlement.rank).toBeLessThanOrEqual(10);
    expect(settlement.rewardBp).toBeGreaterThan(0);
    if (settlement.rank <= 2) {
      expect(settlement.promoted).toBe(true);
      expect(settlement.nextDivisionIdx).toBe(1);
    }
  });

  it('applies 1-click Live Manager Tactic Cards cleanly during broadcast and keeps scores consistent', () => {
    const home = buildTeamFromCy('KOR:2002', 5, 'GEGENPRESS');
    const away = buildTeamFromCy('AJX:18-19', 5, 'POSSESSION');
    const base = simulateMatch(home, away, { mode: 'LEAGUE', round: 5, isPlayerHome: true });

    const cursorAtMid = Math.max(2, Math.floor(base.events.length / 2));
    const expectedPrefixScoreH = base.events[cursorAtMid - 1].homeScore;
    const expectedPrefixScoreA = base.events[cursorAtMid - 1].awayScore;

    for (const card of LIVE_TACTIC_CARDS) {
      const updated = applyLiveTacticCard(base, cursorAtMid, card.id, home, away, {
        mode: 'LEAGUE',
        round: 5,
        isPlayerHome: true,
      });

      const tacticEv = updated.events.find((e) => e.type === 'TACTIC');
      expect(tacticEv).toBeDefined();
      expect(updated.events[cursorAtMid - 1].homeScore).toBe(expectedPrefixScoreH);
      expect(updated.events[cursorAtMid - 1].awayScore).toBe(expectedPrefixScoreA);
      expect(updated.events[updated.events.length - 1].type).toBe('FULLTIME');

      const goalEvents = updated.events.filter((e) => e.type === 'GOAL');
      expect(goalEvents.length).toBe(updated.homeScore + updated.awayScore);
    }
  });

  it('supports COUNTER_STRIKE and sequential 2x Live Manager Tactic Card stacking per match', () => {
    expect(LIVE_TACTIC_CARDS.length).toBe(5);
    expect(LIVE_TACTIC_CARDS.some((c) => c.id === 'COUNTER_STRIKE')).toBe(true);

    const home = buildTeamFromCy('KOR:2002', 5, 'COUNTER');
    const away = buildTeamFromCy('AJX:18-19', 5, 'POSSESSION');
    const base = simulateMatch(home, away, { mode: 'LEAGUE', round: 7, isPlayerHome: true });

    const firstCursor = Math.max(2, Math.floor(base.events.length * 0.35));
    const afterFirst = applyLiveTacticCard(base, firstCursor, 'COUNTER_STRIKE', home, away, {
      mode: 'LEAGUE',
      round: 7,
      isPlayerHome: true,
    });
    expect(afterFirst.events.filter((e) => e.type === 'TACTIC').length).toBe(1);

    const secondCursor = Math.min(afterFirst.events.length - 1, firstCursor + 3);
    const secondPrefixH = afterFirst.events[secondCursor - 1].homeScore;
    const secondPrefixA = afterFirst.events[secondCursor - 1].awayScore;

    const afterSecond = applyLiveTacticCard(
      afterFirst,
      secondCursor,
      'SKILL_OVERDRIVE',
      home,
      away,
      { mode: 'LEAGUE', round: 7, isPlayerHome: true },
      ['COUNTER_STRIKE']
    );

    expect(afterSecond.events.filter((e) => e.type === 'TACTIC').length).toBe(2);
    expect(afterSecond.events[secondCursor - 1].homeScore).toBe(secondPrefixH);
    expect(afterSecond.events[secondCursor - 1].awayScore).toBe(secondPrefixA);
    expect(afterSecond.events[afterSecond.events.length - 1].type).toBe('FULLTIME');
    expect(afterSecond.events.filter((e) => e.type === 'GOAL').length).toBe(
      afterSecond.homeScore + afterSecond.awayScore
    );
  });

  it('preserves baseMatch.id & halftime on live tactic continuation, uses proper Korean particles, and keeps immutable 18R leaders/recentMatches', () => {
    const home = buildTeamFromCy('KOR:2002', 5, 'GEGENPRESS');
    const away = buildTeamFromCy('AJX:18-19', 5, 'POSSESSION');
    const base = simulateMatch(home, away, { mode: 'LEAGUE', round: 3, isPlayerHome: true });

    const preHalfIdx = base.events.findIndex((e) => e.type === 'HALFTIME');
    const cursorBeforeHalf = preHalfIdx > 1 ? preHalfIdx : Math.max(2, Math.floor(base.events.length / 2));
    const cont = applyLiveTacticCard(base, cursorBeforeHalf, 'ALL_OUT_ATTACK', home, away, {
      mode: 'LEAGUE',
      round: 3,
      isPlayerHome: true,
    });
    expect(cont.id).toBe(base.id);
    if (preHalfIdx > 1) {
      expect(cont.events.some((e) => e.type === 'HALFTIME')).toBe(true);
    }

    // Korean subject particle sanity (no batchim-ending name followed by '가 정확한' / '가 끊어')
    for (const ev of cont.events) {
      if (ev.defenderName && ev.type === 'TACKLE') {
        const lastCh = ev.defenderName.trim().charCodeAt(ev.defenderName.trim().length - 1);
        const batchim = lastCh >= 0xac00 && lastCh <= 0xd7a3 && (lastCh - 0xac00) % 28 !== 0;
        if (batchim && (ev.text.includes('정확한 태클로') || ev.text.includes('끊어냅니다'))) {
          expect(ev.text).toContain(`${ev.defenderName}이`);
        }
      }
    }

    let season = createSeason(1, 0, {
      name: '리더 불변성',
      clubId: 'MUN',
      ovr: 86,
      tactic: 'POSSESSION',
      formation: '4-3-3',
    });
    for (let r = 0; r < 18; r++) {
      const beforeSnapshot = Object.fromEntries(
        Object.entries(season.playerLeaders).map(([k, v]) => [k, { ...v }])
      );
      const { nextSeason } = advanceSeasonRound(season, home);
      // Verify input season.playerLeaders objects were never mutated in place
      for (const [k, snap] of Object.entries(beforeSnapshot)) {
        expect(season.playerLeaders[k].gp).toBe(snap.gp);
        expect(season.playerLeaders[k].goals).toBe(snap.goals);
      }
      season = nextSeason;
    }
    expect(season.recentMatches.length).toBe(18);
  });
});
