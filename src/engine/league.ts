import { CARD_BY_ID, CLUB_YEARS } from '../data/catalog';
import { CARD_CLASS_META, DIVISIONS, FORMATIONS, TACTICS } from '../data/leaguesMeta';
import { findMatchRivalry } from '../data/rivalries';
import {
  ClubYearMeta,
  CupMatch,
  CupState,
  FormationId,
  LeagueStanding,
  LeagueTeamEntry,
  MatchResult,
  PlayoffResult,
  PosGroup,
  SeasonAwardPlayer,
  SeasonAwardsSummary,
  SeasonPlayerLeader,
  SeasonState,
  SetDeckMatchMods,
  TacticId,
} from '../types/game';
import { getEffectiveOvr, getPositionPenalty } from './cards';
import { getPosGroup } from '../data/leagues/builder';
import { SimParticipant, SimTeamInput, simulateMatch } from './matchEngine';
import { ResolvedLineupSlot, createDefaultMatchMods, evaluateSetDecks } from './setDecks';

function buildAiRoster(cy: ClubYearMeta, targetEnh: number, formationId: FormationId) {
  const form = FORMATIONS[formationId] || FORMATIONS['4-3-3'];
  const cards = cy.cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
  const usedPlayerIds = new Set<string>();
  const roster: LeagueTeamEntry['roster'] = [];

  for (const slot of form.slots) {
    const candidates = cards
      .filter((c) => !usedPlayerIds.has(c.playerId) && (slot.pos === 'GK') === (c.pos === 'GK'))
      .sort((a, b) => {
        const scoreA = a.ovr - getPositionPenalty(a, slot.pos) * 3 + (CARD_CLASS_META[a.cardClass].isAwardOrSpecial && targetEnh >= 4 ? 4 : 0);
        const scoreB = b.ovr - getPositionPenalty(b, slot.pos) * 3 + (CARD_CLASS_META[b.cardClass].isAwardOrSpecial && targetEnh >= 4 ? 4 : 0);
        return scoreB - scoreA;
      });
    const pick = candidates[0] || cards.find((c) => !usedPlayerIds.has(c.playerId)) || cards[0];
    if (pick) {
      usedPlayerIds.add(pick.playerId);
      const jitterEnh = Math.max(1, Math.min(10, targetEnh + ((roster.length % 3) - 1)));
      roster.push({
        templateId: pick.id,
        enh: jitterEnh,
        slotPos: slot.pos,
        group: slot.group,
      });
    }
  }

  const avgOvr =
    roster.reduce((sum, r) => sum + getEffectiveOvr({ templateId: r.templateId, enh: r.enh }, r.slotPos, 4), 0) /
    Math.max(1, roster.length);

  return { roster, avgOvr: Math.round(avgOvr * 10) / 10 };
}

export function buildAiTeamEntry(
  id: string,
  cy: ClubYearMeta,
  targetEnh: number,
  formationId: FormationId,
  tacticId: TacticId
): LeagueTeamEntry {
  const { roster, avgOvr } = buildAiRoster(cy, targetEnh, formationId);
  return {
    id,
    isPlayer: false,
    name: cy.title,
    clubId: cy.clubId,
    season: cy.season,
    ovr: avgOvr,
    tactic: tacticId,
    formation: formationId,
    roster,
  };
}

function generateDoubleRoundRobin(teamIds: string[]): [string, string][][] {
  const n = teamIds.length; // 10 teams -> 9 rounds x 2 = 18 rounds
  const list = teamIds.slice();
  const half: [string, string][][] = [];

  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    half.push(pairs);
    const fixed = list[0];
    const rest = list.slice(1);
    const last = rest.pop()!;
    list.splice(0, list.length, fixed, last, ...rest);
  }

  const secondHalf = half.map((pairs) => pairs.map(([a, b]): [string, string] => [b, a]));
  return [...half, ...secondHalf];
}

