import { CARD_BY_ID, CATALOG, CLUB_YEAR_BY_KEY, getClubYearKey, parseSeasonStartYear } from '../data/catalog';
import { CARD_CLASS_META, CLUBS, FORMATIONS, LEAGUES, LEGEND_DUOS } from '../data/leaguesMeta';
import {
  CardTemplate,
  FormationId,
  FormationSlot,
  OwnedCard,
  PosGroup,
  Position,
  SetDeckEffect,
  SetDeckMatchMods,
  SetDeckReport,
  SkillId,
} from '../types/game';
import {
  getEffectiveOvr,
  getEffectiveSkillId,
  getEffectiveSkillLevel,
  getPositionPenalty,
} from './cards';

export interface ResolvedLineupSlot {
  slotId: string;
  slotPos: Position;
  card: OwnedCard;
  template: CardTemplate;
}

const PLAYER_CLUB_SEASONS_MAP = (() => {
  const map = new Map<string, Map<string, Set<string>>>();
  for (const tpl of CATALOG) {
    let byClub = map.get(tpl.playerId);
    if (!byClub) {
      byClub = new Map<string, Set<string>>();
      map.set(tpl.playerId, byClub);
    }
    let seasons = byClub.get(tpl.clubId);
    if (!seasons) {
      seasons = new Set<string>();
      byClub.set(tpl.clubId, seasons);
    }
    seasons.add(tpl.season);
  }
  return map;
})();

/**
 * Returns true if the player has >= 5 distinct seasons at the same club in the global catalog.
 */
export function isOneClubLoyalist(playerId: string, clubId: string): boolean {
  const seasons = PLAYER_CLUB_SEASONS_MAP.get(playerId)?.get(clubId);
  return Boolean(seasons && seasons.size >= 5);
}

export function createDefaultMatchMods(): SetDeckMatchMods {
  return {
    atkBonus: 0,
    midBonus: 0,
    defBonus: 0,
    gkBonus: 0,
    skillTriggerBonusPct: 0,
    skillCounterBonusPct: 0,
    counterResistPct: 0,
    staminaDrainMult: 1,
    firstHalfBonus: 0,
    lateClutchBonus: 0,
    giantKillerBonus: 0,
    tacticEdgeBonus: 0,
    tacticResistPct: 0,
    subJokerBonus: 0,
    tempoBonus: 0,
  };
}

export function formatMatchModsTags(mods: SetDeckMatchMods): string[] {
  const tags: string[] = [];
  if (mods.atkBonus > 0) tags.push(`ATK +${Number(mods.atkBonus.toFixed(1))}`);
  if (mods.midBonus > 0) tags.push(`MID +${Number(mods.midBonus.toFixed(1))}`);
  if (mods.defBonus > 0) tags.push(`DEF +${Number(mods.defBonus.toFixed(1))}`);
  if (mods.gkBonus > 0) tags.push(`GK +${Number(mods.gkBonus.toFixed(1))}`);
  if (mods.skillTriggerBonusPct > 0) {
    tags.push(`스킬발동 +${Math.round(mods.skillTriggerBonusPct * 100)}%p`);
  }
  if (mods.skillCounterBonusPct > 0) {
    tags.push(`카운터 +${Math.round(mods.skillCounterBonusPct * 100)}%p`);
  }
  if (mods.counterResistPct > 0) {
    tags.push(`카운터저항 +${Math.round(mods.counterResistPct * 100)}%p`);
  }
  if (mods.staminaDrainMult < 0.99) {
    tags.push(`체력소모 -${Math.round((1 - mods.staminaDrainMult) * 100)}%`);
  }
  if (mods.firstHalfBonus > 0) tags.push(`전반블리츠 +${Number(mods.firstHalfBonus.toFixed(1))}`);
  if (mods.lateClutchBonus > 0) tags.push(`70'+클러치 +${Number(mods.lateClutchBonus.toFixed(1))}`);
  if (mods.giantKillerBonus > 0) tags.push(`자이언트킬러 +${Number(mods.giantKillerBonus.toFixed(1))}`);
  if (mods.tacticEdgeBonus > 0) tags.push(`전술상성 +${Number(mods.tacticEdgeBonus.toFixed(1))}`);
  if (mods.tacticResistPct > 0) tags.push(`역상성완화 ${Math.round(mods.tacticResistPct * 100)}%`);
  if (mods.subJokerBonus > 0) tags.push(`조커 +${Number(mods.subJokerBonus.toFixed(1))}`);
  if (mods.tempoBonus > 0) tags.push(`템포 +${Math.round(mods.tempoBonus * 100)}%`);
  return tags;
}

const EURO_NATIONS = new Set([
  '잉글랜드',
  '스페인',
  '독일',
  '프랑스',
  '이탈리아',
  '네덜란드',
  '포르투갈',
  '벨기에',
  '크로아티아',
  '덴마크',
  '스웨덴',
  '노르웨이',
  '스위스',
  '오스트리아',
  '폴란드',
  '세르비아',
  '우크라이나',
  '체코',
  '웨일스',
  '스코틀랜드',
  '아일랜드',
  '슬로베니아',
  '슬로바키아',
  '보스니아',
  '그리스',
  '튀르키예',
  '러시아',
  '루마니아',
  '헝가리',
  '불가리아',
  '조지아',
  '몬테네그로',
  '벨라루스',
  '알바니아',
  '북마케도니아',
  '아이슬란드',
  '핀란드',
  '코소보',
]);

const LATAM_NATIONS = new Set([
  '브라질',
  '아르헨티나',
  '우루과이',
  '콜롬비아',
  '칠레',
  '파라과이',
  '페루',
  '에콰도르',
]);

export type DecadeId = '90-99' | '00-09' | '10-19' | '20-29';

export interface DecadeDef {
  id: DecadeId;
  name: string;
  shortName: string;
  rangeLabel: string;
  match: (y: number) => boolean;
  matchMods: Partial<SetDeckMatchMods>;
  passiveLabel: string;
}

export const DECADE_DEFS: DecadeDef[] = [
  {
    id: '90-99',
    name: '1990년대 올타임 (90-99)',
    shortName: '90s 올타임',
    rangeLabel: '1990~1999',
    match: (y) => y >= 1990 && y <= 1999,
    matchMods: { defBonus: 2.5, skillCounterBonusPct: 0.1, skillTriggerBonusPct: 0.05 },
    passiveLabel: 'DEF +2.5 · 카운터 +10%p · 스킬 +5%p',
  },
  {
    id: '00-09',
    name: '2000년대 올타임 (00-09)',
    shortName: '00s 올타임',
    rangeLabel: '2000~2009',
    match: (y) => y >= 2000 && y <= 2009,
    matchMods: { atkBonus: 2.5, midBonus: 2.0, skillTriggerBonusPct: 0.08 },
    passiveLabel: 'ATK +2.5 · MID +2 · 스킬발동 +8%p',
  },
  {
    id: '10-19',
    name: '2010년대 올타임 (10-19)',
    shortName: '10s 올타임',
    rangeLabel: '2010~2019',
    match: (y) => y >= 2010 && y <= 2019,
    matchMods: { midBonus: 2.5, tacticEdgeBonus: 1.5, staminaDrainMult: 0.85 },
    passiveLabel: 'MID +2.5 · 전술상성 +1.5 · 체력 -15%',
  },
  {
    id: '20-29',
    name: '2020년대 올타임 (20-26)',
    shortName: '20s 올타임',
    rangeLabel: '2020~현재',
    match: (y) => y >= 2020,
    matchMods: { atkBonus: 2.0, lateClutchBonus: 2.0, subJokerBonus: 2.5 },
    passiveLabel: "ATK +2 · 70'+클러치 +2 · 조커 +2.5",
  },
];

const ERA_DEFS: {
  id: string;
  name: string;
  match: (y: number) => boolean;
  matchMods: Partial<SetDeckMatchMods>;
  passiveLabel: string;
}[] = [
  {
    id: '00-04',
    name: '00-04 클래식 갈락티코',
    match: (y) => y >= 2000 && y <= 2004,
    matchMods: { midBonus: 2.0, skillTriggerBonusPct: 0.08 },
    passiveLabel: 'MID +2 · 스킬발동 +8%p',
  },
  {
    id: '05-09',
    name: '05-09 낭만 판타지스타',
    match: (y) => y >= 2005 && y <= 2009,
    matchMods: { atkBonus: 2.5, counterResistPct: 0.08 },
    passiveLabel: 'ATK +2.5 · 카운터저항 +8%p',
  },
  {
    id: '10-14',
    name: '10-14 티키타카 황금기',
    match: (y) => y >= 2010 && y <= 2014,
    matchMods: { midBonus: 2.5, tacticEdgeBonus: 1.5 },
    passiveLabel: 'MID +2.5 · 전술상성 +1.5',
  },
  {
    id: '15-19',
    name: '15-19 게겐프레스 혁명',
    match: (y) => y >= 2015 && y <= 2019,
    matchMods: { firstHalfBonus: 2.0, staminaDrainMult: 0.8 },
    passiveLabel: '전반블리츠 +2 · 체력 -20%',
  },
];

const RIVAL_PAIRS: [string, string, string][] = [
  ['FCB', 'RMA', '엘 클라시코 연합'],
  ['MUN', 'LIV', '노스웨스트 더비 연합'],
  ['ARS', 'TOT', '북런던 더비 연합'],
  ['ACM', 'INT', '밀라노 데르비 연합'],
  ['BAY', 'BVB', '데어 클라시커 연합'],
  ['ARG', 'BRA', '남미 슈퍼클라시코 연합'],
  ['ENG', 'GER', '유럽 라이벌 앙상블'],
  ['KOR', 'JPN', '한일 올스타 연합'],
];

export function resolveStarters(
  starters: Record<string, string>,
  cards: OwnedCard[],
  formationId: FormationId
): ResolvedLineupSlot[] {
  const form = FORMATIONS[formationId] || FORMATIONS['4-3-3'];
  const cardMap = new Map(cards.map((c) => [c.uid, c]));
  const out: ResolvedLineupSlot[] = [];
  for (const slot of form.slots) {
    const uid = starters[slot.slotId];
    if (!uid) continue;
    const card = cardMap.get(uid);
    if (!card) continue;
    const template = CARD_BY_ID[card.templateId];
    if (!template) continue;
    out.push({ slotId: slot.slotId, slotPos: slot.pos, card, template });
  }
  return out;
}

