import { CLUB_YEAR_BY_KEY, CLUB_YEARS, getClubYearKey } from '../data/catalog';
import { TACTICS } from '../data/leaguesMeta';
import {
  ClubYearMeta,
  FormationId,
  LeagueTeamEntry,
  MatchResult,
  SpecialCupId,
  SpecialCupRun,
  TacticId,
} from '../types/game';
import { aiTeamToSimInput, buildAiTeamEntry } from './league';
import { SimTeamInput } from './matchEngine';
import { ResolvedLineupSlot } from './setDecks';

export interface SpecialCupDef {
  id: SpecialCupId;
  name: string;
  subtitle: string;
  ruleText: string;
  accent: string;
  stageBp: number;
  winBp: number;
  winGems: number;
  winManuals: number;
  winProt: number;
  poolFilter: (cy: ClubYearMeta) => boolean;
}

export const SPECIAL_CUPS: SpecialCupDef[] = [
  {
    id: 'WORLD_CUP',
    name: 'FIFA 월드컵',
    subtitle: '국가대표 & 단일 국적 최강자 토너먼트',
    ruleText: '선발 중 국가대표(NATIONAL) 소속 8명+ 또는 동일 국적 8명+',
    accent: '#fbbf24',
    stageBp: 32000,
    winBp: 280000,
    winGems: 320,
    winManuals: 14,
    winProt: 2,
    poolFilter: (cy) => cy.leagueId === 'NATIONAL',
  },
  {
    id: 'UCL_LEGENDS',
    name: 'UEFA 챔피언스리그',
    subtitle: '순수 클럽 스쿼드 대격돌',
    ruleText: '선발 11명 모두 클럽 카드 편성 (국가대표 카드 0장)',
    accent: '#60a5fa',
    stageBp: 34000,
    winBp: 300000,
    winGems: 350,
    winManuals: 15,
    winProt: 2,
    poolFilter: (cy) => cy.leagueId !== 'NATIONAL',
  },
  {
    id: 'PURE_UNDERDOG',
    name: 'UEFA 유로파리그',
    subtitle: '발롱도르·아이콘 없이 조직력으로 승부하는 클럽 토너먼트',
    ruleText: '발롱/아이콘 0장 & (정규 SEASON 8명+ 또는 언더독 구단 6명+)',
    accent: '#34d399',
    stageBp: 36000,
    winBp: 340000,
    winGems: 380,
    winManuals: 18,
    winProt: 3,
    poolFilter: (cy) => cy.underdogBonus >= 2 || cy.avgBaseOvr <= 85.8,
  },
  {
    id: 'CLASSIC_2000S',
    name: '인터컨티넨탈 컵 (2000s)',
    subtitle: '2000~2010 낭만 시대 최강 팀 결전',
    ruleText: '선발 중 2010년 이하(<=2010) 시즌 선수 8명+',
    accent: '#f472b6',
    stageBp: 32000,
    winBp: 290000,
    winGems: 340,
    winManuals: 15,
    winProt: 2,
    poolFilter: (cy) => cy.year <= 2010,
  },
  {
    id: 'CREATIVE_HYBRID',
    name: 'FIFA 클럽 월드컵',
    subtitle: '다국적·멀티리그 전술 융합의 정점',
    ruleText: '선발 내 서로 다른 국적 6개국+ & 서로 다른 리그 3개+',
    accent: '#c084fc',
    stageBp: 35000,
    winBp: 320000,
    winGems: 360,
    winManuals: 16,
    winProt: 3,
    poolFilter: () => true,
  },
];

export function checkSpecialCupEligibility(
  cupId: SpecialCupId,
  resolved: ResolvedLineupSlot[]
): { eligible: boolean; reason: string; progressText: string } {
  if (resolved.length < 11) {
    return {
      eligible: false,
      reason: '선발 11명을 모두 배치해야 출전할 수 있습니다.',
      progressText: `${resolved.length}/11명`,
    };
  }

  switch (cupId) {
    case 'WORLD_CUP': {
      const natLeagueCnt = resolved.filter((m) => m.template.leagueId === 'NATIONAL').length;
      const byNation = new Map<string, number>();
      for (const m of resolved) {
        byNation.set(m.template.nation, (byNation.get(m.template.nation) || 0) + 1);
      }
      const maxNation = Math.max(0, ...byNation.values());
      const ok = natLeagueCnt >= 8 || maxNation >= 8;
      return {
        eligible: ok,
        reason: ok ? '출전 조건 충족 (국가대표/단일국적 8+)' : '국대 리그 8명+ 또는 동일 국적 8명+ 필요',
        progressText: `국대 ${natLeagueCnt}/8 · 최다국적 ${maxNation}/8`,
      };
    }
    case 'UCL_LEGENDS': {
      const natLeagueCnt = resolved.filter((m) => m.template.leagueId === 'NATIONAL').length;
      const ok = natLeagueCnt === 0;
      return {
        eligible: ok,
        reason: ok ? '출전 조건 충족 (순수 클럽 11인)' : `국가대표 소속 카드 ${natLeagueCnt}장 제외 필요`,
        progressText: `클럽전용 (${11 - natLeagueCnt}/11)`,
      };
    }
    case 'PURE_UNDERDOG': {
      const elites = resolved.filter(
        (m) => m.template.cardClass === 'BALLON' || m.template.cardClass === 'ICON'
      ).length;
      const seasons = resolved.filter((m) => m.template.cardClass === 'SEASON').length;
      const underdogs = resolved.filter((m) => {
        const cy = CLUB_YEAR_BY_KEY[getClubYearKey(m.template.clubId, m.template.season)];
        return Boolean(cy && cy.avgBaseOvr <= 85.2);
      }).length;
      const ok = elites === 0 && (seasons >= 8 || underdogs >= 6);
      return {
        eligible: ok,
        reason: ok
          ? '출전 조건 충족 (언더독·순혈 스쿼드)'
          : elites > 0
          ? `발롱/아이콘 ${elites}장 제외 필요`
          : '정규 SEASON 8명+ 또는 언더독 구단 6명+ 필요',
        progressText: `정규 ${seasons}/8 · 언더독 ${underdogs}/6`,
      };
    }
    case 'CLASSIC_2000S': {
      const classicCnt = resolved.filter((m) => m.template.year <= 2010).length;
      const ok = classicCnt >= 8;
      return {
        eligible: ok,
        reason: ok ? '출전 조건 충족 (2010 이하 8+)' : '2010년 이하 시즌 카드 8명+ 필요',
        progressText: `클래식 ${classicCnt}/8명`,
      };
    }
    case 'CREATIVE_HYBRID': {
      const nations = new Set(resolved.map((m) => m.template.nation)).size;
      const leagues = new Set(resolved.map((m) => m.template.leagueId)).size;
      const ok = nations >= 6 && leagues >= 3;
      return {
        eligible: ok,
        reason: ok ? '출전 조건 충족 (다국적·멀티리그)' : '6개국 이상 & 3개 리그 이상 혼합 필요',
        progressText: `${nations}/6개국 · ${leagues}/3리그`,
      };
    }
  }
}

