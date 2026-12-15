import { CARD_BY_ID, CATALOG } from '../data/catalog';
import { CARD_CLASS_META } from '../data/leaguesMeta';
import { CardTemplate, OwnedCard, SbcChallengeId } from '../types/game';
import { getEffectiveOvr } from './cards';

export interface SbcCheckItem {
  label: string;
  met: boolean;
}

export interface SbcChallengeDef {
  id: SbcChallengeId;
  title: string;
  subtitle: string;
  requiredCount: number;
  requirementText: string;
  rewardText: string;
  badge: string;
  grantedEnh: number;
  rewardBp: number;
  rewardProt: number;
  rewardManuals: number;
}

export const SBC_CHALLENGES: SbcChallengeDef[] = [
  {
    id: 'EURO_BIG_LEAGUES',
    title: '유럽 빅리그 스카우트 챌린지',
    subtitle: '서로 다른 2개 이상 리그 선수를 조합하는 글로벌 오퍼',
    requiredCount: 4,
    requirementText: '카드 4장 · 서로 다른 리그 2개↑ · 평균 적용 OVR 82+',
    rewardText: '수상/스페셜 클래스 카드 1장 + 35,000 BP',
    badge: '글로벌 믹스',
    grantedEnh: 1,
    rewardBp: 35000,
    rewardProt: 0,
    rewardManuals: 0,
  },
  {
    id: 'SILVER_CRAFT_5',
    title: '+5 은카 직행 제련 챌린지',
    subtitle: '+3강 이상 카드를 응축해 즉시 은카(+5) 선수 영입',
    requiredCount: 3,
    requirementText: '카드 3장 · 모든 카드 +3강 이상',
    rewardText: 'OVR 85+ 랜덤 선수 【+5 은카】 1장 확정!',
    badge: '+5 은카 확정',
    grantedEnh: 5,
    rewardBp: 0,
    rewardProt: 0,
    rewardManuals: 1,
  },
  {
    id: 'DERBY_ELITE_MIX',
    title: '빅매치 변주 히어로 영입전',
    subtitle: 'EPL·라리가 주축 조합으로 프라임/클러치/캡틴 획득',
    requiredCount: 4,
    requirementText: '카드 4장 · EPL/라리가 최소 2장 · 평균 적용 OVR 83+',
    rewardText: 'PRIME / CLUTCH / CAPTAIN 1장 + 교본 3개',
    badge: '변주 확정',
    grantedEnh: 1,
    rewardBp: 0,
    rewardProt: 0,
    rewardManuals: 3,
  },
  {
    id: 'NATION_ALLSTAR',
    title: '다국적 올스타 도감 챌린지',
    subtitle: '4개 이상 다른 국적의 선수를 모아 미보유 레전드 해금',
    requiredCount: 4,
    requirementText: '카드 4장 · 국적 모두 상이(4국적) · 평균 적용 OVR 83+',
    rewardText: '미보유 국가대표/UCL 카드 2장 확정',
    badge: '다국적 2장',
    grantedEnh: 1,
    rewardBp: 15000,
    rewardProt: 0,
    rewardManuals: 0,
  },
  {
    id: 'ICON_SHRINE',
    title: '올타임 아이콘 성소 계약',
    subtitle: '시즌 최대 도전 · 최정예 스쿼드를 바쳐 전설 ICON 영입',
    requiredCount: 5,
    requirementText: '카드 5장 · 수상/특수 클래스 2장↑ · 평균 적용 OVR 87+',
    rewardText: '올타임 ICON 확정 1장 + 강화 보호권 1개',
    badge: 'ICON 확정',
    grantedEnh: 1,
    rewardBp: 0,
    rewardProt: 1,
    rewardManuals: 2,
  },
];

function summarizeMaterials(materials: OwnedCard[]) {
  const templates = materials.map((c) => CARD_BY_ID[c.templateId]).filter(Boolean);
  const avgOvr = materials.length
    ? materials.reduce((s, c) => s + getEffectiveOvr(c), 0) / materials.length
    : 0;
  const distinctLeagues = new Set(templates.map((t) => t.leagueId)).size;
  const distinctNations = new Set(templates.map((t) => t.nation)).size;
  const eplOrLaligaCount = templates.filter((t) => t.leagueId === 'EPL' || t.leagueId === 'LALIGA').length;
  const specialCount = templates.filter((t) => CARD_CLASS_META[t.cardClass]?.isAwardOrSpecial).length;
  const allPlus3 = materials.length > 0 && materials.every((c) => c.enh >= 3);
  return {
    templates,
    avgOvr,
    distinctLeagues,
    distinctNations,
    eplOrLaligaCount,
    specialCount,
    allPlus3,
  };
}