function mergeMatchMods(target: SetDeckMatchMods, add?: Partial<SetDeckMatchMods>) {
  if (!add) return;
  if (add.atkBonus) target.atkBonus += add.atkBonus;
  if (add.midBonus) target.midBonus += add.midBonus;
  if (add.defBonus) target.defBonus += add.defBonus;
  if (add.gkBonus) target.gkBonus += add.gkBonus;
  if (add.skillTriggerBonusPct) target.skillTriggerBonusPct += add.skillTriggerBonusPct;
  if (add.skillCounterBonusPct) target.skillCounterBonusPct += add.skillCounterBonusPct;
  if (add.counterResistPct) target.counterResistPct += add.counterResistPct;
  if (add.staminaDrainMult && add.staminaDrainMult < 1) {
    target.staminaDrainMult *= add.staminaDrainMult;
  }
  if (add.firstHalfBonus) target.firstHalfBonus += add.firstHalfBonus;
  if (add.lateClutchBonus) target.lateClutchBonus += add.lateClutchBonus;
  if (add.giantKillerBonus) target.giantKillerBonus += add.giantKillerBonus;
  if (add.tacticEdgeBonus) target.tacticEdgeBonus += add.tacticEdgeBonus;
  if (add.tacticResistPct) target.tacticResistPct += add.tacticResistPct;
  if (add.subJokerBonus) target.subJokerBonus += add.subJokerBonus;
  if (add.tempoBonus) target.tempoBonus += add.tempoBonus;
}

function clampMatchMods(mods: SetDeckMatchMods): SetDeckMatchMods {
  return {
    atkBonus: Math.min(6, Math.round(mods.atkBonus * 10) / 10),
    midBonus: Math.min(6, Math.round(mods.midBonus * 10) / 10),
    defBonus: Math.min(6, Math.round(mods.defBonus * 10) / 10),
    gkBonus: Math.min(6, Math.round(mods.gkBonus * 10) / 10),
    skillTriggerBonusPct: Math.min(0.25, Math.round(mods.skillTriggerBonusPct * 1000) / 1000),
    skillCounterBonusPct: Math.min(0.25, Math.round(mods.skillCounterBonusPct * 1000) / 1000),
    counterResistPct: Math.min(0.22, Math.round(mods.counterResistPct * 1000) / 1000),
    staminaDrainMult: Math.max(0.55, Math.round(mods.staminaDrainMult * 100) / 100),
    firstHalfBonus: Math.min(4, Math.round(mods.firstHalfBonus * 10) / 10),
    lateClutchBonus: Math.min(5, Math.round(mods.lateClutchBonus * 10) / 10),
    giantKillerBonus: Math.min(6, Math.round(mods.giantKillerBonus * 10) / 10),
    tacticEdgeBonus: Math.min(3, Math.round(mods.tacticEdgeBonus * 10) / 10),
    tacticResistPct: Math.min(0.65, Math.round(mods.tacticResistPct * 100) / 100),
    subJokerBonus: Math.min(5, Math.round(mods.subJokerBonus * 10) / 10),
    tempoBonus: Math.min(0.18, Math.round(mods.tempoBonus * 100) / 100),
  };
}

export function combineMatchMods(
  base: Partial<SetDeckMatchMods> = {},
  extra?: Partial<SetDeckMatchMods>
): SetDeckMatchMods {
  const merged = { ...createDefaultMatchMods(), ...base };
  mergeMatchMods(merged, extra);
  return clampMatchMods(merged);
}

function overlapRatio(aUids: string[], bUids: string[]): number {
  if (!aUids.length || !bUids.length) return 0;
  const setA = new Set(aUids);
  let hit = 0;
  for (const u of bUids) {
    if (setA.has(u)) hit++;
  }
  return hit / Math.min(aUids.length, bUids.length);
}

