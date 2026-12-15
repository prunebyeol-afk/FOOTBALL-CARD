import { CARD_BY_ID, CATALOG, CLUB_YEAR_BY_KEY, getClubYearKey } from '../data/catalog';
import { CARD_CLASS_META, LEAGUES, LEAGUE_ORDER } from '../data/leaguesMeta';
import { DECADE_DEFS, DecadeId } from './setDecks';
import {
  CardTemplate,
  LeagueId,
  MarketHistoryPoint,
  MarketHotTheme,
  MarketListing,
} from '../types/game';

// Exponential market value curve matching FC Online dopamine (+5 은카 ~8.5x, +8 금카 ~56x)
export const ENH_PRICE_MULT = [0, 1, 1.45, 2.35, 4.1, 8.5, 16.0, 30.0, 56.0, 98.0, 185.0] as const;

export function getCardMarketPrice(
  template: CardTemplate,
  enh: number,
  trends: Record<string, number> = {},
  hotTheme?: MarketHotTheme
): number {
  const clampedEnh = Math.max(1, Math.min(10, Math.round(enh)));
  const mult = ENH_PRICE_MULT[clampedEnh] ?? 1;
  const trend = trends[template.id] ?? 1;
  const themeMult = hotTheme && template.leagueId === hotTheme.leagueId ? 1 + hotTheme.bonusPct / 100 : 1;
  return Math.round((template.basePrice * mult * trend * themeMult) / 100) * 100;
}

export function rollMarketHotTheme(seed: number): MarketHotTheme {
  const idx = Math.abs(Math.floor(seed * 7 + 3)) % LEAGUE_ORDER.length;
  const leagueId = LEAGUE_ORDER[idx];
  const bonusPct = 10 + (Math.abs(Math.floor(seed * 13 + 5)) % 6); // 10..15%
  const shortName = LEAGUES[leagueId]?.shortName || leagueId;
  return {
    leagueId,
    label: `${shortName} 수요 급등`,
    bonusPct,
    roundsLeft: 4,
  };
}

export function stepMarketTheme(prev: MarketHotTheme | undefined, seed: number): MarketHotTheme {
  if (!prev || prev.roundsLeft <= 1) {
    const nextSeed = prev ? seed + LEAGUE_ORDER.indexOf(prev.leagueId) + 1 : seed;
    const candidate = rollMarketHotTheme(nextSeed);
    if (prev && candidate.leagueId === prev.leagueId) {
      const nextIdx = (LEAGUE_ORDER.indexOf(prev.leagueId) + 1) % LEAGUE_ORDER.length;
      const altId = LEAGUE_ORDER[nextIdx];
      return {
        leagueId: altId,
        label: `${LEAGUES[altId]?.shortName || altId} 수요 급등`,
        bonusPct: candidate.bonusPct,
        roundsLeft: 4,
      };
    }
    return candidate;
  }
  return { ...prev, roundsLeft: prev.roundsLeft - 1 };
}

export function advanceMarketHistory(
  prev: MarketHistoryPoint[] | undefined,
  trends: Record<string, number>,
  hotTheme: MarketHotTheme,
  seasonNo: number,
  round: number
): MarketHistoryPoint[] {
  let avgSum = 0;
  let hotSum = 0;
  let hotCnt = 0;
  for (const tpl of CATALOG) {
    const t = trends[tpl.id] ?? 1;
    avgSum += t;
    if (tpl.leagueId === hotTheme.leagueId) {
      hotSum += t * (1 + hotTheme.bonusPct / 100);
      hotCnt++;
    }
  }
  const avgIndex = Math.round(((avgSum / Math.max(1, CATALOG.length)) * 100) * 10) / 10;
  const hotIndex = Math.round(((hotCnt ? hotSum / hotCnt : 1 + hotTheme.bonusPct / 100) * 100) * 10) / 10;
  const point: MarketHistoryPoint = {
    roundLabel: `S${seasonNo}·R${round}`,
    avgIndex,
    hotIndex,
  };
  return [...(prev || []), point].slice(-12);
}

export function createInitialMarketHistory(
  trends: Record<string, number>,
  hotTheme: MarketHotTheme
): MarketHistoryPoint[] {
  const base = advanceMarketHistory([], trends, hotTheme, 1, 0)[0];
  return [
    { roundLabel: '개막-3', avgIndex: Math.round((base.avgIndex - 1.4) * 10) / 10, hotIndex: Math.round((base.hotIndex - 2.6) * 10) / 10 },
    { roundLabel: '개막-2', avgIndex: Math.round((base.avgIndex + 0.6) * 10) / 10, hotIndex: Math.round((base.hotIndex - 0.9) * 10) / 10 },
    { roundLabel: '개막-1', avgIndex: Math.round((base.avgIndex - 0.4) * 10) / 10, hotIndex: Math.round((base.hotIndex + 1.1) * 10) / 10 },
    { roundLabel: '개막', avgIndex: base.avgIndex, hotIndex: base.hotIndex },
  ];
}