export function createCupBracket(teamIds: string[]): CupState {
  // Pick 8 teams (always include 'PLAYER')
  const others = teamIds.filter((id) => id !== 'PLAYER').slice(0, 7);
  const seeded = ['PLAYER', ...others];
  const matches: CupMatch[] = [];
  for (let i = 0; i < 4; i++) {
    matches.push({
      id: `cup_qf_${i}`,
      roundIdx: 0,
      homeTeamId: seeded[i * 2],
      awayTeamId: seeded[i * 2 + 1],
    });
  }
  return { round: 0, matches, eliminated: false };
}

export function createSeason(
  seasonNo: number,
  divisionIdx: number,
  playerInfo: { name: string; clubId: string; ovr: number; tactic: TacticId; formation: FormationId }
): SeasonState {
  const div = DIVISIONS[divisionIdx] || DIVISIONS[0];
  const tacticIds = Object.keys(TACTICS) as TacticId[];
  const formIds: FormationId[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '4-1-2-1-2'];

  // Select 9 varied club-years across the 7 leagues
  const shuffledCy = CLUB_YEARS.slice().sort(() => Math.random() - 0.5);
  const pickedCy: ClubYearMeta[] = [];
  const usedClubs = new Set<string>();
  for (const cy of shuffledCy) {
    if (pickedCy.length >= 9) break;
    if (usedClubs.has(cy.clubId)) continue;
    usedClubs.add(cy.clubId);
    pickedCy.push(cy);
  }
  for (const cy of shuffledCy) {
    if (pickedCy.length >= 9) break;
    if (!pickedCy.includes(cy)) pickedCy.push(cy);
  }

  const teams: Record<string, LeagueTeamEntry> = {
    PLAYER: {
      id: 'PLAYER',
      isPlayer: true,
      name: playerInfo.name,
      clubId: playerInfo.clubId,
      season: 'MY CLUB',
      ovr: playerInfo.ovr,
      tactic: playerInfo.tactic,
      formation: playerInfo.formation,
      roster: [],
    },
  };

  pickedCy.forEach((cy, idx) => {
    const fId = formIds[idx % formIds.length];
    const tacId = tacticIds[(idx + divisionIdx) % tacticIds.length];
    const { roster, avgOvr } = buildAiRoster(cy, div.aiAvgEnh, fId);
    const id = `AI_${idx}_${cy.clubId}`;
    teams[id] = {
      id,
      isPlayer: false,
      name: cy.title,
      clubId: cy.clubId,
      season: cy.season,
      ovr: avgOvr,
      tactic: tacId,
      formation: fId,
      roster,
    };
  });

  const teamIds = Object.keys(teams);
  const schedule = generateDoubleRoundRobin(teamIds);
  const standings: Record<string, LeagueStanding> = {};
  for (const id of teamIds) {
    standings[id] = { teamId: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0, form: [] };
  }

  return {
    seasonNo,
    divisionIdx,
    round: 0,
    teams,
    schedule,
    standings,
    playerLeaders: {},
    cup: createCupBracket(teamIds),
    recentMatches: [],
    completed: false,
  };
}

export function sortStandings(standings: Record<string, LeagueStanding>): LeagueStanding[] {
  return Object.values(standings).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.teamId === 'PLAYER' ? -1 : b.teamId === 'PLAYER' ? 1 : 0;
  });
}

export function scaleMatchMods(mods: SetDeckMatchMods, factor: number): SetDeckMatchMods {
  if (factor >= 0.99) return mods;
  const f = Math.max(0, Math.min(1, factor));
  const round1 = (v: number) => Math.round(v * f * 10) / 10;
  const round3 = (v: number) => Math.round(v * f * 1000) / 1000;
  return {
    atkBonus: round1(mods.atkBonus),
    midBonus: round1(mods.midBonus),
    defBonus: round1(mods.defBonus),
    gkBonus: round1(mods.gkBonus),
    skillTriggerBonusPct: round3(mods.skillTriggerBonusPct),
    skillCounterBonusPct: round3(mods.skillCounterBonusPct),
    counterResistPct: round3(mods.counterResistPct),
    staminaDrainMult: Math.round((1 - (1 - mods.staminaDrainMult) * f) * 100) / 100,
    firstHalfBonus: round1(mods.firstHalfBonus),
    lateClutchBonus: round1(mods.lateClutchBonus),
    giantKillerBonus: round1(mods.giantKillerBonus),
    tacticEdgeBonus: round1(mods.tacticEdgeBonus),
    tacticResistPct: Math.round(mods.tacticResistPct * f * 100) / 100,
    subJokerBonus: round1(mods.subJokerBonus),
    tempoBonus: Math.round(mods.tempoBonus * f * 100) / 100,
  };
}

