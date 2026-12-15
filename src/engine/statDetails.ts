import { CARD_BY_ID } from '../data/catalog';
import { TACTICS } from '../data/leaguesMeta';
import { CURATED_PROFILES, STAT_FOCUSES } from '../data/playerProfiles';
import {
  BodyType,
  CardTemplate,
  DetailedPlayerStats,
  OwnedCard,
  PlayerProfile,
  PlayerStats,
  PosGroup,
  Position,
  StatFocusId,
  TacticId,
  WorkRate,
} from '../types/game';
import { getEffectiveOvr, getEffectiveStats, getEnhPositionBonus, getStatFocusMultiplier } from './cards';

export { getEnhPositionBonus, getStatFocusMultiplier };

export interface MainStatLabelDef {
  key: keyof PlayerStats;
  short: string;
  label: string;
}

const OUTFIELD_MAIN_LABELS: MainStatLabelDef[] = [
  { key: 'pac', short: 'PAC', label: '스피드 (PAC)' },
  { key: 'sho', short: 'SHO', label: '슈팅 (SHO)' },
  { key: 'pas', short: 'PAS', label: '패스 (PAS)' },
  { key: 'dri', short: 'DRI', label: '드리블 (DRI)' },
  { key: 'def', short: 'DEF', label: '수비 (DEF)' },
  { key: 'phy', short: 'PHY', label: '피지컬 (PHY)' },
];

const GK_MAIN_LABELS: MainStatLabelDef[] = [
  { key: 'pac', short: 'DIV', label: '다이빙 (DIV)' },
  { key: 'sho', short: 'HAN', label: '핸들링 (HAN)' },
  { key: 'pas', short: 'KIC', label: '킥·배급 (KIC)' },
  { key: 'dri', short: 'POS', label: '위치선정 (POS)' },
  { key: 'def', short: 'REF', label: '반응속도 (REF)' },
  { key: 'phy', short: 'CMD', label: '공중·1:1 (CMD)' },
];

export function getMainStatLabels(posGroup: PosGroup): MainStatLabelDef[] {
  return posGroup === 'GK' ? GK_MAIN_LABELS : OUTFIELD_MAIN_LABELS;
}

export function getStatTier(val: number): { tier: 0 | 1 | 2 | 3 | 4 | 5 | 6; className: string } {
  if (val >= 120) return { tier: 6, className: 'stat-t6' };
  if (val >= 110) return { tier: 5, className: 'stat-t5' };
  if (val >= 100) return { tier: 4, className: 'stat-t4' };
  if (val >= 90) return { tier: 3, className: 'stat-t3' };
  if (val >= 80) return { tier: 2, className: 'stat-t2' };
  if (val >= 70) return { tier: 1, className: 'stat-t1' };
  return { tier: 0, className: 'stat-t0' };
}

export const SUBSTAT_GROUPS: {
  title: string;
  mainKey: keyof PlayerStats;
  items: { key: keyof DetailedPlayerStats; label: string }[];
}[] = [
  {
    title: '스피드 · 민첩',
    mainKey: 'pac',
    items: [
      { key: 'sprintSpeed', label: '최고 속력' },
      { key: 'acceleration', label: '가속력' },
      { key: 'reactions', label: '반응 속도' },
    ],
  },
  {
    title: '슈팅 · 결정력',
    mainKey: 'sho',
    items: [
      { key: 'finishing', label: '골 결정력' },
      { key: 'shotPower', label: '슛 파워' },
      { key: 'longShots', label: '중거리 슛' },
      { key: 'positioning', label: '위치 선정' },
      { key: 'volleys', label: '발리 슛' },
      { key: 'penalties', label: '페널티 킥' },
    ],
  },
  {
    title: '패스 · 전개 · 셋피스',
    mainKey: 'pas',
    items: [
      { key: 'vision', label: '시야' },
      { key: 'shortPass', label: '짧은 패스' },
      { key: 'longPass', label: '긴 패스' },
      { key: 'crossing', label: '크로스' },
      { key: 'curve', label: '커브 · 궤적' },
      { key: 'freeKick', label: '프리킥 정확도' },
    ],
  },
  {
    title: '드리블 · 밸런스',
    mainKey: 'dri',
    items: [
      { key: 'dribbling', label: '드리블' },
      { key: 'ballControl', label: '볼 컨트롤' },
      { key: 'agility', label: '민첩성' },
      { key: 'balance', label: '밸런스' },
      { key: 'composure', label: '침착성' },
    ],
  },
  {
    title: '수비 · 제공권',
    mainKey: 'def',
    items: [
      { key: 'marking', label: '대인 마크' },
      { key: 'interceptions', label: '가로채기' },
      { key: 'tackling', label: '스탠딩 태클' },
      { key: 'slidingTackle', label: '슬라이딩 태클' },
      { key: 'heading', label: '헤더' },
    ],
  },
  {
    title: '피지컬 · 투지',
    mainKey: 'phy',
    items: [
      { key: 'stamina', label: '스태미너' },
      { key: 'strength', label: '몸싸움' },
      { key: 'jumping', label: '점프' },
      { key: 'aggression', label: '적극성 · 투지' },
    ],
  },
];

