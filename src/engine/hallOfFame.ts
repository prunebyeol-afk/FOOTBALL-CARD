import { CARD_BY_ID } from '../data/catalog';
import { CardTemplate, HallOfFameEntry, OwnedCard } from '../types/game';
import { getEffectiveOvr } from './cards';

export const MAX_HOF_SLOTS = 8;

export interface HallOfFameBonuses {
  count: number;
  matchBpBonusPct: number;
  globalOvrBonus: number;
}

export interface HallOfFameEligibility {
  eligible: boolean;
  alreadyInducted: boolean;
  slotsFull: boolean;
  reason: string;
  suggestedTitle: string;
}

export interface CareerRecordRow {
  card: OwnedCard;
  template: CardTemplate;
  value: number;
  avgRating: number;
}

export interface ClubCareerRecords {
  mostApps: CareerRecordRow[];
  topScorers: CareerRecordRow[];
  topAssisters: CareerRecordRow[];
  mostMom: CareerRecordRow[];
  mostCleanSheets: CareerRecordRow[];
  bestAvgRating: CareerRecordRow[];
}

export function getHallOfFameBonuses(entries?: HallOfFameEntry[]): HallOfFameBonuses {
  const count = entries?.length || 0;
  return {
    count,
    matchBpBonusPct: Math.min(15, count * 3),
    globalOvrBonus: count >= 6 ? 2 : count >= 3 ? 1 : 0,
  };
}

export function checkHallOfFameEligibility(
  card: OwnedCard,
  existing: HallOfFameEntry[] = []
): HallOfFameEligibility {
  const tpl = CARD_BY_ID[card.templateId];
  const alreadyInducted = existing.some((e) => e.uid === card.uid);
  if (alreadyInducted) {
    return {
      eligible: false,
      alreadyInducted: true,
      slotsFull: false,
      reason: '이미 명예의 전당에 헌액된 선수입니다.',
      suggestedTitle: '',
    };
  }
  if (existing.length >= MAX_HOF_SLOTS) {
    return {
      eligible: false,
      alreadyInducted: false,
      slotsFull: true,
      reason: `명예의 전당 최대 정원(${MAX_HOF_SLOTS}명)에 도달했습니다.`,
      suggestedTitle: '',
    };
  }

  const c = card.career;
  const hitGoals = c.goals >= 8;
  const hitAssists = c.assists >= 6;
  const hitCs = c.cleanSheets >= 5;
  const hitMom = c.mom >= 4;
  const hitApps = c.gp >= 10;
  const hitEnh = card.enh >= 8;

  const eligible = hitGoals || hitAssists || hitCs || hitMom || hitApps || hitEnh;

  let suggestedTitle = '구단 원클럽 레전드';
  if (hitGoals && c.goals >= c.assists) {
    suggestedTitle = '불멸의 구단 골잡이';
  } else if (hitAssists) {
    suggestedTitle = '황금 패스 마에스트로';
  } else if (hitCs && tpl?.posGroup === 'GK') {
    suggestedTitle = '철벽의 수호신';
  } else if (hitMom) {
    suggestedTitle = '빅매치 지배자';
  } else if (hitEnh) {
    suggestedTitle = '강화 신화의 주역';
  }

  return {
    eligible,
    alreadyInducted: false,
    slotsFull: false,
    reason: eligible
      ? '명예의 전당 헌액 자격 충족!'
      : '통산 10경기↑ · 8골↑ · 6도움↑ · 무실점 5회↑ · MOM 4회↑ · +8강↑ 중 1개 달성 필요',
    suggestedTitle,
  };
}

export function createHallOfFameEntry(
  card: OwnedCard,
  template: CardTemplate,
  seasonNo: number,
  title: string
): HallOfFameEntry {
  const avgRating = card.career.gp > 0 ? Math.round((card.career.ratingSum / card.career.gp) * 100) / 100 : 0;
  return {
    uid: card.uid,
    templateId: template.id,
    playerId: template.playerId,
    name: template.name,
    clubId: template.clubId,
    season: template.season,
    cardClass: template.cardClass,
    pos: template.pos,
    ovr: getEffectiveOvr(card),
    enh: card.enh,
    inductedAt: Date.now(),
    inductedSeason: seasonNo,
    title,
    statsSnapshot: {
      gp: card.career.gp,
      goals: card.career.goals,
      assists: card.career.assists,
      cleanSheets: card.career.cleanSheets,
      mom: card.career.mom,
      avgRating,
    },
  };
}

export function buildClubCareerRecords(cards: OwnedCard[]): ClubCareerRecords {
  const rows: { card: OwnedCard; template: CardTemplate; avgRating: number }[] = [];
  for (const card of cards) {
    const template = CARD_BY_ID[card.templateId];
    if (!template || card.career.gp <= 0) continue;
    rows.push({
      card,
      template,
      avgRating: Math.round((card.career.ratingSum / card.career.gp) * 100) / 100,
    });
  }

  const pickTop = (
    filterFn: (r: (typeof rows)[number]) => boolean,
    valFn: (r: (typeof rows)[number]) => number
  ): CareerRecordRow[] =>
    rows
      .filter(filterFn)
      .sort((a, b) => valFn(b) - valFn(a) || b.avgRating - a.avgRating || b.card.career.gp - a.card.career.gp)
      .slice(0, 5)
      .map((r) => ({
        card: r.card,
        template: r.template,
        value: valFn(r),
        avgRating: r.avgRating,
      }));

  return {
    mostApps: pickTop((r) => r.card.career.gp > 0, (r) => r.card.career.gp),
    topScorers: pickTop((r) => r.card.career.goals > 0, (r) => r.card.career.goals),
    topAssisters: pickTop((r) => r.card.career.assists > 0, (r) => r.card.career.assists),
    mostMom: pickTop((r) => r.card.career.mom > 0, (r) => r.card.career.mom),
    mostCleanSheets: pickTop((r) => r.card.career.cleanSheets > 0, (r) => r.card.career.cleanSheets),
    bestAvgRating: pickTop((r) => r.card.career.gp >= 3, (r) => r.avgRating),
  };
}
