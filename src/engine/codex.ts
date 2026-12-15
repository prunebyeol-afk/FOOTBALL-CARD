import { CARD_BY_ID, CATALOG, CORE_20_CLUB_IDS, getSeasonEra } from '../data/catalog';
import { CARD_CLASS_META, CLUBS, LEAGUES, LEAGUE_ORDER } from '../data/leaguesMeta';
import { CardClass, GameState, PosGroup } from '../types/game';

export type CodexAxis = 'TOTAL' | 'LEAGUE' | 'AWARD' | 'NATION' | 'ENHANCE' | 'ALBUM' | 'CHRONICLE';

export interface CodexBuffSummary {
  globalOvrBonus: number;
  enhanceRateBonus: number;
  marketSellBonusPct: number;
  matchBpBonusPct: number;
  extraFreePacks: number;
  packAwardLuckPct: number;
}

export interface CodexEntryView {
  id: string;
  axis: CodexAxis;
  title: string;
  subtitle: string;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  buffLabel: string;
  buffDelta: Partial<CodexBuffSummary>;
  reward: {
    bp: number;
    gems: number;
    manuals: number;
    prot?: number;
  };
}

export interface CodexReport {
  entries: CodexEntryView[];
  buffs: CodexBuffSummary;
  claimableCount: number;
  nearEntries: CodexEntryView[];
  summaryStats: {
    uniqueOwned: number;
    totalCatalog: number;
    silverRecorded: number;
    goldRecorded: number;
    albumsDone: number;
  };
}