export function validateSbcSubmission(
  challengeId: SbcChallengeId,
  materials: OwnedCard[]
): { valid: boolean; checks: SbcCheckItem[] } {
  const def = SBC_CHALLENGES.find((c) => c.id === challengeId) || SBC_CHALLENGES[0];
  const s = summarizeMaterials(materials);
  const hasUnique = new Set(materials.map((m) => m.uid)).size === materials.length;
  const hasCount =
    hasUnique && materials.length === def.requiredCount && materials.every((m) => !m.locked);

  switch (challengeId) {
    case 'EURO_BIG_LEAGUES': {
      const checks: SbcCheckItem[] = [
        { label: `투입 수량 (${materials.length}/${def.requiredCount}장)`, met: hasCount },
        { label: `서로 다른 리그 2개 이상 (현재 ${s.distinctLeagues}개)`, met: s.distinctLeagues >= 2 },
        { label: `평균 적용 OVR 82+ (현재 ${s.avgOvr.toFixed(1)})`, met: materials.length > 0 && s.avgOvr >= 82 },
      ];
      return { valid: checks.every((c) => c.met), checks };
    }
    case 'SILVER_CRAFT_5': {
      const checks: SbcCheckItem[] = [
        { label: `투입 수량 (${materials.length}/${def.requiredCount}장)`, met: hasCount },
        { label: '모든 카드 +3강 이상', met: s.allPlus3 && materials.length === def.requiredCount },
      ];
      return { valid: checks.every((c) => c.met), checks };
    }
    case 'DERBY_ELITE_MIX': {
      const checks: SbcCheckItem[] = [
        { label: `투입 수량 (${materials.length}/${def.requiredCount}장)`, met: hasCount },
        { label: `EPL/라리가 소속 2장 이상 (현재 ${s.eplOrLaligaCount}장)`, met: s.eplOrLaligaCount >= 2 },
        { label: `평균 적용 OVR 83+ (현재 ${s.avgOvr.toFixed(1)})`, met: materials.length > 0 && s.avgOvr >= 83 },
      ];
      return { valid: checks.every((c) => c.met), checks };
    }
    case 'NATION_ALLSTAR': {
      const checks: SbcCheckItem[] = [
        { label: `투입 수량 (${materials.length}/${def.requiredCount}장)`, met: hasCount },
        { label: `서로 다른 국적 4개 이상 (현재 ${s.distinctNations}국적)`, met: s.distinctNations >= 4 },
        { label: `평균 적용 OVR 83+ (현재 ${s.avgOvr.toFixed(1)})`, met: materials.length > 0 && s.avgOvr >= 83 },
      ];
      return { valid: checks.every((c) => c.met), checks };
    }
    case 'ICON_SHRINE': {
      const checks: SbcCheckItem[] = [
        { label: `투입 수량 (${materials.length}/${def.requiredCount}장)`, met: hasCount },
        { label: `수상/특수 클래스 2장 이상 (현재 ${s.specialCount}장)`, met: s.specialCount >= 2 },
        { label: `평균 적용 OVR 87+ (현재 ${s.avgOvr.toFixed(1)})`, met: materials.length > 0 && s.avgOvr >= 87 },
      ];
      return { valid: checks.every((c) => c.met), checks };
    }
  }
}