export const GK_SUBSTAT_ITEMS: { key: keyof DetailedPlayerStats; label: string }[] = [
  { key: 'gkDiving', label: 'GK 다이빙' },
  { key: 'gkHandling', label: 'GK 핸들링' },
  { key: 'gkKicking', label: 'GK 킥·배급' },
  { key: 'gkPositioning', label: 'GK 위치선정' },
  { key: 'gkReflexes', label: 'GK 반응속도' },
  { key: 'gkCommand', label: 'GK 1:1 장악' },
  { key: 'reactions', label: '종합 반응속도' },
  { key: 'composure', label: '위기 침착성' },
  { key: 'longPass', label: '정확한 롱킥' },
  { key: 'jumping', label: '공중볼 점프' },
  { key: 'strength', label: '공중 경합 힘' },
  { key: 'aggression', label: '전진 대범함' },
];

export const SUBSTAT_LABEL_MAP: Record<keyof DetailedPlayerStats, string> = (() => {
  const map = {} as Record<keyof DetailedPlayerStats, string>;
  for (const g of SUBSTAT_GROUPS) {
    for (const item of g.items) map[item.key] = item.label;
  }
  for (const item of GK_SUBSTAT_ITEMS) {
    if (!map[item.key]) map[item.key] = item.label;
  }
  return map;
})();

const ATK_DEF_EXCLUDE = new Set<keyof DetailedPlayerStats>(['marking', 'tackling', 'slidingTackle', 'interceptions']);
const DEF_ATK_EXCLUDE = new Set<keyof DetailedPlayerStats>(['finishing', 'volleys', 'penalties', 'longShots']);

export function getTopAndBottomSubStats(
  tpl: Pick<CardTemplate, 'posGroup'>,
  detailed: DetailedPlayerStats
): {
  top4: { key: keyof DetailedPlayerStats; label: string; value: number }[];
  weakest: { key: keyof DetailedPlayerStats; label: string; value: number };
} {
  const list =
    tpl.posGroup === 'GK'
      ? GK_SUBSTAT_ITEMS
      : SUBSTAT_GROUPS.flatMap((g) => g.items);

  const ranked = list
    .map((item) => ({ key: item.key, label: item.label, value: detailed[item.key] }))
    .sort((a, b) => b.value - a.value);

  // Exclude role-opposite extremes so the reported weakness highlights an actionable flaw
  const weakPool = ranked.filter((item) => {
    if (tpl.posGroup === 'ATK') return !ATK_DEF_EXCLUDE.has(item.key);
    if (tpl.posGroup === 'DEF') return !DEF_ATK_EXCLUDE.has(item.key);
    return true;
  });
  const weakest = (weakPool.length ? weakPool : ranked)[(weakPool.length ? weakPool : ranked).length - 1];
  return { top4: ranked.slice(0, 4), weakest };
}

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function inferArchetype(tpl: CardTemplate, skillMoves: number, preferredFoot: 'RIGHT' | 'LEFT'): string {
  if (tpl.posGroup === 'GK') {
    return tpl.skillId === 'SWEEPER_KEEPER' ? '스위퍼형 빌드업 골키퍼' : '슈퍼세이브 수문장';
  }
  if (tpl.pos === 'ST') {
    if (tpl.skillId === 'TARGET_HEADER') return '타겟형 피지컬 스트라이커';
    if (tpl.skillId === 'LINE_BREAKER') return '라인 브레이커 스프린터';
    return '박스 침투 완성형 피니셔';
  }
  if (tpl.pos === 'LW' || tpl.pos === 'RW') {
    if (tpl.skillId === 'FINESSE_CURVE') return `${preferredFoot === 'LEFT' ? '왼발' : '오른발'} 인사이드 커터`;
    if (skillMoves >= 4) return '측면 크랙 드리블러';
    return '직선형 스피드 윙어';
  }
  if (tpl.pos === 'CAM') {
    return tpl.skillId === 'KILL_PASS' ? '창조적 10번 킬패서' : '세컨톱·탈압박 에이스';
  }
  if (tpl.pos === 'CM') {
    if (tpl.skillId === 'ENGINE_B2B') return '박스투박스 무한 엔진';
    return tpl.stats.pas >= 88 ? '딥라잉·템포 마에스트로' : '밸런스형 중앙 미드필더';
  }
  if (tpl.pos === 'CDM') {
    return tpl.stats.def >= tpl.stats.pas ? '포백 보호 진공청소기' : '레지스타 빌드업 홀딩';
  }
  if (tpl.pos === 'LB' || tpl.pos === 'RB') {
    return tpl.stats.pac >= 87 ? '폭풍 오버래핑 윙백' : '밸런스형 수비 풀백';
  }
  return tpl.stats.pac >= 82 ? '스피드 커버형 센터백' : '제공권 파이터 센터백';
}

