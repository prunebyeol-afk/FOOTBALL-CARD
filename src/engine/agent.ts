import { CARD_BY_ID, CATALOG } from '../data/catalog';
import { CARD_CLASS_META } from '../data/leaguesMeta';
import { AgentRecipeId, CardTemplate, OwnedCard } from '../types/game';
import { getEffectiveOvr } from './cards';

export interface AgentRecipeDef {
  id: AgentRecipeId;
  title: string;
  subtitle: string;
  requiredCount: number;
  requirementText: string;
  rewardText: string;
  badge: string;
}

export const AGENT_RECIPES: AgentRecipeDef[] = [
  {
    id: 'UNOWNED_CODEX',
    title: '미보유 도감 저격 의뢰',
    subtitle: '도감 빈 칸을 채우는 스페셜 에이전트 계약',
    requiredCount: 4,
    requirementText: '기본 OVR 82 이상 카드 4장',
    rewardText: '미보유 선수 카드 2장 확정',
    badge: '도감 저격',
  },
  {
    id: 'AWARD_PROMOTE',
    title: '수상 클래스 승격 트레이드',
    subtitle: '발롱도르·MVP·아이콘 등 희귀 클래스로 교환',
    requiredCount: 3,
    requirementText: '적용 OVR 86+ 또는 +3 이상 카드 3장',
    rewardText: '수상/아이콘 카드 1장 + 훈련 교본 2개',
    badge: '수상 확정',
  },
  {
    id: 'PROT_TICKET',
    title: '강화 보호권 보급 계약',
    subtitle: '중간 강화 카드(+4↑)를 보호권과 BP로 전환',
    requiredCount: 2,
    requirementText: '+4 단계 이상 카드 2장',
    rewardText: '강화 보호권 1개 + 25,000 BP',
    badge: '보호권',
  },
  {
    id: 'MANUAL_SUPPLY',
    title: '잉여 카드 교본 전환',
    subtitle: '남는 일반/중복 카드를 스킬·특성 교본으로 소각',
    requiredCount: 5,
    requirementText: '제한 없음 (잠금·출전 제외 아무 카드 5장)',
    rewardText: '훈련 교본 5개 + 10,000 BP',
    badge: '재료 정리',
  },
];

export function canCardFitAgentRecipe(card: OwnedCard, recipeId: AgentRecipeId): boolean {
  const tpl = CARD_BY_ID[card.templateId];
  if (!tpl) return false;
  if (recipeId === 'UNOWNED_CODEX') return tpl.ovr >= 82;
  if (recipeId === 'AWARD_PROMOTE') return getEffectiveOvr(card) >= 86 || card.enh >= 3;
  if (recipeId === 'PROT_TICKET') return card.enh >= 4;
  return true;
}

export function autoPickAgentMaterials(
  recipeId: AgentRecipeId,
  cards: OwnedCard[],
  equippedUids: Set<string>
): OwnedCard[] {
  const def = AGENT_RECIPES.find((r) => r.id === recipeId);
  if (!def) return [];

  const eligible = cards
    .filter((c) => !c.locked && !equippedUids.has(c.uid) && canCardFitAgentRecipe(c, recipeId))
    .sort((a, b) => getEffectiveOvr(a) - getEffectiveOvr(b) || a.enh - b.enh);

  return eligible.length >= def.requiredCount ? eligible.slice(0, def.requiredCount) : [];
}

export interface AgentTradeOutcome {
  templates: CardTemplate[];
  rewardBp: number;
  rewardManuals: number;
  rewardProt: number;
  consumedUids: string[];
  packName: string;
}

export function executeAgentTrade(
  recipeId: AgentRecipeId,
  materials: OwnedCard[],
  codex: Record<string, number>,
  rng: () => number = Math.random
): AgentTradeOutcome | null {
  const def = AGENT_RECIPES.find((r) => r.id === recipeId);
  if (!def || materials.length < def.requiredCount) return null;

  const chosen = materials.slice(0, def.requiredCount);
  if (new Set(chosen.map((c) => c.uid)).size !== chosen.length) {
    return null;
  }
  if (chosen.some((c) => c.locked || !canCardFitAgentRecipe(c, recipeId))) {
    return null;
  }
  const consumedUids = chosen.map((c) => c.uid);

  const pickOne = (pool: CardTemplate[]) => pool[Math.floor(rng() * pool.length)] || CATALOG[0];

  if (recipeId === 'UNOWNED_CODEX') {
    const unowned = CATALOG.filter((t) => !codex[t.id]);
    const pool = unowned.length >= 2 ? unowned : CATALOG.filter((t) => CARD_CLASS_META[t.cardClass].isAwardOrSpecial);
    const first = pickOne(pool);
    const secondPool = pool.filter((t) => t.id !== first.id);
    const second = pickOne(secondPool.length ? secondPool : pool);
    return {
      templates: [first, second].sort((a, b) => b.ovr - a.ovr),
      rewardBp: 0,
      rewardManuals: 0,
      rewardProt: 0,
      consumedUids,
      packName: '에이전트 · 미보유 도감 저격 계약',
    };
  }

  if (recipeId === 'AWARD_PROMOTE') {
    const iconPool = CATALOG.filter((t) => t.cardClass === 'ICON' || t.cardClass === 'BALLON');
    const awardPool = CATALOG.filter((t) => CARD_CLASS_META[t.cardClass].isAwardOrSpecial && t.ovr >= 87);
    const pulled = rng() < 0.18 && iconPool.length ? pickOne(iconPool) : pickOne(awardPool.length ? awardPool : CATALOG);
    return {
      templates: [pulled],
      rewardBp: 0,
      rewardManuals: 2,
      rewardProt: 0,
      consumedUids,
      packName: '에이전트 · 수상 클래스 승격 계약',
    };
  }

  if (recipeId === 'PROT_TICKET') {
    return {
      templates: [],
      rewardBp: 25000,
      rewardManuals: 0,
      rewardProt: 1,
      consumedUids,
      packName: '에이전트 · 강화 보호권 보급',
    };
  }

  return {
    templates: [],
    rewardBp: 10000,
    rewardManuals: 5,
    rewardProt: 0,
    consumedUids,
    packName: '에이전트 · 훈련 교본 보급',
  };
}
