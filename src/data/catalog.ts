import { CardTemplate, ClubYearMeta } from '../types/game';
import { EPL_CARDS, EPL_META } from './leagues/epl';
import { LALIGA_CARDS, LALIGA_META } from './leagues/laliga';
import { BUNDES_CARDS, BUNDES_META } from './leagues/bundes';
import { SERIE_CARDS, SERIE_META } from './leagues/serie';
import { LIGUE1_CARDS, LIGUE1_META } from './leagues/ligue1';
import { NATIONAL_CARDS, NATIONAL_META } from './leagues/national';
import { WORLD_CARDS, WORLD_META } from './leagues/world';
import { ERA90S_CARDS, ERA90S_META } from './leagues/era90s';
import { CLUB_EXP_CARDS, CLUB_EXP_META } from './leagues/clubExpansion';
import { DECADE_EXP_CARDS, DECADE_EXP_META } from './leagues/decadeAllTime';
import { DECADE_EXP2_CARDS, DECADE_EXP2_META } from './leagues/decadeExpansion2';
import { DECADE_EXP3_CARDS, DECADE_EXP3_META } from './leagues/decadeExpansion3';
import { CORE_EPL1_CARDS, CORE_EPL1_META } from './leagues/coreSeasonsEpl1';
import { CORE_EPL2_CARDS, CORE_EPL2_META } from './leagues/coreSeasonsEpl2';
import { CORE_SPAIN_CARDS, CORE_SPAIN_META } from './leagues/coreSeasonsSpain';
import { CORE_ITALY_CARDS, CORE_ITALY_META } from './leagues/coreSeasonsItaly';
import { CORE_GERFRA_CARDS, CORE_GERFRA_META } from './leagues/coreSeasonsGerFra';
import { TIMELINE_EPL_A_CARDS, TIMELINE_EPL_A_META } from './leagues/timelineEplA';
import { TIMELINE_EPL_B_CARDS, TIMELINE_EPL_B_META } from './leagues/timelineEplB';
import { TIMELINE_EPL_C_CARDS, TIMELINE_EPL_C_META } from './leagues/timelineEplC';
import { TIMELINE_SPAIN_A_CARDS, TIMELINE_SPAIN_A_META } from './leagues/timelineSpainA';
import { TIMELINE_SPAIN_B_CARDS, TIMELINE_SPAIN_B_META } from './leagues/timelineSpainB';
import { TIMELINE_ITALY_A_CARDS, TIMELINE_ITALY_A_META } from './leagues/timelineItalyA';
import { TIMELINE_ITALY_B_CARDS, TIMELINE_ITALY_B_META } from './leagues/timelineItalyB';
import { TIMELINE_GER_A_CARDS, TIMELINE_GER_A_META } from './leagues/timelineGerA';
import { TIMELINE_GERFRA_CARDS, TIMELINE_GERFRA_META } from './leagues/timelineGerFra';
import { TIMELINE_FRAWORLD_CARDS, TIMELINE_FRAWORLD_META } from './leagues/timelineFraWorld';
import { CULT_EXP_CARDS, CULT_EXP_META } from './leagues/cultExpansion';
import { VARIANT_CARDS as BASE_VARIANT_CARDS } from './leagues/variants';
import { VARIANT_WAVE2_CARDS } from './leagues/variantsWave2';
import { ICON_CARDS } from './leagues/icons';

export const CLUB_YEAR_CARDS: CardTemplate[] = [
  ...EPL_CARDS,
  ...LALIGA_CARDS,
  ...BUNDES_CARDS,
  ...SERIE_CARDS,
  ...LIGUE1_CARDS,
  ...NATIONAL_CARDS,
  ...WORLD_CARDS,
  ...ERA90S_CARDS,
  ...CLUB_EXP_CARDS,
  ...DECADE_EXP_CARDS,
  ...DECADE_EXP2_CARDS,
  ...DECADE_EXP3_CARDS,
  ...CORE_EPL1_CARDS,
  ...CORE_EPL2_CARDS,
  ...CORE_SPAIN_CARDS,
  ...CORE_ITALY_CARDS,
  ...CORE_GERFRA_CARDS,
  ...TIMELINE_EPL_A_CARDS,
  ...TIMELINE_EPL_B_CARDS,
  ...TIMELINE_EPL_C_CARDS,
  ...TIMELINE_SPAIN_A_CARDS,
  ...TIMELINE_SPAIN_B_CARDS,
  ...TIMELINE_ITALY_A_CARDS,
  ...TIMELINE_ITALY_B_CARDS,
  ...TIMELINE_GER_A_CARDS,
  ...TIMELINE_GERFRA_CARDS,
  ...TIMELINE_FRAWORLD_CARDS,
  ...CULT_EXP_CARDS,
];