export function getPlayerProfile(template: CardTemplate): PlayerProfile {
  const curated = CURATED_PROFILES[template.playerId];
  if (curated) {
    return {
      preferredFoot: curated.preferredFoot,
      weakFoot: curated.weakFoot,
      skillMoves: curated.skillMoves,
      atkWorkRate: curated.atkWorkRate,
      defWorkRate: curated.defWorkRate,
      heightCm: curated.heightCm,
      bodyType: curated.bodyType,
      archetype: curated.archetype || inferArchetype(template, curated.skillMoves, curated.preferredFoot),
    };
  }

  const h = hashStr(template.playerId);
  const preferredFoot = h % 100 < (template.pos === 'LB' ? 68 : 20) ? 'LEFT' : 'RIGHT';

  let weakFoot: 1 | 2 | 3 | 4 | 5 = 3;
  if (template.pos === 'GK') weakFoot = h % 5 === 0 ? 4 : 3;
  else if (template.skillId === 'FINESSE_CURVE' && template.stats.sho >= 84) weakFoot = 4;
  else if (template.stats.pas + template.stats.sho >= 172) weakFoot = 4;
  else if (h % 7 === 0) weakFoot = 4;

  let skillMoves: 1 | 2 | 3 | 4 | 5 = 3;
  if (template.pos === 'GK') skillMoves = 1;
  else if (template.pos === 'CB') skillMoves = template.stats.dri >= 78 ? 3 : 2;
  else if (template.skillId === 'CRACK_DRIBBLE' || template.stats.dri >= 87) skillMoves = 4;
  else if (template.posGroup === 'ATK' || template.pos === 'CAM') skillMoves = template.stats.dri >= 82 ? 4 : 3;

  let atkWorkRate: WorkRate = 'MED';
  let defWorkRate: WorkRate = 'MED';
  if (template.pos === 'GK') {
    atkWorkRate = 'MED';
    defWorkRate = 'MED';
  } else if (template.posGroup === 'ATK') {
    atkWorkRate = template.stats.pac >= 82 ? 'HIGH' : 'MED';
    defWorkRate = template.skillId === 'ENGINE_B2B' ? 'HIGH' : template.stats.def >= 55 ? 'MED' : 'LOW';
  } else if (template.pos === 'CDM' || template.pos === 'CB') {
    atkWorkRate = template.pos === 'CDM' && template.stats.pas >= 84 ? 'MED' : h % 3 === 0 ? 'MED' : 'LOW';
    defWorkRate = 'HIGH';
  } else if (template.pos === 'LB' || template.pos === 'RB') {
    atkWorkRate = template.stats.pac >= 85 ? 'HIGH' : 'MED';
    defWorkRate = template.stats.def >= 82 ? 'HIGH' : 'MED';
  } else {
    atkWorkRate = template.stats.sho >= 80 || template.stats.pas >= 85 ? 'HIGH' : 'MED';
    defWorkRate = template.skillId === 'ENGINE_B2B' || template.skillId === 'MID_VACUUM' || template.stats.def >= 78 ? 'HIGH' : 'MED';
  }

  let heightCm = 180;
  if (template.pos === 'GK') heightCm = 185 + (h % 13);
  else if (template.pos === 'CB') heightCm = 182 + (h % 12);
  else if (template.pos === 'ST') {
    heightCm = template.skillId === 'TARGET_HEADER' || template.stats.phy >= 84 ? 184 + (h % 10) : 174 + (h % 12);
  } else if (template.pos === 'LW' || template.pos === 'RW' || template.pos === 'CAM') {
    heightCm = 169 + (h % 14);
  } else {
    heightCm = 173 + (h % 14);
  }

  let bodyType: BodyType = 'NORMAL';
  if (template.pos !== 'GK') {
    if (template.stats.phy >= 86 || heightCm >= 190) bodyType = 'STOCKY';
    else if (template.stats.dri >= 85 && template.stats.phy <= 76) bodyType = 'LEAN';
    else if (heightCm <= 176 && template.stats.phy <= 78) bodyType = 'LEAN';
  } else if (heightCm >= 195 && template.stats.phy <= 84) {
    bodyType = 'LEAN';
  }

  return {
    preferredFoot,
    weakFoot,
    skillMoves,
    atkWorkRate,
    defWorkRate,
    heightCm,
    bodyType,
    archetype: inferArchetype(template, skillMoves, preferredFoot),
  };
}