export function evaluateSetDecks(members: ResolvedLineupSlot[]): SetDeckReport {
  const defaultMods = createDefaultMatchMods();
  if (!members.length) {
    return {
      totalAllBonus: 0,
      effects: [],
      activeEffects: [],
      nearEffects: [],
      matchMods: defaultMods,
      buildTags: [],
    };
  }

  const effects: SetDeckEffect[] = [];

  // =========================================================================
  // LAYER 1: PRIMARY IDENTITY SPINE (6 competing archetypes -> 1 PRIMARY + max 1 SUB)
  // =========================================================================
  const layer1Candidates: (SetDeckEffect & {
    metaClubId?: string;
    isNationalSquad?: boolean;
  })[] = [];

  // 1A. Club-Year Set-Deck
  const clubYearBuckets = new Map<string, ResolvedLineupSlot[]>();
  for (const m of members) {
    const k = getClubYearKey(m.template.clubId, m.template.season);
    const list = clubYearBuckets.get(k) || [];
    list.push(m);
    clubYearBuckets.set(k, list);
  }
  let bestCyKey = '';
  let bestCyMembers: ResolvedLineupSlot[] = [];
  for (const [k, list] of clubYearBuckets.entries()) {
    if (list.length > bestCyMembers.length) {
      bestCyKey = k;
      bestCyMembers = list;
    }
  }
  let clubYearSummary: SetDeckReport['clubYearSummary'] | undefined;
  if (bestCyMembers.length >= 2) {
    const sample = bestCyMembers[0].template;
    const cyMeta = CLUB_YEAR_BY_KEY[bestCyKey];
    const clubName = CLUBS[sample.clubId]?.shortName || sample.clubId;
    const n = bestCyMembers.length;
    const tiers: [number, number][] = [
      [11, 8],
      [10, 6],
      [8, 4],
      [5, 2],
    ];
    const hit = tiers.find(([req]) => n >= req);
    const baseBonus = hit ? hit[1] : 0;
    const rawUnderdog = cyMeta?.underdogBonus || 0;
    const underdogBonus =
      n >= 11
        ? rawUnderdog
        : n >= 8
        ? Math.ceil(rawUnderdog * 0.65)
        : n >= 5
        ? Math.floor(rawUnderdog * 0.35)
        : 0;
    const totalCy = baseBonus + underdogBonus;
    const nextReq = n < 5 ? 5 : n < 8 ? 8 : n < 10 ? 10 : 11;
    if (n >= 5) {
      clubYearSummary = {
        clubId: sample.clubId,
        season: sample.season,
        count: n,
        underdogBonus,
      };
    }
    const gkBonus = rawUnderdog >= 2 && n >= 8 ? (n >= 11 ? 2.5 : 1.5) : 0;
    layer1Candidates.push({
      id: `cy:${bestCyKey}`,
      category: 'CLUB_YEAR',
      name: `${sample.season} ${clubName}`,
      tierLabel: n >= 11 ? '풀스쿼드(11)' : n >= 10 ? '10명' : n >= 8 ? '8명' : n >= 5 ? '5명' : `${n}/5명`,
      count: n,
      targetCount: hit ? hit[0] : nextReq,
      allBonus: totalCy,
      underdogBonus,
      statNote: underdogBonus > 0 ? `언더독 균형 보정 +${underdogBonus} 포함` : undefined,
      passiveLabel: gkBonus > 0 ? `자이언트킬러 +${gkBonus}` : undefined,
      matchMods: gkBonus > 0 ? { giantKillerBonus: gkBonus } : undefined,
      description:
        underdogBonus > 0
          ? `구단-연도 +${baseBonus} & 전력 균형 보정 +${underdogBonus}`
          : '동일 구단 & 동일 시즌 선수(수상 카드 포함) 조합',
      memberUids: bestCyMembers.map((m) => m.card.uid),
      active: n >= 5,
      metaClubId: sample.clubId,
      isNationalSquad: sample.leagueId === 'NATIONAL',
    });
  }

  // 1B. Club All-Time (Mixed Seasons)
  const clubBuckets = new Map<string, ResolvedLineupSlot[]>();
  for (const m of members) {
    const list = clubBuckets.get(m.template.clubId) || [];
    list.push(m);
    clubBuckets.set(m.template.clubId, list);
  }
  let bestClubId = '';
  let bestClubMembers: ResolvedLineupSlot[] = [];
  for (const [cid, list] of clubBuckets.entries()) {
    if (list.length > bestClubMembers.length) {
      bestClubId = cid;
      bestClubMembers = list;
    }
  }
  if (bestClubMembers.length >= 3) {
    const n = bestClubMembers.length;
    const distinctSeasons = new Set(bestClubMembers.map((m) => m.template.season)).size;
    const clubName = CLUBS[bestClubId]?.name || bestClubId;
    const bonus = n >= 11 ? (distinctSeasons >= 3 ? 9 : 8) : n >= 8 ? 5 : n >= 5 ? 2 : 0;
    const mixedMods: Partial<SetDeckMatchMods> | undefined =
      n >= 11 && distinctSeasons >= 3
        ? { lateClutchBonus: 2.0, staminaDrainMult: 0.85, skillTriggerBonusPct: 0.05 }
        : distinctSeasons >= 2 && n >= 8
        ? { lateClutchBonus: 1.5, staminaDrainMult: 0.9 }
        : undefined;
    layer1Candidates.push({
      id: `club:${bestClubId}`,
      category: 'CLUB_ALL',
      name: `${clubName} 올타임`,
      tierLabel:
        n >= 11
          ? distinctSeasons >= 3
            ? `11명·${distinctSeasons}시즌`
            : '11명'
          : n >= 8
          ? '8명'
          : n >= 5
          ? '5명'
          : `${n}/5명`,
      count: n,
      targetCount: n < 5 ? 5 : n < 8 ? 8 : 11,
      allBonus: bonus,
      passiveLabel:
        n >= 11 && distinctSeasons >= 3
          ? "3시즌+ 올덱 · 70'+클러치 +2 · 체력 -15% · 스킬 +5%p"
          : mixedMods
          ? "다시즌 혼성 · 70'+클러치 +1.5 · 체력 -10%"
          : undefined,
      matchMods: mixedMods,
      description: '90년대~현재까지 연도에 관계없이 같은 구단 선수 조합 (다시즌 시 올덱 패시브)',
      memberUids: bestClubMembers.map((m) => m.card.uid),
      active: bonus > 0,
      metaClubId: bestClubId,
      isNationalSquad: CLUBS[bestClubId]?.leagueId === 'NATIONAL',
    });
  }

  // 1B-2. Club Dynasty Bridge (2~3 consecutive seasons at same club)
  let bestDynasty: {
    cid: string;
    members: ResolvedLineupSlot[];
    startSeason: string;
    endSeason: string;
    distinctSeasons: number;
    endYear: number;
    bonus: number;
  } | null = null;
  for (const [cid, list] of clubBuckets.entries()) {
    const byYr = new Map<number, { season: string; items: ResolvedLineupSlot[] }>();
    for (const m of list) {
      const sy = parseSeasonStartYear(m.template.season, m.template.year);
      const bucket = byYr.get(sy);
      if (bucket) bucket.items.push(m);
      else byYr.set(sy, { season: m.template.season, items: [m] });
    }
    const yrs = [...byYr.keys()].sort((a, b) => a - b);
    for (let i = 0; i < yrs.length; i++) {
      const winMembers: ResolvedLineupSlot[] = [...byYr.get(yrs[i])!.items];
      for (let j = i + 1; j < yrs.length; j++) {
        if (yrs[j] - yrs[j - 1] !== 1 || yrs[j] - yrs[i] > 2) break;
        winMembers.push(...byYr.get(yrs[j])!.items);
        const n = winMembers.length;
        const distinctSeasons = j - i + 1;
        const bonus = n >= 11 ? 9 : n >= 8 ? 6 : n >= 5 ? 3 : 0;
        if (
          !bestDynasty ||
          bonus > bestDynasty.bonus ||
          (bonus === bestDynasty.bonus && n > bestDynasty.members.length) ||
          (bonus === bestDynasty.bonus &&
            n === bestDynasty.members.length &&
            (distinctSeasons > bestDynasty.distinctSeasons ||
              (distinctSeasons === bestDynasty.distinctSeasons && yrs[j] > bestDynasty.endYear)))
        ) {
          bestDynasty = {
            cid,
            members: winMembers.slice(),
            startSeason: byYr.get(yrs[i])!.season,
            endSeason: byYr.get(yrs[j])!.season,
            distinctSeasons,
            endYear: yrs[j],
            bonus,
          };
        }
      }
    }
  }
  if (bestDynasty && bestDynasty.members.length >= 3) {
    const n = bestDynasty.members.length;
    const bonus = bestDynasty.bonus;
    const clubName = CLUBS[bestDynasty.cid]?.name || bestDynasty.cid;
    const mods: Partial<SetDeckMatchMods> | undefined =
      n >= 11
        ? { midBonus: 2.0, lateClutchBonus: 2.0, tempoBonus: 0.06 }
        : n >= 8
        ? { midBonus: 1.5, lateClutchBonus: 1.5 }
        : bonus > 0
        ? { midBonus: 1.0, tempoBonus: 0.04 }
        : undefined;
    const passiveLabel =
      n >= 11
        ? "미드 +2 · 70'+클러치 +2 · 템포 +6%"
        : n >= 8
        ? "미드 +1.5 · 70'+클러치 +1.5"
        : bonus > 0
        ? '미드 +1 · 템포 +4%'
        : undefined;
    layer1Candidates.push({
      id: `dynasty:${bestDynasty.cid}:${bestDynasty.startSeason}_${bestDynasty.endSeason}`,
      category: 'CLUB_DYNASTY',
      name: `${clubName} 왕조 브릿지`,
      tierLabel:
        bonus > 0
          ? `${bestDynasty.startSeason}~${bestDynasty.endSeason} · ${n}명`
          : `${bestDynasty.startSeason}~${bestDynasty.endSeason} (${n}/5명)`,
      count: n,
      targetCount: n < 5 ? 5 : n < 8 ? 8 : 11,
      allBonus: bonus,
      passiveLabel,
      matchMods: mods,
      description: '동일 구단 2~3연속 시즌 혼합 5/8/11명 조합 (+3/+6/+9 ALL & 왕조 브릿지)',
      memberUids: bestDynasty.members.map((m) => m.card.uid),
      active: bonus > 0 && bestDynasty.distinctSeasons >= 2,
      metaClubId: bestDynasty.cid,
      isNationalSquad: CLUBS[bestDynasty.cid]?.leagueId === 'NATIONAL',
    });
  }

  // 1C. Single-Year All-Star (Multi-club same calendar year)
  const yearBuckets = new Map<number, ResolvedLineupSlot[]>();
  for (const m of members) {
    const list = yearBuckets.get(m.template.year) || [];
    list.push(m);
    yearBuckets.set(m.template.year, list);
  }
  let bestYear = 0;
  let bestYearMembers: ResolvedLineupSlot[] = [];
  let bestYearClubs = 0;
  for (const [yr, list] of yearBuckets.entries()) {
    const dClubs = new Set(list.map((m) => m.template.clubId)).size;
    if (dClubs >= 2 && (list.length > bestYearMembers.length || (list.length === bestYearMembers.length && dClubs > bestYearClubs))) {
      bestYear = yr;
      bestYearMembers = list;
      bestYearClubs = dClubs;
    }
  }
  if (bestYearMembers.length >= 3 && bestYearClubs >= 2) {
    const n = bestYearMembers.length;
    const bonus = n >= 11 ? 8 : n >= 8 ? 5 : n >= 5 ? 2 : 0;
    const mods: Partial<SetDeckMatchMods> | undefined =
      bonus > 0 ? { lateClutchBonus: 2.0, skillTriggerBonusPct: 0.06 } : undefined;
    layer1Candidates.push({
      id: `yr:${bestYear}`,
      category: 'SINGLE_YEAR',
      name: `${bestYear} 연도 올스타`,
      tierLabel: n >= 11 ? '11명' : n >= 8 ? '8명' : n >= 5 ? '5명' : `${n}/5명`,
      count: n,
      targetCount: n < 5 ? 5 : n < 8 ? 8 : 11,
      allBonus: bonus,
      passiveLabel: "70'+클러치 +2 · 스킬발동 +6%p",
      matchMods: mods,
      description: `2개 이상 구단의 ${bestYear}년 시즌 선수 연합 (${bestYearClubs}개 구단)`,
      memberUids: bestYearMembers.map((m) => m.card.uid),
      active: bonus > 0,
    });
  }

  // 1D. Decade All-Time (10-year eras 90s/00s/10s/20s -> up to +9 ALL) & 5-Year Era Generation
  const eraCandidates: ((typeof layer1Candidates)[number] & { isDecade?: boolean })[] = [];

  for (const dec of DECADE_DEFS) {
    const matched = members.filter((m) => dec.match(m.template.year));
    const dClubs = new Set(matched.map((m) => m.template.clubId)).size;
    const dSeasons = new Set(matched.map((m) => getClubYearKey(m.template.clubId, m.template.season))).size;
    if ((dClubs >= 2 || dSeasons >= 2) && matched.length >= 3) {
      const n = matched.length;
      const distinctYears = new Set(matched.map((m) => m.template.year)).size;
      const bonus = n >= 11 ? (distinctYears >= 3 ? 9 : 8) : n >= 8 ? 5 : n >= 5 ? 2 : 0;
      eraCandidates.push({
        id: `era:${dec.id}`,
        category: 'ERA',
        name: dec.name,
        tierLabel:
          n >= 11
            ? distinctYears >= 3
              ? '11명·올타임'
              : '11명'
            : n >= 8
            ? '8명'
            : n >= 5
            ? '5명'
            : `${n}/5명`,
        count: n,
        targetCount: n < 5 ? 5 : n < 8 ? 8 : 11,
        allBonus: bonus,
        passiveLabel: dec.passiveLabel,
        matchMods: bonus > 0 ? dec.matchMods : undefined,
        description: `${dec.rangeLabel} 전 구단 올타임 5/8/11명 (3개 연도+ 올타임 시 +9 ALL & ${dec.passiveLabel})`,
        memberUids: matched.map((m) => m.card.uid),
        active: bonus > 0,
        isDecade: true,
      });
    }
  }

  for (const era of ERA_DEFS) {
    const matched = members.filter((m) => era.match(m.template.year));
    const dClubs = new Set(matched.map((m) => m.template.clubId)).size;
    const dSeasons = new Set(matched.map((m) => getClubYearKey(m.template.clubId, m.template.season))).size;
    if ((dClubs >= 2 || dSeasons >= 2) && matched.length >= 4) {
      const n = matched.length;
      const bonus = n >= 11 ? 7 : n >= 9 ? 4 : n >= 6 ? 2 : 0;
      eraCandidates.push({
        id: `era:${era.id}`,
        category: 'ERA',
        name: era.name,
        tierLabel: n >= 11 ? '11명' : n >= 9 ? '9명' : n >= 6 ? '6명' : `${n}/6명`,
        count: n,
        targetCount: n < 6 ? 6 : n < 9 ? 9 : 11,
        allBonus: bonus,
        passiveLabel: era.passiveLabel,
        matchMods: bonus > 0 ? era.matchMods : undefined,
        description: `${era.name} 시대 선수 6/9/11명 조합 (${era.passiveLabel})`,
        memberUids: matched.map((m) => m.card.uid),
        active: bonus > 0,
        isDecade: false,
      });
    }
  }

  if (eraCandidates.length > 0) {
    eraCandidates.sort(
      (a, b) =>
        b.allBonus - a.allBonus ||
        Number(Boolean(b.isDecade)) - Number(Boolean(a.isDecade)) ||
        b.count - a.count
    );
    const { isDecade: _isDecade, ...bestEraCand } = eraCandidates[0];
    void _isDecade;
    layer1Candidates.push(bestEraCand);
  }

  // 1E. Single Nation (up to +8 ALL so national mixed builds shine)
  const nationBuckets = new Map<string, ResolvedLineupSlot[]>();
  for (const m of members) {
    const list = nationBuckets.get(m.template.nation) || [];
    list.push(m);
    nationBuckets.set(m.template.nation, list);
  }
  let bestNation = '';
  let bestNationMembers: ResolvedLineupSlot[] = [];
  for (const [nat, list] of nationBuckets.entries()) {
    if (list.length > bestNationMembers.length) {
      bestNation = nat;
      bestNationMembers = list;
    }
  }
  if (bestNationMembers.length >= 3) {
    const n = bestNationMembers.length;
    const bonus = n >= 11 ? 8 : n >= 8 ? 5 : n >= 5 ? 2 : 0;
    layer1Candidates.push({
      id: `nat:${bestNation}`,
      category: 'NATION',
      name: `${bestNation} 국가대표`,
      tierLabel: n >= 11 ? '11명' : n >= 8 ? '8명' : n >= 5 ? '5명' : `${n}/5명`,
      count: n,
      targetCount: n < 5 ? 5 : n < 8 ? 8 : 11,
      allBonus: bonus,
      passiveLabel: 'DEF +1.5 · 체력소모 -15%',
      matchMods: bonus > 0 ? { defBonus: 1.5, staminaDrainMult: 0.85 } : undefined,
      description: '동일 국적 선수 5/8/11명 조합 (+2/+5/+8 ALL & 수비·체력 강화)',
      memberUids: bestNationMembers.map((m) => m.card.uid),
      active: bonus > 0,
    });
  }

  // 1F. UN Multinational Union (8/10/11 distinct nations)
  const distinctNationsCount = nationBuckets.size;
  if (distinctNationsCount >= 6) {
    const bonus = distinctNationsCount >= 11 ? 8 : distinctNationsCount >= 10 ? 5 : distinctNationsCount >= 8 ? 2 : 0;
    layer1Candidates.push({
      id: 'nat:UN_MULTI',
      category: 'HYBRID',
      name: '다국적 UN 연합군',
      tierLabel: `${distinctNationsCount}개국`,
      count: distinctNationsCount,
      targetCount: distinctNationsCount < 8 ? 8 : distinctNationsCount < 10 ? 10 : 11,
      allBonus: bonus,
      passiveLabel: '스킬발동 +8%p · 전술 역상성 50% 방어',
      matchMods: bonus > 0 ? { skillTriggerBonusPct: 0.08, tacticResistPct: 0.5 } : undefined,
      description: '8/10/11개 이상 서로 다른 국적 선발 편성 시 발동',
      memberUids: members.map((m) => m.card.uid),
      active: bonus > 0,
    });
  }

  // Pick 1 PRIMARY (tie-break: CLUB_YEAR > CLUB_DYNASTY > CLUB_ALL > SINGLE_YEAR > ERA > NATION > HYBRID)
  const spinePriority: Record<string, number> = {
    CLUB_YEAR: 6,
    CLUB_DYNASTY: 5.5,
    CLUB_ALL: 5,
    SINGLE_YEAR: 4,
    ERA: 3,
    NATION: 2,
    HYBRID: 1,
  };
  const activeL1 = layer1Candidates
    .filter((c) => c.active)
    .sort((a, b) => b.allBonus - a.allBonus || (spinePriority[b.category] || 0) - (spinePriority[a.category] || 0));

  let primarySpine: (typeof layer1Candidates)[number] | null = null;
  if (activeL1.length > 0) {
    primarySpine = { ...activeL1[0], role: 'PRIMARY' };
    effects.push(primarySpine);

    // Pick at most 1 non-redundant secondary spine capped at <= +2 ALL
    const clubSpineCats = new Set(['CLUB_YEAR', 'CLUB_DYNASTY', 'CLUB_ALL']);
    const subCandidate = activeL1.slice(1).find((cand) => {
      if (!primarySpine) return false;
      // Same club axis cannot stack
      if (
        clubSpineCats.has(primarySpine.category) &&
        clubSpineCats.has(cand.category) &&
        primarySpine.metaClubId &&
        primarySpine.metaClubId === cand.metaClubId
      ) {
        return false;
      }
      // Same temporal axis cannot stack
      if (
        (primarySpine.category === 'SINGLE_YEAR' || primarySpine.category === 'ERA') &&
        (cand.category === 'SINGLE_YEAR' || cand.category === 'ERA')
      ) {
        return false;
      }
      // Same nationality axis cannot stack
      if (
        (primarySpine.category === 'NATION' || primarySpine.id === 'nat:UN_MULTI') &&
        (cand.category === 'NATION' || cand.id === 'nat:UN_MULTI')
      ) {
        return false;
      }
      // Single-nation National Team cannot stack NATION
      if (primarySpine.isNationalSquad && cand.category === 'NATION') {
        return false;
      }
      // Club-Year / Club-All / Nation cannot stack same-roster heavy overlaps with SINGLE_YEAR / ERA / NATION
      const ov = overlapRatio(primarySpine.memberUids, cand.memberUids);
      const allowsFullRosterOverlap =
        ((primarySpine.category === 'SINGLE_YEAR' || primarySpine.category === 'ERA') && cand.id === 'nat:UN_MULTI') ||
        (primarySpine.id === 'nat:UN_MULTI' && (cand.category === 'SINGLE_YEAR' || cand.category === 'ERA'));
      if (!allowsFullRosterOverlap && ov >= 0.75) {
        return false;
      }
      return true;
    });

    if (subCandidate) {
      effects.push({
        ...subCandidate,
        role: 'SUB',
        allBonus: Math.min(2, subCandidate.allBonus),
        statNote: subCandidate.allBonus > 2 ? '복합 코어 상한 +2 ALL 적용' : subCandidate.statNote,
      });
    }
  } else {
    // Push top 2 near layer1 candidates
    const nearL1 = layer1Candidates
      .slice()
      .sort((a, b) => b.count / Math.max(1, b.targetCount) - a.count / Math.max(1, a.targetCount))
      .slice(0, 2);
    for (const c of nearL1) {
      effects.push({ ...c, role: 'PRIMARY' });
    }
  }

  // =========================================================================
  // LAYER 2: LEAGUE AXIS (SINGLE LEAGUE vs MULTI-LEAGUE HYBRID — strongest 1)
  // =========================================================================
  const leagueBuckets = new Map<string, ResolvedLineupSlot[]>();
  for (const m of members) {
    const list = leagueBuckets.get(m.template.leagueId) || [];
    list.push(m);
    leagueBuckets.set(m.template.leagueId, list);
  }
  let bestLeagueId = '';
  let bestLeagueMembers: ResolvedLineupSlot[] = [];
  for (const [lid, list] of leagueBuckets.entries()) {
    if (list.length > bestLeagueMembers.length) {
      bestLeagueId = lid;
      bestLeagueMembers = list;
    }
  }

  let leagueEffect: SetDeckEffect | null = null;
  if (bestLeagueMembers.length >= 4) {
    const n = bestLeagueMembers.length;
    const lgName = LEAGUES[bestLeagueId as keyof typeof LEAGUES]?.shortName || bestLeagueId;
    let bonus = n >= 11 ? 3 : n >= 9 ? 2 : n >= 6 ? 1 : 0;
    const sameLeaguePrimary =
      primarySpine &&
      (primarySpine.category === 'CLUB_YEAR' ||
        primarySpine.category === 'CLUB_DYNASTY' ||
        primarySpine.category === 'CLUB_ALL' ||
        primarySpine.category === 'NATION') &&
      primarySpine.count >= 8 &&
      bestLeagueMembers.length >= 8;
    if (sameLeaguePrimary && bonus > 2) bonus = 2;
    leagueEffect = {
      id: `lg:${bestLeagueId}`,
      category: 'LEAGUE',
      role: 'LEAGUE',
      name: `${lgName} 단일 리그`,
      tierLabel: n >= 11 ? '11명' : n >= 9 ? '9명' : n >= 6 ? '6명' : `${n}/6명`,
      count: n,
      targetCount: n < 6 ? 6 : n < 9 ? 9 : 11,
      allBonus: bonus,
      statNote: sameLeaguePrimary && n >= 11 ? '단일 코어 중복 방지(최대 +2)' : undefined,
      description: `${lgName} 소속 시즌 선수 6/9/11명`,
      memberUids: bestLeagueMembers.map((m) => m.card.uid),
      active: bonus > 0,
    };
  }

  const distinctLeagues = leagueBuckets.size;
  const leaguesWith2Plus = [...leagueBuckets.values()].filter((list) => list.length >= 2).length;
  const hybridActive = (leaguesWith2Plus >= 3) || (distinctLeagues >= 4 && members.length >= 9);
  const hybridBonus = hybridActive ? (distinctLeagues >= 5 || leaguesWith2Plus >= 4 ? 3 : 2) : 0;
  const hybridEffect: SetDeckEffect | null =
    distinctLeagues >= 3 && members.length >= 6
      ? {
          id: 'lg:HYBRID',
          category: 'HYBRID',
          role: 'LEAGUE',
          name: '멀티리그 전술 연합',
          tierLabel: `${distinctLeagues}개 리그`,
          count: leaguesWith2Plus,
          targetCount: 3,
          allBonus: hybridBonus,
          passiveLabel: '전술상성 +1.8 · 조커 +2.5',
          matchMods: hybridActive ? { tacticEdgeBonus: 1.8, subJokerBonus: 2.5 } : undefined,
          description: '3개 이상 리그(각 2명+) 또는 4개 리그 이상 다변화 연합',
          memberUids: members.map((m) => m.card.uid),
          active: hybridActive,
        }
      : null;

  const activeL2 = [leagueEffect, hybridEffect].filter((x): x is SetDeckEffect => Boolean(x && x.active));
  if (activeL2.length > 0) {
    activeL2.sort((a, b) => b.allBonus - a.allBonus || (b.category === 'HYBRID' ? 1 : -1));
    effects.push(activeL2[0]);
  } else if (leagueEffect) {
    effects.push(leagueEffect);
  } else if (hybridEffect) {
    effects.push(hybridEffect);
  }

  // =========================================================================
  // LAYER 3: COMPETING ROSTER PHILOSOPHY (AWARD vs PURE_SEASON vs UNDERDOG_REBELS)
  // =========================================================================
  const awardMembers = members.filter((m) => CARD_CLASS_META[m.template.cardClass].isAwardOrSpecial);
  const seasonMembers = members.filter((m) => m.template.cardClass === 'SEASON');
  const underdogMembers = members.filter((m) => {
    const cy = CLUB_YEAR_BY_KEY[getClubYearKey(m.template.clubId, m.template.season)];
    return Boolean(cy && cy.avgBaseOvr <= 85.2);
  });

  const philCandidates: SetDeckEffect[] = [];

  if (underdogMembers.length >= 4) {
    const n = underdogMembers.length;
    const bonus = n >= 9 ? 4 : n >= 6 ? 2 : 0;
    philCandidates.push({
      id: 'phil:UNDERDOG_REBELS',
      category: 'PHILOSOPHY',
      role: 'PHILOSOPHY',
      name: '다크호스 반란군',
      tierLabel: n >= 9 ? '9명+' : n >= 6 ? '6명+' : `${n}/6명`,
      count: n,
      targetCount: n < 6 ? 6 : 9,
      allBonus: bonus,
      passiveLabel: "자이언트킬러 +3.5 · 70'+클러치 +2",
      matchMods: bonus > 0 ? { giantKillerBonus: 3.5, lateClutchBonus: 2.0 } : undefined,
      description: '평균 OVR 85.2 이하 도전자·준우승·언더독 구단 6/9명+ 편성',
      memberUids: underdogMembers.map((m) => m.card.uid),
      active: bonus > 0,
    });
  }

  if (seasonMembers.length >= 6) {
    const n = seasonMembers.length;
    const pureEligible = n >= 8 && awardMembers.length <= 3;
    const bonus = pureEligible ? (n >= 11 ? 4 : 2) : 0;
    philCandidates.push({
      id: 'phil:PURE_SEASON',
      category: 'PHILOSOPHY',
      role: 'PHILOSOPHY',
      name: '순혈 정규군단',
      tierLabel: n >= 11 ? '11명 올정규' : `${n}/8명`,
      count: n,
      targetCount: n < 8 ? 8 : 11,
      allBonus: bonus,
      passiveLabel: '체력소모 -22% · 카운터 +10%p · 자이언트킬러 +2',
      matchMods:
        bonus > 0 ? { staminaDrainMult: 0.78, skillCounterBonusPct: 0.1, giantKillerBonus: 2.0 } : undefined,
      description: '수상자 3명 이하 · 정규 SEASON 8/11명 편성 시 조직력 극대화',
      memberUids: seasonMembers.map((m) => m.card.uid),
      active: bonus > 0,
    });
  }

  if (awardMembers.length >= 2) {
    const n = awardMembers.length;
    const bonus = n >= 10 ? 3 : n >= 7 ? 2 : n >= 4 ? 1 : 0;
    philCandidates.push({
      id: 'phil:AWARD',
      category: 'AWARD',
      role: 'PHILOSOPHY',
      name: '수상자 갈락티코',
      tierLabel: n >= 10 ? '10명' : n >= 7 ? '7명' : n >= 4 ? '4명' : `${n}/4명`,
      count: n,
      targetCount: n < 4 ? 4 : n < 7 ? 7 : 10,
      allBonus: bonus,
      passiveLabel: '스킬발동 +6%p',
      matchMods: bonus > 0 ? { skillTriggerBonusPct: 0.06 } : undefined,
      description: '발롱도르·MVP·득점왕·TOTS·아이콘 등 특수 카드 4/7/10명',
      memberUids: awardMembers.map((m) => m.card.uid),
      active: bonus > 0,
    });
  }

  const philPriority: Record<string, number> = {
    'phil:UNDERDOG_REBELS': 3,
    'phil:PURE_SEASON': 2,
    'phil:AWARD': 1,
  };
  const activePhil = philCandidates
    .filter((p) => p.active)
    .sort((a, b) => b.allBonus - a.allBonus || (philPriority[b.id] || 0) - (philPriority[a.id] || 0));
  if (activePhil.length > 0) {
    effects.push(activePhil[0]);
  } else if (philCandidates.length > 0) {
    const bestNearPhil = philCandidates
      .slice()
      .sort((a, b) => b.count / b.targetCount - a.count / a.targetCount)[0];
    effects.push(bestNearPhil);
  }

  // =========================================================================
  // LAYER 4: TACTICAL SKILL ARCHETYPES (uses getEffectiveSkillId! up to 2 active)
  // =========================================================================
  const bySkill = new Map<SkillId, ResolvedLineupSlot[]>();
  for (const m of members) {
    const sk = getEffectiveSkillId(m.card, m.template);
    const list = bySkill.get(sk) || [];
    list.push(m);
    bySkill.set(sk, list);
  }
  const pickSkills = (...ids: SkillId[]) => ids.flatMap((id) => bySkill.get(id) || []);

  const tikitaka = pickSkills('KILL_PASS', 'PRESS_RESIST');
  const catenaccio = pickSkills('AERIAL_FORTRESS', 'BACKSPACE_COVER', 'SUPER_SAVE', 'MID_VACUUM');
  const blitz = pickSkills('LINE_BREAKER', 'ENGINE_B2B', 'SWEEPER_KEEPER');
  const fantasista = pickSkills('CRACK_DRIBBLE', 'FINESSE_CURVE');
  const headerUnits = pickSkills('TARGET_HEADER');
  const fortressUnits = pickSkills('AERIAL_FORTRESS');

  const styleDefs: SetDeckEffect[] = [
    {
      id: 'style:TIKITAKA',
      category: 'STYLE',
      role: 'STYLE',
      name: '티키타카 오케스트라',
      tierLabel: tikitaka.length >= 6 ? '마스터(6+)' : tikitaka.length >= 4 ? '발동(4+)' : `${tikitaka.length}/4명`,
      count: tikitaka.length,
      targetCount: tikitaka.length < 4 ? 4 : 6,
      allBonus: 0,
      passiveLabel:
        tikitaka.length >= 6 ? 'MID +4 · 카운터저항 +12%p · 스킬 +5%p' : 'MID +2.5 · 카운터저항 +8%p · 스킬 +5%p',
      matchMods:
        tikitaka.length >= 4
          ? {
              midBonus: tikitaka.length >= 6 ? 4 : 2.5,
              counterResistPct: tikitaka.length >= 6 ? 0.12 : 0.08,
              skillTriggerBonusPct: 0.05,
            }
          : undefined,
      description: '스루패스 + 탈압박 보유 선수 4/6명 (중원 지배 & 카운터 무력화)',
      memberUids: tikitaka.map((m) => m.card.uid),
      active: tikitaka.length >= 4,
    },
    {
      id: 'style:CATENACCIO',
      category: 'STYLE',
      role: 'STYLE',
      name: '카테나치오 철벽망',
      tierLabel: catenaccio.length >= 7 ? '마스터(7+)' : catenaccio.length >= 5 ? '발동(5+)' : `${catenaccio.length}/5명`,
      count: catenaccio.length,
      targetCount: catenaccio.length < 5 ? 5 : 7,
      allBonus: 0,
      passiveLabel:
        catenaccio.length >= 7 ? 'DEF +4 · GK +2 · 카운터 +15%p' : 'DEF +2.5 · GK +2 · 카운터 +10%p',
      matchMods:
        catenaccio.length >= 5
          ? {
              defBonus: catenaccio.length >= 7 ? 4 : 2.5,
              gkBonus: 2,
              skillCounterBonusPct: catenaccio.length >= 7 ? 0.15 : 0.1,
            }
          : undefined,
      description: '뒷공간커버·공중요새·슈퍼세이브·진공청소기 5/7명 (수비·선방 특화)',
      memberUids: catenaccio.map((m) => m.card.uid),
      active: catenaccio.length >= 5,
    },
    {
      id: 'style:BLITZ',
      category: 'STYLE',
      role: 'STYLE',
      name: '게겐프레스 질주',
      tierLabel: blitz.length >= 6 ? '마스터(6+)' : blitz.length >= 4 ? '발동(4+)' : `${blitz.length}/4명`,
      count: blitz.length,
      targetCount: blitz.length < 4 ? 4 : 6,
      allBonus: 0,
      passiveLabel:
        blitz.length >= 6
          ? 'ATK +3.5 · 전반 +2 · 체력 -20% · 템포 +8%'
          : 'ATK +2 · 전반 +2 · 체력 -20% · 템포 +8%',
      matchMods:
        blitz.length >= 4
          ? {
              atkBonus: blitz.length >= 6 ? 3.5 : 2,
              firstHalfBonus: 2,
              staminaDrainMult: 0.8,
              tempoBonus: 0.08,
            }
          : undefined,
      description: '라인브레이커·무한엔진·스위퍼키퍼 4/6명 (속공 템포 & 압박)',
      memberUids: blitz.map((m) => m.card.uid),
      active: blitz.length >= 4,
    },
    {
      id: 'style:FANTASISTA',
      category: 'STYLE',
      role: 'STYLE',
      name: '크랙 판타지스타',
      tierLabel: fantasista.length >= 6 ? '마스터(6+)' : fantasista.length >= 4 ? '발동(4+)' : `${fantasista.length}/4명`,
      count: fantasista.length,
      targetCount: fantasista.length < 4 ? 4 : 6,
      allBonus: 0,
      passiveLabel:
        fantasista.length >= 6
          ? 'ATK +4 · 스킬 +13%p · 저항 +6%p'
          : 'ATK +2.5 · 스킬 +9%p · 저항 +6%p',
      matchMods:
        fantasista.length >= 4
          ? {
              atkBonus: fantasista.length >= 6 ? 4 : 2.5,
              skillTriggerBonusPct: fantasista.length >= 6 ? 0.13 : 0.09,
              counterResistPct: 0.06,
            }
          : undefined,
      description: '크랙드리블 + 예리한 감아차기 4/6명 (슈퍼골 & 돌파 폭발)',
      memberUids: fantasista.map((m) => m.card.uid),
      active: fantasista.length >= 4,
    },
  ];

  const airForceActive = headerUnits.length >= 2 && fortressUnits.length >= 2;
  styleDefs.push({
    id: 'style:AIR_FORCE',
    category: 'STYLE',
    role: 'STYLE',
    name: '제공권 쌍두마차',
    tierLabel: airForceActive ? '발동' : `공 ${headerUnits.length}/2 · 수 ${fortressUnits.length}/2`,
    count: Math.min(headerUnits.length, fortressUnits.length),
    targetCount: 2,
    allBonus: 0,
    passiveLabel: "ATK +2 · DEF +2 · 70'+클러치 +3",
    matchMods: airForceActive ? { atkBonus: 2, defBonus: 2, lateClutchBonus: 3 } : undefined,
    description: '타점 높은 헤더 2명+ & 공중 요새 2명+ 동시 보유 (공중 장악)',
    memberUids: [...headerUnits, ...fortressUnits].map((m) => m.card.uid),
    active: airForceActive,
  });

  const activeStyles = styleDefs.filter((s) => s.active).sort((a, b) => b.count - a.count);
  for (const st of activeStyles.slice(0, 2)) {
    effects.push(st);
  }
  const nearStyle = styleDefs
    .filter((s) => !s.active && s.count >= 2)
    .sort((a, b) => b.count / b.targetCount - a.count / a.targetCount)[0];
  if (nearStyle && activeStyles.length < 2) {
    effects.push(nearStyle);
  }

  // =========================================================================
  // LAYER 5: CREATIVE STORY & THEME CHEMISTRIES (up to 2 active)
  // =========================================================================
  const themeDefs: SetDeckEffect[] = [];

  const no10 = members.filter((m) => m.template.jerseyNo === 10);
  if (no10.length >= 2) {
    const active = no10.length >= 3;
    themeDefs.push({
      id: 'theme:NO10',
      category: 'THEME',
      role: 'THEME',
      name: 'No.10 판타지스타 의회',
      tierLabel: active ? `${no10.length}명 집결` : `${no10.length}/3명`,
      count: no10.length,
      targetCount: 3,
      allBonus: active ? 1 : 0,
      passiveLabel: 'MID +2 · 스킬발동 +8%p',
      matchMods: active ? { midBonus: 2, skillTriggerBonusPct: 0.08 } : undefined,
      description: '등번호 10번 에이스 3명 이상 동시 선발',
      memberUids: no10.map((m) => m.card.uid),
      active,
    });
  }

  const no7 = members.filter((m) => m.template.jerseyNo === 7);
  const no9 = members.filter((m) => m.template.jerseyNo === 9);
  if (no7.length >= 1 && no9.length >= 1) {
    const active = no7.length >= 2 && no9.length >= 2;
    themeDefs.push({
      id: 'theme:7_9',
      category: 'THEME',
      role: 'THEME',
      name: '7&9 쌍포의 법칙',
      tierLabel: active ? '2+2 완성' : `#7 ${no7.length}/2 · #9 ${no9.length}/2`,
      count: Math.min(no7.length, no9.length),
      targetCount: 2,
      allBonus: 0,
      passiveLabel: "ATK +3 · 70'+클러치 +2",
      matchMods: active ? { atkBonus: 3, lateClutchBonus: 2 } : undefined,
      description: '등번호 7번 2명+ & 9번 2명+ 동시 배치 (공격 폭발)',
      memberUids: [...no7, ...no9].map((m) => m.card.uid),
      active,
    });
  }

  for (const [cA, cB, label] of RIVAL_PAIRS) {
    const listA = members.filter((m) => m.template.clubId === cA);
    const listB = members.filter((m) => m.template.clubId === cB);
    if (listA.length >= 2 && listB.length >= 2) {
      themeDefs.push({
        id: `theme:RIVAL_${cA}_${cB}`,
        category: 'THEME',
        role: 'THEME',
        name: `금단의 더비: ${label}`,
        tierLabel: `${listA.length}+${listB.length}명`,
        count: Math.min(listA.length, listB.length),
        targetCount: 2,
        allBonus: 2,
        passiveLabel: '스킬발동 +7%p · 템포 +10%',
        matchMods: { skillTriggerBonusPct: 0.07, tempoBonus: 0.1 },
        description: `${CLUBS[cA]?.shortName || cA} 2명+ & ${CLUBS[cB]?.shortName || cB} 2명+ 라이벌 공존`,
        memberUids: [...listA, ...listB].map((m) => m.card.uid),
        active: true,
      });
      break;
    }
  }

  const classicVets = members.filter((m) => m.template.year <= 2008);
  const nextGenStars = members.filter((m) => m.template.year >= 2021);
  if (classicVets.length >= 2 && nextGenStars.length >= 2) {
    const active = classicVets.length >= 4 && nextGenStars.length >= 4;
    themeDefs.push({
      id: 'theme:YOUTH_VET',
      category: 'THEME',
      role: 'THEME',
      name: '세대교체: 클래식 × 넥스트젠',
      tierLabel: active ? `${classicVets.length}+${nextGenStars.length}명` : `구 ${classicVets.length}/4 · 신 ${nextGenStars.length}/4`,
      count: Math.min(classicVets.length, nextGenStars.length),
      targetCount: 4,
      allBonus: active ? 2 : 0,
      passiveLabel: "체력 -16% · 전반 +1.5 · 70'+클러치 +1.5",
      matchMods: active ? { staminaDrainMult: 0.84, firstHalfBonus: 1.5, lateClutchBonus: 1.5 } : undefined,
      description: '2008년 이전 레전드 4명+ & 2021년 이후 현역 스타 4명+ 세대 조화',
      memberUids: [...classicVets, ...nextGenStars].map((m) => m.card.uid),
      active,
    });
  }

  const euroUnits = members.filter((m) => EURO_NATIONS.has(m.template.nation));
  const latamUnits = members.filter((m) => LATAM_NATIONS.has(m.template.nation));
  if (euroUnits.length >= 3 && latamUnits.length >= 3) {
    const active = euroUnits.length >= 4 && latamUnits.length >= 4;
    themeDefs.push({
      id: 'theme:EURO_LATAM',
      category: 'THEME',
      role: 'THEME',
      name: '유럽-남미 대륙 융합',
      tierLabel: active ? `유럽 ${euroUnits.length} · 남미 ${latamUnits.length}` : `${Math.min(euroUnits.length, latamUnits.length)}/4명`,
      count: Math.min(euroUnits.length, latamUnits.length),
      targetCount: 4,
      allBonus: active ? 1 : 0,
      passiveLabel: 'ATK +1.5 · DEF +1.5 · 스킬 +6%p',
      matchMods: active ? { atkBonus: 1.5, defBonus: 1.5, skillTriggerBonusPct: 0.06 } : undefined,
      description: '유럽 국적 4명+ & 남미 국적 4명+ 대륙 전술 결합',
      memberUids: [...euroUnits, ...latamUnits].map((m) => m.card.uid),
      active,
    });
  }

  const asiaUnits = members.filter((m) => m.template.nation === '대한민국' || m.template.nation === '일본');
  if (asiaUnits.length >= 3) {
    const active = asiaUnits.length >= 4;
    themeDefs.push({
      id: 'theme:ASIA_SPARK',
      category: 'THEME',
      role: 'THEME',
      name: '아시아의 불꽃',
      tierLabel: active ? `${asiaUnits.length}명 투혼` : `${asiaUnits.length}/4명`,
      count: asiaUnits.length,
      targetCount: 4,
      allBonus: active ? 2 : 0,
      passiveLabel: '체력 -22% · 자이언트킬러 +2.5',
      matchMods: active ? { staminaDrainMult: 0.78, giantKillerBonus: 2.5 } : undefined,
      description: '대한민국·일본 아시아 스타 4명+ 기동력과 투혼',
      memberUids: asiaUnits.map((m) => m.card.uid),
      active,
    });
  }

  const spineGroups: ('GK' | 'DEF' | 'MID' | 'ATK')[] = ['GK', 'DEF', 'MID', 'ATK'];
  const lv3Spine = spineGroups
    .map((g) => members.find((m) => m.template.posGroup === g && getEffectiveSkillLevel(m.card, m.template) >= 3))
    .filter((x): x is ResolvedLineupSlot => Boolean(x));
  if (lv3Spine.length >= 3) {
    const active = lv3Spine.length === 4;
    themeDefs.push({
      id: 'theme:GOLDEN_SPINE',
      category: 'THEME',
      role: 'THEME',
      name: '황금 4축 척추',
      tierLabel: active ? 'GK·DEF·MID·ATK' : `${lv3Spine.length}/4 포지션`,
      count: lv3Spine.length,
      targetCount: 4,
      allBonus: active ? 1 : 0,
      passiveLabel: '카운터 +7%p · 체력소모 -10%',
      matchMods: active ? { skillCounterBonusPct: 0.07, staminaDrainMult: 0.9 } : undefined,
      description: 'GK·DEF·MID·ATK 각 라인에 스킬 Lv.3+ 코어 선수 1명 이상 보유',
      memberUids: lv3Spine.map((m) => m.card.uid),
      active,
    });
  }

  const nextGenUnits = members.filter(
    (m) => m.template.cardClass === 'WONDERKID' || m.template.cardClass === 'ROOKIE'
  );
  if (nextGenUnits.length >= 2) {
    const active = nextGenUnits.length >= 4;
    themeDefs.push({
      id: 'theme:NEXTGEN_SURGE',
      category: 'THEME',
      role: 'THEME',
      name: '황금 세대 원더키드',
      tierLabel: active ? `${nextGenUnits.length}명 질주` : `${nextGenUnits.length}/4명`,
      count: nextGenUnits.length,
      targetCount: 4,
      allBonus: active ? 1 : 0,
      passiveLabel: '전반 +2.5 · 체력소모 -18% · 템포 +8%',
      matchMods: active ? { firstHalfBonus: 2.5, staminaDrainMult: 0.82, tempoBonus: 0.08 } : undefined,
      description: 'WONDERKID·ROOKIE 신성 클래스 4명+ 폭발적 에너지 시너지',
      memberUids: nextGenUnits.map((m) => m.card.uid),
      active,
    });
  }

  const bigMatchUnits = members.filter(
    (m) =>
      m.template.cardClass === 'CLUTCH' ||
      m.template.cardClass === 'CAPTAIN' ||
      m.template.cardClass === 'UCL_HERO'
  );
  if (bigMatchUnits.length >= 2) {
    const active = bigMatchUnits.length >= 4;
    themeDefs.push({
      id: 'theme:BIG_MATCH_ROYAL',
      category: 'THEME',
      role: 'THEME',
      name: '클러치 · 캡틴 지휘부',
      tierLabel: active ? `${bigMatchUnits.length}명 결전` : `${bigMatchUnits.length}/4명`,
      count: bigMatchUnits.length,
      targetCount: 4,
      allBonus: active ? 1 : 0,
      passiveLabel: "70'+클러치 +3 · 역상성 피해 -35%",
      matchMods: active ? { lateClutchBonus: 3.0, tacticResistPct: 0.35 } : undefined,
      description: 'CLUTCH·CAPTAIN·UCL_HERO 클래스 4명+ 빅매치 지배력',
      memberUids: bigMatchUnits.map((m) => m.card.uid),
      active,
    });
  }

  const darkUnits = members.filter((m) => {
    const cy = CLUB_YEAR_BY_KEY[getClubYearKey(m.template.clubId, m.template.season)];
    return Boolean(cy && cy.underdogBonus >= 5);
  });
  const distinctDarkCy = new Set(darkUnits.map((m) => getClubYearKey(m.template.clubId, m.template.season)));
  if (darkUnits.length >= 2) {
    const active = darkUnits.length >= 4 && distinctDarkCy.size >= 2;
    themeDefs.push({
      id: 'theme:DARK_AGE_UPRISING',
      category: 'THEME',
      role: 'THEME',
      name: '암흑기 반란군',
      tierLabel: active
        ? `${darkUnits.length}명 (${distinctDarkCy.size}시즌)`
        : `${darkUnits.length}/4명 (${distinctDarkCy.size}/2시즌)`,
      count: darkUnits.length,
      targetCount: 4,
      allBonus: active ? 2 : 0,
      passiveLabel: '자이언트킬러 +4.5 · 체력 -15% · 카운터 +8%p',
      matchMods: active
        ? { giantKillerBonus: 4.5, staminaDrainMult: 0.85, skillCounterBonusPct: 0.08 }
        : undefined,
      description: '언더독 보정 +5 이상인 암흑기·약체 시즌 카드 4명+ (2개+ 구단-시즌 혼합)',
      memberUids: darkUnits.map((m) => m.card.uid),
      active,
    });
  }

  const loyalUnits = members.filter((m) => isOneClubLoyalist(m.template.playerId, m.template.clubId));
  const distinctLoyalSeasons = new Set(loyalUnits.map((m) => m.template.season));
  if (loyalUnits.length >= 2) {
    const active = loyalUnits.length >= 4 && distinctLoyalSeasons.size >= 2;
    themeDefs.push({
      id: 'theme:ONE_CLUB_LOYALTY',
      category: 'THEME',
      role: 'THEME',
      name: '원클럽맨 충성심',
      tierLabel: active
        ? `${loyalUnits.length}명 · ${distinctLoyalSeasons.size}시즌`
        : `${loyalUnits.length}/4명 · ${distinctLoyalSeasons.size}/2시즌`,
      count: loyalUnits.length,
      targetCount: 4,
      allBonus: active ? 1 : 0,
      passiveLabel: "70'+클러치 +2.5 · 체력 -15% · 역상성 방어 30%",
      matchMods: active
        ? { lateClutchBonus: 2.5, staminaDrainMult: 0.85, tacticResistPct: 0.3 }
        : undefined,
      description: '동일 구단 5시즌+ 출전 원클럽맨 4명+ (2시즌+ 다연도 편성 시 발동)',
      memberUids: loyalUnits.map((m) => m.card.uid),
      active,
    });
  }

  const activeThemes = themeDefs.filter((t) => t.active).sort((a, b) => b.allBonus - a.allBonus);
  for (const th of activeThemes.slice(0, 2)) {
    effects.push(th);
  }
  const nearTheme = themeDefs
    .filter((t) => !t.active)
    .sort((a, b) => b.count / Math.max(1, b.targetCount) - a.count / Math.max(1, a.targetCount))[0];
  if (nearTheme && activeThemes.length < 2) {
    effects.push(nearTheme);
  }

  // =========================================================================
  // LAYER 6: ENHANCEMENT CHEM (+5/+8) & LEGEND DUOS (cap +3 ALL)
  // =========================================================================
  const silverPlus = members.filter((m) => m.card.enh >= 5);
  const goldPlus = members.filter((m) => m.card.enh >= 8);
  const goldBonus = goldPlus.length >= 11 ? 7 : goldPlus.length >= 6 ? 4 : goldPlus.length >= 3 ? 2 : 0;
  const silverBonus = silverPlus.length >= 11 ? 6 : silverPlus.length >= 8 ? 4 : silverPlus.length >= 5 ? 2 : 0;
  if (goldBonus >= silverBonus && goldPlus.length >= 2) {
    effects.push({
      id: 'enh:gold',
      category: 'ENHANCE',
      role: 'ENHANCE',
      name: '금카 케미 (+8↑)',
      tierLabel: goldPlus.length >= 11 ? '풀금카(11)' : goldPlus.length >= 6 ? '6명' : goldPlus.length >= 3 ? '3명' : `${goldPlus.length}/3명`,
      count: goldPlus.length,
      targetCount: goldPlus.length < 3 ? 3 : goldPlus.length < 6 ? 6 : 11,
      allBonus: goldBonus,
      description: '강화 +8 이상 선발 3/6/11명 달성 시 (+2/+4/+7 ALL)',
      memberUids: goldPlus.map((m) => m.card.uid),
      active: goldBonus > 0,
    });
  } else if (silverPlus.length >= 3) {
    effects.push({
      id: 'enh:silver',
      category: 'ENHANCE',
      role: 'ENHANCE',
      name: '은카 케미 (+5↑)',
      tierLabel: silverPlus.length >= 11 ? '풀은카(11)' : silverPlus.length >= 8 ? '8명' : silverPlus.length >= 5 ? '5명' : `${silverPlus.length}/5명`,
      count: silverPlus.length,
      targetCount: silverPlus.length < 5 ? 5 : silverPlus.length < 8 ? 8 : 11,
      allBonus: silverBonus,
      description: '강화 +5 이상 선발 5/8/11명 달성 시 (+2/+4/+6 ALL)',
      memberUids: silverPlus.map((m) => m.card.uid),
      active: silverBonus > 0,
    });
  }

  const starterByPlayerId = new Map<string, ResolvedLineupSlot>();
  for (const m of members) {
    starterByPlayerId.set(m.template.playerId, m);
  }
  let duoTotal = 0;
  for (const duo of LEGEND_DUOS) {
    if (duoTotal >= 3) break;
    const matched = duo.playerIds.map((pid) => starterByPlayerId.get(pid)).filter(Boolean) as ResolvedLineupSlot[];
    if (matched.length === duo.playerIds.length) {
      const add = Math.min(duo.bonus, 3 - duoTotal);
      duoTotal += add;
      effects.push({
        id: `duo:${duo.id}`,
        category: 'DUO',
        role: 'DUO',
        name: duo.name,
        tierLabel: `${matched.length}인 케미`,
        count: matched.length,
        targetCount: matched.length,
        allBonus: add,
        description: matched.map((m) => m.template.name).join(' · '),
        memberUids: matched.map((m) => m.card.uid),
        active: true,
      });
    }
  }

  const activeEffects = effects.filter((e) => e.active);
  const nearEffects = effects.filter((e) => !e.active);
  const totalAllBonus = activeEffects.reduce((sum, e) => sum + e.allBonus, 0);

  const rawMods = createDefaultMatchMods();
  for (const ef of activeEffects) {
    mergeMatchMods(rawMods, ef.matchMods);
  }
  const matchMods = clampMatchMods(rawMods);

  const buildTags = activeEffects
    .filter((e) => e.role === 'PRIMARY' || e.role === 'PHILOSOPHY' || e.role === 'STYLE' || e.role === 'THEME')
    .slice(0, 4)
    .map((e) => e.name);

  return {
    totalAllBonus,
    effects,
    activeEffects,
    nearEffects,
    matchMods,
    buildTags,
    clubYearSummary,
  };
}

