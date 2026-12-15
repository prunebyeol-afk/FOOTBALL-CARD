import { ActiveSponsor, GameState, SponsorGoalId, SponsorOffer, SponsorTier } from '../types/game';
import { sortStandings } from './league';

interface SponsorTemplate {
  sponsorName: string;
  tagline: string;
  tier: SponsorTier;
  goalId: SponsorGoalId;
  goalLabel: string;
  target: number;
  baseBp: number;
  baseGems: number;
  baseProt: number;
  baseManuals: number;
}

const SPONSOR_TEMPLATES: SponsorTemplate[] = [
  {
    sponsorName: '스탠다드 뱅크 금융',
    tagline: '안정적인 상위권 안착을 원하는 공식 메인 파트너',
    tier: 'SAFE',
    goalId: 'TOP_TWO',
    goalLabel: '리그 최종 2위 이내 (승격권/상위권)',
    target: 2,
    baseBp: 75000,
    baseGems: 60,
    baseProt: 1,
    baseManuals: 2,
  },
  {
    sponsorName: '메트로 에어라인',
    tagline: '화려한 공격 축구를 후원하는 글로벌 항공사',
    tier: 'SAFE',
    goalId: 'GOAL_MACHINE',
    goalLabel: '18R 누적 팀 득점 32골 이상',
    target: 32,
    baseBp: 80000,
    baseGems: 65,
    baseProt: 0,
    baseManuals: 4,
  },
  {
    sponsorName: '아크틱 시큐리티',
    tagline: '강철 같은 포백과 수문장을 후원하는 보안 파트너',
    tier: 'SAFE',
    goalId: 'IRON_DEFENSE',
    goalLabel: '18R 누적 팀 실점 22골 이하 유지',
    target: 22,
    baseBp: 78000,
    baseGems: 60,
    baseProt: 1,
    baseManuals: 2,
  },
  {
    sponsorName: '아펙스 스포츠 기어',
    tagline: '은카 이상 핵심 코어 육성을 지원하는 테크 브랜드',
    tier: 'CHALLENGE',
    goalId: 'SILVER_CORE',
    goalLabel: '선발 라인업에 +5강(은카) 이상 선수 5명 보유',
    target: 5,
    baseBp: 105000,
    baseGems: 85,
    baseProt: 2,
    baseManuals: 3,
  },
  {
    sponsorName: '노바 에너지 드링크',
    tagline: '리그를 지배하는 압도적 승점 레이스 후원',
    tier: 'CHALLENGE',
    goalId: 'WIN_STREAK_12',
    goalLabel: '리그 단일 시즌 11승 이상 달성',
    target: 11,
    baseBp: 115000,
    baseGems: 95,
    baseProt: 1,
    baseManuals: 4,
  },
  {
    sponsorName: '크라운 럭셔리 워치',
    tagline: '리그 최고의 스트라이커 탄생을 기념하는 파트너',
    tier: 'CHALLENGE',
    goalId: 'GOLDEN_BOOT',
    goalLabel: '아군 선수 단일 시즌 12골 이상 달성',
    target: 12,
    baseBp: 110000,
    baseGems: 90,
    baseProt: 1,
    baseManuals: 4,
  },
  {
    sponsorName: '임페리얼 글로벌 그룹',
    tagline: '오직 우승 트로피만을 요구하는 최고급 메인 스폰서',
    tier: 'HIGH_RISK',
    goalId: 'CHAMPION',
    goalLabel: '디비전 최종 우승 (1위)',
    target: 1,
    baseBp: 165000,
    baseGems: 140,
    baseProt: 2,
    baseManuals: 5,
  },
  {
    sponsorName: '오메가 브로드캐스팅',
    tagline: '컵 대회와 리그를 동시에 빛낼 빅클럽 전용 계약',
    tier: 'HIGH_RISK',
    goalId: 'CUP_GLORY',
    goalLabel: '시즌 컵 결승 진출 또는 우승 (4강 통과)',
    target: 1,
    baseBp: 150000,
    baseGems: 130,
    baseProt: 2,
    baseManuals: 4,
  },
];