export function evaluateCodex(
  state: Pick<GameState, 'codex' | 'codexMaxEnh' | 'claimedAlbums' | 'claimedCollections' | 'cards'>
): CodexReport {
  const claimedSet = new Set(state.claimedCollections || []);
  const ownedTemplateIds = new Set(
    Object.entries(state.codex || {})
      .filter(([, cnt]) => cnt > 0)
      .map(([id]) => id)
  );
  for (const c of state.cards || []) {
    ownedTemplateIds.add(c.templateId);
  }

  // Merge recorded max enh + live cards max enh
  const maxEnhMap: Record<string, number> = { ...(state.codexMaxEnh || {}) };
  for (const id of ownedTemplateIds) {
    if (!maxEnhMap[id]) maxEnhMap[id] = 1;
  }
  for (const c of state.cards || []) {
    maxEnhMap[c.templateId] = Math.max(maxEnhMap[c.templateId] || 1, c.enh);
  }

  const ownedTemplates = Array.from(ownedTemplateIds)
    .map((id) => CARD_BY_ID[id])
    .filter(Boolean);

  const uniqueOwned = ownedTemplates.length;
  const silverIds = Object.entries(maxEnhMap).filter(([id, enh]) => enh >= 5 && Boolean(CARD_BY_ID[id])).map(([id]) => id);
  const goldIds = Object.entries(maxEnhMap).filter(([id, enh]) => enh >= 8 && Boolean(CARD_BY_ID[id])).map(([id]) => id);
  const silverRecorded = silverIds.length;
  const goldRecorded = goldIds.length;
  const albumsDone = (state.claimedAlbums || []).length;

  const entries: CodexEntryView[] = [];
  const pushEntry = (
    id: string,
    axis: CodexAxis,
    title: string,
    subtitle: string,
    current: number,
    target: number,
    buffLabel: string,
    buffDelta: Partial<CodexBuffSummary>,
    reward: CodexEntryView['reward']
  ) => {
    const completed = current >= target;
    entries.push({
      id,
      axis,
      title,
      subtitle,
      current: Math.min(current, target),
      target,
      completed,
      claimed: claimedSet.has(id),
      buffLabel,
      buffDelta,
      reward,
    });
  };

  // 1. TOTAL COLLECTION MILESTONES
  const totalMilestones: {
    target: number;
    ovr?: number;
    free?: number;
    bp: number;
    gems: number;
    manuals: number;
    prot?: number;
  }[] = [
    { target: 15, ovr: 1, bp: 25000, gems: 60, manuals: 3 },
    { target: 35, ovr: 1, bp: 45000, gems: 90, manuals: 5, prot: 1 },
    { target: 70, ovr: 1, free: 1, bp: 85000, gems: 150, manuals: 8, prot: 1 },
    { target: 120, ovr: 1, bp: 140000, gems: 220, manuals: 12, prot: 2 },
    { target: 200, ovr: 1, free: 1, bp: 220000, gems: 320, manuals: 16, prot: 2 },
    { target: 320, ovr: 1, bp: 350000, gems: 480, manuals: 25, prot: 3 },
    { target: 500, ovr: 1, bp: 500000, gems: 700, manuals: 35, prot: 4 },
    { target: 750, ovr: 1, free: 1, bp: 750000, gems: 1000, manuals: 50, prot: 5 },
    { target: 1000, ovr: 1, bp: 1000000, gems: 1400, manuals: 65, prot: 6 },
    { target: 1400, ovr: 1, free: 1, bp: 1400000, gems: 1900, manuals: 80, prot: 7 },
    { target: 1700, ovr: 1, free: 1, bp: 1800000, gems: 2400, manuals: 95, prot: 8 },
    { target: 2500, ovr: 1, free: 1, bp: 2600000, gems: 3200, manuals: 120, prot: 10 },
    { target: 4000, ovr: 1, free: 1, bp: 4500000, gems: 5000, manuals: 160, prot: 14 },
  ];
  for (const m of totalMilestones) {
    const buffDelta: Partial<CodexBuffSummary> = {};
    const labels: string[] = [];
    if (m.ovr) {
      buffDelta.globalOvrBonus = m.ovr;
      labels.push(`전선수 OVR +${m.ovr}`);
    }
    if (m.free) {
      buffDelta.extraFreePacks = m.free;
      labels.push(`일일 무료팩 +${m.free}`);
    }
    pushEntry(
      `total:${m.target}`,
      'TOTAL',
      `구단 도감 ${m.target}종 달성`,
      '서로 다른 선수 카드 보유 누적',
      uniqueOwned,
      m.target,
      labels.join(' · '),
      buffDelta,
      { bp: m.bp, gems: m.gems, manuals: m.manuals, prot: m.prot }
    );
  }

  // 2. LEAGUE CODEX (7 leagues)
  const countByLeague = new Map<string, number>();
  for (const t of ownedTemplates) {
    countByLeague.set(t.leagueId, (countByLeague.get(t.leagueId) || 0) + 1);
  }
  for (const lid of LEAGUE_ORDER) {
    const lg = LEAGUES[lid];
    const got = countByLeague.get(lid) || 0;
    pushEntry(
      `lg:${lid}:10`,
      'LEAGUE',
      `${lg.shortName} 스카우트 입문`,
      `${lg.name} 카드 10종 수집`,
      got,
      10,
      '경기 BP +2%',
      { matchBpBonusPct: 2 },
      { bp: 22000, gems: 50, manuals: 3 }
    );
    pushEntry(
      `lg:${lid}:22`,
      'LEAGUE',
      `${lg.shortName} 마스터 컬렉터`,
      `${lg.name} 카드 22종 수집`,
      got,
      22,
      '경기 BP +3% · 팩 수상운 +0.8%',
      { matchBpBonusPct: 3, packAwardLuckPct: 0.8 },
      { bp: 60000, gems: 120, manuals: 6, prot: 1 }
    );
  }

  // 3. AWARD & CLASS CODEX
  const countByClass = new Map<CardClass, number>();
  for (const t of ownedTemplates) {
    countByClass.set(t.cardClass, (countByClass.get(t.cardClass) || 0) + 1);
  }
  const awardTargets: { cls: CardClass; req: number; luck: number; ovr?: number; bp: number; gems: number; manuals: number; prot?: number }[] = [
    { cls: 'TOTS', req: 5, luck: 1.0, bp: 35000, gems: 70, manuals: 4 },
    { cls: 'MVP', req: 4, luck: 1.2, bp: 45000, gems: 90, manuals: 5 },
    { cls: 'SCORER', req: 4, luck: 1.0, bp: 42000, gems: 85, manuals: 5 },
    { cls: 'PLAYMAKER', req: 3, luck: 0.8, bp: 38000, gems: 80, manuals: 4 },
    { cls: 'GOLDEN_GLOVE', req: 3, luck: 0.8, bp: 38000, gems: 80, manuals: 4 },
    { cls: 'UCL_HERO', req: 4, luck: 1.2, bp: 50000, gems: 110, manuals: 6, prot: 1 },
    { cls: 'WONDERKID', req: 5, luck: 1.0, bp: 42000, gems: 90, manuals: 5 },
    { cls: 'RETRO', req: 5, luck: 1.0, bp: 44000, gems: 95, manuals: 5 },
    { cls: 'CAPTAIN', req: 4, luck: 1.2, bp: 55000, gems: 120, manuals: 6, prot: 1 },
    { cls: 'CLUTCH', req: 4, luck: 1.3, bp: 60000, gems: 135, manuals: 6, prot: 1 },
    { cls: 'PRIME', req: 4, luck: 1.5, ovr: 1, bp: 80000, gems: 165, manuals: 7, prot: 1 },
    { cls: 'BALLON', req: 3, luck: 1.5, ovr: 1, bp: 90000, gems: 180, manuals: 8, prot: 1 },
    { cls: 'ICON', req: 4, luck: 1.5, ovr: 1, bp: 120000, gems: 250, manuals: 10, prot: 2 },
  ];
  for (const a of awardTargets) {
    const meta = CARD_CLASS_META[a.cls];
    const buffDelta: Partial<CodexBuffSummary> = { packAwardLuckPct: a.luck };
    const lbls = [`수상카드 확률 +${a.luck}%`];
    if (a.ovr) {
      buffDelta.globalOvrBonus = a.ovr;
      lbls.push(`전선수 OVR +${a.ovr}`);
    }
    pushEntry(
      `award:${a.cls}:${a.req}`,
      'AWARD',
      `${meta.name} 명예관`,
      `${meta.shortName} 클래스 ${a.req}종 보유`,
      countByClass.get(a.cls) || 0,
      a.req,
      lbls.join(' · '),
      buffDelta,
      { bp: a.bp, gems: a.gems, manuals: a.manuals, prot: a.prot }
    );
  }

  // 4. NATION CODEX
  const countByNation = new Map<string, number>();
  for (const t of ownedTemplates) {
    countByNation.set(t.nation, (countByNation.get(t.nation) || 0) + 1);
  }
  const nations: { nation: string; req1: number; req2: number }[] = [
    { nation: '대한민국', req1: 10, req2: 22 },
    { nation: '잉글랜드', req1: 10, req2: 22 },
    { nation: '스페인', req1: 10, req2: 22 },
    { nation: '프랑스', req1: 10, req2: 22 },
    { nation: '브라질', req1: 10, req2: 20 },
    { nation: '아르헨티나', req1: 8, req2: 18 },
    { nation: '독일', req1: 8, req2: 16 },
    { nation: '이탈리아', req1: 8, req2: 16 },
    { nation: '네덜란드', req1: 6, req2: 14 },
    { nation: '포르투갈', req1: 6, req2: 12 },
    { nation: '벨기에', req1: 6, req2: 12 },
    { nation: '크로아티아', req1: 6, req2: 12 },
    { nation: '우루과이', req1: 6, req2: 12 },
    { nation: '콜롬비아', req1: 6, req2: 12 },
    { nation: '일본', req1: 6, req2: 12 },
  ];
  for (const n of nations) {
    const got = countByNation.get(n.nation) || 0;
    pushEntry(
      `nat:${n.nation}:${n.req1}`,
      'NATION',
      `${n.nation} 커넥션 I`,
      `${n.nation} 국적 카드 ${n.req1}종 수집`,
      got,
      n.req1,
      '이적시장 판매가 +0.8%',
      { marketSellBonusPct: 0.8 },
      { bp: 24000, gems: 55, manuals: 3 }
    );
    pushEntry(
      `nat:${n.nation}:${n.req2}`,
      'NATION',
      `${n.nation} 커넥션 II`,
      `${n.nation} 국적 카드 ${n.req2}종 수집`,
      got,
      n.req2,
      '강화 확률 +0.4%',
      { enhanceRateBonus: 0.4 },
      { bp: 65000, gems: 130, manuals: 6, prot: 1 }
    );
  }

  // 5. ENHANCEMENT CODEX (+5 은카 / +8 금카)
  const silverSteps: { req: number; rate: number; bp: number; gems: number; manuals: number; prot?: number }[] = [
    { req: 3, rate: 0.6, bp: 35000, gems: 80, manuals: 4 },
    { req: 8, rate: 0.8, bp: 80000, gems: 150, manuals: 7, prot: 1 },
    { req: 16, rate: 1.0, bp: 150000, gems: 250, manuals: 12, prot: 2 },
    { req: 30, rate: 1.2, bp: 260000, gems: 380, manuals: 18, prot: 3 },
  ];
  for (const s of silverSteps) {
    pushEntry(
      `enh:silver:${s.req}`,
      'ENHANCE',
      `은카(+5) 도감 ${s.req}종`,
      `서로 다른 카드 ${s.req}종 +5 은카 이상 도달`,
      silverRecorded,
      s.req,
      `강화 확률 +${s.rate}%`,
      { enhanceRateBonus: s.rate },
      { bp: s.bp, gems: s.gems, manuals: s.manuals, prot: s.prot }
    );
  }

  const goldSteps: { req: number; rate: number; ovr?: number; bp: number; gems: number; manuals: number; prot: number }[] = [
    { req: 1, rate: 0.5, bp: 70000, gems: 150, manuals: 6, prot: 1 },
    { req: 3, rate: 0.7, ovr: 1, bp: 160000, gems: 280, manuals: 12, prot: 2 },
    { req: 7, rate: 1.0, ovr: 1, bp: 320000, gems: 450, manuals: 20, prot: 3 },
  ];
  for (const g of goldSteps) {
    const buffDelta: Partial<CodexBuffSummary> = { enhanceRateBonus: g.rate };
    const lbls = [`강화 확률 +${g.rate}%`];
    if (g.ovr) {
      buffDelta.globalOvrBonus = g.ovr;
      lbls.push(`전선수 OVR +${g.ovr}`);
    }
    pushEntry(
      `enh:gold:${g.req}`,
      'ENHANCE',
      `금카(+8) 마스터 ${g.req}종`,
      `서로 다른 카드 ${g.req}종 +8 금카 이상 도달`,
      goldRecorded,
      g.req,
      lbls.join(' · '),
      buffDelta,
      { bp: g.bp, gems: g.gems, manuals: g.manuals, prot: g.prot }
    );
  }

  // Position Silver diversity (2 silver+ per PosGroup)
  const silverGroups = new Map<PosGroup, number>();
  for (const id of silverIds) {
    const tpl = CARD_BY_ID[id];
    if (!tpl) continue;
    silverGroups.set(tpl.posGroup, (silverGroups.get(tpl.posGroup) || 0) + 1);
  }
  const posNames: [PosGroup, string][] = [
    ['ATK', '공격수'],
    ['MID', '미드필더'],
    ['DEF', '수비수'],
    ['GK', '골키퍼'],
  ];
  for (const [pg, label] of posNames) {
    pushEntry(
      `enh:pos:${pg}`,
      'ENHANCE',
      `${label} 은카 마스터`,
      `${label} 포지션 서로 다른 2종 +5 이상`,
      silverGroups.get(pg) || 0,
      2,
      '이적시장 판매가 +0.5%',
      { marketSellBonusPct: 0.5 },
      { bp: 40000, gems: 80, manuals: 4 }
    );
  }

  // 6. ALBUM COMPLETION MILESTONES
  const albumSteps = [
    { req: 1, bpPct: 3, free: 0, bp: 30000, gems: 70, manuals: 3 },
    { req: 3, bpPct: 4, free: 0, bp: 75000, gems: 150, manuals: 7, prot: 1 },
    { req: 6, bpPct: 5, free: 1, bp: 150000, gems: 260, manuals: 12, prot: 1 },
    { req: 10, bpPct: 6, free: 0, bp: 240000, gems: 380, manuals: 18, prot: 2 },
    { req: 15, bpPct: 8, free: 1, bp: 380000, gems: 550, manuals: 25, prot: 3 },
    { req: 25, bpPct: 5, free: 0, bp: 520000, gems: 750, manuals: 35, prot: 4 },
    { req: 40, bpPct: 5, free: 1, bp: 800000, gems: 1100, manuals: 50, prot: 5 },
    { req: 60, bpPct: 5, free: 1, bp: 1100000, gems: 1500, manuals: 65, prot: 6 },
    { req: 85, bpPct: 5, free: 1, bp: 1500000, gems: 2000, manuals: 80, prot: 7 },
  ];
  for (const al of albumSteps) {
    const buffDelta: Partial<CodexBuffSummary> = { matchBpBonusPct: al.bpPct };
    const lbls = [`경기 BP +${al.bpPct}%`];
    if (al.free) {
      buffDelta.extraFreePacks = al.free;
      lbls.push(`일일 무료팩 +${al.free}`);
    }
    pushEntry(
      `album:${al.req}`,
      'ALBUM',
      `연도 앨범 ${al.req}개 완성`,
      `구단·국대 연도 앨범 보상 ${al.req}개 수령`,
      albumsDone,
      al.req,
      lbls.join(' · '),
      buffDelta,
      { bp: al.bp, gems: al.gems, manuals: al.manuals, prot: al.prot }
    );
  }

  // 6. CORE 20 CLUBS 4-ERA CHRONICLE (90s, 00s, 10s, 20s)
  const coreClubSet = new Set<string>(CORE_20_CLUB_IDS);
  const coreEraCounts = new Map<string, Record<'90s' | '00s' | '10s' | '20s', number>>();
  for (const cid of CORE_20_CLUB_IDS) {
    coreEraCounts.set(cid, { '90s': 0, '00s': 0, '10s': 0, '20s': 0 });
  }
  for (const id of ownedTemplateIds) {
    const tpl = CARD_BY_ID[id];
    if (!tpl || !coreClubSet.has(tpl.clubId)) continue;
    const counts = coreEraCounts.get(tpl.clubId)!;
    counts[getSeasonEra(tpl.season, tpl.year)] += 1;
  }
  for (const cid of CORE_20_CLUB_IDS) {
    const counts = coreEraCounts.get(cid)!;
    const erasCleared = (['90s', '00s', '10s', '20s'] as const).filter((era) => counts[era] >= 3).length;
    const clubName = CLUBS[cid]?.name || cid;
    pushEntry(
      `chron:${cid}:4era`,
      'CHRONICLE',
      `${clubName} 35년 4연대 연대기`,
      `90s(${Math.min(3, counts['90s'])}/3)·00s(${Math.min(3, counts['00s'])}/3)·10s(${Math.min(3, counts['10s'])}/3)·20s(${Math.min(3, counts['20s'])}/3)`,
      erasCleared,
      4,
      '경기 BP +1% · 매각가 +0.2%',
      { matchBpBonusPct: 1, marketSellBonusPct: 0.2 },
      { bp: 180000, gems: 250, manuals: 12, prot: 2 }
    );
  }

  // Sum active permanent buffs from completed entries (automatic once earned!)
  const rawBuffs: CodexBuffSummary = {
    globalOvrBonus: 0,
    enhanceRateBonus: 0,
    marketSellBonusPct: 0,
    matchBpBonusPct: 0,
    extraFreePacks: 0,
    packAwardLuckPct: 0,
  };

  for (const e of entries) {
    if (!e.completed) continue;
    rawBuffs.globalOvrBonus += e.buffDelta.globalOvrBonus || 0;
    rawBuffs.enhanceRateBonus += e.buffDelta.enhanceRateBonus || 0;
    rawBuffs.marketSellBonusPct += e.buffDelta.marketSellBonusPct || 0;
    rawBuffs.matchBpBonusPct += e.buffDelta.matchBpBonusPct || 0;
    rawBuffs.extraFreePacks += e.buffDelta.extraFreePacks || 0;
    rawBuffs.packAwardLuckPct += e.buffDelta.packAwardLuckPct || 0;
  }

  const buffs: CodexBuffSummary = {
    globalOvrBonus: Math.min(8, rawBuffs.globalOvrBonus),
    enhanceRateBonus: Math.min(6, Math.round(rawBuffs.enhanceRateBonus * 10) / 10),
    marketSellBonusPct: Math.min(8, Math.round(rawBuffs.marketSellBonusPct * 10) / 10),
    matchBpBonusPct: Math.min(30, rawBuffs.matchBpBonusPct),
    extraFreePacks: Math.min(3, rawBuffs.extraFreePacks),
    packAwardLuckPct: Math.min(10, Math.round(rawBuffs.packAwardLuckPct * 10) / 10),
  };

  const claimableCount = entries.filter((e) => e.completed && !e.claimed).length;
  const nearEntries = entries
    .filter((e) => !e.completed)
    .sort((a, b) => b.current / Math.max(1, b.target) - a.current / Math.max(1, a.target))
    .slice(0, 4);

  return {
    entries,
    buffs,
    claimableCount,
    nearEntries,
    summaryStats: {
      uniqueOwned,
      totalCatalog: CATALOG.length,
      silverRecorded,
      goldRecorded,
      albumsDone,
    },
  };
}

export function getCodexEntryById(
  state: Pick<GameState, 'codex' | 'codexMaxEnh' | 'claimedAlbums' | 'claimedCollections' | 'cards'>,
  entryId: string
): CodexEntryView | undefined {
  return evaluateCodex(state).entries.find((e) => e.id === entryId);
}