export type AutoBuildMode =
  | 'BEST_OVR'
  | 'CLUB_YEAR'
  | 'DYNASTY_BRIDGE'
  | 'CLUB_ALL'
  | 'DECADE_ALL'
  | 'SINGLE_YEAR'
  | 'UNDERDOG_PURE'
  | 'CREATIVE_MIX'
  | 'ENHANCE_CHEM';

export function autoBuildSquad(
  cards: OwnedCard[],
  formationId: FormationId,
  mode: AutoBuildMode = 'BEST_OVR',
  preferredClubYearKey?: string
): { starters: Record<string, string>; bench: string[] } {
  const form = FORMATIONS[formationId] || FORMATIONS['4-3-3'];
  let targetCyKey = preferredClubYearKey;

  if (mode === 'CLUB_YEAR' && !targetCyKey) {
    const counts = new Map<string, Set<string>>();
    for (const c of cards) {
      const tpl = CARD_BY_ID[c.templateId];
      if (!tpl) continue;
      const key = getClubYearKey(tpl.clubId, tpl.season);
      const set = counts.get(key) || new Set();
      set.add(tpl.playerId);
      counts.set(key, set);
    }
    let bestCount = 0;
    for (const [key, set] of counts.entries()) {
      if (set.size > bestCount) {
        bestCount = set.size;
        targetCyKey = key;
      }
    }
  }

  let dynastyTargetClubId = '';
  let dynastyMinYr = 0;
  let dynastyMaxYr = 0;
  if (mode === 'DYNASTY_BRIDGE') {
    const byClubYr = new Map<string, Map<number, Set<string>>>();
    for (const c of cards) {
      const tpl = CARD_BY_ID[c.templateId];
      if (!tpl) continue;
      const sy = parseSeasonStartYear(tpl.season, tpl.year);
      let ym = byClubYr.get(tpl.clubId);
      if (!ym) {
        ym = new Map<number, Set<string>>();
        byClubYr.set(tpl.clubId, ym);
      }
      let pids = ym.get(sy);
      if (!pids) {
        pids = new Set<string>();
        ym.set(sy, pids);
      }
      pids.add(tpl.playerId);
    }
    const preferredClub = preferredClubYearKey
      ? preferredClubYearKey.includes(':')
        ? preferredClubYearKey.split(':')[0]
        : preferredClubYearKey
      : '';
    let bestScore = -1;
    for (const [cid, ym] of byClubYr.entries()) {
      if (preferredClub && cid !== preferredClub) continue;
      const yrs = [...ym.keys()].sort((a, b) => a - b);
      for (let i = 0; i < yrs.length; i++) {
        const union = new Set<string>(ym.get(yrs[i])!);
        for (let j = i + 1; j < yrs.length; j++) {
          if (yrs[j] - yrs[j - 1] !== 1 || yrs[j] - yrs[i] > 2) break;
          for (const pid of ym.get(yrs[j])!) union.add(pid);
          const spanSeasons = j - i + 1;
          const sc = union.size * 10 + spanSeasons;
          if (sc > bestScore) {
            bestScore = sc;
            dynastyTargetClubId = cid;
            dynastyMinYr = yrs[i];
            dynastyMaxYr = yrs[j];
          }
        }
      }
    }
  }

  let targetClubId = '';
  if (mode === 'CLUB_ALL') {
    if (preferredClubYearKey) {
      targetClubId = preferredClubYearKey.includes(':')
        ? preferredClubYearKey.split(':')[0]
        : preferredClubYearKey;
    } else {
      const clubCounts = new Map<string, Set<string>>();
      for (const c of cards) {
        const tpl = CARD_BY_ID[c.templateId];
        if (!tpl) continue;
        const set = clubCounts.get(tpl.clubId) || new Set();
        set.add(tpl.playerId);
        clubCounts.set(tpl.clubId, set);
      }
      let bestClubCount = 0;
      for (const [cid, set] of clubCounts.entries()) {
        if (set.size > bestClubCount) {
          bestClubCount = set.size;
          targetClubId = cid;
        }
      }
    }
  }

  let targetDecade: DecadeDef | null = null;
  if (mode === 'DECADE_ALL') {
    const explicit = preferredClubYearKey
      ? DECADE_DEFS.find((d) => d.id === preferredClubYearKey)
      : undefined;
    if (explicit) {
      targetDecade = explicit;
    } else {
      let bestCnt = -1;
      let bestOvrSum = -1;
      for (const dec of DECADE_DEFS) {
        const bestByPid = new Map<string, number>();
        for (const c of cards) {
          const tpl = CARD_BY_ID[c.templateId];
          if (!tpl || !dec.match(tpl.year)) continue;
          const curOvr = getEffectiveOvr(c);
          const prevOvr = bestByPid.get(tpl.playerId) || 0;
          if (curOvr > prevOvr) bestByPid.set(tpl.playerId, curOvr);
        }
        const ovrSum = [...bestByPid.values()]
          .sort((a, b) => b - a)
          .slice(0, 11)
          .reduce((s, v) => s + v, 0);
        if (bestByPid.size > bestCnt || (bestByPid.size === bestCnt && ovrSum > bestOvrSum)) {
          bestCnt = bestByPid.size;
          bestOvrSum = ovrSum;
          targetDecade = dec;
        }
      }
    }
  }

  let targetYear = 0;
  let targetEraId = '';
  if (mode === 'SINGLE_YEAR') {
    const byYear = new Map<number, Set<string>>();
    const byEra = new Map<string, Set<string>>();
    const combinedEras = [...DECADE_DEFS, ...ERA_DEFS];
    for (const c of cards) {
      const tpl = CARD_BY_ID[c.templateId];
      if (!tpl) continue;
      const ys = byYear.get(tpl.year) || new Set();
      ys.add(tpl.playerId);
      byYear.set(tpl.year, ys);
      for (const era of combinedEras) {
        if (era.match(tpl.year)) {
          const es = byEra.get(era.id) || new Set();
          es.add(tpl.playerId);
          byEra.set(era.id, es);
        }
      }
    }
    let bestYearCnt = 0;
    for (const [yr, set] of byYear.entries()) {
      if (set.size > bestYearCnt) {
        bestYearCnt = set.size;
        targetYear = yr;
      }
    }
    if (bestYearCnt < 6) {
      let bestEraCnt = 0;
      for (const [eid, set] of byEra.entries()) {
        if (set.size > bestEraCnt) {
          bestEraCnt = set.size;
          targetEraId = eid;
        }
      }
    }
  }

  let dominantCreativeStyleGroup: SkillId[] = [];
  if (mode === 'CREATIVE_MIX') {
    const topCards = cards
      .slice()
      .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a))
      .slice(0, 18);
    const skillGroups: SkillId[][] = [
      ['KILL_PASS', 'PRESS_RESIST'],
      ['CRACK_DRIBBLE', 'FINESSE_CURVE'],
      ['LINE_BREAKER', 'ENGINE_B2B', 'SWEEPER_KEEPER'],
      ['AERIAL_FORTRESS', 'BACKSPACE_COVER', 'SUPER_SAVE', 'MID_VACUUM'],
    ];
    let bestHits = -1;
    for (const sg of skillGroups) {
      const hits = topCards.filter((c) => {
        const tpl = CARD_BY_ID[c.templateId];
        return tpl && sg.includes(getEffectiveSkillId(c, tpl));
      }).length;
      if (hits > bestHits) {
        bestHits = hits;
        dominantCreativeStyleGroup = sg;
      }
    }
  }

  const starters: Record<string, string> = {};
  const usedPlayerIds = new Set<string>();
  const usedUids = new Set<string>();
  const usedClubAllSeasons = new Set<string>();
  const usedDynastySeasons = new Set<string>();
  const usedDecadeYears = new Set<number>();
  const usedDecadeClubs = new Set<string>();
  const pickedNations = new Set<string>();
  const pickedLeagues = new Map<string, number>();

  const sortedSlots = form.slots.slice().sort((a, b) => {
    const scarcity = (p: Position) => (p === 'GK' ? 0 : p === 'CB' ? 1 : p === 'LB' || p === 'RB' ? 2 : 3);
    return scarcity(a.pos) - scarcity(b.pos);
  });

  const scoreCandidate = (card: OwnedCard, slotPos: Position, slotGroup: PosGroup): number => {
    const tpl = CARD_BY_ID[card.templateId];
    if (!tpl) return -999;
    const pen = getPositionPenalty(tpl, slotPos);
    let score = getEffectiveOvr(card, slotPos) * 10;
    if (tpl.pos === slotPos) score += 135;
    else if (pen === 0) score += 110;
    else if (tpl.posGroup === slotGroup) score += 55;
    else score -= 75;
    if (mode === 'CLUB_YEAR' && targetCyKey) {
      const key = getClubYearKey(tpl.clubId, tpl.season);
      if (key === targetCyKey) score += 220;
    } else if (mode === 'DYNASTY_BRIDGE' && dynastyTargetClubId) {
      const sy = parseSeasonStartYear(tpl.season, tpl.year);
      if (tpl.clubId === dynastyTargetClubId && sy >= dynastyMinYr && sy <= dynastyMaxYr) {
        score += 245;
        if (!usedDynastySeasons.has(tpl.season)) score += usedDynastySeasons.size < 2 ? 45 : 22;
      }
    } else if (mode === 'CLUB_ALL' && targetClubId) {
      if (tpl.clubId === targetClubId) {
        score += 235;
        if (!usedClubAllSeasons.has(tpl.season)) score += 18;
      }
    } else if (mode === 'DECADE_ALL' && targetDecade) {
      if (targetDecade.match(tpl.year)) {
        score += 235;
        if (!usedDecadeYears.has(tpl.year)) score += 22;
        if (!usedDecadeClubs.has(tpl.clubId)) score += 12;
      }
    } else if (mode === 'ENHANCE_CHEM') {
      if (card.enh >= 8) score += 260;
      else if (card.enh >= 5) score += 160;
    } else if (mode === 'SINGLE_YEAR') {
      if (targetEraId) {
        const era = [...DECADE_DEFS, ...ERA_DEFS].find((e) => e.id === targetEraId);
        if (era && era.match(tpl.year)) score += 200;
      } else if (tpl.year === targetYear) {
        score += 210;
      }
    } else if (mode === 'UNDERDOG_PURE') {
      if (tpl.cardClass === 'SEASON') score += 150;
      else score -= 60;
      const cy = CLUB_YEAR_BY_KEY[getClubYearKey(tpl.clubId, tpl.season)];
      if (cy && cy.avgBaseOvr <= 85.2) score += 150;
    } else if (mode === 'CREATIVE_MIX') {
      if (!pickedNations.has(tpl.nation)) score += 110;
      if ((pickedLeagues.get(tpl.leagueId) || 0) < 2) score += 85;
      if (tpl.jerseyNo === 10 || tpl.jerseyNo === 7 || tpl.jerseyNo === 9) score += 45;
      if (dominantCreativeStyleGroup.includes(getEffectiveSkillId(card, tpl))) score += 60;
    }
    return score;
  };

  for (const slot of sortedSlots) {
    let bestCard: OwnedCard | null = null;
    let bestScore = -9999;
    for (const card of cards) {
      if (usedUids.has(card.uid)) continue;
      const tpl = CARD_BY_ID[card.templateId];
      if (!tpl || usedPlayerIds.has(tpl.playerId)) continue;
      if ((slot.pos === 'GK') !== (tpl.pos === 'GK')) continue;
      const sc = scoreCandidate(card, slot.pos, slot.group);
      if (sc > bestScore) {
        bestScore = sc;
        bestCard = card;
      }
    }
    if (!bestCard) {
      for (const card of cards) {
        if (usedUids.has(card.uid)) continue;
        const tpl = CARD_BY_ID[card.templateId];
        if (!tpl || usedPlayerIds.has(tpl.playerId)) continue;
        const sc = scoreCandidate(card, slot.pos, slot.group);
        if (sc > bestScore) {
          bestScore = sc;
          bestCard = card;
        }
      }
    }
    if (bestCard) {
      const tpl = CARD_BY_ID[bestCard.templateId]!;
      starters[slot.slotId] = bestCard.uid;
      usedUids.add(bestCard.uid);
      usedPlayerIds.add(tpl.playerId);
      if (tpl.clubId === targetClubId) usedClubAllSeasons.add(tpl.season);
      if (tpl.clubId === dynastyTargetClubId) usedDynastySeasons.add(tpl.season);
      if (targetDecade && targetDecade.match(tpl.year)) {
        usedDecadeYears.add(tpl.year);
        usedDecadeClubs.add(tpl.clubId);
      }
      pickedNations.add(tpl.nation);
      pickedLeagues.set(tpl.leagueId, (pickedLeagues.get(tpl.leagueId) || 0) + 1);
    }
  }

  // Post-selection pairwise optimization: keep the chosen XI (all set-decks intact)
  // while placing every player in their best natural slot.
  const cardByUid = new Map(cards.map((c) => [c.uid, c]));
  const outfieldSlots = form.slots.filter((s) => s.pos !== 'GK' && Boolean(starters[s.slotId]));
  const slotFitScore = (card: OwnedCard, slot: FormationSlot): number => {
    const tpl = CARD_BY_ID[card.templateId];
    if (!tpl) return -9999;
    const pen = getPositionPenalty(tpl, slot.pos);
    return (
      getEffectiveOvr(card, slot.pos) * 10 +
      (tpl.pos === slot.pos ? 60 : pen === 0 ? 40 : tpl.posGroup === slot.group ? 15 : -65)
    );
  };
  for (let pass = 0; pass < 20; pass++) {
    let improved = false;
    for (let i = 0; i < outfieldSlots.length; i++) {
      for (let j = i + 1; j < outfieldSlots.length; j++) {
        const slotA = outfieldSlots[i];
        const slotB = outfieldSlots[j];
        const cardA = cardByUid.get(starters[slotA.slotId]);
        const cardB = cardByUid.get(starters[slotB.slotId]);
        if (!cardA || !cardB) continue;
        const curFit = slotFitScore(cardA, slotA) + slotFitScore(cardB, slotB);
        const swapFit = slotFitScore(cardA, slotB) + slotFitScore(cardB, slotA);
        if (swapFit > curFit) {
          starters[slotA.slotId] = cardB.uid;
          starters[slotB.slotId] = cardA.uid;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }

  const bench: string[] = [];
  const benchPool = cards
    .filter((c) => {
      const tpl = CARD_BY_ID[c.templateId];
      return tpl && !usedUids.has(c.uid) && !usedPlayerIds.has(tpl.playerId) && tpl.pos !== 'GK';
    })
    .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a));

  for (const card of benchPool) {
    if (bench.length >= 5) break;
    const tpl = CARD_BY_ID[card.templateId]!;
    if (usedPlayerIds.has(tpl.playerId)) continue;
    bench.push(card.uid);
    usedUids.add(card.uid);
    usedPlayerIds.add(tpl.playerId);
  }

  return { starters, bench };
}
