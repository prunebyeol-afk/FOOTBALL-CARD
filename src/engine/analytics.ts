import { CARD_BY_ID, CLUB_YEAR_BY_KEY } from '../data/catalog';
import { TACTICS } from '../data/leaguesMeta';
import { findMatchRivalry } from '../data/rivalries';
import {
  H2HRecord,
  LeagueTeamEntry,
  MatchRivalry,
  Position,
  SeasonState,
  SetDeckReport,
  TacticId,
  TacticRecord,
} from '../types/game';
import { getEffectiveOvr } from './cards';
import { aiTeamToSimInput, buildAiTeamEntry, sortStandings } from './league';
import { SimTeamInput, simulateMatch } from './matchEngine';
import { ResolvedLineupSlot } from './setDecks';

export interface SeasonScheduleRoundItem {
  round: number; // 1..18
  isHome: boolean;
  opponent: LeagueTeamEntry;
  rivalry?: MatchRivalry;
  cupCheckpointLabel?: string;
  played: boolean;
  myScore?: number;
  oppScore?: number;
  outcome?: 'W' | 'D' | 'L';
}

export function buildSeasonScheduleView(season: SeasonState): SeasonScheduleRoundItem[] {
  const sorted = sortStandings(season.standings);
  const myRank = sorted.findIndex((s) => s.teamId === 'PLAYER') + 1;
  const myClubId = season.teams.PLAYER?.clubId || '';

  const recentByRound = new Map<number, SeasonState['recentMatches'][number]>();
  for (const m of season.recentMatches) {
    if (m.mode === 'LEAGUE' && m.round) {
      recentByRound.set(m.round, m);
    }
  }

  return season.schedule.map((pairs, idx) => {
    const round = idx + 1;
    const matchPair = pairs.find(([h, a]) => h === 'PLAYER' || a === 'PLAYER');
    const isHome = matchPair ? matchPair[0] === 'PLAYER' : true;
    const oppId = matchPair ? (isHome ? matchPair[1] : matchPair[0]) : 'PLAYER';
    const opponent = season.teams[oppId] || season.teams.PLAYER;
    const oppRank = sorted.findIndex((s) => s.teamId === oppId) + 1;
    const rivalry = findMatchRivalry(
      myClubId,
      opponent.clubId,
      isHome ? myRank : oppRank,
      isHome ? oppRank : myRank,
      round
    );

    const cupCheckpointLabel = round === 6 ? '컵 8강' : round === 12 ? '컵 4강' : round === 18 ? '컵 결승' : undefined;
    const played = round <= season.round;
    const rec = recentByRound.get(round);
    const myScore = rec ? (rec.isPlayerHome ? rec.homeScore : rec.awayScore) : undefined;
    const oppScore = rec ? (rec.isPlayerHome ? rec.awayScore : rec.homeScore) : undefined;
    const outcome: 'W' | 'D' | 'L' | undefined =
      myScore !== undefined && oppScore !== undefined
        ? myScore > oppScore
          ? 'W'
          : myScore < oppScore
          ? 'L'
          : 'D'
        : undefined;

    return {
      round,
      isHome,
      opponent,
      rivalry,
      cupCheckpointLabel,
      played,
      myScore,
      oppScore,
      outcome,
    };
  });
}

export interface SquadWeaknessDiagnostic {
  slotId: string;
  slotPos: Position;
  playerName: string;
  effectiveOvr: number;
  teamAvgOvr: number;
  avgRating: number | null;
  posMismatchPenalty: number;
  severity: 'CRITICAL' | 'WATCH' | 'SOLID';
  advice: string;
}

export interface SquadAnalyticsReport {
  teamAvgOvr: number;
  weakestSlot: SquadWeaknessDiagnostic | null;
  slots: SquadWeaknessDiagnostic[];
  recommendedNextTactic?: {
    tacticId: TacticId;
    name: string;
    reason: string;
  };
  h2hTop: H2HRecord[];
  tacticSummary: { id: TacticId; name: string; record: TacticRecord; winPct: number }[];
}