export function evaluateAiRosterDeck(team: LeagueTeamEntry) {
  const slots: ResolvedLineupSlot[] = [];
  for (let i = 0; i < team.roster.length; i++) {
    const r = team.roster[i];
    const tpl = CARD_BY_ID[r.templateId];
    if (!tpl) continue;
    slots.push({
      slotId: `ai_${i}`,
      slotPos: r.slotPos,
      card: {
        uid: `ai_${team.id}_${i}`,
        templateId: r.templateId,
        enh: r.enh,
        locked: false,
        acquiredAt: 0,
        failBonus: 0,
        career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 },
      },
      template: tpl,
    });
  }
  return slots.length ? evaluateSetDecks(slots) : { ...evaluateSetDecks([]), matchMods: createDefaultMatchMods() };
}

export function aiTeamToSimInput(team: LeagueTeamEntry, divisionIdx: number): SimTeamInput {
  const starters: SimParticipant[] = team.roster.map((r) => ({
    templateId: r.templateId,
    enh: r.enh,
    slotPos: r.slotPos,
    group: r.group,
  }));
  const aiSetDeck = Math.min(8, 2 + divisionIdx);
  const aiDeck = evaluateAiRosterDeck(team);
  const scale = divisionIdx <= 1 ? 0.55 : divisionIdx <= 3 ? 0.75 : 1.0;
  return {
    name: team.name,
    clubId: team.clubId,
    tactic: team.tactic,
    formation: team.formation,
    setDeckBonus: aiSetDeck,
    matchMods: scaleMatchMods(aiDeck.matchMods, scale),
    buildTag: aiDeck.buildTags.slice(0, 2).join(' · ') || undefined,
    starters,
    bench: [],
    subRule: 'NONE',
  };
}

function recordPlayerStatsToLeaders(
  leaders: Record<string, SeasonPlayerLeader>,
  teamId: string,
  teamName: string,
  isPlayer: boolean,
  players: MatchResult['homePlayers'],
  conceded: number
) {
  for (const p of players) {
    const key = `${teamId}:${p.playerId}`;
    const existing = leaders[key];
    const prev: SeasonPlayerLeader = existing
      ? { ...existing }
      : {
          playerId: p.playerId,
          templateId: p.templateId,
          name: p.name,
          teamId,
          teamName,
          isPlayer,
          pos: p.pos,
          gp: 0,
          goals: 0,
          assists: 0,
          cleanSheets: 0,
          ratingSum: 0,
        };
    prev.gp += 1;
    prev.goals += p.goals;
    prev.assists += p.assists;
    if (p.pos === 'GK' && conceded === 0) prev.cleanSheets += 1;
    prev.ratingSum = Math.round((prev.ratingSum + p.rating) * 10) / 10;
    leaders[key] = prev;
  }
}

export function applyMatchToStandings(
  standings: Record<string, LeagueStanding>,
  homeId: string,
  awayId: string,
  homeScore: number,
  awayScore: number
) {
  const h = standings[homeId];
  const a = standings[awayId];
  if (!h || !a) return;

  h.played += 1;
  a.played += 1;
  h.gf += homeScore;
  h.ga += awayScore;
  a.gf += awayScore;
  a.ga += homeScore;

  if (homeScore > awayScore) {
    h.won += 1;
    h.points += 3;
    h.form = [...h.form.slice(-4), 'W'];
    a.lost += 1;
    a.form = [...a.form.slice(-4), 'L'];
  } else if (homeScore < awayScore) {
    a.won += 1;
    a.points += 3;
    a.form = [...a.form.slice(-4), 'W'];
    h.lost += 1;
    h.form = [...h.form.slice(-4), 'L'];
  } else {
    h.drawn += 1;
    a.drawn += 1;
    h.points += 1;
    a.points += 1;
    h.form = [...h.form.slice(-4), 'D'];
    a.form = [...a.form.slice(-4), 'D'];
  }
}

