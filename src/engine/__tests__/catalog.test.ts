import { describe, expect, it } from 'vitest';
import {
  CARD_BY_ID,
  CATALOG,
  CLUB_YEARS,
  CLUB_YEAR_BY_KEY,
  CORE_20_CLUB_IDS,
  VARIANT_CARDS,
  getSeasonEra,
  parseSeasonStartYear,
} from '../../data/catalog';
import { CARD_CLASS_META, CLUBS, LEAGUE_ORDER, LEGEND_DUOS } from '../../data/leaguesMeta';
import { SKILLS } from '../../data/skills';

describe('Multi-League Curated Card Database', () => {
  it('covers all 7 target leagues (excluding K League archive) with 825 club/national-year squads from 1990s to 2025', () => {
    const representedLeagues = new Set<string>(CLUB_YEARS.map((cy) => cy.leagueId));
    for (const lid of LEAGUE_ORDER) {
      expect(representedLeagues.has(lid)).toBe(true);
    }
    expect(representedLeagues.has('KLEAGUE')).toBe(false);
    expect(LEAGUE_ORDER.length).toBe(7);
    expect(CLUB_YEARS.length).toBe(825);
    expect(LEGEND_DUOS.length).toBe(80);
    expect(new Set(LEGEND_DUOS.map((d) => d.id)).size).toBe(80);

    const new2000sKeys = [
      'CHE:11-12',
      'MCI:17-18',
      'TOT:16-17',
      'LIV:19-20',
      'RMA:01-02',
      'FCB:05-06',
      'SEV:15-16',
      'ACM:04-05',
      'INT:23-24',
      'BAY:20-21',
      'WOB:08-09',
      'LIL:20-21',
      'ARS:23-24',
      'CHE:16-17',
      'MUN:12-13',
      'NEW:22-23',
      'RMA:23-24',
      'FCB:24-25',
      'VIL:20-21',
      'BVB:12-13',
      'SGE:21-22',
      'RBL:19-20',
      'ACM:21-22',
      'ATA:23-24',
      'JUV:17-18',
      'MAR:09-10',
      'PSG:15-16',
      'ITA:2006',
      'GER:2014',
      'POR_NT:2016',
      'KOR:2022',
      'PSV:04-05',
      'BOC:2007',
      'HIL:23-24',
      'MCI:11-12',
      'CHE:09-10',
      'LIV:24-25',
      'MUN:08-09',
      'CHE:20-21',
      'FCB:10-11',
      'RMA:13-14',
      'RMA:17-18',
      'ATM:20-21',
      'BAY:13-14',
      'BAY:24-25',
      'ACM:02-03',
      'JUV:16-17',
      'INT:20-21',
      'PSG:22-23',
      'LYO:07-08',
      'BEN:22-23',
      'POR:10-11',
      'ESP:2024',
      'ESP:2008',
      'ENG:2006',
      'ENG:2024',
      'NED:2010',
      'NED:2014',
      'FRA:2000',
      'FRA:2022',
      'BRA:2006',
      'ARG:2021',
      'ITA:2021',
      'BEL:2018',
      'CRO:2018',
      'URU:2010',
      'COL:2014',
      'JPN:2022',
      'TOT:18-19',
      'LIV:13-14',
      'ARS:07-08',
      'ATM:15-16',
      'VIL:05-06',
      'LEV:01-02',
      'BVB:18-19',
      'ROM:17-18',
      'ATA:19-20',
      'MAR_NT:2022',
      'POR_NT:2004',
      'GER:2010',
      'AVL:23-24',
      'CHE:14-15',
      'DEP:03-04',
      'ATH:23-24',
      'SVW:03-04',
      'S04:10-11',
      'LAZ:19-20',
      'FIO:07-08',
      'BOR:08-09',
      'MON:03-04',
      'CEL:02-03',
      'SCP:23-24',
      'CHI_NT:2015',
      'DEN:2021',
      'SUI:2021',
      'NGA:2013',
      'ARS:01-02',
      'MCI:20-21',
      'RMA:99-00',
      'FCB:12-13',
      'BAY:15-16',
      'BVB:23-24',
      'LAZ:99-00',
      'JUV:11-12',
      'PSG:12-13',
      'BRA:2019',
      'ENG:2021',
      'AJX:02-03',
      'MUN:06-07',
      'ARS:22-23',
      'FCB:18-19',
      'RMA:15-16',
      'BVB:10-11',
      'BAY:18-19',
      'INT:06-07',
      'ACM:10-11',
      'PSG:17-18',
      'ESP:2012',
      'ARG:2014',
      'POR:02-03',
    ];
    for (const k of new2000sKeys) {
      expect(CLUB_YEAR_BY_KEY[k]).toBeDefined();
      expect(CLUB_YEAR_BY_KEY[k].year).toBeGreaterThanOrEqual(2000);
    }

    const era90sKeys = [
      'MUN:93-94',
      'MUN:95-96',
      'ARS:90-91',
      'ARS:97-98',
      'LIV:95-96',
      'CHE:97-98',
      'TOT:90-91',
      'FCB:91-92',
      'FCB:93-94',
      'FCB:96-97',
      'FCB:98-99',
      'RMA:94-95',
      'RMA:97-98',
      'ATM:95-96',
      'ACM:91-92',
      'ACM:93-94',
      'ACM:98-99',
      'JUV:95-96',
      'JUV:97-98',
      'INT:97-98',
      'NAP:90-91',
      'BAY:93-94',
      'BAY:98-99',
      'BVB:96-97',
      'PSG:94-95',
      'AJX:94-95',
      'GER:1990',
      'BRA:1994',
      'ITA:1994',
      'FRA:1998',
    ];
    for (const k of era90sKeys) {
      expect(CLUB_YEAR_BY_KEY[k]).toBeDefined();
      expect(CLUB_YEAR_BY_KEY[k].year).toBeGreaterThanOrEqual(1990);
      expect(CLUB_YEAR_BY_KEY[k].year).toBeLessThanOrEqual(1999);
    }

    const decadeExpKeys = [
      'CHE:05-06',
      'TOT:08-09',
      'ATM:08-09',
      'ARG:2006',
      'ITA:2012',
      'ENG:2018',
      'ARS:13-14',
      'MCI:18-19',
      'JUV:19-20',
      'GER:2024',
      'BRA:2022',
      'FCB:22-23',
    ];
    for (const k of decadeExpKeys) {
      expect(CLUB_YEAR_BY_KEY[k]).toBeDefined();
    }

    const decadeExp2Keys = [
      'NEW:95-96',
      'MAR:92-93',
      'LAZ:98-99',
      'NED:1998',
      'ENG:1996',
      'CRO:1998',
      'GER:2002',
      'NED:2008',
      'SEV:06-07',
      'ROM:06-07',
      'MCI:08-09',
      'CHE:07-08',
      'NAP:17-18',
      'ACM:11-12',
      'INT:10-11',
      'WOB:14-15',
      'LIL:10-11',
      'MUN:10-11',
      'CHE:24-25',
      'TOT:23-24',
      'POR_NT:2024',
      'NED:2024',
      'ROM:21-22',
      'SEV:22-23',
    ];
    for (const k of decadeExp2Keys) {
      expect(CLUB_YEAR_BY_KEY[k]).toBeDefined();
    }

    const decadeExp3Keys = [
      'DEN:1992', 'ARG:1998', 'BRA:1998', 'FIO:98-99', 'VAL:98-99', 'MON:96-97', 'BAY:95-96', 'NGA:1994',
      'KOR:2006', 'NEW:02-03', 'LIV:06-07', 'FCB:04-05', 'BAY:07-08', 'JUV:00-01', 'POR_NT:2006', 'BOC:2000',
      'KOR:2010', 'JPN:2011', 'LIV:17-18', 'VAL:18-19', 'ATH:11-12', 'LEV:14-15', 'LAZ:14-15', 'LYO:18-19',
      'MUN:20-21', 'LEI:20-21', 'ATM:23-24', 'BVB:20-21', 'ACM:22-23', 'AJX:21-22', 'POR:21-22', 'BEL:2021',
    ];
    for (const k of decadeExp3Keys) {
      expect(CLUB_YEAR_BY_KEY[k]).toBeDefined();
    }

    const cultKeys = [
      'BLB:94-95', 'PAR:98-99', 'LEE:00-01', 'DEP:99-00',
      'NEW:96-97', 'FIO:99-00', 'NAP:12-13', 'NAP:24-25',
      'SEV:19-20', 'SGE:18-19', 'URU:2011', 'CRO:2022',
    ];
    for (const k of cultKeys) {
      expect(CLUB_YEAR_BY_KEY[k]).toBeDefined();
    }

    const coreContinuousClubs = [
      'MUN', 'LIV', 'CHE', 'ARS', 'MCI', 'TOT',
      'RMA', 'FCB', 'ATM', 'VAL',
      'ACM', 'JUV', 'INT', 'ROM',
      'BAY', 'BVB', 'LEV',
      'PSG', 'LYO', 'AJX',
    ];
    for (const cid of coreContinuousClubs) {
      for (let y = 1990; y <= 2024; y++) {
        const season = `${String(y % 100).padStart(2, '0')}-${String((y + 1) % 100).padStart(2, '0')}`;
        expect(CLUB_YEAR_BY_KEY[`${cid}:${season}`]).toBeDefined();
      }
    }

    for (const weakKey of [
      'MCI:98-99',
      'JUV:06-07',
      'ATM:00-01',
      'MUN:13-14',
      'ACM:14-15',
      'VAL:23-24',
      'AJX:23-24',
    ]) {
      const cy = CLUB_YEAR_BY_KEY[weakKey];
      expect(cy).toBeDefined();
      expect(cy.avgBaseOvr).toBeLessThanOrEqual(83.5);
      expect(cy.underdogBonus).toBeGreaterThanOrEqual(5);
    }

    const acm9697 = CLUB_YEAR_BY_KEY['ACM:96-97'];
    expect(acm9697).toBeDefined();
    expect(acm9697.avgBaseOvr).toBeLessThanOrEqual(84.5);
    expect(acm9697.underdogBonus).toBeGreaterThanOrEqual(4);

    for (const eliteKey of ['FCB:15-16', 'MCI:21-22', 'LIV:21-22', 'ACM:92-93', 'RMA:00-01']) {
      const cy = CLUB_YEAR_BY_KEY[eliteKey];
      expect(cy).toBeDefined();
      expect(cy.avgBaseOvr).toBeGreaterThanOrEqual(86.0);
    }
    for (const strongKey of ['FCB:15-16', 'MCI:21-22', 'LIV:21-22']) {
      const cy = CLUB_YEAR_BY_KEY[strongKey];
      expect(cy).toBeDefined();
      expect(cy.avgBaseOvr).toBeGreaterThanOrEqual(86.5);
    }

    const countClubSeasons = (cid: string) => CLUB_YEARS.filter((cy) => cy.clubId === cid).length;
    expect(countClubSeasons('MUN')).toBeGreaterThanOrEqual(10);
    expect(countClubSeasons('RMA')).toBeGreaterThanOrEqual(13);
    expect(countClubSeasons('FCB')).toBeGreaterThanOrEqual(11);
    expect(countClubSeasons('BAY')).toBeGreaterThanOrEqual(11);
    expect(countClubSeasons('ACM')).toBeGreaterThanOrEqual(8);
    expect(countClubSeasons('JUV')).toBeGreaterThanOrEqual(8);
    expect(countClubSeasons('ARS')).toBeGreaterThanOrEqual(8);
    expect(countClubSeasons('LIV')).toBeGreaterThanOrEqual(8);
    expect(countClubSeasons('CHE')).toBeGreaterThanOrEqual(8);

    const catalogPlayerIds = new Set(CATALOG.map((c) => c.playerId));
    for (const duo of LEGEND_DUOS) {
      for (const pid of duo.playerIds) {
        expect(catalogPlayerIds.has(pid)).toBe(true);
      }
    }
  });

  it('gives every card unique ID, valid club/class/skill, and positive price', () => {
    const seenIds = new Set<string>();
    for (const tpl of CATALOG) {
      expect(seenIds.has(tpl.id)).toBe(false);
      seenIds.add(tpl.id);
      expect(CLUBS[tpl.clubId]).toBeDefined();
      expect(CARD_CLASS_META[tpl.cardClass]).toBeDefined();
      expect(SKILLS[tpl.skillId]).toBeDefined();
      expect(tpl.basePrice).toBeGreaterThan(0);
    }
  });

  it('gives every club-year at least 11 playable cards spanning GK/DEF/MID/ATK plus multiple variants', () => {
    for (const cy of CLUB_YEARS) {
      const cards = cy.cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
      expect(cards.length).toBeGreaterThanOrEqual(11);

      const groups = new Set(cards.map((c) => c.posGroup));
      expect(groups.has('GK')).toBe(true);
      expect(groups.has('DEF')).toBe(true);
      expect(groups.has('MID')).toBe(true);
      expect(groups.has('ATK')).toBe(true);

      const distinctClasses = new Set(cards.map((c) => c.cardClass));
      expect(distinctClasses.size).toBeGreaterThanOrEqual(2);
    }
  });

  it('contains all 15 card classes including 371 multi-year & multi-class variants and 140 icons', () => {
    const classesPresent = new Set(CATALOG.map((c) => c.cardClass));
    expect(classesPresent.has('SEASON')).toBe(true);
    expect(classesPresent.has('BALLON')).toBe(true);
    expect(classesPresent.has('MVP')).toBe(true);
    expect(classesPresent.has('SCORER')).toBe(true);
    expect(classesPresent.has('ICON')).toBe(true);
    expect(classesPresent.has('WONDERKID')).toBe(true);
    expect(classesPresent.has('RETRO')).toBe(true);
    expect(classesPresent.has('CAPTAIN')).toBe(true);
    expect(classesPresent.has('CLUTCH')).toBe(true);
    expect(classesPresent.has('PRIME')).toBe(true);
    expect(classesPresent.size).toBe(15);

    const icons = CATALOG.filter((c) => c.cardClass === 'ICON');
    expect(icons.length).toBe(140);
    expect(VARIANT_CARDS.length).toBe(371);

    for (const iconId of [
      'ICON_SNEIJDER', 'ICON_ZANETTI', 'ICON_VANDERSAR', 'ICON_FTORRES',
      'ICON_JUNINHO', 'ICON_RIJKAARD', 'ICON_LAUTARO',
    ]) {
      expect(CARD_BY_ID[iconId]?.cardClass).toBe('ICON');
    }

    for (const [minY, maxY] of [
      [1990, 1999],
      [2000, 2009],
      [2010, 2019],
      [2020, 2029],
    ] as const) {
      const decIcons = icons.filter((c) => c.year >= minY && c.year <= maxY);
      const decVariants = VARIANT_CARDS.filter((c) => c.year >= minY && c.year <= maxY);
      expect(decIcons.length).toBeGreaterThanOrEqual(20);
      expect(decVariants.length).toBeGreaterThanOrEqual(25);
      const posGroups = new Set([...decIcons, ...decVariants].map((c) => c.posGroup));
      expect(posGroups.has('GK')).toBe(true);
      expect(posGroups.has('DEF')).toBe(true);
      expect(posGroups.has('MID')).toBe(true);
      expect(posGroups.has('ATK')).toBe(true);
    }

    for (const v of VARIANT_CARDS) {
      expect(v.year).toBeGreaterThanOrEqual(1990);
      expect(CLUBS[v.clubId]).toBeDefined();
      expect(CLUBS[v.clubId].leagueId).toBe(v.leagueId);
    }
  });

  it('parses season start years monotonically and verifies 20 core clubs cover 35 continuous seasons', () => {
    expect(CORE_20_CLUB_IDS.length).toBe(20);
    expect(parseSeasonStartYear('90-91')).toBe(1990);
    expect(parseSeasonStartYear('99-00')).toBe(1999);
    expect(parseSeasonStartYear('05-06', 2006)).toBe(2005);
    expect(parseSeasonStartYear('06-07', 2006)).toBe(2006);
    expect(parseSeasonStartYear('24-25')).toBe(2024);
    expect(parseSeasonStartYear('2002')).toBe(2002);

    expect(getSeasonEra('95-96')).toBe('90s');
    expect(getSeasonEra('05-06', 2006)).toBe('00s');
    expect(getSeasonEra('15-16', 2016)).toBe('10s');
    expect(getSeasonEra('24-25')).toBe('20s');

    for (const cid of CORE_20_CLUB_IDS) {
      const years = CLUB_YEARS.filter((cy) => cy.clubId === cid)
        .map((cy) => parseSeasonStartYear(cy.season, cy.year))
        .sort((a, b) => a - b);
      expect(years.length).toBeGreaterThanOrEqual(35);
      for (let yr = 1990; yr <= 2024; yr++) {
        expect(years).toContain(yr);
      }
    }
  });
});