export const FODDER_TIERS = [
  { id: '80_83', label: 'OVR 80~83 실속 재료', minOvr: 80, maxOvr: 83 },
  { id: '84_86', label: 'OVR 84~86 중급 재료', minOvr: 84, maxOvr: 86 },
  { id: '87_89', label: 'OVR 87~89 상급 재료', minOvr: 87, maxOvr: 89 },
  { id: '90_93', label: 'OVR 90+ 은카·금카 재료', minOvr: 90, maxOvr: 95 },
] as const;

export function selectCheapestFodderBundle(
  minOvr: number,
  maxOvr: number,
  count = 5,
  trends: Record<string, number> = {},
  hotTheme?: MarketHotTheme
): { items: { template: CardTemplate; price: number }[]; totalPrice: number } {
  const pool = CATALOG.filter(
    (t) => t.cardClass === 'SEASON' && t.ovr >= minOvr && t.ovr <= maxOvr
  )
    .map((template) => ({
      template,
      price: getCardMarketPrice(template, 1, trends, hotTheme),
    }))
    .sort((a, b) => a.price - b.price || a.template.ovr - b.template.ovr);

  if (!pool.length) return { items: [], totalPrice: 0 };

  const items: { template: CardTemplate; price: number }[] = [];
  for (let i = 0; i < count; i++) {
    items.push(pool[i % pool.length]);
  }
  const totalPrice = items.reduce((s, x) => s + x.price, 0);
  return { items, totalPrice };
}

export function updateMarketTrends(
  prevTrends: Record<string, number>,
  seed: number
): Record<string, number> {
  const next: Record<string, number> = { ...prevTrends };
  let s = (seed * 1664525 + 1013904223) >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (const tpl of CATALOG) {
    if (rnd() < 0.12) {
      const cur = next[tpl.id] ?? 1;
      const delta = (rnd() - 0.49) * 0.12;
      const val = Math.round(Math.max(0.88, Math.min(1.16, cur + delta)) * 100) / 100;
      if (val >= 0.98 && val <= 1.02) {
        delete next[tpl.id];
      } else {
        next[tpl.id] = val;
      }
    }
  }
  return next;
}

export function generateFeaturedListings(
  seed: number,
  trends: Record<string, number>,
  hotTheme?: MarketHotTheme
): MarketListing[] {
  let s = (seed * 22695477 + 1) >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const picks: MarketListing[] = [];
  const usedIds = new Set<string>();
  const enhPool = [3, 4, 5, 5, 6, 7];

  for (let i = 0; i < 8; i++) {
    const tpl = CATALOG[Math.floor(rnd() * CATALOG.length)];
    if (!tpl || usedIds.has(tpl.id)) continue;
    usedIds.add(tpl.id);
    const enh = enhPool[Math.floor(rnd() * enhPool.length)];
    const rawPrice = getCardMarketPrice(tpl, enh, trends, hotTheme);
    const isHotDeal = i < 2;
    const discountPct = isHotDeal ? 15 : undefined;
    const price = isHotDeal ? Math.round((rawPrice * 0.85) / 100) * 100 : rawPrice;
    picks.push({
      id: `feat_${seed}_${i}`,
      templateId: tpl.id,
      enh,
      price,
      discountPct,
      tag: isHotDeal ? '특가 -15%' : enh >= 5 ? '은카 매물' : '강화 매물',
    });
  }
  return picks;
}

export type PackId =
  | 'FREE_DAILY'
  | 'STANDARD_BP'
  | 'FODDER_PACK'
  | 'LEAGUE_TARGET'
  | 'CLUB_YEAR_TARGET'
  | 'CLUB_ALL_TARGET'
  | 'DECADE_ALL_TARGET'
  | 'MULTI_CLASS_SPECIAL'
  | 'AWARD_SPECIAL';

export interface PackDef {
  id: PackId;
  name: string;
  subtitle: string;
  count: number;
  currency: 'FREE' | 'BP' | 'GEM';
  cost: number;
  minOvr: number;
  awardChance: number; // probability of non-SEASON award/special card
  iconChance: number;
  accent: string;
}