export function findPlayerNextMatch(season: SeasonState): {
  round: number;
  isHome: boolean;
  opponent: LeagueTeamEntry;
} | null {
  if (season.completed || season.round >= season.schedule.length) return null;
  const pairs = season.schedule[season.round];
  for (const [h, a] of pairs) {
    if (h === 'PLAYER') {
      return { round: season.round + 1, isHome: true, opponent: season.teams[a] };
    }
    if (a === 'PLAYER') {
      return { round: season.round + 1, isHome: false, opponent: season.teams[h] };
    }
  }
  return null;
}

export function advanceSeasonRound(
  season: SeasonState,
  playerSim: SimTeamInput,
  precomputedPlayerMatch?: MatchResult
): {
  nextSeason: SeasonState;
  playerMatch: MatchResult;
  cupEventNote?: string;
  cupRewardBp: number;
  cupRewardGems: number;
} {
  const div = DIVISIONS[season.divisionIdx] || DIVISIONS[0];
  const roundIdx = season.round;
  const pairs = season.schedule[roundIdx] || [];
  const nextStandings: Record<string, LeagueStanding> = {};
  for (const [k, v] of Object.entries(season.standings)) {
    nextStandings[k] = { ...v, form: v.form.slice() };
  }
  const nextLeaders: Record<string, SeasonPlayerLeader> = { ...season.playerLeaders };

  let playerMatch!: MatchResult;

  for (const [homeId, awayId] of pairs) {
    const homeTeam = season.teams[homeId];
    const awayTeam = season.teams[awayId];
    const involvesPlayer = homeId === 'PLAYER' || awayId === 'PLAYER';

    if (involvesPlayer) {
      const isPlayerHome = homeId === 'PLAYER';
      const match: MatchResult = precomputedPlayerMatch
        ? { ...precomputedPlayerMatch }
        : simulateMatch(
            isPlayerHome ? playerSim : aiTeamToSimInput(homeTeam, season.divisionIdx),
            isPlayerHome ? aiTeamToSimInput(awayTeam, season.divisionIdx) : playerSim,
            { mode: 'LEAGUE', round: roundIdx + 1, isPlayerHome }
          );

      const sortedBefore = sortStandings(season.standings);
      const homeRank = sortedBefore.findIndex((s) => s.teamId === homeId) + 1;
      const awayRank = sortedBefore.findIndex((s) => s.teamId === awayId) + 1;
      const rivalry =
        match.rivalry || findMatchRivalry(homeTeam.clubId, awayTeam.clubId, homeRank, awayRank, roundIdx + 1);
      const pWin = isPlayerHome ? match.homeScore > match.awayScore : match.awayScore > match.homeScore;
      const pDraw = match.homeScore === match.awayScore;
      const rivalBpMult = rivalry
        ? pWin
          ? 1 + rivalry.bpBonusPct / 100
          : pDraw
          ? 1 + (rivalry.bpBonusPct * 0.4) / 100
          : 1
        : 1;
      const bp = Math.round(div.matchRewardBp * (pWin ? 1.25 : pDraw ? 0.85 : 0.6) * rivalBpMult);
      const gems = (pWin ? 12 : pDraw ? 6 : 3) + (rivalry && pWin ? rivalry.bonusGems : 0);
      match.rewardBp = bp;
      match.rewardGems = gems;
      match.rivalry = rivalry;
      playerMatch = match;

      applyMatchToStandings(nextStandings, homeId, awayId, match.homeScore, match.awayScore);
      recordPlayerStatsToLeaders(nextLeaders, homeId, homeTeam.name, homeId === 'PLAYER', match.homePlayers, match.awayScore);
      recordPlayerStatsToLeaders(nextLeaders, awayId, awayTeam.name, awayId === 'PLAYER', match.awayPlayers, match.homeScore);
    } else {
      const aiMatch = simulateMatch(
        aiTeamToSimInput(homeTeam, season.divisionIdx),
        aiTeamToSimInput(awayTeam, season.divisionIdx),
        { mode: 'LEAGUE', round: roundIdx + 1, isPlayerHome: false }
      );
      applyMatchToStandings(nextStandings, homeId, awayId, aiMatch.homeScore, aiMatch.awayScore);
      recordPlayerStatsToLeaders(nextLeaders, homeId, homeTeam.name, false, aiMatch.homePlayers, aiMatch.awayScore);
      recordPlayerStatsToLeaders(nextLeaders, awayId, awayTeam.name, false, aiMatch.awayPlayers, aiMatch.homeScore);
    }
  }

  // Trigger Cup Knockout matches automatically on Rounds 6 (QF), 12 (SF), 18 (Final)
  let nextCup: CupState = {
    ...season.cup,
    matches: season.cup.matches.map((m) => ({ ...m })),
  };
  let cupEventNote: string | undefined;
  let cupRewardBp = 0;
  let cupRewardGems = 0;

  const cupCheckpoint = roundIdx + 1 === 6 ? 0 : roundIdx + 1 === 12 ? 1 : roundIdx + 1 === 18 ? 2 : -1;
  if (cupCheckpoint !== -1 && nextCup.round === cupCheckpoint) {
    const roundMatches = nextCup.matches.filter((m) => m.roundIdx === cupCheckpoint);
    const winners: string[] = [];

    for (const cm of roundMatches) {
      const hTeam = season.teams[cm.homeTeamId];
      const aTeam = season.teams[cm.awayTeamId];
      const hSim = cm.homeTeamId === 'PLAYER' ? playerSim : aiTeamToSimInput(hTeam, season.divisionIdx);
      const aSim = cm.awayTeamId === 'PLAYER' ? playerSim : aiTeamToSimInput(aTeam, season.divisionIdx);
      const res = simulateMatch(hSim, aSim, {
        mode: 'CUP',
        knockout: true,
        isPlayerHome: cm.homeTeamId === 'PLAYER',
      });
      const hWon = res.homeScore > res.awayScore || (res.pkScore ? res.pkScore[0] > res.pkScore[1] : false);
      const winnerId = hWon ? cm.homeTeamId : cm.awayTeamId;
      cm.homeScore = res.homeScore;
      cm.awayScore = res.awayScore;
      cm.winnerId = winnerId;
      cm.pkScore = res.pkScore;
      winners.push(winnerId);

      if (cm.homeTeamId === 'PLAYER' || cm.awayTeamId === 'PLAYER') {
        const playerWonCupMatch = winnerId === 'PLAYER';
        const roundName = cupCheckpoint === 0 ? '8강' : cupCheckpoint === 1 ? '4강' : '결승';
        if (playerWonCupMatch) {
          cupRewardBp = div.matchRewardBp * (cupCheckpoint + 2);
          cupRewardGems = 35 + cupCheckpoint * 35;
          cupEventNote =
            cupCheckpoint === 2
              ? `🏆 시즌 컵 결승 승리 (${res.homeScore}:${res.awayScore}) 우승!`
              : `🏆 시즌 컵 ${roundName} 승리 (${res.homeScore}:${res.awayScore}) 진출!`;
        } else {
          nextCup.eliminated = true;
          cupRewardBp = Math.round(div.matchRewardBp * 0.8);
          cupEventNote = `시즌 컵 ${roundName} 아쉽게 탈락 (${res.homeScore}:${res.awayScore})`;
        }
      }
    }

    if (cupCheckpoint < 2 && winners.length >= 2) {
      const nextIdx = (cupCheckpoint + 1) as 1 | 2;
      for (let i = 0; i < winners.length; i += 2) {
        if (winners[i] && winners[i + 1]) {
          nextCup.matches.push({
            id: `cup_r${nextIdx}_${i}`,
            roundIdx: nextIdx,
            homeTeamId: winners[i],
            awayTeamId: winners[i + 1],
          });
        }
      }
      nextCup.round = nextIdx;
    } else if (cupCheckpoint === 2) {
      nextCup.round = 3;
      nextCup.championId = winners[0];
    }
  }

  const nextRound = roundIdx + 1;
  const completed = nextRound >= season.schedule.length;

  const nextSeason: SeasonState = {
    ...season,
    round: nextRound,
    standings: nextStandings,
    playerLeaders: nextLeaders,
    cup: nextCup,
    recentMatches: [playerMatch, ...season.recentMatches].slice(0, 18),
    completed,
  };

  return { nextSeason, playerMatch, cupEventNote, cupRewardBp, cupRewardGems };
}