export function computeDetailedStats(
  template: CardTemplate,
  effectiveMain: PlayerStats,
  enh = 1,
  statFocus?: StatFocusId
): DetailedPlayerStats {
  // Compute base card authenticity strictly on pure [25, 99] scale from template.stats
  const b = template.stats;
  const micro = (key: string) => (hashStr(`${template.playerId}:${key}`) % 5) - 2; // -2..+2 deterministic per player
  const clampBase = (v: number) => Math.max(25, Math.min(99, Math.round(v)));
  const clampFinal = (v: number) => Math.max(25, Math.min(145, Math.round(v)));
  const isGk = template.pos === 'GK';
  const profile = getPlayerProfile(template);
  const roleKey = isGk || template.posGroup === 'DEF' ? b.def : template.posGroup === 'MID' ? b.pas : b.sho;

  const base: DetailedPlayerStats = {
    sprintSpeed:
      b.pac +
      (template.pos === 'LB' || template.pos === 'RB' ? 1 : 0) +
      (profile.heightCm >= 184 ? 2 : profile.heightCm <= 176 ? -1 : 0) +
      micro('ss'),
    acceleration:
      b.pac +
      (template.pos === 'LW' || template.pos === 'RW' ? 2 : 0) +
      (profile.heightCm <= 176 ? 3 : profile.heightCm >= 184 ? -2 : 0) +
      micro('ac'),
    reactions: template.ovr * 0.5 + roleKey * 0.3 + b.dri * 0.2 + micro('re'),

    finishing: b.sho + (template.pos === 'ST' ? 3 : template.pos === 'LW' || template.pos === 'RW' ? 1 : -4) + micro('fn'),
    shotPower: b.sho * 0.72 + b.phy * 0.28 + micro('sp'),
    longShots:
      b.sho * 0.78 +
      b.pas * 0.22 +
      (template.posGroup === 'MID' ? 2 : template.pos === 'ST' ? -4 : 0) +
      micro('ls'),
    positioning:
      b.sho * 0.55 +
      b.pac * 0.25 +
      b.pas * 0.2 +
      (template.pos === 'ST' ? 4 : template.posGroup === 'DEF' ? -10 : 0) +
      micro('ps'),
    volleys: b.sho * 0.65 + b.dri * 0.25 + b.pas * 0.1 + (template.pos === 'ST' || template.pos === 'CAM' ? 2 : -3) + micro('vl'),
    penalties: b.sho * 0.62 + b.pas * 0.23 + template.ovr * 0.15 + (template.pos === 'ST' || template.pos === 'CAM' ? 3 : -2) + micro('pk'),

    vision: b.pas + (template.pos === 'CAM' || template.pos === 'CM' ? 3 : template.pos === 'CB' ? -5 : 0) + micro('vi'),
    shortPass: b.pas + (template.posGroup === 'MID' ? 2 : 0) + micro('shp'),
    longPass: b.pas + (template.pos === 'CDM' || template.pos === 'CM' || template.pos === 'CB' ? 2 : -2) + micro('lp'),
    crossing:
      b.pas * 0.76 +
      b.pac * 0.12 +
      b.dri * 0.12 +
      (template.pos === 'LB' || template.pos === 'RB' || template.pos === 'LW' || template.pos === 'RW'
        ? 4
        : template.pos === 'CAM' || template.pos === 'CM'
        ? -3
        : template.pos === 'CB' || template.pos === 'ST'
        ? -10
        : -4) +
      micro('cr'),
    curve: b.pas * 0.6 + b.sho * 0.22 + b.dri * 0.18 + (template.pos === 'LW' || template.pos === 'RW' ? 3 : 0) + micro('cv'),
    freeKick:
      b.pas * 0.56 +
      b.sho * 0.34 +
      b.dri * 0.1 +
      (template.pos === 'CAM' || template.pos === 'CM' || template.pos === 'LW' || template.pos === 'RW' ? 2 : -4) +
      micro('fk'),

    dribbling: b.dri + (template.pos === 'LW' || template.pos === 'RW' ? 2 : -1) + micro('dr'),
    ballControl: b.dri * 0.7 + b.pas * 0.3 + micro('bc'),
    agility: b.dri * 0.65 + b.pac * 0.35 + (template.posGroup === 'DEF' ? -3 : 1) + micro('ag'),
    balance:
      b.dri * 0.55 +
      b.pac * 0.25 +
      b.phy * 0.2 +
      (template.pos === 'CAM' || template.pos === 'LW' || template.pos === 'RW' ? 3 : 0) +
      micro('bl'),
    composure: template.ovr * 0.52 + roleKey * 0.28 + b.dri * 0.2 + micro('cp'),

    marking: b.def + (template.pos === 'CB' ? 3 : template.posGroup === 'ATK' ? -6 : 0) + micro('mk'),
    interceptions: b.def * 0.75 + b.pas * 0.25 + (template.pos === 'CDM' ? 3 : 0) + micro('it'),
    tackling: b.def + (template.pos === 'CB' || template.pos === 'CDM' ? 3 : 0) + micro('tk'),
    slidingTackle:
      b.def * 0.85 +
      b.pac * 0.15 +
      (template.pos === 'CB' || template.pos === 'LB' || template.pos === 'RB' || template.pos === 'CDM' ? 3 : -4) +
      micro('sl'),
    // Attackers head using SHO/PHY/OVR rather than DEF so top headers like Ronaldo/Drogba shine accurately
    heading:
      (template.posGroup === 'ATK'
        ? b.sho * 0.44 + b.phy * 0.46 + template.ovr * 0.1 + (template.pos === 'ST' ? 4 : -1)
        : template.posGroup === 'DEF'
        ? b.def * 0.48 + b.phy * 0.42 + template.ovr * 0.1 + (template.pos === 'CB' ? 4 : -4)
        : b.phy * 0.5 + b.def * 0.28 + b.sho * 0.22 - 4) + micro('hd'),

    stamina: b.phy * 0.68 + b.pac * 0.32 + (template.pos === 'LB' || template.pos === 'RB' || template.pos === 'CM' ? 4 : 0) + micro('st'),
    strength: b.phy + (template.pos === 'CB' || template.pos === 'ST' ? 2 : template.pos === 'LW' || template.pos === 'RW' ? -5 : 0) + micro('sr'),
    jumping: b.phy * 0.54 + b.pac * 0.24 + template.ovr * 0.22 + (template.pos === 'CB' || template.pos === 'GK' ? 3 : 0) + micro('jp'),
    aggression:
      b.phy * 0.42 +
      b.def * 0.22 +
      24 +
      (profile.defWorkRate === 'HIGH' ? 4 : profile.defWorkRate === 'LOW' ? -4 : 0) +
      micro('aggr'),

    gkDiving: isGk ? b.pac + 1 + micro('gkd') : 30 + micro('gkd'),
    gkHandling: isGk ? b.sho + micro('gkh') : 30 + micro('gkh'),
    gkKicking: isGk ? b.pas + micro('gkk') : 32 + micro('gkk'),
    gkPositioning: isGk ? b.dri + 1 + micro('gkp') : 30 + micro('gkp'),
    gkReflexes: isGk ? b.def + 1 + micro('gkr') : 30 + micro('gkr'),
    gkCommand: isGk ? b.phy + micro('gkc') : 28 + micro('gkc'),
  };

  // Skill signature adjustments on base card
  switch (template.skillId) {
    case 'LINE_BREAKER':
      base.sprintSpeed += 3;
      base.acceleration += 2;
      base.positioning += 3;
      break;
    case 'FINESSE_CURVE':
      base.curve += 5;
      base.finishing += 3;
      base.longShots += 3;
      break;
    case 'TARGET_HEADER':
      base.heading += 6;
      base.jumping += 5;
      base.positioning += 2;
      break;
    case 'CRACK_DRIBBLE':
      base.dribbling += 4;
      base.agility += 4;
      base.ballControl += 3;
      break;
    case 'KILL_PASS':
      base.vision += 5;
      base.longPass += 4;
      base.curve += 3;
      break;
    case 'PRESS_RESIST':
      base.ballControl += 4;
      base.composure += 5;
      base.shortPass += 3;
      break;
    case 'ENGINE_B2B':
      base.stamina += 6;
      base.interceptions += 3;
      base.reactions += 2;
      break;
    case 'BACKSPACE_COVER':
      base.sprintSpeed += 3;
      base.interceptions += 4;
      base.reactions += 3;
      break;
    case 'AERIAL_FORTRESS':
      base.heading += 5;
      base.jumping += 5;
      base.strength += 3;
      break;
    case 'MID_VACUUM':
      base.interceptions += 5;
      base.tackling += 4;
      base.marking += 3;
      break;
    case 'SUPER_SAVE':
      base.gkReflexes += 3;
      base.gkDiving += 2;
      base.gkPositioning += 2;
      break;
    case 'SWEEPER_KEEPER':
      base.gkKicking += 4;
      base.gkCommand += 3;
      base.reactions += 3;
      break;
  }

  // Apply Physical Frame Coupling (height & bodyType) for outfield realism
  if (!isGk) {
    const clampDelta = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const hDiff = profile.heightCm - 181;
    base.heading += clampDelta(Math.round(hDiff * 0.42), -8, 8);
    base.jumping += clampDelta(Math.round(hDiff * 0.16), -4, 4);
    base.strength += clampDelta(Math.round(hDiff * 0.22), -4, 4);
    base.balance += clampDelta(Math.round(-hDiff * 0.38), -7, 7);
    base.agility += clampDelta(Math.round(-hDiff * 0.28), -6, 6);

    if (profile.bodyType === 'LEAN') {
      base.agility += 3;
      base.balance += 2;
      base.strength -= 3;
    } else if (profile.bodyType === 'STOCKY') {
      base.strength += 4;
      base.aggression += 2;
      base.balance += 1;
      base.agility -= 3;
    }
  }

  // Apply Card Class Differentiation
  switch (template.cardClass) {
    case 'WONDERKID':
    case 'ROOKIE':
      base.acceleration += 3;
      base.agility += 3;
      base.balance += 2;
      base.composure -= 3;
      break;
    case 'CLUTCH':
    case 'UCL_HERO':
      base.composure += 4;
      base.reactions += 3;
      base.penalties += 3;
      base.volleys += 2;
      break;
    case 'CAPTAIN':
      base.composure += 3;
      base.aggression += 3;
      base.reactions += 2;
      base.shortPass += 2;
      break;
    case 'PRIME':
    case 'BALLON':
    case 'ICON':
      base.composure += 3;
      base.reactions += 2;
      base.vision += 2;
      base.finishing += 2;
      break;
    case 'RETRO':
      base.vision += 2;
      base.curve += 2;
      base.volleys += 2;
      break;
    case 'SCORER':
      base.finishing += 3;
      base.positioning += 3;
      base.volleys += 2;
      break;
    case 'PLAYMAKER':
      base.vision += 3;
      base.crossing += 3;
      base.freeKick += 2;
      base.shortPass += 2;
      break;
    case 'GOLDEN_GLOVE':
      base.gkReflexes += 3;
      base.gkPositioning += 3;
      base.composure += 2;
      break;
  }

  // Apply curated signature & era-specific biases on base card
  const curated = CURATED_PROFILES[template.playerId];
  if (curated?.subBias) {
    for (const [k, delta] of Object.entries(curated.subBias) as [keyof DetailedPlayerStats, number][]) {
      base[k] += delta;
    }
  }
  if (curated?.eraBias) {
    const eraAdj = curated.eraBias(template.year);
    for (const [k, delta] of Object.entries(eraAdj) as [keyof DetailedPlayerStats, number][]) {
      base[k] += delta;
    }
  }

  // Stage A: Lock pure +1 base stats strictly to realistic [25, 99]
  for (const k of Object.keys(base) as (keyof DetailedPlayerStats)[]) {
    base[k] = clampBase(base[k]);
  }

  // Stage B: Apply enhancement, team-deck, and StatFocus deltas above pure base
  const m = effectiveMain;
  const d = {
    pac: m.pac - b.pac,
    sho: m.sho - b.sho,
    pas: m.pas - b.pas,
    dri: m.dri - b.dri,
    def: m.def - b.def,
    phy: m.phy - b.phy,
  };
  const dReact = Math.round(d.dri * 0.4 + d.pac * 0.3 + (isGk || template.posGroup === 'DEF' ? d.def : d.sho) * 0.3);
  const dCompo = Math.round(d.dri * 0.35 + (isGk || template.posGroup === 'DEF' ? d.def : d.pas) * 0.35 + d.sho * 0.15 + d.pac * 0.15);
  const dHead = template.posGroup === 'ATK' ? Math.round(d.sho * 0.45 + d.phy * 0.55) : Math.round(d.def * 0.5 + d.phy * 0.5);

  const out: DetailedPlayerStats = {
    sprintSpeed: base.sprintSpeed + d.pac,
    acceleration: base.acceleration + d.pac,
    reactions: base.reactions + dReact,

    finishing: base.finishing + d.sho,
    shotPower: base.shotPower + Math.round(d.sho * 0.75 + d.phy * 0.25),
    longShots: base.longShots + Math.round(d.sho * 0.8 + d.pas * 0.2),
    positioning: base.positioning + Math.round(d.sho * 0.7 + d.pac * 0.3),
    volleys: base.volleys + d.sho,
    penalties: base.penalties + d.sho,

    vision: base.vision + d.pas,
    shortPass: base.shortPass + d.pas,
    longPass: base.longPass + d.pas,
    crossing: base.crossing + d.pas,
    curve: base.curve + d.pas,
    freeKick: base.freeKick + d.pas,

    dribbling: base.dribbling + d.dri,
    ballControl: base.ballControl + d.dri,
    agility: base.agility + Math.round(d.dri * 0.7 + d.pac * 0.3),
    balance: base.balance + Math.round(d.dri * 0.7 + d.phy * 0.3),
    composure: base.composure + dCompo,

    marking: base.marking + d.def,
    interceptions: base.interceptions + d.def,
    tackling: base.tackling + d.def,
    slidingTackle: base.slidingTackle + d.def,
    heading: base.heading + dHead,

    stamina: base.stamina + d.phy,
    strength: base.strength + d.phy,
    jumping: base.jumping + d.phy,
    aggression: base.aggression + Math.round(d.phy * 0.65 + d.def * 0.35),

    gkDiving: isGk ? base.gkDiving + d.pac : base.gkDiving,
    gkHandling: isGk ? base.gkHandling + d.sho : base.gkHandling,
    gkKicking: isGk ? base.gkKicking + d.pas : base.gkKicking,
    gkPositioning: isGk ? base.gkPositioning + d.dri : base.gkPositioning,
    gkReflexes: isGk ? base.gkReflexes + d.def : base.gkReflexes,
    gkCommand: isGk ? base.gkCommand + d.phy : base.gkCommand,
  };

  const focusDef = statFocus ? STAT_FOCUSES[statFocus] : undefined;
  if (focusDef) {
    const mult = getStatFocusMultiplier(enh);
    for (const [k, delta] of Object.entries(focusDef.subBonus) as [keyof DetailedPlayerStats, number][]) {
      out[k] += Math.round(delta * mult);
    }
  }

  for (const k of Object.keys(out) as (keyof DetailedPlayerStats)[]) {
    out[k] = clampFinal(out[k]);
  }
  return out;
}