export const PACK_DEFS: Record<PackId, PackDef> = {
  FREE_DAILY: {
    id: 'FREE_DAILY',
    name: '데일리 스카우트 팩',
    subtitle: '매일 3회 무료 · 전체 리그 4명',
    count: 4,
    currency: 'FREE',
    cost: 0,
    minOvr: 76,
    awardChance: 0.16,
    iconChance: 0.015,
    accent: '#22c55e',
  },
  STANDARD_BP: {
    id: 'STANDARD_BP',
    name: '프리미엄 구단 팩',
    subtitle: '전체 리그 5명 · OVR 82+ 1명 보장',
    count: 5,
    currency: 'BP',
    cost: 28000,
    minOvr: 82,
    awardChance: 0.25,
    iconChance: 0.025,
    accent: '#3b82f6',
  },
  FODDER_PACK: {
    id: 'FODDER_PACK',
    name: '강화 재료 보급 팩',
    subtitle: 'OVR 80~87 강화 재료 6장 + 보호권 20% 확률',
    count: 6,
    currency: 'BP',
    cost: 22000,
    minOvr: 80,
    awardChance: 0.08,
    iconChance: 0,
    accent: '#f97316',
  },
  LEAGUE_TARGET: {
    id: 'LEAGUE_TARGET',
    name: '리그 저격 팩',
    subtitle: '선택한 리그(PL·라리가·국대·월드 등) 전용 5명',
    count: 5,
    currency: 'BP',
    cost: 42000,
    minOvr: 81,
    awardChance: 0.28,
    iconChance: 0.03,
    accent: '#06b6d4',
  },
  CLUB_YEAR_TARGET: {
    id: 'CLUB_YEAR_TARGET',
    name: '구단-연도 타겟 팩',
    subtitle: '원하는 구단·시즌 선수 집중 영입 4명 (세트덱 핵심)',
    count: 4,
    currency: 'GEM',
    cost: 160,
    minOvr: 80,
    awardChance: 0.32,
    iconChance: 0.02,
    accent: '#a855f7',
  },
  CLUB_ALL_TARGET: {
    id: 'CLUB_ALL_TARGET',
    name: '구단 올타임 올덱 팩',
    subtitle: '선택한 구단의 90년대~현재 전 연도 선수 5명 영입 (구단 올덱 핵심)',
    count: 5,
    currency: 'GEM',
    cost: 140,
    minOvr: 80,
    awardChance: 0.34,
    iconChance: 0.03,
    accent: '#0f1f3d',
  },
  DECADE_ALL_TARGET: {
    id: 'DECADE_ALL_TARGET',
    name: '연대 올타임 드림 팩',
    subtitle: '선택한 연대(90s·00s·10s·20s) 전 구단 올타임 스타 5명 영입',
    count: 5,
    currency: 'GEM',
    cost: 140,
    minOvr: 84,
    awardChance: 0.42,
    iconChance: 0.06,
    accent: '#0284c7',
  },
  MULTI_CLASS_SPECIAL: {
    id: 'MULTI_CLASS_SPECIAL',
    name: '멀티 클래스 · 변주 컬렉션 팩',
    subtitle: '원더키드·프라임·클러치·캡틴·레트로 변주 2장+ 확정 (5명)',
    count: 5,
    currency: 'GEM',
    cost: 240,
    minOvr: 88,
    awardChance: 0.78,
    iconChance: 0.08,
    accent: '#14b8a6',
  },
  AWARD_SPECIAL: {
    id: 'AWARD_SPECIAL',
    name: '발롱도르 · 수상자 스페셜 팩',
    subtitle: '수상/특수 카드 2장 이상 확정 · 10팩 천장 ICON',
    count: 5,
    currency: 'GEM',
    cost: 320,
    minOvr: 87,
    awardChance: 0.72,
    iconChance: 0.14,
    accent: '#eab308',
  },
};

export interface PackOpenOptions {
  leagueId?: LeagueId;
  clubYearKey?: string;
  clubId?: string;
  decadeId?: DecadeId;
  pityCount?: number;
  awardLuckBonusPct?: number;
}