export interface SeasonSettlement {
  rank: number;
  promoted: boolean;
  relegated: boolean;
  nextDivisionIdx: number;
  rewardBp: number;
  rewardGems: number;
  rewardProt: number;
  championName: string;
  cupResult: string;
  topScorer?: { name: string; goals: number };
  awards: SeasonAwardsSummary;
  playoffEligible?: boolean;
  playoffOpponentId?: string;
  playoffOpponentName?: string;
  playoffResult?: PlayoffResult;
  sponsorOutcome?: {
    sponsorName: string;
    goalLabel: string;
    achieved: boolean;
    rewardBp: number;
    rewardGems: number;
    rewardProt: number;
    rewardManuals: number;
  };
}

export function computeSeasonAwards(season: SeasonState): SeasonAwardsSummary {
  const candidates: SeasonAwardPlayer[] = Object.values(season.playerLeaders)
    .filter((l) => l.gp > 0)
    .map((l) => {
      const tpl = CARD_BY_ID[l.templateId];
      const posGroup: PosGroup = tpl ? tpl.posGroup : getPosGroup(l.pos);
      const avgRating = Math.round((l.ratingSum / Math.max(1, l.gp)) * 100) / 100;
      return {
        playerId: l.playerId,
        templateId: l.templateId,
        name: l.name,
        teamId: l.teamId,
        teamName: l.teamName,
        isPlayer: l.isPlayer,
        pos: l.pos,
        posGroup,
        gp: l.gp,
        goals: l.goals,
        assists: l.assists,
        cleanSheets: l.cleanSheets,
        avgRating,
      };
    });

  if (candidates.length === 0) {
    return { bestXi: [] };
  }

  const mvpScore = (p: SeasonAwardPlayer) =>
    p.avgRating * 10 + p.goals * 1.15 + p.assists * 1.0 + p.cleanSheets * 0.7 + (p.gp >= 6 ? 5 : 0);
  const mvp = candidates.slice().sort((a, b) => mvpScore(b) - mvpScore(a))[0];

  const topScorer = candidates
    .slice()
    .sort((a, b) => b.goals - a.goals || b.avgRating - a.avgRating)[0];

  const topAssister = candidates
    .slice()
    .sort((a, b) => b.assists - a.assists || b.avgRating - a.avgRating)[0];

  const gkPool = candidates.filter((p) => p.posGroup === 'GK');
  const bestGk = (gkPool.length > 0 ? gkPool : candidates)
    .slice()
    .sort((a, b) => b.cleanSheets * 1.3 + b.avgRating - (a.cleanSheets * 1.3 + a.avgRating))[0];

  const used = new Set<string>();
  const bestXi: SeasonAwardPlayer[] = [];

  const pickLine = (group: PosGroup, quota: number, scoreFn: (p: SeasonAwardPlayer) => number) => {
    const matched = candidates
      .filter((p) => p.posGroup === group && !used.has(p.playerId))
      .sort((a, b) => scoreFn(b) - scoreFn(a));
    let added = 0;
    for (const m of matched) {
      if (added >= quota) break;
      if (used.has(m.playerId)) continue;
      used.add(m.playerId);
      bestXi.push(m);
      added++;
    }
  };

  pickLine('GK', 1, (p) => p.cleanSheets * 1.3 + p.avgRating);
  pickLine('DEF', 4, (p) => p.avgRating + p.cleanSheets * 0.35 + p.goals * 0.35 + p.assists * 0.3);
  pickLine('MID', 3, (p) => p.avgRating + p.assists * 0.4 + p.goals * 0.3);
  pickLine('ATK', 3, (p) => p.avgRating + p.goals * 0.42 + p.assists * 0.28);

  if (bestXi.length < 11) {
    const rest = candidates
      .filter((p) => !used.has(p.playerId))
      .sort((a, b) => mvpScore(b) - mvpScore(a));
    for (const r of rest) {
      if (bestXi.length >= 11) break;
      if (used.has(r.playerId)) continue;
      used.add(r.playerId);
      bestXi.push(r);
    }
  }

  return { mvp, topScorer, topAssister, bestGk, bestXi };
}