export function createSpecialCupRun(cupId: SpecialCupId, divisionIdx: number): SpecialCupRun {
  const def = SPECIAL_CUPS.find((c) => c.id === cupId) || SPECIAL_CUPS[0];
  const divEnhBase = Math.min(8, Math.max(2, divisionIdx + 2));
  const candidates = CLUB_YEARS.filter(def.poolFilter);
  const pool = (candidates.length >= 3 ? candidates : CLUB_YEARS).slice().sort(() => Math.random() - 0.5);

  const tacticIds = Object.keys(TACTICS) as TacticId[];
  const formIds: FormationId[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2'];
  const picks = pool.slice(0, 3);
  const opponents: LeagueTeamEntry[] = picks.map((cy, idx) =>
    buildAiTeamEntry(
      `SCUP_${cupId}_${idx}_${cy.clubId}`,
      cy,
      Math.min(10, divEnhBase + idx),
      formIds[idx % formIds.length],
      tacticIds[(idx + divisionIdx) % tacticIds.length]
    )
  );

  return {
    cupId,
    roundIdx: 0,
    opponents,
    results: [],
    completed: false,
    wonCup: false,
  };
}

export function getSpecialCupOpponentSim(run: SpecialCupRun, divisionIdx: number): SimTeamInput {
  const opp = run.opponents[run.roundIdx] || run.opponents[0];
  return aiTeamToSimInput(opp, Math.min(5, divisionIdx + run.roundIdx));
}

export function applySpecialCupMatchResult(
  run: SpecialCupRun,
  match: MatchResult
): {
  nextRun: SpecialCupRun;
  wonMatch: boolean;
  wonCup: boolean;
  rewardBp: number;
  rewardGems: number;
  rewardManuals: number;
  rewardProt: number;
} {
  const def = SPECIAL_CUPS.find((c) => c.id === run.cupId) || SPECIAL_CUPS[0];
  const opp = run.opponents[run.roundIdx] || run.opponents[0];
  const wonMatch = match.isPlayerHome
    ? match.homeScore > match.awayScore || (match.pkScore ? match.pkScore[0] > match.pkScore[1] : false)
    : match.awayScore > match.homeScore || (match.pkScore ? match.pkScore[1] > match.pkScore[0] : false);
  const myScore = match.isPlayerHome ? match.homeScore : match.awayScore;
  const oppScore = match.isPlayerHome ? match.awayScore : match.homeScore;

  const nextResults = [
    ...run.results,
    {
      roundIdx: run.roundIdx,
      oppName: opp.name,
      myScore,
      oppScore,
      won: wonMatch,
      pkScore: match.pkScore,
    },
  ];

  if (!wonMatch) {
    return {
      nextRun: { ...run, results: nextResults, completed: true, wonCup: false },
      wonMatch: false,
      wonCup: false,
      rewardBp: Math.round((def.stageBp * 0.6) / 100) * 100,
      rewardGems: 15,
      rewardManuals: 0,
      rewardProt: 0,
    };
  }

  if (run.roundIdx < 2) {
    return {
      nextRun: {
        ...run,
        roundIdx: (run.roundIdx + 1) as 0 | 1 | 2,
        results: nextResults,
        completed: false,
        wonCup: false,
      },
      wonMatch: true,
      wonCup: false,
      rewardBp: def.stageBp,
      rewardGems: 40,
      rewardManuals: 2,
      rewardProt: 0,
    };
  }

  return {
    nextRun: {
      ...run,
      roundIdx: 2,
      results: nextResults,
      completed: true,
      wonCup: true,
    },
    wonMatch: true,
    wonCup: true,
    rewardBp: def.winBp,
    rewardGems: def.winGems,
    rewardManuals: def.winManuals,
    rewardProt: def.winProt,
  };
}