export const VARIANT_CARDS: CardTemplate[] = [...BASE_VARIANT_CARDS, ...VARIANT_WAVE2_CARDS];

export const CATALOG: CardTemplate[] = [...CLUB_YEAR_CARDS, ...VARIANT_CARDS, ...ICON_CARDS];

export const CARD_BY_ID: Record<string, CardTemplate> = Object.fromEntries(
  CATALOG.map((c) => [c.id, c])
);

const RAW_META = [
  ...EPL_META,
  ...LALIGA_META,
  ...BUNDES_META,
  ...SERIE_META,
  ...LIGUE1_META,
  ...NATIONAL_META,
  ...WORLD_META,
  ...ERA90S_META,
  ...CLUB_EXP_META,
  ...DECADE_EXP_META,
  ...DECADE_EXP2_META,
  ...DECADE_EXP3_META,
  ...CORE_EPL1_META,
  ...CORE_EPL2_META,
  ...CORE_SPAIN_META,
  ...CORE_ITALY_META,
  ...CORE_GERFRA_META,
  ...TIMELINE_EPL_A_META,
  ...TIMELINE_EPL_B_META,
  ...TIMELINE_EPL_C_META,
  ...TIMELINE_SPAIN_A_META,
  ...TIMELINE_SPAIN_B_META,
  ...TIMELINE_ITALY_A_META,
  ...TIMELINE_ITALY_B_META,
  ...TIMELINE_GER_A_META,
  ...TIMELINE_GERFRA_META,
  ...TIMELINE_FRAWORLD_META,
  ...CULT_EXP_META,
];

// Compute base avg OVR and underdog compensation for each club-year
// so smaller club-years and underdog dynasties stay competitive in endgame
export const CLUB_YEARS: ClubYearMeta[] = RAW_META.map((m) => {
  const seasonCards = m.cardIds
    .map((id) => CARD_BY_ID[id])
    .filter((c) => c.cardClass === 'SEASON');
  const sorted = seasonCards.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 11);
  const avg = sorted.length
    ? Math.round((sorted.reduce((sum, c) => sum + c.ovr, 0) / sorted.length) * 10) / 10
    : 82;
  // Benchmark top elite club-year base avg ~89.5. Underdog comp up to +7 ALL at full 11-man tier!
  const gap = Math.max(0, 89.5 - avg);
  const underdogBonus = Math.min(7, Math.round(gap * 0.85));
  return {
    ...m,
    avgBaseOvr: avg,
    underdogBonus,
  };
});

export const CLUB_YEAR_BY_KEY: Record<string, ClubYearMeta> = Object.fromEntries(
  CLUB_YEARS.map((cy) => [cy.key, cy])
);

export function getClubYearKey(clubId: string, season: string): string {
  return `${clubId}:${season}`;
}

export const CORE_20_CLUB_IDS = [
  'MUN',
  'LIV',
  'CHE',
  'ARS',
  'MCI',
  'TOT',
  'RMA',
  'FCB',
  'ATM',
  'VAL',
  'ACM',
  'JUV',
  'INT',
  'ROM',
  'BAY',
  'BVB',
  'LEV',
  'PSG',
  'LYO',
  'AJX',
] as const;

export function parseSeasonStartYear(season?: string, fallbackYear = 2000): number {
  if (!season) return fallbackYear;
  const trimmed = season.trim();
  const shortMatch = /^(\d{2})-(\d{2})$/.exec(trimmed);
  if (shortMatch) {
    const startTwo = Number(shortMatch[1]);
    return startTwo >= 90 ? 1900 + startTwo : 2000 + startTwo;
  }
  const fourDigitMatch = /^(\d{4})/.exec(trimmed);
  if (fourDigitMatch) {
    return Number(fourDigitMatch[1]);
  }
  return fallbackYear;
}

export function getSeasonEra(season?: string, fallbackYear = 2000): '90s' | '00s' | '10s' | '20s' {
  const startYr = parseSeasonStartYear(season, fallbackYear);
  if (startYr < 2000) return '90s';
  if (startYr < 2010) return '00s';
  if (startYr < 2020) return '10s';
  return '20s';
}