export function getDetailedStats(
  card: Pick<OwnedCard, 'templateId' | 'enh' | 'statFocus'>,
  setDeckBonus = 0,
  slotPos?: Position
): DetailedPlayerStats {
  const tpl = CARD_BY_ID[card.templateId];
  const effectiveMain = getEffectiveStats(card, setDeckBonus, slotPos);
  if (!tpl) {
    return {
      sprintSpeed: 70, acceleration: 70, reactions: 70,
      finishing: 70, shotPower: 70, longShots: 70, positioning: 70, volleys: 70, penalties: 70,
      vision: 70, shortPass: 70, longPass: 70, crossing: 70, curve: 70, freeKick: 70,
      dribbling: 70, ballControl: 70, agility: 70, balance: 70, composure: 70,
      marking: 70, interceptions: 70, tackling: 70, slidingTackle: 70, heading: 70,
      stamina: 70, strength: 70, jumping: 70, aggression: 70,
      gkDiving: 70, gkHandling: 70, gkKicking: 70, gkPositioning: 70, gkReflexes: 70, gkCommand: 70,
    };
  }
  return computeDetailedStats(tpl, effectiveMain, card.enh, card.statFocus);
}

export function calcPositionSubScore(posGroup: PosGroup, d: DetailedPlayerStats): number {
  if (posGroup === 'ATK') {
    return (
      d.finishing * 0.22 +
      d.positioning * 0.20 +
      d.sprintSpeed * 0.18 +
      d.dribbling * 0.14 +
      d.composure * 0.11 +
      d.volleys * 0.08 +
      d.balance * 0.07
    );
  }
  if (posGroup === 'MID') {
    return (
      d.vision * 0.18 +
      d.shortPass * 0.20 +
      d.longPass * 0.14 +
      d.ballControl * 0.15 +
      d.stamina * 0.10 +
      d.interceptions * 0.09 +
      d.crossing * 0.07 +
      d.balance * 0.07
    );
  }
  if (posGroup === 'DEF') {
    return (
      d.marking * 0.19 +
      d.tackling * 0.19 +
      d.interceptions * 0.16 +
      d.slidingTackle * 0.10 +
      d.heading * 0.10 +
      d.strength * 0.09 +
      d.sprintSpeed * 0.09 +
      d.aggression * 0.08
    );
  }
  return (
    d.gkReflexes * 0.26 +
    d.gkDiving * 0.22 +
    d.gkPositioning * 0.22 +
    d.gkHandling * 0.16 +
    d.gkKicking * 0.07 +
    d.gkCommand * 0.07
  );
}