export function diagnoseSquadWeaknesses(
  resolved: ResolvedLineupSlot[],
  deck: SetDeckReport,
  nextOpponentTactic?: TacticId,
  h2hRecords?: Record<string, H2HRecord>,
  tacticRecords?: Partial<Record<TacticId, TacticRecord>>,
  globalOvrBonus = 0
): SquadAnalyticsReport {
  if (resolved.length === 0) {
    return {
      teamAvgOvr: 0,
      weakestSlot: null,
      slots: [],
      h2hTop: [],
      tacticSummary: [],
    };
  }

  const ovrs = resolved.map((m) => ({
    m,
    eff: getEffectiveOvr(m.card, m.slotPos, deck.totalAllBonus + globalOvrBonus),
  }));
  const teamAvgOvr = Math.round((ovrs.reduce((s, x) => s + x.eff, 0) / ovrs.length) * 10) / 10;

  const slots: SquadWeaknessDiagnostic[] = ovrs
    .map(({ m, eff }) => {
      const gap = eff - teamAvgOvr;
      const gp = m.card.career.gp;
      const avgRating = gp >= 2 ? Math.round((m.card.career.ratingSum / gp) * 100) / 100 : null;
      const posMismatchPenalty = m.template.pos === m.slotPos || m.template.altPos.includes(m.slotPos) ? 0 : 1;
      const severity: SquadWeaknessDiagnostic['severity'] =
        gap <= -4 || posMismatchPenalty > 0 || (avgRating !== null && avgRating < 6.5)
          ? 'CRITICAL'
          : gap <= -1.5
          ? 'WATCH'
          : 'SOLID';

      let advice = '주전 전력 안정';
      if (posMismatchPenalty > 0) advice = `포지션(${m.slotPos}) 부적응 보강 권장`;
      else if (gap <= -4) advice = `팀 평균 대비 ${gap.toFixed(1)} OVR · 최우선 보강 자리`;
      else if (m.card.enh < 5) advice = '+5 은카 강화 또는 이적시장 업그레이드 추천';

      return {
        slotId: m.slotId,
        slotPos: m.slotPos,
        playerName: m.template.name,
        effectiveOvr: eff,
        teamAvgOvr,
        avgRating,
        posMismatchPenalty,
        severity,
        advice,
      };
    })
    .sort((a, b) => a.effectiveOvr - b.effectiveOvr);

  const recommendedNextTactic = nextOpponentTactic
    ? (() => {
        const counterEntry = (Object.keys(TACTICS) as TacticId[]).find(
          (tid) => TACTICS[tid].beats === nextOpponentTactic
        );
        if (!counterEntry) return undefined;
        return {
          tacticId: counterEntry,
          name: TACTICS[counterEntry].name,
          reason: `다음 상대 전술(${TACTICS[nextOpponentTactic].name}) 카운터 우위`,
        };
      })()
    : undefined;

  const h2hTop = Object.values(h2hRecords || {})
    .filter((r) => r.played > 0)
    .sort((a, b) => b.played - a.played || b.won - a.won)
    .slice(0, 8);

  const tacticSummary = (Object.keys(TACTICS) as TacticId[])
    .map((id) => {
      const rec = tacticRecords?.[id] || { played: 0, won: 0, drawn: 0, lost: 0 };
      const winPct = rec.played > 0 ? Math.round((rec.won / rec.played) * 100) : 0;
      return { id, name: TACTICS[id].name, record: rec, winPct };
    })
    .filter((x) => x.record.played > 0)
    .sort((a, b) => b.winPct - a.winPct || b.record.played - a.record.played);

  return {
    teamAvgOvr,
    weakestSlot: slots[0] || null,
    slots,
    recommendedNextTactic,
    h2hTop,
    tacticSummary,
  };
}

export interface DeckSimSeriesSummary {
  targetTitle: string;
  targetEnh: number;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRatePct: number;
  avgGf: number;
  avgGa: number;
  avgPossession: number;
  avgSkillTriggers: number;
  topScorerName?: string;
  topScorerGoals: number;
  scores: { round: number; myScore: number; oppScore: number; result: 'W' | 'D' | 'L' }[];
}

export function runDeckSeriesSimulation(
  playerSim: SimTeamInput,
  targetClubYearKey: string,
  targetEnh: number,
  divisionIdx: number,
  games = 10
): DeckSimSeriesSummary | null {
  const cy = CLUB_YEAR_BY_KEY[targetClubYearKey];
  if (!cy) return null;

  const aiEntry = buildAiTeamEntry(`SIM_${cy.key}`, cy, targetEnh, '4-3-3', 'GEGENPRESS');
  const oppSim = aiTeamToSimInput(aiEntry, divisionIdx);

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let totalGf = 0;
  let totalGa = 0;
  let totalPoss = 0;
  let totalTriggers = 0;
  const scorerMap = new Map<string, number>();
  const scores: DeckSimSeriesSummary['scores'] = [];

  for (let i = 0; i < games; i++) {
    const isHome = i % 2 === 0;
    const res = simulateMatch(isHome ? playerSim : oppSim, isHome ? oppSim : playerSim, {
      mode: 'FRIENDLY',
      isPlayerHome: isHome,
    });
    const myScore = isHome ? res.homeScore : res.awayScore;
    const oppScore = isHome ? res.awayScore : res.homeScore;
    const result: 'W' | 'D' | 'L' = myScore > oppScore ? 'W' : myScore < oppScore ? 'L' : 'D';
    if (result === 'W') wins++;
    else if (result === 'D') draws++;
    else losses++;

    totalGf += myScore;
    totalGa += oppScore;
    totalPoss += isHome ? res.homeStats.possession : res.awayStats.possession;
    totalTriggers += isHome ? res.homeStats.skillTriggers : res.awayStats.skillTriggers;

    const myPlayers = isHome ? res.homePlayers : res.awayPlayers;
    for (const p of myPlayers) {
      if (p.goals > 0) {
        scorerMap.set(p.name, (scorerMap.get(p.name) || 0) + p.goals);
      }
    }
    scores.push({ round: i + 1, myScore, oppScore, result });
  }

  const topScorer = [...scorerMap.entries()].sort((a, b) => b[1] - a[1])[0];
  // Unused CARD_BY_ID guard not needed; return clean summary
  void CARD_BY_ID;

  return {
    targetTitle: cy.title,
    targetEnh,
    games,
    wins,
    draws,
    losses,
    winRatePct: Math.round((wins / Math.max(1, games)) * 100),
    avgGf: Math.round((totalGf / Math.max(1, games)) * 10) / 10,
    avgGa: Math.round((totalGa / Math.max(1, games)) * 10) / 10,
    avgPossession: Math.round(totalPoss / Math.max(1, games)),
    avgSkillTriggers: Math.round((totalTriggers / Math.max(1, games)) * 10) / 10,
    topScorerName: topScorer?.[0],
    topScorerGoals: topScorer?.[1] || 0,
    scores,
  };
}