export function rollSponsorOffers(seasonNo: number, divisionIdx: number): SponsorOffer[] {
  const mult = 1 + divisionIdx * 0.28;
  const byTier: Record<SponsorTier, SponsorTemplate[]> = {
    SAFE: SPONSOR_TEMPLATES.filter((t) => t.tier === 'SAFE'),
    CHALLENGE: SPONSOR_TEMPLATES.filter((t) => t.tier === 'CHALLENGE'),
    HIGH_RISK: SPONSOR_TEMPLATES.filter((t) => t.tier === 'HIGH_RISK'),
  };

  const tiers: SponsorTier[] = ['SAFE', 'CHALLENGE', 'HIGH_RISK'];
  return tiers.map((tier, idx) => {
    const pool = byTier[tier];
    const tpl = pool[(seasonNo * 5 + divisionIdx * 2 + idx) % pool.length];
    return {
      offerId: `sp_s${seasonNo}_${tpl.goalId}`,
      sponsorName: tpl.sponsorName,
      tagline: tpl.tagline,
      tier: tpl.tier,
      goalId: tpl.goalId,
      goalLabel: tpl.goalLabel,
      target: tpl.target,
      rewardBp: Math.round((tpl.baseBp * mult) / 100) * 100,
      rewardGems: Math.round(tpl.baseGems * (1 + divisionIdx * 0.15)),
      rewardProt: tpl.baseProt,
      rewardManuals: tpl.baseManuals,
    };
  });
}

export interface SponsorProgressView {
  current: number;
  target: number;
  achieved: boolean;
  progressText: string;
}

export function evaluateSponsorProgress(sponsor: ActiveSponsor, state: GameState): SponsorProgressView {
  const standing = state.season.standings.PLAYER;
  const sorted = sortStandings(state.season.standings);
  const rank = sorted.findIndex((s) => s.teamId === 'PLAYER') + 1;
  const completed = state.season.completed;

  switch (sponsor.goalId) {
    case 'CHAMPION': {
      const achieved = completed && rank === 1;
      return {
        current: rank,
        target: 1,
        achieved,
        progressText: `현재 ${rank}위 / 목표 1위${completed ? (achieved ? ' · 달성!' : ' · 미달성') : ' (결산 확정)'}`,
      };
    }
    case 'TOP_TWO': {
      const achieved = completed && rank <= sponsor.target;
      return {
        current: rank,
        target: sponsor.target,
        achieved,
        progressText: `현재 ${rank}위 / 목표 ${sponsor.target}위 이내${completed ? (achieved ? ' · 달성!' : ' · 미달성') : ' (결산 확정)'}`,
      };
    }
    case 'GOAL_MACHINE': {
      const gf = standing?.gf || 0;
      return {
        current: gf,
        target: sponsor.target,
        achieved: gf >= sponsor.target,
        progressText: `${gf} / ${sponsor.target}골`,
      };
    }
    case 'IRON_DEFENSE': {
      const ga = standing?.ga || 0;
      const achieved = completed && ga <= sponsor.target;
      return {
        current: ga,
        target: sponsor.target,
        achieved,
        progressText: `현재 ${ga}실점 (상한 ${sponsor.target}실점)${completed ? (achieved ? ' · 달성!' : ' · 초과') : ''}`,
      };
    }
    case 'SILVER_CORE': {
      const uidSet = new Set(Object.values(state.starters || {}));
      const silverCount = state.cards.filter((c) => uidSet.has(c.uid) && c.enh >= 5).length;
      return {
        current: silverCount,
        target: sponsor.target,
        achieved: silverCount >= sponsor.target,
        progressText: `주전 +5강↑ ${silverCount} / ${sponsor.target}명`,
      };
    }
    case 'WIN_STREAK_12': {
      const won = standing?.won || 0;
      return {
        current: won,
        target: sponsor.target,
        achieved: won >= sponsor.target,
        progressText: `${won} / ${sponsor.target}승`,
      };
    }
    case 'GOLDEN_BOOT': {
      const myTopGoals = Math.max(
        0,
        ...Object.values(state.season.playerLeaders)
          .filter((l) => l.isPlayer)
          .map((l) => l.goals)
      );
      return {
        current: myTopGoals,
        target: sponsor.target,
        achieved: myTopGoals >= sponsor.target,
        progressText: `팀 최고 득점자 ${myTopGoals} / ${sponsor.target}골`,
      };
    }
    case 'CUP_GLORY': {
      const madeFinal =
        state.season.cup.championId === 'PLAYER' ||
        state.season.cup.matches.some((m) => m.roundIdx === 2 && (m.homeTeamId === 'PLAYER' || m.awayTeamId === 'PLAYER'));
      return {
        current: madeFinal ? 1 : 0,
        target: 1,
        achieved: madeFinal,
        progressText:
          state.season.cup.championId === 'PLAYER'
            ? '시즌 컵 우승 달성!'
            : madeFinal
            ? '시즌 컵 결승 진출 완료!'
            : state.season.cup.eliminated
            ? '컵 토너먼트 탈락'
            : '시즌 컵 4강 통과 도전 중',
      };
    }
  }
}