export function openPack(
  packId: PackId,
  opts: PackOpenOptions = {}
): { templates: CardTemplate[]; nextPity: number; bonusProtTicket: boolean } {
  const def = PACK_DEFS[packId];
  let pool = CATALOG.slice();

  if (packId === 'LEAGUE_TARGET' && opts.leagueId) {
    pool = CATALOG.filter((c) => c.leagueId === opts.leagueId);
  } else if (packId === 'CLUB_YEAR_TARGET' && opts.clubYearKey) {
    const cy = CLUB_YEAR_BY_KEY[opts.clubYearKey];
    if (cy) {
      const cySet = new Set(cy.cardIds);
      const cyPool = CATALOG.filter((c) => cySet.has(c.id));
      if (cyPool.length) pool = cyPool;
    }
  } else if (packId === 'CLUB_ALL_TARGET' && opts.clubId) {
    const clubPool = CATALOG.filter((c) => c.clubId === opts.clubId);
    if (clubPool.length) pool = clubPool;
  } else if (packId === 'DECADE_ALL_TARGET' && opts.decadeId) {
    const dec = DECADE_DEFS.find((d) => d.id === opts.decadeId);
    if (dec) {
      const decPool = CATALOG.filter((c) => dec.match(c.year));
      if (decPool.length) pool = decPool;
    }
  } else if (packId === 'FODDER_PACK') {
    pool = CATALOG.filter((c) => c.ovr >= 78 && c.ovr <= 88);
  }

  const pickFrom = (candidates: CardTemplate[]) =>
    candidates[Math.floor(Math.random() * candidates.length)] ||
    pool[Math.floor(Math.random() * pool.length)] ||
    CATALOG[0];

  const pulled: CardTemplate[] = [];
  let pity = opts.pityCount || 0;
  let hitIcon = false;
  const luckAdd = Math.max(0, opts.awardLuckBonusPct || 0) / 100;
  const effIconChance = def.iconChance > 0 ? Math.min(0.35, def.iconChance + luckAdd * 0.25) : 0;
  const effAwardChance = Math.min(0.95, def.awardChance + luckAdd);

  for (let i = 0; i < def.count; i++) {
    const guaranteeVariant = packId === 'MULTI_CLASS_SPECIAL' && i < 2;
    if (guaranteeVariant) {
      const variantClasses = new Set(['WONDERKID', 'PRIME', 'CLUTCH', 'CAPTAIN', 'RETRO']);
      const variants = pool.filter(
        (c) => variantClasses.has(c.cardClass) && (i === 0 ? c.ovr >= def.minOvr : true)
      );
      if (variants.length) {
        pulled.push(pickFrom(variants));
        continue;
      }
    }

    const roll = Math.random();
    const forcePity = packId === 'AWARD_SPECIAL' && i === 0 && pity >= 9;
    if (forcePity || roll < effIconChance) {
      const icons = pool.filter((c) => c.cardClass === 'ICON');
      const fallbackIcons = icons.length ? icons : CATALOG.filter((c) => c.cardClass === 'ICON');
      pulled.push(pickFrom(fallbackIcons));
      hitIcon = true;
      continue;
    }

    const guaranteeAward = packId === 'AWARD_SPECIAL' && i < 2;
    const wantAward = guaranteeAward || Math.random() < effAwardChance;
    if (wantAward) {
      const awards = pool.filter(
        (c) =>
          CARD_CLASS_META[c.cardClass].isAwardOrSpecial &&
          c.cardClass !== 'ICON' &&
          (i === 0 ? c.ovr >= def.minOvr : true)
      );
      if (awards.length) {
        pulled.push(pickFrom(awards));
        continue;
      }
    }

    const guaranteedMin = i === 0 ? pool.filter((c) => c.ovr >= def.minOvr) : pool;
    pulled.push(pickFrom(guaranteedMin.length ? guaranteedMin : pool));
  }

  // Sort pulled cards highest OVR first for reveal drama
  pulled.sort((a, b) => b.ovr - a.ovr);

  const nextPity = packId === 'AWARD_SPECIAL' ? (hitIcon ? 0 : pity + 1) : pity;
  const bonusProtTicket = packId === 'FODDER_PACK' && Math.random() < 0.25;

  return { templates: pulled, nextPity, bonusProtTicket };
}

function getRevealSortRank(tpl: CardTemplate): number {
  if (tpl.cardClass === 'ICON') return 5;
  if (tpl.cardClass === 'BALLON') return 4;
  if (tpl.cardClass === 'PRIME') return 3;
  if (CARD_CLASS_META[tpl.cardClass].isAwardOrSpecial) return 2;
  return 1;
}

export function openPacksBatch(
  packId: PackId,
  count: number,
  opts: PackOpenOptions = {}
): { templates: CardTemplate[]; nextPity: number; bonusProtCount: number; packCount: number } {
  const safeCount = Math.max(1, Math.min(20, Math.floor(count || 1)));
  const combined: CardTemplate[] = [];
  let pity = opts.pityCount || 0;
  let bonusProtCount = 0;

  for (let i = 0; i < safeCount; i++) {
    const res = openPack(packId, { ...opts, pityCount: pity });
    pity = res.nextPity;
    combined.push(...res.templates);
    if (res.bonusProtTicket) bonusProtCount += 1;
  }

  combined.sort((a, b) => getRevealSortRank(b) - getRevealSortRank(a) || b.ovr - a.ovr);
  return { templates: combined, nextPity: pity, bonusProtCount, packCount: safeCount };
}

export function getClubYearKeySafe(tpl: CardTemplate): string {
  return getClubYearKey(tpl.clubId, tpl.season);
}

export function getCardById(id: string): CardTemplate | undefined {
  return CARD_BY_ID[id];
}