export function calcTacticAffinityFromPlayers(
  players: { group: PosGroup; detailed: DetailedPlayerStats }[],
  tacticId: TacticId
): { bonus: number; pct: number; note: string } {
  const outfield = players.filter((p) => p.group !== 'GK');
  if (!outfield.length) {
    return { bonus: 0, pct: 70, note: `${TACTICS[tacticId].name} 적합 스탯 분석 대기` };
  }

  let metric = 80;
  let note = '';
  const avg = (fn: (d: DetailedPlayerStats) => number) =>
    outfield.reduce((s, p) => s + fn(p.detailed), 0) / outfield.length;

  switch (tacticId) {
    case 'POSSESSION':
      metric = avg((d) => (d.shortPass + d.ballControl + d.composure + d.balance) / 4);
      note = '짧은 패스·볼컨트롤·침착·밸런스 기준';
      break;
    case 'GEGENPRESS':
      metric = avg((d) => (d.stamina + d.interceptions + d.acceleration + d.aggression) / 4);
      note = '스태미너·가로채기·가속·적극성 기준';
      break;
    case 'COUNTER':
      metric = avg((d) => (d.sprintSpeed + d.acceleration + d.longPass + d.positioning) / 4);
      note = '최고속력·가속력·긴 패스·침투 기준';
      break;
    case 'WING_PLAY':
      metric = avg((d) => (d.crossing + d.curve + d.agility + d.heading) / 4);
      note = '크로스·커브·민첩·헤더 기준';
      break;
    case 'LOW_BLOCK':
      metric = avg((d) => (d.marking + d.strength + d.slidingTackle + d.positioning) / 4);
      note = '대인마크·몸싸움·슬라이딩·위치선정 기준';
      break;
  }

  // Centered around ~81: positive bonus up to +2.0 when detailed affinity averages 93+
  const rawBonus = (metric - 81) * 0.16;
  const bonus = Math.max(-0.6, Math.min(2.0, Math.round(rawBonus * 100) / 100));
  const pct = Math.max(50, Math.min(100, Math.round(70 + (metric - 81) * 2.2)));
  return { bonus, pct, note };
}