export function autoPickSbcMaterials(
  challengeId: SbcChallengeId,
  cards: OwnedCard[],
  equippedUids: Set<string>
): OwnedCard[] {
  const def = SBC_CHALLENGES.find((c) => c.id === challengeId);
  if (!def) return [];

  const available = cards
    .filter((c) => !c.locked && !equippedUids.has(c.uid) && Boolean(CARD_BY_ID[c.templateId]))
    .sort((a, b) => getEffectiveOvr(a) - getEffectiveOvr(b) || a.enh - b.enh);

  if (available.length < def.requiredCount) return [];

  if (challengeId === 'SILVER_CRAFT_5') {
    const plus3 = available.filter((c) => c.enh >= 3).slice(0, 3);
    return plus3.length === 3 ? plus3 : [];
  }

  // Greedy pick preferring lowest OVR first that meets rules; if OVR falls short, try descending OVR
  const orders = [available, available.slice().reverse()];
  for (const pool of orders) {
    const picked: OwnedCard[] = [];
    const seenLeagues = new Set<string>();
    const seenNations = new Set<string>();

    if (challengeId === 'EURO_BIG_LEAGUES') {
      for (const c of pool) {
        if (picked.length >= 4) break;
        const t = CARD_BY_ID[c.templateId]!;
        if (seenLeagues.size < 2 && seenLeagues.has(t.leagueId)) continue;
        seenLeagues.add(t.leagueId);
        picked.push(c);
      }
      for (const c of pool) {
        if (picked.length >= 4) break;
        if (!picked.includes(c)) picked.push(c);
      }
    } else if (challengeId === 'NATION_ALLSTAR') {
      for (const c of pool) {
        if (picked.length >= 4) break;
        const t = CARD_BY_ID[c.templateId]!;
        if (seenNations.has(t.nation)) continue;
        seenNations.add(t.nation);
        picked.push(c);
      }
    } else if (challengeId === 'DERBY_ELITE_MIX') {
      const topLeagues = pool.filter((c) => {
        const lid = CARD_BY_ID[c.templateId]!.leagueId;
        return lid === 'EPL' || lid === 'LALIGA';
      });
      for (const c of topLeagues.slice(0, 2)) picked.push(c);
      for (const c of pool) {
        if (picked.length >= 4) break;
        if (!picked.includes(c)) picked.push(c);
      }
    } else if (challengeId === 'ICON_SHRINE') {
      const specials = pool.filter((c) => CARD_CLASS_META[CARD_BY_ID[c.templateId]!.cardClass]?.isAwardOrSpecial);
      for (const c of specials.slice(0, 2)) picked.push(c);
      for (const c of pool) {
        if (picked.length >= 5) break;
        if (!picked.includes(c)) picked.push(c);
      }
    }

    if (picked.length === def.requiredCount && validateSbcSubmission(challengeId, picked).valid) {
      return picked;
    }
  }

  return [];
}

export interface SbcOutcome {
  templates: CardTemplate[];
  grantedEnh: number;
  rewardBp: number;
  rewardManuals: number;
  rewardProt: number;
  consumedUids: string[];
  packName: string;
}

export function executeSbcChallenge(
  challengeId: SbcChallengeId,
  materials: OwnedCard[],
  codex: Record<string, number>,
  rng: () => number = Math.random
): SbcOutcome | null {
  const def = SBC_CHALLENGES.find((c) => c.id === challengeId);
  if (!def) return null;
  if (!validateSbcSubmission(challengeId, materials).valid) return null;

  const pick = (pool: CardTemplate[]) => pool[Math.floor(rng() * pool.length)] || CATALOG[0];
  let templates: CardTemplate[] = [];

  if (challengeId === 'EURO_BIG_LEAGUES') {
    const pool = CATALOG.filter((t) => CARD_CLASS_META[t.cardClass].isAwardOrSpecial && t.ovr >= 86);
    templates = [pick(pool)];
  } else if (challengeId === 'SILVER_CRAFT_5') {
    const pool = CATALOG.filter((t) => t.ovr >= 85 && t.ovr <= 94);
    templates = [pick(pool)];
  } else if (challengeId === 'DERBY_ELITE_MIX') {
    const pool = CATALOG.filter(
      (t) => t.cardClass === 'PRIME' || t.cardClass === 'CLUTCH' || t.cardClass === 'CAPTAIN'
    );
    templates = [pick(pool)];
  } else if (challengeId === 'NATION_ALLSTAR') {
    const pool = CATALOG.filter(
      (t) => (t.leagueId === 'NATIONAL' || t.cardClass === 'UCL_HERO') && !codex[t.id]
    );
    const fallback = CATALOG.filter((t) => t.leagueId === 'NATIONAL' || t.cardClass === 'UCL_HERO');
    const src = pool.length >= 2 ? pool : fallback;
    const first = pick(src);
    const secondPool = src.filter((x) => x.id !== first.id);
    const second = pick(secondPool.length ? secondPool : src);
    templates = [first, second].sort((a, b) => b.ovr - a.ovr);
  } else if (challengeId === 'ICON_SHRINE') {
    const icons = CATALOG.filter((t) => t.cardClass === 'ICON');
    templates = [pick(icons)];
  }

  return {
    templates,
    grantedEnh: def.grantedEnh,
    rewardBp: def.rewardBp,
    rewardManuals: def.rewardManuals,
    rewardProt: def.rewardProt,
    consumedUids: materials.map((m) => m.uid),
    packName: `SBC · ${def.title}`,
  };
}