export function settleCompletedSeason(season: SeasonState): SeasonSettlement {
  const div = DIVISIONS[season.divisionIdx] || DIVISIONS[0];
  const sorted = sortStandings(season.standings);
  const rank = sorted.findIndex((s) => s.teamId === 'PLAYER') + 1;

  const directPromoted = rank <= 2 && season.divisionIdx < DIVISIONS.length - 1;
  const playoffEligible =
    (rank === 3 || rank === 4) && season.divisionIdx < DIVISIONS.length - 1;
  const oppIdx = rank === 3 ? 3 : 2;
  const playoffOppId = playoffEligible ? sorted[oppIdx]?.teamId : undefined;
  const playoffOppName = playoffOppId ? season.teams[playoffOppId]?.name : undefined;
  const playoffWon = Boolean(season.playoff?.won);

  const promoted = directPromoted || playoffWon;
  const relegated = rank >= 9 && season.divisionIdx > 0;
  const nextDivisionIdx = promoted ? season.divisionIdx + 1 : relegated ? season.divisionIdx - 1 : season.divisionIdx;

  const rankMult = rank === 1 ? 1 : rank === 2 ? 0.72 : rank <= 4 ? 0.52 : rank <= 7 ? 0.36 : 0.25;
  const rewardBp = Math.round((div.seasonFirstBp * rankMult) / 100) * 100 + (playoffWon ? 40000 : 0);
  const rewardGems = Math.round(div.seasonFirstGems * rankMult) + (playoffWon ? 40 : 0);
  const rewardProt = rank <= 2 ? div.seasonFirstProt : rank <= 5 ? 1 : 0;

  const champId = sorted[0]?.teamId;
  const championName = (champId && season.teams[champId]?.name) || '챔피언';

  const cupMatches = season.cup.matches.filter((m) => m.homeTeamId === 'PLAYER' || m.awayTeamId === 'PLAYER');
  let cupResult = '8강 탈락';
  if (season.cup.championId === 'PLAYER') cupResult = '컵 우승';
  else if (cupMatches.some((m) => m.roundIdx === 2)) cupResult = '준우승';
  else if (cupMatches.some((m) => m.roundIdx === 1)) cupResult = '4강 진출';

  const awards = computeSeasonAwards(season);
  const topScorerEntry = Object.values(season.playerLeaders).sort((a, b) => b.goals - a.goals)[0];

  return {
    rank,
    promoted,
    relegated,
    nextDivisionIdx,
    rewardBp,
    rewardGems,
    rewardProt,
    championName,
    cupResult,
    topScorer: topScorerEntry ? { name: topScorerEntry.name, goals: topScorerEntry.goals } : undefined,
    awards,
    playoffEligible,
    playoffOpponentId: playoffOppId,
    playoffOpponentName: playoffOppName,
    playoffResult: season.playoff,
  };
}