export function evaluateSquadStatProfile(
  resolved: { slotPos: Position; card: OwnedCard; template: CardTemplate }[],
  tactic: TacticId,
  totalBonus: number
): {
  atk: number;
  mid: number;
  def: number;
  gk: number;
  avgStats: PlayerStats;
  tacticAffinityPct: number;
  tacticAffinityBonus: number;
  affinityNote: string;
} {
  if (!resolved.length) {
    return {
      atk: 75,
      mid: 75,
      def: 75,
      gk: 75,
      avgStats: { pac: 75, sho: 75, pas: 75, dri: 75, def: 75, phy: 75 },
      tacticAffinityPct: 70,
      tacticAffinityBonus: 0,
      affinityNote: '선발 선수를 배치하면 라인 능력치와 전술 궁합이 계산됩니다.',
    };
  }

  const enriched = resolved.map((m) => {
    const ovr = getEffectiveOvr(m.card, m.slotPos, totalBonus);
    const detailed = getDetailedStats(m.card, totalBonus, m.slotPos);
    const main = getEffectiveStats(m.card, totalBonus, m.slotPos);
    return {
      group: m.template.posGroup,
      ovr,
      detailed,
      main,
      blended: ovr * 0.5 + calcPositionSubScore(m.template.posGroup, detailed) * 0.5,
    };
  });

  const avgLine = (g: PosGroup) => {
    const list = enriched.filter((e) => e.group === g);
    if (!list.length) return 75;
    return Math.round((list.reduce((s, e) => s + e.blended, 0) / list.length) * 10) / 10;
  };

  const sumMain = { pac: 0, sho: 0, pas: 0, dri: 0, def: 0, phy: 0 };
  for (const e of enriched) {
    sumMain.pac += e.main.pac;
    sumMain.sho += e.main.sho;
    sumMain.pas += e.main.pas;
    sumMain.dri += e.main.dri;
    sumMain.def += e.main.def;
    sumMain.phy += e.main.phy;
  }
  const n = enriched.length;
  const avgStats: PlayerStats = {
    pac: Math.round(sumMain.pac / n),
    sho: Math.round(sumMain.sho / n),
    pas: Math.round(sumMain.pas / n),
    dri: Math.round(sumMain.dri / n),
    def: Math.round(sumMain.def / n),
    phy: Math.round(sumMain.phy / n),
  };

  const aff = calcTacticAffinityFromPlayers(enriched, tactic);

  return {
    atk: avgLine('ATK'),
    mid: avgLine('MID'),
    def: avgLine('DEF'),
    gk: avgLine('GK'),
    avgStats,
    tacticAffinityPct: aff.pct,
    tacticAffinityBonus: aff.bonus,
    affinityNote: aff.note,
  };
}

export interface FeelMeter {
  key: 'dribble' | 'pace' | 'physical' | 'kick';
  label: string;
  score: number;
  tag: string;
}

export interface PlayerFeelProfile {
  meters: FeelMeter[];
  feelTags: string[];
}

