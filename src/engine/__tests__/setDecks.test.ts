import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, CATALOG, CLUB_YEARS, CLUB_YEAR_BY_KEY } from '../../data/catalog';
import { FORMATIONS } from '../../data/leaguesMeta';
import { OwnedCard } from '../../types/game';
import {
  ENH_OVR_BONUS,
  getEffectiveOvr,
  getEffectiveSkillLevel,
  getEffectiveStats,
  getEnhPositionBonus,
  getPositionPenalty,
} from '../cards';
import { simulateMatch } from '../matchEngine';
import {
  autoBuildSquad,
  evaluateSetDecks,
  formatMatchModsTags,
  isOneClubLoyalist,
  resolveStarters,
} from '../setDecks';

function makeOwned(templateId: string, enh = 1, uidSuffix = ''): OwnedCard {
  return {
    uid: `u_${templateId}${uidSuffix}`,
    templateId,
    enh,
    locked: false,
    acquiredAt: 1,
    failBonus: 0,
    career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 },
  };
}

describe('Cards & Set-Deck Engine (프야매 × FC Online)', () => {
  it('computes enhancement OVR bonus, position penalty, and +8 skill awakening correctly', () => {
    const tpl = Object.values(CARD_BY_ID)[0];
    expect(ENH_OVR_BONUS[5]).toBe(7); // +5 은카
    expect(ENH_OVR_BONUS[8]).toBe(16); // +8 금카
    expect(getEffectiveOvr({ templateId: tpl.id, enh: 5 }, tpl.pos, 4)).toBe(tpl.ovr + 7 + 4);
    expect(getPositionPenalty(tpl, tpl.pos)).toBe(0);
    expect(getEffectiveSkillLevel({ enh: 7 }, tpl)).toBe(tpl.skillLv);
    expect(getEffectiveSkillLevel({ enh: 8 }, tpl)).toBe(tpl.skillLv + 1);

    const st = getEffectiveStats({ templateId: tpl.id, enh: 8 }, 2, tpl.pos);
    const posExtra = getEnhPositionBonus(tpl.pos, 8);
    expect(st.pac).toBe(Math.min(140, tpl.stats.pac + 16 + 2 + (posExtra.pac || 0)));
  });

  it('activates full Club-Year set-deck (with dual-counted award cards) and prevents duplicate players', () => {
    const cy = CLUB_YEAR_BY_KEY['MUN:07-08'];
    expect(cy).toBeDefined();

    // Include all MUN:07-08 cards (both SEASON and BALLON/UCL_HERO award variants)
    const cards = cy.cardIds.map((id, i) => makeOwned(id, 5, `_${i}`));
    const built = autoBuildSquad(cards, '4-3-3', 'CLUB_YEAR', 'MUN:07-08');
    const resolved = resolveStarters(built.starters, cards, '4-3-3');

    expect(resolved.length).toBe(11);
    // No duplicate playerId allowed in starting XI even if SEASON + BALLON exist
    const distinctPids = new Set(resolved.map((r) => r.template.playerId));
    expect(distinctPids.size).toBe(11);

    const report = evaluateSetDecks(resolved);
    expect(report.clubYearSummary?.count).toBe(11);
    expect(report.effects.some((e) => e.category === 'ENHANCE' && e.active)).toBe(true);
    expect(report.totalAllBonus).toBeGreaterThanOrEqual(8);
  });

  it('grants underdog compensation on 11-player Club-Year set-deck', () => {
    const leicester = CLUB_YEAR_BY_KEY['LEI:15-16'];
    expect(leicester).toBeDefined();
    expect(leicester.underdogBonus).toBeGreaterThan(0);

    const cards = leicester.cardIds.map((id, i) => makeOwned(id, 1, `_${i}`));
    const built = autoBuildSquad(cards, '4-3-3', 'CLUB_YEAR', 'LEI:15-16');
    const resolved = resolveStarters(built.starters, cards, '4-3-3');
    const report = evaluateSetDecks(resolved);

    expect(report.clubYearSummary?.count).toBe(11);
    expect(report.clubYearSummary?.underdogBonus).toBe(leicester.underdogBonus);
    expect(report.totalAllBonus).toBeGreaterThanOrEqual(8 + leicester.underdogBonus);
  });

  it('prevents champion/nation double-dipping while keeping underdog pure-season builds competitive', () => {
    const leicester = CLUB_YEAR_BY_KEY['LEI:15-16'];
    expect(leicester.underdogBonus).toBeGreaterThanOrEqual(5);
    const leiSeasonOnly = leicester.cardIds
      .filter((id) => CARD_BY_ID[id]?.cardClass === 'SEASON')
      .map((id, i) => makeOwned(id, 1, `_ls_${i}`));
    const leiBuilt = autoBuildSquad(leiSeasonOnly, '4-3-3', 'UNDERDOG_PURE');
    const leiResolved = resolveStarters(leiBuilt.starters, leiSeasonOnly, '4-3-3');
    const leiReport = evaluateSetDecks(leiResolved);

    expect(leiReport.activeEffects.some((e) => e.id === 'phil:UNDERDOG_REBELS' || e.id === 'phil:PURE_SEASON')).toBe(true);
    expect(leiReport.matchMods.giantKillerBonus).toBeGreaterThanOrEqual(3.5);

    const rma = CLUB_YEAR_BY_KEY['RMA:17-18'];
    const rmaCards = rma.cardIds.map((id, i) => makeOwned(id, 1, `_rm_${i}`));
    const rmaBuilt = autoBuildSquad(rmaCards, '4-3-3', 'CLUB_YEAR', 'RMA:17-18');
    const rmaReport = evaluateSetDecks(resolveStarters(rmaBuilt.starters, rmaCards, '4-3-3'));
    const leiPower = leicester.avgBaseOvr + leiReport.totalAllBonus;
    const rmaPower = rma.avgBaseOvr + rmaReport.totalAllBonus;
    expect(Math.abs(rmaPower - leiPower)).toBeLessThanOrEqual(4.5);

    // ESP:2010 must not stack NATION/SINGLE_YEAR/ERA on top of NATIONAL CLUB_YEAR
    const esp = CLUB_YEAR_BY_KEY['ESP:2010'];
    const espCards = esp.cardIds.map((id, i) => makeOwned(id, 1, `_es_${i}`));
    const espBuilt = autoBuildSquad(espCards, '4-3-3', 'CLUB_YEAR', 'ESP:2010');
    const espReport = evaluateSetDecks(resolveStarters(espBuilt.starters, espCards, '4-3-3'));
    expect(espReport.activeEffects.some((e) => e.role === 'SUB')).toBe(false);
    expect(espReport.activeEffects.some((e) => e.category === 'NATION')).toBe(false);
    const leagueEf = espReport.activeEffects.find((e) => e.category === 'LEAGUE');
    if (leagueEf) expect(leagueEf.allBonus).toBeLessThanOrEqual(2);
  });

  it('activates single-year all-star, multi-league hybrid, and multinational UN decks together', () => {
    // 2010 multi-league, multi-nation 11-player squad
    const ids2010 = [
      'CHE_0910_CEH_S', // GK Cech (EPL, 체코)
      'INT_0910_MAI_S', // RB Maicon (SERIE, 브라질)
      'INT_0910_LUC_S', // CB Lucio (SERIE, 브라질)
      'CHE_0910_TER_S', // CB Terry (EPL, 잉글랜드)
      'GER_2010_LAH_S', // LB Lahm (NATIONAL, 독일)
      'ESP_2010_XAV_S', // CM Xavi (NATIONAL, 스페인)
      'NED_2010_SNE_S', // CAM Sneijder (NATIONAL, 네덜란드)
      'GER_2010_OZI_S', // CAM Ozil (NATIONAL, 독일 -> German)
      'FCB_0910_MES_S', // try fallback to lookup via CATALOG
    ];
    void ids2010;
    const picks2010: OwnedCard[] = [];
    const usedPids = new Set<string>();
    const usedNations = new Set<string>();
    const pool2010 = CATALOG.filter((c) => c.year === 2010 && c.cardClass === 'SEASON');

    // Greedily fill 4-3-3 from year=2010 preferring new nations and <=3 per club
    const clubCounts = new Map<string, number>();
    const slots = FORMATIONS['4-3-3'].slots;
    for (const sl of slots) {
      const cand =
        pool2010.find(
          (c) =>
            !usedPids.has(c.playerId) &&
            (sl.pos === 'GK') === (c.pos === 'GK') &&
            !usedNations.has(c.nation) &&
            (clubCounts.get(c.clubId) || 0) < 3
        ) ||
        pool2010.find(
          (c) => !usedPids.has(c.playerId) && (sl.pos === 'GK') === (c.pos === 'GK') && (clubCounts.get(c.clubId) || 0) < 4
        )!;
      usedPids.add(cand.playerId);
      usedNations.add(cand.nation);
      clubCounts.set(cand.clubId, (clubCounts.get(cand.clubId) || 0) + 1);
      picks2010.push(makeOwned(cand.id, 1, `_y10_${sl.slotId}`));
    }

    const built = autoBuildSquad(picks2010, '4-3-3', 'SINGLE_YEAR');
    const resolved = resolveStarters(built.starters, picks2010, '4-3-3');
    const report = evaluateSetDecks(resolved);

    expect(report.activeEffects.some((e) => e.category === 'SINGLE_YEAR' && e.role === 'PRIMARY')).toBe(true);
    expect(report.activeEffects.some((e) => e.id === 'nat:UN_MULTI' && e.role === 'SUB')).toBe(true);
    expect(report.activeEffects.some((e) => e.category === 'HYBRID')).toBe(true);
    expect(report.matchMods.lateClutchBonus).toBeGreaterThanOrEqual(2);
    expect(report.matchMods.tacticEdgeBonus).toBeGreaterThan(0);
    expect(report.matchMods.tacticResistPct).toBeGreaterThanOrEqual(0.5);
  });

  it('activates creative skill-style and story theme chemistries and applies matchMods in simulateMatch', () => {
    const fcb = CLUB_YEAR_BY_KEY['FCB:14-15'].cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
    const rma = CLUB_YEAR_BY_KEY['RMA:17-18'].cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
    const totti10 = CATALOG.find((c) => c.playerId === 'totti' && c.jerseyNo === 10 && c.cardClass === 'SEASON')!;
    const modric10 = rma.find((c) => c.playerId === 'modric' && c.jerseyNo === 10 && c.cardClass === 'SEASON')!;
    const messi10 = fcb.find((c) => c.playerId === 'messi' && c.jerseyNo === 10 && c.cardClass === 'SEASON')!;

    const curated = [
      fcb.find((c) => c.pos === 'GK' && c.cardClass === 'SEASON')!,
      rma.find((c) => c.playerId === 'sergioramos' && c.cardClass === 'SEASON')!,
      fcb.find((c) => c.playerId === 'pique' && c.cardClass === 'SEASON')!,
      fcb.find((c) => c.playerId === 'danialves' && c.cardClass === 'SEASON')!,
      rma.find((c) => c.playerId === 'marcelo' && c.cardClass === 'SEASON')!,
      fcb.find((c) => c.playerId === 'busquets' && c.cardClass === 'SEASON')!,
      modric10,
      rma.find((c) => c.playerId === 'kroos' && c.cardClass === 'SEASON')!,
      totti10,
      fcb.find((c) => c.playerId === 'neymar' && c.cardClass === 'SEASON')!,
      messi10,
    ];

    const chosen: OwnedCard[] = curated.map((tpl, i) => makeOwned(tpl.id, 3, `_cr_${i}`));

    const built = autoBuildSquad(chosen, '4-3-3', 'CREATIVE_MIX');
    const resolved = resolveStarters(built.starters, chosen, '4-3-3');
    const report = evaluateSetDecks(resolved);

    expect(report.activeEffects.some((e) => e.id === 'theme:NO10')).toBe(true);
    expect(report.activeEffects.some((e) => e.id === 'theme:RIVAL_FCB_RMA')).toBe(true);
    expect(report.activeEffects.some((e) => e.id === 'style:TIKITAKA')).toBe(true);
    expect(report.buildTags.length).toBeGreaterThan(0);
    expect(formatMatchModsTags(report.matchMods).length).toBeGreaterThan(0);

    const simResult = simulateMatch(
      {
        name: '크리에이티브 FC',
        clubId: 'FCB',
        tactic: 'POSSESSION',
        formation: '4-3-3',
        setDeckBonus: report.totalAllBonus,
        matchMods: report.matchMods,
        buildTag: report.buildTags.join(' · '),
        starters: resolved.map((m) => ({
          uid: m.card.uid,
          templateId: m.template.id,
          enh: m.card.enh,
          slotPos: m.slotPos,
          group: m.template.posGroup,
        })),
        bench: [],
      },
      {
        name: '상대 팀',
        clubId: 'MUN',
        tactic: 'COUNTER',
        formation: '4-3-3',
        setDeckBonus: 4,
        starters: resolved.map((m) => ({
          templateId: m.template.id,
          enh: m.card.enh,
          slotPos: m.slotPos,
          group: m.template.posGroup,
        })),
        bench: [],
      },
      { mode: 'FRIENDLY', isPlayerHome: true }
    );
    expect(simResult.events[simResult.events.length - 1].type).toBe('FULLTIME');
  });

  it('keeps players in natural positional groups during CLUB_YEAR auto-build (never puts wingers at CB)', () => {
    const cy = CLUB_YEAR_BY_KEY['MUN:07-08'];
    expect(cy).toBeDefined();
    const cyTpls = cy.cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
    const cards: OwnedCard[] = [];
    const usedPids = new Set<string>();
    for (const t of cyTpls) {
      if (usedPids.has(t.playerId)) continue;
      usedPids.add(t.playerId);
      cards.push(makeOwned(t.id, t.cardClass === 'SEASON' ? 2 : 1, '_nat'));
    }
    const fodder = CATALOG.filter((t) => t.clubId !== 'MUN' && t.ovr >= 79 && t.ovr <= 84 && t.cardClass === 'SEASON').slice(0, 6);
    fodder.forEach((f, i) => cards.push(makeOwned(f.id, 1, `_fod_${i}`)));

    const built = autoBuildSquad(cards, '4-3-3', 'CLUB_YEAR', 'MUN:07-08');
    const resolved = resolveStarters(built.starters, cards, '4-3-3');

    const gk = resolved.find((r) => r.slotPos === 'GK');
    expect(gk?.template.posGroup).toBe('GK');

    for (const slot of resolved) {
      if (slot.slotPos === 'CB' || slot.slotPos === 'LB' || slot.slotPos === 'RB') {
        expect(slot.template.posGroup).toBe('DEF');
      }
      if (slot.slotPos === 'LW' || slot.slotPos === 'RW' || slot.slotPos === 'ST') {
        expect(slot.template.posGroup).toBe('ATK');
      }
      if (slot.template.posGroup === 'MID' && (slot.slotPos === 'LW' || slot.slotPos === 'ST')) {
        throw new Error(`Unexpected MID ${slot.template.name} in ${slot.slotPos}`);
      }
    }

    const ronaldo = resolved.find((r) => r.template.playerId === 'ronaldo' || r.template.name.includes('호날두'));
    if (ronaldo) {
      expect(['LW', 'RW', 'ST']).toContain(ronaldo.slotPos);
    }
  });

  it('activates 90s classic era deck and multi-era Single-Club All-Time (구단 올덱) with CLUB_ALL auto-build', () => {
    const milan91 = CLUB_YEAR_BY_KEY['ACM:91-92'];
    expect(milan91).toBeDefined();
    const milanCards = milan91.cardIds.map((id, i) => makeOwned(id, 1, `_m91_${i}`));
    const built91 = autoBuildSquad(milanCards, '4-3-3', 'CLUB_YEAR', 'ACM:91-92');
    const report91 = evaluateSetDecks(resolveStarters(built91.starters, milanCards, '4-3-3'));
    expect(report91.activeEffects.some((e) => e.id === 'cy:ACM:91-92')).toBe(true);

    // Mixed 1990s multi-club 11-player XI activates 90-99 클래식 레전드
    const era90Picks = [
      CLUB_YEAR_BY_KEY['MUN:93-94'].cardIds[0], // Schmeichel GK (MUN)
      CLUB_YEAR_BY_KEY['ARS:97-98'].cardIds[3], // Tony Adams CB (ARS)
      CLUB_YEAR_BY_KEY['JUV:95-96'].cardIds[3], // Ferrara CB (JUV)
      CLUB_YEAR_BY_KEY['RMA:97-98'].cardIds[2], // Roberto Carlos LB (RMA)
      CLUB_YEAR_BY_KEY['BAY:98-99'].cardIds[1], // Babbel RB (BAY)
      CLUB_YEAR_BY_KEY['AJX:94-95'].cardIds[5], // Davids CM (AJX)
      CLUB_YEAR_BY_KEY['FCB:93-94'].cardIds[5], // Guardiola CDM (FCB)
      CLUB_YEAR_BY_KEY['ACM:93-94'].cardIds[8], // Boban CM (ACM)
      CLUB_YEAR_BY_KEY['PSG:94-95'].cardIds[10], // Ginola LW (PSG)
      CLUB_YEAR_BY_KEY['NAP:90-91'].cardIds[10], // Careca ST (NAP)
      CLUB_YEAR_BY_KEY['LIV:95-96'].cardIds[10], // Fowler ST (LIV)
    ].map((id, i) => makeOwned(id, 1, `_era90_${i}`));
    const builtEra90 = autoBuildSquad(era90Picks, '4-3-3', 'SINGLE_YEAR');
    const era90Resolved = resolveStarters(builtEra90.starters, era90Picks, '4-3-3');
    const era90Report = evaluateSetDecks(era90Resolved);
    expect(era90Report.activeEffects.some((e) => e.id === 'era:90-99')).toBe(true);

    // Multi-era Man Utd All-Time Deck (맨유 올덱: 93-94 + 07-08 + 16-17 + 22-23)
    const pickCard = (cyKey: string, pid: string) => {
      const ids = CLUB_YEAR_BY_KEY[cyKey].cardIds;
      const found = ids.find((id) => CARD_BY_ID[id]?.playerId === pid)!;
      return makeOwned(found, 3, `_all_${cyKey}`);
    };
    const munAllPool: OwnedCard[] = [
      pickCard('MUN:93-94', 'schmeichel'),
      pickCard('MUN:93-94', 'irwin'),
      pickCard('MUN:93-94', 'cantona'),
      pickCard('MUN:07-08', 'vidic'),
      pickCard('MUN:07-08', 'ferdinand'),
      pickCard('MUN:07-08', 'ronaldo'),
      pickCard('MUN:02-03', 'vannistelrooy'),
      pickCard('MUN:16-17', 'pogba'),
      pickCard('MUN:16-17', 'antoniovalencia'),
      pickCard('MUN:22-23', 'casemiro'),
      pickCard('MUN:22-23', 'brunofernandes'),
      // Add extra decoy high-OVR non-MUN cards to prove CLUB_ALL prefers MUN
      makeOwned(CLUB_YEAR_BY_KEY['RMA:17-18'].cardIds[0], 5, '_dec1'),
      makeOwned(CLUB_YEAR_BY_KEY['FCB:14-15'].cardIds[10], 5, '_dec2'),
    ];
    const munAllBuilt = autoBuildSquad(munAllPool, '4-3-3', 'CLUB_ALL');
    const munAllResolved = resolveStarters(munAllBuilt.starters, munAllPool, '4-3-3');
    expect(munAllResolved.length).toBe(11);
    expect(munAllResolved.every((m) => m.template.clubId === 'MUN')).toBe(true);
    const munAllReport = evaluateSetDecks(munAllResolved);
    const clubEffect = munAllReport.activeEffects.find((e) => e.id === 'club:MUN');
    expect(clubEffect).toBeDefined();
    expect(clubEffect!.allBonus).toBe(9);
    expect(munAllReport.matchMods.lateClutchBonus).toBeGreaterThanOrEqual(2);
  });

  it('activates full +9 ALL Decade All-Time decks for all 4 decades (90s, 00s, 10s, 20s) via DECADE_ALL auto-build', () => {
    const cases: {
      decadeId: '90-99' | '00-09' | '10-19' | '20-29';
      minY: number;
      maxY: number;
      ids: string[];
    }[] = [
      {
        decadeId: '90-99',
        minY: 1990,
        maxY: 1999,
        ids: [
          'VAR_DA90_SCH',
          'VAR_DA90_MAL',
          'ICON_STAM',
          'ICON_SAMMER',
          'VAR_DA90_JOR',
          'ICON_KEANE',
          'VAR_DA90_MAT',
          'VAR_DA90_ZID',
          'ICON_STOICHKOV',
          'ICON_ROMARIO',
          'ICON_WEAH',
        ],
      },
      {
        decadeId: '00-09',
        minY: 2000,
        maxY: 2009,
        ids: [
          'VAR_DA00_CEH',
          'VAR_DA00_ACL',
          'ICON_TERRY',
          'ICON_PUYOL',
          'VAR_DA00_MAI',
          'ICON_VIEIRA',
          'ICON_GERRARD',
          'VAR_DA00_NED',
          'ICON_DINHO',
          'ICON_HENRY',
          'VAR_DA00_FOR',
        ],
      },
      {
        decadeId: '10-19',
        minY: 2010,
        maxY: 2019,
        ids: [
          'ICON_NEUER',
          'ICON_MARCELO',
          'ICON_RAMOS',
          'VAR_DA10_GOD',
          'ICON_LAHM',
          'ICON_BUSQUETS',
          'ICON_MODRIC',
          'ICON_KROOS',
          'ICON_CR7',
          'ICON_MESSI',
          'ICON_SUAREZ',
        ],
      },
      {
        decadeId: '20-29',
        minY: 2020,
        maxY: 2026,
        ids: [
          'ICON_COURTOIS',
          'VAR_DA20_THE',
          'ICON_VANDIJK',
          'VAR_DA20_BAS',
          'ICON_CARVAJAL',
          'ICON_RODRI',
          'ICON_DEBRUYNE',
          'VAR_DA20_PED',
          'ICON_SALAH',
          'ICON_BENZEMA',
          'ICON_HAALAND',
        ],
      },
    ];

    for (const tc of cases) {
      const pool: OwnedCard[] = [
        ...tc.ids.map((id, i) => makeOwned(id, 3, `_dec_${tc.decadeId}_${i}`)),
        // Decoy high-OVR card outside decade to ensure DECADE_ALL filters cleanly
        makeOwned('ICON_PELE', 5, `_decoy_${tc.decadeId}`),
      ];
      const built = autoBuildSquad(pool, '4-3-3', 'DECADE_ALL', tc.decadeId);
      const resolved = resolveStarters(built.starters, pool, '4-3-3');
      expect(resolved.length).toBe(11);
      expect(
        resolved.every((m) => m.template.year >= tc.minY && m.template.year <= tc.maxY)
      ).toBe(true);
      const distinctYears = new Set(resolved.map((m) => m.template.year));
      expect(distinctYears.size).toBeGreaterThanOrEqual(3);

      const report = evaluateSetDecks(resolved);
      const eraEffect = report.activeEffects.find((e) => e.id === `era:${tc.decadeId}`);
      expect(eraEffect).toBeDefined();
      expect(eraEffect!.allBonus).toBe(9);
    }
  });

  it('activates CLUB_DYNASTY (+9 ALL) across 2~3 consecutive club seasons without stacking same-club SUB', () => {
    const pickFromSeasons = (seasons: string[]) => {
      const picked: OwnedCard[] = [];
      const seenPid = new Set<string>();
      const form = FORMATIONS['4-3-3'];
      const usedIdx = new Set<number>();

      // Ensure at least 3 players per season across 06-07, 07-08, 08-09 in valid positions
      for (const s of seasons) {
        const cy = CLUB_YEAR_BY_KEY[`MUN:${s}`];
        expect(cy).toBeDefined();
        let added = 0;
        for (const id of cy.cardIds) {
          const tpl = CARD_BY_ID[id];
          if (!tpl || seenPid.has(tpl.playerId)) continue;
          const slotIdx = form.slots.findIndex(
            (sl, idx) => !usedIdx.has(idx) && sl.pos === tpl.pos
          );
          if (slotIdx === -1) continue;
          seenPid.add(tpl.playerId);
          usedIdx.add(slotIdx);
          picked.push(makeOwned(tpl.id, 3, `_dyn_${s}_${picked.length}`));
          added++;
          if (added >= 4 || picked.length >= 11) break;
        }
      }
      // Fill remaining slots from 07-08 / 08-09
      for (const s of seasons) {
        if (picked.length >= 11) break;
        const cy = CLUB_YEAR_BY_KEY[`MUN:${s}`];
        for (const id of cy.cardIds) {
          if (picked.length >= 11) break;
          const tpl = CARD_BY_ID[id];
          if (!tpl || seenPid.has(tpl.playerId)) continue;
          const slotIdx = form.slots.findIndex(
            (sl, idx) => !usedIdx.has(idx) && sl.group === tpl.posGroup
          );
          if (slotIdx === -1) continue;
          seenPid.add(tpl.playerId);
          usedIdx.add(slotIdx);
          picked.push(makeOwned(tpl.id, 3, `_dyn_fill_${picked.length}`));
        }
      }
      return picked;
    };

    const pool = pickFromSeasons(['06-07', '07-08', '08-09']);
    expect(pool.length).toBe(11);

    const built = autoBuildSquad(pool, '4-3-3', 'DYNASTY_BRIDGE', 'MUN');
    const resolved = resolveStarters(built.starters, pool, '4-3-3');
    expect(resolved.length).toBe(11);

    const report = evaluateSetDecks(resolved);
    const dynasty = report.activeEffects.find((e) => e.category === 'CLUB_DYNASTY');
    expect(dynasty).toBeDefined();
    expect(dynasty!.role).toBe('PRIMARY');
    expect(dynasty!.allBonus).toBe(9);

    const sameClubSub = report.activeEffects.find(
      (e) =>
        e.role === 'SUB' &&
        (e.category === 'CLUB_ALL' || e.category === 'CLUB_YEAR') &&
        e.id.includes('MUN')
    );
    expect(sameClubSub).toBeUndefined();
  });

  it('activates theme:DARK_AGE_UPRISING across 2+ underdog club-years and theme:ONE_CLUB_LOYALTY across multi-season loyalists', () => {
    const weakCys = CLUB_YEARS.filter((cy) => cy.underdogBonus >= 5).slice(0, 4);
    expect(weakCys.length).toBeGreaterThanOrEqual(2);

    const form = FORMATIONS['4-3-3'];
    const darkPool: OwnedCard[] = [];
    const darkPids = new Set<string>();
    const darkSlots = new Set<number>();

    for (const cy of weakCys) {
      let countForCy = 0;
      for (const id of cy.cardIds) {
        const tpl = CARD_BY_ID[id];
        if (!tpl || darkPids.has(tpl.playerId)) continue;
        const slotIdx = form.slots.findIndex(
          (sl, idx) => !darkSlots.has(idx) && sl.group === tpl.posGroup
        );
        if (slotIdx === -1) continue;
        darkPids.add(tpl.playerId);
        darkSlots.add(slotIdx);
        darkPool.push(makeOwned(tpl.id, 3, `_dark_${cy.key}_${darkPool.length}`));
        countForCy++;
        if (countForCy >= 3 || darkPool.length >= 11) break;
      }
      if (darkPool.length >= 11) break;
    }

    const darkBuilt = autoBuildSquad(darkPool, '4-3-3', 'BEST_OVR');
    const darkResolved = resolveStarters(darkBuilt.starters, darkPool, '4-3-3');
    const darkReport = evaluateSetDecks(darkResolved);
    const uprising = darkReport.activeEffects.find((e) => e.id === 'theme:DARK_AGE_UPRISING');
    expect(uprising).toBeDefined();
    expect(uprising!.allBonus).toBe(2);
    expect(darkReport.matchMods.giantKillerBonus).toBeGreaterThanOrEqual(4.5);

    // Build ONE_CLUB_LOYALTY lineup across 2+ seasons of MUN loyalists + filler
    const munLoyalCards = CATALOG.filter(
      (c) => c.clubId === 'MUN' && isOneClubLoyalist(c.playerId, 'MUN')
    );
    const loyalPicked: OwnedCard[] = [];
    const loyalPids = new Set<string>();
    const loyalSeasons = new Set<string>();
    const loyalSlots = new Set<number>();

    for (const tpl of munLoyalCards) {
      if (loyalPids.has(tpl.playerId)) continue;
      if (loyalPicked.length >= 2 && loyalSeasons.has(tpl.season) && loyalSeasons.size < 2) continue;
      const slotIdx = form.slots.findIndex(
        (sl, idx) => !loyalSlots.has(idx) && sl.group === tpl.posGroup && tpl.pos !== 'GK'
      );
      if (slotIdx === -1) continue;
      loyalPids.add(tpl.playerId);
      loyalSeasons.add(tpl.season);
      loyalSlots.add(slotIdx);
      loyalPicked.push(makeOwned(tpl.id, 3, `_loyal_${loyalPicked.length}`));
      if (loyalPicked.length >= 5 && loyalSeasons.size >= 2) break;
    }
    expect(loyalPicked.length).toBeGreaterThanOrEqual(4);
    expect(loyalSeasons.size).toBeGreaterThanOrEqual(2);

    // Complete 11-man lineup with non-conflicting slots
    for (let idx = 0; idx < form.slots.length; idx++) {
      if (loyalSlots.has(idx)) continue;
      const sl = form.slots[idx];
      const filler = CATALOG.find(
        (c) => !loyalPids.has(c.playerId) && c.pos === sl.pos && c.clubId !== 'MUN'
      );
      if (filler) {
        loyalPids.add(filler.playerId);
        loyalSlots.add(idx);
        loyalPicked.push(makeOwned(filler.id, 3, `_loyal_fill_${idx}`));
      }
    }

    const loyalBuilt = autoBuildSquad(loyalPicked, '4-3-3', 'BEST_OVR');
    const loyalResolved = resolveStarters(loyalBuilt.starters, loyalPicked, '4-3-3');
    const loyalReport = evaluateSetDecks(loyalResolved);
    const loyalty = loyalReport.activeEffects.find((e) => e.id === 'theme:ONE_CLUB_LOYALTY');
    expect(loyalty).toBeDefined();
    expect(loyalty!.allBonus).toBe(1);
    expect(loyalReport.matchMods.lateClutchBonus).toBeGreaterThanOrEqual(2.5);
  });

  it('triggers expanded Wave-2 LEGEND_DUOS (PAR_99_WALL, BLB_SAS, ACM_DUTCH3)', () => {
    const parCy = CLUB_YEAR_BY_KEY['PAR:98-99'];
    const parCards = parCy.cardIds.map((id, i) => makeOwned(id, 3, `_par_${i}`));
    const parBuilt = autoBuildSquad(parCards, '4-3-3', 'CLUB_YEAR', 'PAR:98-99');
    const parReport = evaluateSetDecks(resolveStarters(parBuilt.starters, parCards, '4-3-3'));
    expect(parReport.activeEffects.some((e) => e.id === 'duo:PAR_99_WALL')).toBe(true);

    const blbCy = CLUB_YEAR_BY_KEY['BLB:94-95'];
    const blbCards = blbCy.cardIds.map((id, i) => makeOwned(id, 3, `_blb_${i}`));
    const blbBuilt = autoBuildSquad(blbCards, '4-3-3', 'CLUB_YEAR', 'BLB:94-95');
    const blbReport = evaluateSetDecks(resolveStarters(blbBuilt.starters, blbCards, '4-3-3'));
    expect(blbReport.activeEffects.some((e) => e.id === 'duo:BLB_SAS')).toBe(true);

    const dutchPids = ['vanbasten', 'gullit', 'rijkaard'];
    const form = FORMATIONS['4-3-3'];
    const dutchPool: OwnedCard[] = [];
    const usedSlots = new Set<number>();
    const usedPids = new Set<string>();

    for (const pid of dutchPids) {
      const tpl =
        CATALOG.find((c) => c.playerId === pid && c.cardClass === 'ICON') ||
        CATALOG.find((c) => c.playerId === pid)!;
      const slotIdx = form.slots.findIndex(
        (sl, idx) => !usedSlots.has(idx) && sl.group === tpl.posGroup
      );
      expect(slotIdx).toBeGreaterThanOrEqual(0);
      usedSlots.add(slotIdx);
      usedPids.add(tpl.playerId);
      dutchPool.push(makeOwned(tpl.id, 5, `_nl_${pid}`));
    }

    for (let idx = 0; idx < form.slots.length; idx++) {
      if (usedSlots.has(idx)) continue;
      const sl = form.slots[idx];
      const filler = CATALOG.find((c) => !usedPids.has(c.playerId) && c.pos === sl.pos);
      if (filler) {
        usedSlots.add(idx);
        usedPids.add(filler.playerId);
        dutchPool.push(makeOwned(filler.id, 3, `_nl_fill_${idx}`));
      }
    }

    const dutchBuilt = autoBuildSquad(dutchPool, '4-3-3', 'BEST_OVR');
    const dutchReport = evaluateSetDecks(resolveStarters(dutchBuilt.starters, dutchPool, '4-3-3'));
    expect(dutchReport.activeEffects.some((e) => e.id === 'duo:ACM_DUTCH3')).toBe(true);
  });
});