/** Translate physical frame, detailed sub-stats, and weak foot into human-readable in-game feel. */
export function computePlayerFeelProfile(
  template: Pick<CardTemplate, 'pos' | 'posGroup' | 'skillId'>,
  detailed: DetailedPlayerStats,
  profile: PlayerProfile
): PlayerFeelProfile {
  const clampScore = (v: number) => Math.max(40, Math.min(135, Math.round(v)));

  if (template.posGroup === 'GK') {
    const reflex = clampScore(detailed.gkReflexes * 0.55 + detailed.gkDiving * 0.45);
    const stable = clampScore(detailed.gkPositioning * 0.55 + detailed.gkHandling * 0.45);
    const sweeper = clampScore(detailed.gkKicking * 0.55 + detailed.longPass * 0.25 + detailed.reactions * 0.2);
    const command = clampScore(detailed.gkCommand * 0.5 + detailed.jumping * 0.25 + detailed.strength * 0.25);
    const feelTags: string[] = [];
    if (sweeper >= 85 || template.skillId === 'SWEEPER_KEEPER') feelTags.push('스위퍼 빌드업 롱킥');
    if (reflex >= 90) feelTags.push('동물적 슈퍼세이브');
    if (profile.heightCm >= 193) feelTags.push(`${profile.heightCm}cm 장신 리치`);
    if (stable >= 88) feelTags.push('안정적 핸들링·위치선정');
    return {
      meters: [
        { key: 'dribble', label: '반사신경·선방', score: reflex, tag: reflex >= 94 ? '거미손 슈퍼세이브' : reflex >= 86 ? '민첩 반응' : '안정 수문' },
        { key: 'pace', label: '위치·안정감', score: stable, tag: stable >= 92 ? '철벽 캐칭' : '안정적 위치' },
        { key: 'physical', label: '1:1·공중 장악', score: command, tag: command >= 90 ? '박스 지배자' : '대인 저지' },
        { key: 'kick', label: '빌드업·킥', score: sweeper, tag: sweeper >= 88 ? '전술 스위퍼 키퍼' : '정석 배급' },
      ],
      feelTags: feelTags.slice(0, 4),
    };
  }

  const frameDribMod =
    (profile.bodyType === 'LEAN' ? 3 : profile.bodyType === 'STOCKY' ? -4 : 0) +
    (profile.heightCm <= 175 ? 2 : profile.heightCm >= 190 ? -3 : 0);
  const dribbleScore = clampScore(
    detailed.agility * 0.3 +
      detailed.balance * 0.25 +
      detailed.dribbling * 0.25 +
      detailed.ballControl * 0.2 +
      frameDribMod
  );
  const paceScore = clampScore(detailed.acceleration * 0.45 + detailed.sprintSpeed * 0.4 + detailed.positioning * 0.15);
  const hPhysMod = Math.max(-4, Math.min(4, Math.round((profile.heightCm - 181) * 0.25)));
  const physicalScore = clampScore(
    detailed.strength * 0.35 + detailed.heading * 0.25 + detailed.jumping * 0.2 + detailed.aggression * 0.2 + hPhysMod
  );

  const isDef = template.posGroup === 'DEF';
  const kickScore = clampScore(
    isDef
      ? detailed.longPass * 0.34 + detailed.crossing * 0.3 + detailed.shortPass * 0.22 + detailed.shotPower * 0.14
      : detailed.finishing * 0.28 +
          detailed.shotPower * 0.2 +
          detailed.longShots * 0.18 +
          detailed.curve * 0.17 +
          detailed.freeKick * 0.17 +
          (profile.weakFoot === 5 ? 4 : profile.weakFoot <= 2 ? -3 : 0)
  );

  const dribTag =
    dribbleScore >= 102
      ? '초월 버터'
      : dribbleScore >= 91
      ? '최상급 버터'
      : dribbleScore >= 82
      ? '부드러운 터치'
      : dribbleScore >= 73
      ? '표준 밸런스'
      : '묵직한 탱크';
  const paceTag =
    paceScore >= 102 ? '음속 스프린터' : paceScore >= 91 ? '폭발적 침투' : paceScore >= 82 ? '기동력 양호' : '템포 조율형';
  const physTag =
    physicalScore >= 98
      ? '압도적 타점·경합'
      : physicalScore >= 86
      ? '강력한 몸싸움'
      : physicalScore >= 75
      ? '균형 잡힌 경합'
      : '경량 테크니션';
  const kickTag = isDef
    ? kickScore >= 86
      ? '후방 빌드업 장인'
      : kickScore >= 77
      ? '안정적 전진 배급'
      : '대인 수비 집중'
    : kickScore >= 96 && profile.weakFoot === 5
    ? '양발 5★ 무결점 킥'
    : detailed.curve >= 92 || detailed.freeKick >= 92
    ? '감아차기·셋피스 장인'
    : detailed.shotPower >= 92
    ? '대포알 슈팅'
    : kickScore >= 84
    ? '정밀 마무리'
    : '연계·팀플레이';

  const feelTags: string[] = [];
  if (profile.weakFoot >= 5) feelTags.push('양발 5★ 완성');
  else if (profile.weakFoot <= 2) feelTags.push(`${profile.preferredFoot === 'LEFT' ? '왼발' : '오른발'} 원풋 특화`);
  if (profile.bodyType === 'LEAN' && detailed.balance >= 88 && profile.heightCm <= 177) {
    feelTags.push('저중심 버터 체감');
  } else if (profile.bodyType === 'STOCKY' && detailed.strength >= 88) {
    feelTags.push(`${profile.heightCm}cm 피지컬 탱크`);
  }
  if (detailed.freeKick >= 92) feelTags.push('프리킥 스페셜리스트');
  if (detailed.crossing >= 91) feelTags.push('택배 크로스 배급');
  if (detailed.heading >= 88 && detailed.jumping >= 86) feelTags.push('공중 타점 지배');
  if (detailed.stamina >= 92 && profile.defWorkRate === 'HIGH') feelTags.push('무한 활동량 엔진');
  if (detailed.positioning >= 93 && detailed.finishing >= 90) feelTags.push('라인 침투 스나이퍼');

  return {
    meters: [
      { key: 'dribble', label: '드리블 체감', score: dribbleScore, tag: dribTag },
      { key: 'pace', label: '침투·속도', score: paceScore, tag: paceTag },
      { key: 'physical', label: '경합·제공권', score: physicalScore, tag: physTag },
      { key: 'kick', label: isDef ? '전개·크로스' : '슈팅·킥', score: kickScore, tag: kickTag },
    ],
    feelTags: feelTags.slice(0, 4),
  };
}
