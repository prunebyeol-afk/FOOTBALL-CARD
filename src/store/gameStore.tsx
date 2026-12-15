import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CARD_BY_ID, CLUB_YEARS, CLUB_YEAR_BY_KEY } from '../data/catalog';
import { CLUBS, DIVISIONS, FORMATIONS, LEAGUES } from '../data/leaguesMeta';
import { MANAGERS, MAX_MANAGER_LV, getManagerEffectiveMods, getManagerUpgradeCost } from '../data/managers';
import { STAT_FOCUSES } from '../data/playerProfiles';
import { findMatchRivalry } from '../data/rivalries';
import { CodexReport, evaluateCodex, getCodexEntryById } from '../engine/codex';
import { executeAgentTrade } from '../engine/agent';
import {
  EnhanceMaterialStrategy,
  calcEnhanceFeeBp,
  executeEnhance,
  suggestEnhanceMaterials,
} from '../engine/enhance';
import {
  MAX_HOF_SLOTS,
  checkHallOfFameEligibility,
  createHallOfFameEntry,
  getHallOfFameBonuses,
} from '../engine/hallOfFame';
import {
  DeckSimSeriesSummary,
  runDeckSeriesSimulation,
} from '../engine/analytics';
import {
  SBC_CHALLENGES,
  executeSbcChallenge,
} from '../engine/sbc';
import {
  evaluateSponsorProgress,
  rollSponsorOffers,
} from '../engine/sponsors';
import {
  SeasonSettlement,
  advanceSeasonRound,
  aiTeamToSimInput,
  buildAiTeamEntry,
  createSeason,
  findPlayerNextMatch,
  settleCompletedSeason,
  sortStandings,
} from '../engine/league';
import {
  SPECIAL_CUPS,
  applySpecialCupMatchResult,
  checkSpecialCupEligibility,
  createSpecialCupRun,
  getSpecialCupOpponentSim,
} from '../engine/specialCups';
import {
  PACK_DEFS,
  PackId,
  advanceMarketHistory,
  createInitialMarketHistory,
  generateFeaturedListings,
  getCardMarketPrice,
  openPacksBatch,
  rollMarketHotTheme,
  selectCheapestFodderBundle,
  stepMarketTheme,
  updateMarketTrends,
} from '../engine/market';
import {
  LIVE_TACTIC_CARDS,
  SimParticipant,
  SimTeamInput,
  applyLiveTacticCard,
  simulateMatch,
} from '../engine/matchEngine';
import { AutoBuildMode, DecadeId, autoBuildSquad, combineMatchMods, evaluateSetDecks, resolveStarters } from '../engine/setDecks';
import {
  MANUAL_PACK_BP_COST,
  applySkillChangeToCard,
  applySkillTrainToCard,
  applyStatFocusToCard,
  applyTraitToCard,
  getSkillChangeCost,
  getSkillTrainCost,
  getStatFocusCost,
  getTraitCost,
  getUnlockedTraitSlots,
  pickRandomTrait,
} from '../engine/training';
import {
  AgentRecipeId,
  CardTemplate,
  FormationId,
  GameState,
  H2HRecord,
  LeagueId,
  LiveTacticCardId,
  ManagerId,
  MatchResult,
  OwnedCard,
  PlayoffResult,
  PosGroup,
  SbcChallengeId,
  SkillId,
  SpecialCupId,
  SquadPreset,
  StatFocusId,
  SubRule,
  TacticId,
  TacticRecord,
  TraitId,
} from '../types/game';

const SAVE_KEY = 'fc_dynasty_manager_save_v1';
export const MAX_SQUAD_PRESETS = 6;

export interface MarketQuickFilterPreset {
  subTab?: 'buy' | 'sell' | 'agent' | 'packs';
  searchQ?: string;
  leagueF?: LeagueId | 'ALL';
  clubF?: string;
  seasonF?: string;
  eraF?: 'ALL' | '90s' | '00s' | '10s' | '20s';
  posF?: PosGroup | 'ALL';
  skillF?: SkillId | 'ALL';
  onlyWishlist?: boolean;
  onlyUnowned?: boolean;
}

export interface DailyMissionDef {
  id: string;
  label: string;
  target: number;
  getProgress: (state: GameState) => number;
  rewardText: string;
  bp?: number;
  gems?: number;
  prot?: number;
}

export const DAILY_MISSIONS: DailyMissionDef[] = [
  {
    id: 'play1',
    label: '리그 경기 1회 진행',
    target: 1,
    getProgress: (s) => s.daily.matchesPlayed,
    rewardText: '25,000 BP',
    bp: 25000,
  },
  {
    id: 'play3',
    label: '리그 경기 3회 진행',
    target: 3,
    getProgress: (s) => s.daily.matchesPlayed,
    rewardText: '45,000 BP + 60 젬',
    bp: 45000,
    gems: 60,
  },
  {
    id: 'enh2',
    label: '선수 강화 2회 시도',
    target: 2,
    getProgress: (s) => s.daily.enhAttempts,
    rewardText: '강화 보호권 1개',
    prot: 1,
  },
  {
    id: 'pack1',
    label: '스카우트 팩 1회 개봉',
    target: 1,
    getProgress: (s) => s.daily.packsOpened,
    rewardText: '20,000 BP',
    bp: 20000,
  },
  {
    id: 'market1',
    label: '이적시장 거래 1회 완료',
    target: 1,
    getProgress: (s) => s.daily.marketTrades,
    rewardText: '50 젬',
    gems: 50,
  },
];

export interface OfflineRoundSummary {
  round: number;
  opponentName: string;
  myScore: number;
  oppScore: number;
  isHome: boolean;
  bpEarned: number;
  cupNote?: string;
}

export interface OfflineReport {
  rounds: OfflineRoundSummary[];
  totalBp: number;
  totalGems: number;
  salesSettled: { cardName: string; bp: number }[];
}

export interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warn' | 'error';
}

export interface PackRevealItem {
  uid: string;
  template: CardTemplate;
  enh: number;
  isNewCodex: boolean;
}

export interface PackRevealPayload {
  packName: string;
  packCount?: number;
  templates: CardTemplate[];
  items?: PackRevealItem[];
  bonusProtTicket: boolean;
  bonusProtCount?: number;
}

function buildPackRevealItems(
  cards: OwnedCard[],
  templates: CardTemplate[],
  existingCodex: Record<string, number>
): PackRevealItem[] {
  const seen = new Set(Object.keys(existingCodex));
  return cards.map((card, i) => {
    const tpl = templates[i] || CARD_BY_ID[card.templateId];
    const isNewCodex = !seen.has(card.templateId);
    seen.add(card.templateId);
    return {
      uid: card.uid,
      template: tpl,
      enh: card.enh,
      isNewCodex,
    };
  });
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let uidSeq = 0;
function makeUid(): string {
  uidSeq = (uidSeq + 1) % 1000000;
  return `c_${Date.now().toString(36)}_${uidSeq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createOwnedCard(templateId: string, enh = 1): OwnedCard {
  return {
    uid: makeUid(),
    templateId,
    enh,
    locked: false,
    acquiredAt: Date.now(),
    failBonus: 0,
    career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 },
  };
}

function createStarterState(params: {
  clubName: string;
  clubYearKey: string;
}): GameState {
  const cy = CLUB_YEAR_BY_KEY[params.clubYearKey] || CLUB_YEARS[0];
  const cyTemplates = cy.cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);

  // Give 11 cards from chosen Club-Year (covering GK/DEF/MID/ATK quotas) + 6 depth/fodder cards
  const picked: OwnedCard[] = [];
  const usedPids = new Set<string>();
  const seasonPool = cyTemplates
    .filter((t) => t.cardClass === 'SEASON')
    .slice()
    .sort((a, b) => b.ovr - a.ovr);
  const awardPool = cyTemplates.filter((t) => t.cardClass !== 'SEASON');

  let seasonIdx = 0;
  const pushSeasonPick = (t: CardTemplate) => {
    usedPids.add(t.playerId);
    const enh = seasonIdx === 0 ? 3 : seasonIdx <= 2 ? 2 : 1;
    seasonIdx++;
    picked.push(createOwnedCard(t.id, enh));
  };

  if (awardPool[0]) {
    usedPids.add(awardPool[0].playerId);
    picked.push(createOwnedCard(awardPool[0].id, 1));
  }

  const groupQuotas: { group: PosGroup; count: number }[] = [
    { group: 'GK', count: 1 },
    { group: 'DEF', count: 4 },
    { group: 'MID', count: 3 },
    { group: 'ATK', count: 3 },
  ];
  const groupCounts: Record<PosGroup, number> = { GK: 0, DEF: 0, MID: 0, ATK: 0 };
  if (awardPool[0]) {
    groupCounts[awardPool[0].posGroup] = 1;
  }

  for (const { group, count } of groupQuotas) {
    for (const t of seasonPool) {
      if (picked.length >= 11 || groupCounts[group] >= count) break;
      if (t.posGroup !== group || usedPids.has(t.playerId)) continue;
      groupCounts[group]++;
      pushSeasonPick(t);
    }
  }

  for (const t of seasonPool) {
    if (picked.length >= 11) break;
    if (usedPids.has(t.playerId)) continue;
    pushSeasonPick(t);
  }

  // Ensure GK is definitely included even if quotas fell short
  if (!picked.some((c) => CARD_BY_ID[c.templateId]?.pos === 'GK')) {
    const gk = cyTemplates.find((t) => t.pos === 'GK');
    if (gk) picked.push(createOwnedCard(gk.id, 1));
  }

  // Add 6 cross-league fodder/bench players (OVR 79–84) so player has full bench & enhance material
  const otherPool = Object.values(CARD_BY_ID).filter(
    (t) => t.clubId !== cy.clubId && t.ovr >= 79 && t.ovr <= 84 && t.cardClass === 'SEASON'
  );
  for (let i = 0; i < 6 && i < otherPool.length; i++) {
    const idx = Math.floor((i * 17 + cy.year) % otherPool.length);
    const tpl = otherPool[idx];
    if (tpl) picked.push(createOwnedCard(tpl.id, i < 2 ? 2 : 1));
  }

  const codex: Record<string, number> = {};
  const codexMaxEnh: Record<string, number> = {};
  for (const c of picked) {
    codex[c.templateId] = (codex[c.templateId] || 0) + 1;
    codexMaxEnh[c.templateId] = Math.max(codexMaxEnh[c.templateId] || 1, c.enh);
  }

  const formation: FormationId = '4-3-3';
  const tactic: TacticId = 'POSSESSION';
  const built = autoBuildSquad(picked, formation, 'CLUB_YEAR', cy.key);

  const resolved = resolveStarters(built.starters, picked, formation);
  const deck = evaluateSetDecks(resolved);
  const avgOvr = resolved.length
    ? Math.round((resolved.reduce((s, m) => s + m.template.ovr, 0) / resolved.length + deck.totalAllBonus) * 10) / 10
    : 84;

  const season = createSeason(1, 0, {
    name: params.clubName,
    clubId: cy.clubId,
    ovr: avgOvr,
    tactic,
    formation,
  });

  const trends = updateMarketTrends({}, 1);
  const marketTheme = rollMarketHotTheme(1);
  const marketHistory = createInitialMarketHistory(trends, marketTheme);
  const featuredListings = generateFeaturedListings(1, trends, marketTheme);

  return {
    version: 1,
    clubName: params.clubName,
    favClubId: cy.clubId,
    favLeagueId: cy.leagueId,
    bp: 180000,
    gems: 360,
    protTickets: 3,
    cards: picked,
    codex,
    codexMaxEnh,
    claimedAlbums: [],
    claimedCollections: [],
    claimedMilestones: [],
    trainManuals: 12,
    formation,
    tactic,
    subRule: 'AUTO_STAMINA',
    starters: built.starters,
    bench: built.bench,
    presets: Array.from({ length: MAX_SQUAD_PRESETS }, () => null),
    season,
    history: [],
    marketTrends: trends,
    marketTheme,
    marketHistory,
    featuredListings,
    pendingSales: [],
    packPity: 0,
    daily: {
      dayKey: getTodayKey(),
      freePacksLeft: 3,
      checkedIn: false,
      matchesPlayed: 0,
      enhAttempts: 0,
      packsOpened: 0,
      marketTrades: 0,
      claimedIds: [],
    },
    settings: {
      autoTimerEnabled: false,
      autoTimerSec: 30,
      fastAnim: false,
      broadcastSpeed: 2,
      soundEnabled: true,
      broadcastPauseAtKeyMoment: false,
    },
    activeManagerId: 'DEFAULT_COACH',
    ownedManagers: ['DEFAULT_COACH'],
    managerLevels: { DEFAULT_COACH: 1 },
    specialCup: null,
    specialCupWins: {},
    wishlist: [],
    hallOfFame: [],
    activeSponsor: null,
    sponsorOffers: rollSponsorOffers(1, 0),
    completedSbcs: [],
    h2hRecords: {},
    tacticRecords: {},
    lastTickAt: Date.now(),
    totalMatches: 0,
    totalWins: 0,
    totalEnhSuccess: 0,
    cupWins: 0,
    leagueTitles: 0,
  };
}

function buildPlayerSimInput(state: GameState, codexOvrBonus = 0): SimTeamInput {
  const resolved = resolveStarters(state.starters, state.cards, state.formation);
  const deck = evaluateSetDecks(resolved);
  const activeManagerId: ManagerId =
    state.activeManagerId && MANAGERS[state.activeManagerId] ? state.activeManagerId : 'DEFAULT_COACH';
  const managerLv = state.managerLevels?.[activeManagerId] || 1;
  const managerMods = getManagerEffectiveMods(activeManagerId, managerLv, state.tactic);
  const mergedMods = combineMatchMods(deck.matchMods, managerMods);
  const cardMap = new Map(state.cards.map((c) => [c.uid, c]));

  const starters: SimParticipant[] = resolved.map((m) => ({
    uid: m.card.uid,
    templateId: m.template.id,
    enh: m.card.enh,
    slotPos: m.slotPos,
    group: m.template.posGroup,
    skillTrainLv: m.card.skillTrainLv,
    trainedSkillId: m.card.trainedSkillId,
    traits: m.card.traits,
    statFocus: m.card.statFocus,
  }));

  const bench: SimParticipant[] = state.bench
    .map((uid) => {
      const c = cardMap.get(uid);
      if (!c) return null;
      const tpl = CARD_BY_ID[c.templateId];
      if (!tpl) return null;
      return {
        uid: c.uid,
        templateId: tpl.id,
        enh: c.enh,
        slotPos: tpl.pos,
        group: tpl.posGroup,
        skillTrainLv: c.skillTrainLv,
        trainedSkillId: c.trainedSkillId,
        traits: c.traits,
        statFocus: c.statFocus,
      } as SimParticipant;
    })
    .filter(Boolean) as SimParticipant[];

  const tagParts = deck.buildTags.slice(0, 2);
  if (activeManagerId !== 'DEFAULT_COACH') {
    tagParts.push(MANAGERS[activeManagerId].name);
  }

  return {
    name: state.clubName,
    clubId: state.favClubId,
    tactic: state.tactic,
    formation: state.formation,
    setDeckBonus: deck.totalAllBonus + codexOvrBonus,
    matchMods: mergedMods,
    buildTag: tagParts.join(' · ') || undefined,
    starters,
    bench,
    subRule: state.subRule,
  };
}

function applyLeagueAnalyticsRecords(
  prevState: GameState,
  playerMatch: MatchResult
): {
  h2hRecords: Record<string, H2HRecord>;
  tacticRecords: Partial<Record<TacticId, TacticRecord>>;
} {
  const oppClubId = playerMatch.isPlayerHome ? playerMatch.awayClubId : playerMatch.homeClubId;
  const oppName = playerMatch.isPlayerHome ? playerMatch.awayName : playerMatch.homeName;
  const myGf = playerMatch.isPlayerHome ? playerMatch.homeScore : playerMatch.awayScore;
  const myGa = playerMatch.isPlayerHome ? playerMatch.awayScore : playerMatch.homeScore;
  const won = myGf > myGa ? 1 : 0;
  const drawn = myGf === myGa ? 1 : 0;
  const lost = myGf < myGa ? 1 : 0;

  const prevH2H = prevState.h2hRecords || {};
  const existingH = prevH2H[oppClubId] || {
    clubId: oppClubId,
    name: CLUBS[oppClubId]?.name || oppName,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
  };
  const h2hRecords: Record<string, H2HRecord> = {
    ...prevH2H,
    [oppClubId]: {
      ...existingH,
      played: existingH.played + 1,
      won: existingH.won + won,
      drawn: existingH.drawn + drawn,
      lost: existingH.lost + lost,
      gf: existingH.gf + myGf,
      ga: existingH.ga + myGa,
    },
  };

  const prevTac = prevState.tacticRecords || {};
  const curTac = prevTac[prevState.tactic] || { played: 0, won: 0, drawn: 0, lost: 0 };
  const tacticRecords: Partial<Record<TacticId, TacticRecord>> = {
    ...prevTac,
    [prevState.tactic]: {
      played: curTac.played + 1,
      won: curTac.won + won,
      drawn: curTac.drawn + drawn,
      lost: curTac.lost + lost,
    },
  };

  return { h2hRecords, tacticRecords };
}

function buildSettlementWithSponsor(season: GameState['season'], stState: GameState): SeasonSettlement {
  const base = settleCompletedSeason(season);
  if (!stState.activeSponsor) return base;
  const prog = evaluateSponsorProgress(stState.activeSponsor, { ...stState, season });
  return {
    ...base,
    sponsorOutcome: {
      sponsorName: stState.activeSponsor.sponsorName,
      goalLabel: stState.activeSponsor.goalLabel,
      achieved: prog.achieved,
      rewardBp: prog.achieved ? stState.activeSponsor.rewardBp : 0,
      rewardGems: prog.achieved ? stState.activeSponsor.rewardGems : 0,
      rewardProt: prog.achieved ? stState.activeSponsor.rewardProt : 0,
      rewardManuals: prog.achieved ? stState.activeSponsor.rewardManuals : 0,
    },
  };
}

function applyMatchCareerStats(cards: OwnedCard[], match: MatchResult): OwnedCard[] {
  const myPlayers = match.isPlayerHome ? match.homePlayers : match.awayPlayers;
  const oppScore = match.isPlayerHome ? match.awayScore : match.homeScore;
  const byUid = new Map(myPlayers.filter((p) => p.uid).map((p) => [p.uid!, p]));
  const momIsMine = match.mom.clubSide === (match.isPlayerHome ? 'home' : 'away');

  return cards.map((c) => {
    const stat = byUid.get(c.uid);
    if (!stat) return c;
    return {
      ...c,
      career: {
        gp: c.career.gp + 1,
        goals: c.career.goals + stat.goals,
        assists: c.career.assists + stat.assists,
        cleanSheets: c.career.cleanSheets + (stat.pos === 'GK' && oppScore === 0 ? 1 : 0),
        mom: c.career.mom + (momIsMine && match.mom.name === stat.name ? 1 : 0),
        ratingSum: Math.round((c.career.ratingSum + stat.rating) * 10) / 10,
      },
    };
  });
}

function normalizeDaily(raw: GameState): GameState {
  const cards = (raw.cards || []).filter((c) => Boolean(CARD_BY_ID[c.templateId]));
  const validUids = new Set(cards.map((c) => c.uid));

  const starters = Object.fromEntries(
    Object.entries(raw.starters || {}).filter(([, uid]) => validUids.has(uid))
  );
  const bench = (raw.bench || []).filter((uid) => validUids.has(uid));
  const rawPresets = Array.isArray(raw.presets) ? raw.presets : [];
  const presets: (SquadPreset | null)[] = Array.from({ length: MAX_SQUAD_PRESETS }, (_, idx) => {
    const p = rawPresets[idx];
    return p
      ? {
          ...p,
          starters: Object.fromEntries(
            Object.entries(p.starters || {}).filter(([, uid]) => validUids.has(uid))
          ),
          bench: (p.bench || []).filter((uid) => validUids.has(uid)),
        }
      : null;
  });

  const codex: Record<string, number> = {};
  for (const [id, cnt] of Object.entries(raw.codex || {})) {
    if (CARD_BY_ID[id]) codex[id] = cnt;
  }
  const codexMaxEnh: Record<string, number> = {};
  for (const [id, enh] of Object.entries(raw.codexMaxEnh || {})) {
    if (CARD_BY_ID[id]) codexMaxEnh[id] = enh;
  }
  for (const [id, cnt] of Object.entries(codex)) {
    if (cnt > 0 && !codexMaxEnh[id]) codexMaxEnh[id] = 1;
  }
  for (const c of cards) {
    codexMaxEnh[c.templateId] = Math.max(codexMaxEnh[c.templateId] || 1, c.enh);
  }

  const claimedAlbums = (raw.claimedAlbums || []).filter((k) => Boolean(CLUB_YEAR_BY_KEY[k]));
  const favLeagueId: LeagueId = LEAGUES[raw.favLeagueId] ? raw.favLeagueId : 'EPL';
  const favClubId = CLUBS[raw.favClubId] ? raw.favClubId : 'MUN';

  const trends = raw.marketTrends || {};
  const seasonNo = raw.season?.seasonNo || 1;
  const marketTheme =
    raw.marketTheme && LEAGUES[raw.marketTheme.leagueId]
      ? raw.marketTheme
      : rollMarketHotTheme(seasonNo);
  const marketHistory =
    Array.isArray(raw.marketHistory) && raw.marketHistory.length > 0
      ? raw.marketHistory
      : createInitialMarketHistory(trends, marketTheme);
  const validFeatured = (raw.featuredListings || []).filter((l) => Boolean(CARD_BY_ID[l.templateId]));
  const featuredListings = validFeatured.length
    ? validFeatured
    : generateFeaturedListings(seasonNo, trends, marketTheme);

  const hasInvalidSeasonTeam =
    !raw.season ||
    !raw.season.teams ||
    Object.values(raw.season.teams).some(
      (t) =>
        !CLUBS[t.clubId] ||
        (!t.isPlayer && (t.roster || []).some((r) => !CARD_BY_ID[r.templateId]))
    );
  const season = hasInvalidSeasonTeam
    ? createSeason(seasonNo, raw.season?.divisionIdx || 0, {
        name: raw.clubName,
        clubId: favClubId,
        ovr: 86,
        tactic: raw.tactic,
        formation: raw.formation,
      })
    : raw.season;

  const ownedManagers: ManagerId[] = Array.isArray(raw.ownedManagers)
    ? (raw.ownedManagers.filter((id) => Boolean(MANAGERS[id])) as ManagerId[])
    : ['DEFAULT_COACH'];
  if (!ownedManagers.includes('DEFAULT_COACH')) ownedManagers.unshift('DEFAULT_COACH');
  const activeManagerId: ManagerId =
    raw.activeManagerId && ownedManagers.includes(raw.activeManagerId)
      ? raw.activeManagerId
      : 'DEFAULT_COACH';
  const managerLevels: Partial<Record<ManagerId, number>> = {
    ...(raw.managerLevels || {}),
    DEFAULT_COACH: raw.managerLevels?.DEFAULT_COACH || 1,
  };
  const wishlist = Array.isArray(raw.wishlist) ? raw.wishlist.filter((id) => Boolean(CARD_BY_ID[id])) : [];
  const hallOfFame = Array.isArray(raw.hallOfFame)
    ? raw.hallOfFame.filter((h) => Boolean(h && h.uid && CARD_BY_ID[h.templateId]))
    : [];
  const sponsorOffers =
    Array.isArray(raw.sponsorOffers) && raw.sponsorOffers.length > 0
      ? raw.sponsorOffers
      : rollSponsorOffers(seasonNo, season.divisionIdx);
  const completedSbcs = Array.isArray(raw.completedSbcs) ? raw.completedSbcs : [];
  const h2hRecords = raw.h2hRecords || {};
  const tacticRecords = raw.tacticRecords || {};
  const specialCup =
    raw.specialCup && SPECIAL_CUPS.some((c) => c.id === raw.specialCup?.cupId) ? raw.specialCup : null;

  const normalized: GameState = {
    ...raw,
    favLeagueId,
    favClubId,
    cards,
    starters,
    bench,
    presets,
    codex,
    codexMaxEnh,
    claimedAlbums,
    claimedCollections: Array.isArray(raw.claimedCollections) ? raw.claimedCollections : [],
    trainManuals: typeof raw.trainManuals === 'number' ? raw.trainManuals : 12,
    marketTheme,
    marketHistory,
    featuredListings,
    season,
    settings: {
      autoTimerEnabled: raw.settings?.autoTimerEnabled ?? false,
      autoTimerSec: raw.settings?.autoTimerSec ?? 30,
      fastAnim: raw.settings?.fastAnim ?? false,
      broadcastSpeed: raw.settings?.broadcastSpeed ?? 2,
      soundEnabled: raw.settings?.soundEnabled ?? true,
      broadcastPauseAtKeyMoment: raw.settings?.broadcastPauseAtKeyMoment ?? false,
    },
    activeManagerId,
    ownedManagers,
    managerLevels,
    specialCup,
    specialCupWins: raw.specialCupWins || {},
    wishlist,
    hallOfFame,
    activeSponsor: raw.activeSponsor || null,
    sponsorOffers,
    completedSbcs,
    h2hRecords,
    tacticRecords,
  };

  const today = getTodayKey();
  if (normalized.daily?.dayKey === today) return normalized;
  const extraFree = evaluateCodex(normalized).buffs.extraFreePacks;
  return {
    ...normalized,
    daily: {
      dayKey: today,
      freePacksLeft: 3 + extraFree,
      checkedIn: false,
      matchesPlayed: 0,
      enhAttempts: 0,
      packsOpened: 0,
      marketTrades: 0,
      claimedIds: [],
    },
  };
}

export interface GameContextValue {
  state: GameState | null;
  codexReport: CodexReport | null;
  activeTab: 'home' | 'squad' | 'enhance' | 'market' | 'collection' | 'league';
  setActiveTab: (tab: 'home' | 'squad' | 'enhance' | 'market' | 'collection' | 'league') => void;
  enhanceTargetUid: string | null;
  setEnhanceTargetUid: (uid: string | null) => void;
  liveMatch: MatchResult | null;
  liveTacticUsed: LiveTacticCardId | null;
  liveTacticsUsed: LiveTacticCardId[];
  triggerLiveTacticCard: (cardId: LiveTacticCardId, currentCursor: number) => void;
  closeLiveMatch: () => void;
  packReveal: PackRevealPayload | null;
  closePackReveal: () => void;
  inspectedCardUidOrTpl: { uid?: string; templateId: string } | null;
  inspectCard: (info: { uid?: string; templateId: string } | null) => void;
  offlineReport: OfflineReport | null;
  closeOfflineReport: () => void;
  seasonSettlement: SeasonSettlement | null;
  confirmNextSeason: () => void;
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  secondsToNextAutoTick: number;

  // Actions
  startNewClub: (clubName: string, clubYearKey: string) => void;
  playLeagueMatches: (count: number, watchLive: boolean) => void;
  playFriendlyVsClubYear: (clubYearKey: string, watchLive: boolean) => void;
  setFormation: (f: FormationId) => void;
  setTactic: (t: TacticId) => void;
  setSubRule: (r: SubRule) => void;
  assignStarter: (slotId: string, cardUid: string) => void;
  toggleBenchCard: (cardUid: string) => void;
  runAutoBuild: (mode: AutoBuildMode, clubYearKey?: string) => void;
  savePreset: (index: number, name: string) => void;
  loadPreset: (index: number) => void;
  deletePreset: (index: number) => void;
  toggleLockCard: (uid: string) => void;
  runEnhance: (targetUid: string, materialUids: string[], useProtection: boolean) => ReturnType<typeof executeEnhance> | null;
  runSafeChainEnhance: (targetUid: string) => {
    attempted: number;
    successes: number;
    startEnh: number;
    endEnh: number;
    spentBp: number;
    consumedCount: number;
  } | null;
  recoverEnhance: (targetUid: string, costBp: number) => boolean;
  buyMarketCard: (templateId: string, enh: number, price: number, listingId?: string) => boolean;
  buyFodderBundleAction: (minOvr: number, maxOvr: number, count?: number) => boolean;
  runAgentTradeAction: (recipeId: AgentRecipeId, materialUids: string[]) => boolean;
  sellCardInstant: (uid: string) => boolean;
  sellCardsInstantBulk: (uids: string[]) => { soldCount: number; totalBp: number };
  listCardForSale: (uid: string) => boolean;
  buyPack: (
    packId: PackId,
    opts?: { leagueId?: LeagueId; clubYearKey?: string; clubId?: string; decadeId?: DecadeId },
    count?: number
  ) => boolean;
  claimDailyCheckIn: () => void;
  claimDailyMission: (missionId: string) => void;
  claimAlbumReward: (clubYearKey: string) => void;
  claimCodexEntry: (entryId: string) => boolean;
  trainCardSkillAction: (uid: string) => boolean;
  changeCardSkillAction: (uid: string, nextSkillId: SkillId) => boolean;
  applyCardTraitAction: (
    uid: string,
    slotIndex: 0 | 1,
    mode: 'RANDOM' | 'TARGET',
    targetTraitId?: TraitId
  ) => boolean;
  applyCardStatFocusAction: (uid: string, focusId: StatFocusId) => boolean;
  buyTrainManualsAction: (qty: number) => boolean;
  hireManagerAction: (managerId: ManagerId) => boolean;
  selectManagerAction: (managerId: ManagerId) => boolean;
  upgradeManagerAction: (managerId: ManagerId) => boolean;
  startSpecialCupAction: (cupId: SpecialCupId) => boolean;
  playSpecialCupMatchAction: (watchLive: boolean) => void;
  abandonSpecialCupAction: () => void;
  inductHallOfFame: (uid: string) => boolean;
  selectSponsorAction: (offerId: string) => boolean;
  runSbcAction: (challengeId: SbcChallengeId, materialUids: string[]) => boolean;
  playPromotionPlayoffAction: () => boolean;
  runDeckTestSeriesAction: (clubYearKey: string, aiEnh: number, games?: number) => DeckSimSeriesSummary | null;
  toggleWishlist: (templateId: string) => void;
  marketQuickFilter: MarketQuickFilterPreset | null;
  jumpToMarket: (preset: MarketQuickFilterPreset) => void;
  clearMarketQuickFilter: () => void;
  updateSettings: (patch: Partial<GameState['settings']>) => void;
  exportSaveJson: () => string;
  importSaveJson: (raw: string) => boolean;
  resetAllData: () => void;
  autoPickMaterials: (targetUid: string, strategy?: EnhanceMaterialStrategy) => string[];
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<GameState | null>(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as GameState;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.cards)) return null;
      return normalizeDaily(parsed);
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<'home' | 'squad' | 'enhance' | 'market' | 'collection' | 'league'>('home');
  const [enhanceTargetUid, setEnhanceTargetUid] = useState<string | null>(null);
  const [marketQuickFilter, setMarketQuickFilter] = useState<MarketQuickFilterPreset | null>(null);
  const [liveMatch, setLiveMatch] = useState<MatchResult | null>(null);
  const [liveTacticsUsed, setLiveTacticsUsed] = useState<LiveTacticCardId[]>([]);
  const liveTacticUsed = liveTacticsUsed[0] ?? null;
  const [packReveal, setPackReveal] = useState<PackRevealPayload | null>(null);
  const [inspectedCardUidOrTpl, inspectCard] = useState<{ uid?: string; templateId: string } | null>(null);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  const [seasonSettlement, setSeasonSettlement] = useState<SeasonSettlement | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [secondsToNextAutoTick, setSecondsToNextAutoTick] = useState<number>(30);

  const toastSeq = useRef(0);
  const saleSeq = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const autoTickSecRef = useRef(30);
  const liveTacticsUsedRef = useRef<LiveTacticCardId[]>([]);
  const pendingRecoveryRef = useRef<{
    uid: string;
    expectedEnh: number;
    targetEnh: number;
    costBp: number;
  } | null>(null);

  const liveSessionRef = useRef<{
    kind: 'LEAGUE' | 'FRIENDLY' | 'SPECIAL_CUP';
    playerSim: SimTeamInput;
    homeSim: SimTeamInput;
    awaySim: SimTeamInput;
    isPlayerHome: boolean;
    round?: number;
    committed: boolean;
  } | null>(null);
  const liveMatchRef = useRef(liveMatch);
  liveMatchRef.current = liveMatch;

  const codexReport = useMemo(() => (state ? evaluateCodex(state) : null), [state]);
  const codexRef = useRef(codexReport);
  codexRef.current = codexReport;

  const notify = (message: string, tone: ToastItem['tone'] = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  // Persist state on change
  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  // Check if current season is already completed on load
  useEffect(() => {
    if (state?.season.completed && !seasonSettlement) {
      setSeasonSettlement(buildSettlementWithSponsor(state.season, state));
    }
  }, [state?.season.completed]);

  // Offline / background catch-up simulation when Auto-Timer is ON
  const runOfflineCatchup = () => {
    const cur = stateRef.current;
    if (!cur || !cur.settings.autoTimerEnabled || cur.season.completed || liveMatchRef.current || liveSessionRef.current) return;
    const intervalMs = cur.settings.autoTimerSec * 1000;
    const elapsed = Date.now() - (cur.lastTickAt || Date.now());
    const roundsDue = Math.min(5, Math.floor(elapsed / intervalMs), 18 - cur.season.round);
    if (roundsDue < 2) return;

    let draft = normalizeDaily(cur);
    const curCodex = evaluateCodex(draft);
    const hof = getHallOfFameBonuses(draft.hallOfFame);
    const bpMult = 1 + (curCodex.buffs.matchBpBonusPct + hof.matchBpBonusPct) / 100;
    const summaries: OfflineRoundSummary[] = [];
    let totalBp = 0;
    let totalGems = 0;
    let manualsEarned = 0;
    const salesSettled: { cardName: string; bp: number }[] = [];

    for (let i = 0; i < roundsDue; i++) {
      if (draft.season.completed) break;
      const nextInfo = findPlayerNextMatch(draft.season);
      if (!nextInfo) break;
      const playerSim = buildPlayerSimInput(draft, curCodex.buffs.globalOvrBonus + hof.globalOvrBonus);
      const { nextSeason, playerMatch, cupEventNote, cupRewardBp, cupRewardGems } = advanceSeasonRound(
        draft.season,
        playerSim
      );
      const roundBp = Math.round(((playerMatch.rewardBp + cupRewardBp) * bpMult) / 100) * 100;
      const roundGems = playerMatch.rewardGems + cupRewardGems;
      totalBp += roundBp;
      totalGems += roundGems;

      const updatedCards = applyMatchCareerStats(draft.cards, playerMatch);
      // Settle pending sales
      const remainingSales = [];
      let salesBp = 0;
      for (const ps of draft.pendingSales) {
        if (ps.roundsLeft <= 1) {
          salesBp += ps.askPrice;
          totalBp += ps.askPrice;
          salesSettled.push({ cardName: ps.cardName, bp: ps.askPrice });
        } else {
          remainingSales.push({ ...ps, roundsLeft: ps.roundsLeft - 1 });
        }
      }

      const myWon = playerMatch.isPlayerHome
        ? playerMatch.homeScore > playerMatch.awayScore
        : playerMatch.awayScore > playerMatch.homeScore;
      const gotCup = nextSeason.cup.championId === 'PLAYER' && !draft.season.cup.championId ? 1 : 0;
      const manAdd = (myWon ? 1 : 0) + (gotCup ? 2 : 0);
      manualsEarned += manAdd;

      summaries.push({
        round: nextInfo.round,
        opponentName: nextInfo.opponent.name,
        myScore: playerMatch.isPlayerHome ? playerMatch.homeScore : playerMatch.awayScore,
        oppScore: playerMatch.isPlayerHome ? playerMatch.awayScore : playerMatch.homeScore,
        isHome: nextInfo.isHome,
        bpEarned: roundBp,
        cupNote: cupEventNote,
      });

      const nextTrends = updateMarketTrends(draft.marketTrends, nextSeason.round * 19 + nextSeason.seasonNo * 7);
      const nextTheme = stepMarketTheme(draft.marketTheme, nextSeason.round + nextSeason.seasonNo * 31);
      const nextHistory = advanceMarketHistory(
        draft.marketHistory,
        nextTrends,
        nextTheme,
        nextSeason.seasonNo,
        nextSeason.round
      );

      const recDelta = applyLeagueAnalyticsRecords(draft, playerMatch);
      draft = {
        ...draft,
        bp: draft.bp + roundBp + salesBp,
        gems: draft.gems + roundGems,
        trainManuals: draft.trainManuals + manAdd,
        cards: updatedCards,
        season: nextSeason,
        marketTrends: nextTrends,
        marketTheme: nextTheme,
        marketHistory: nextHistory,
        pendingSales: remainingSales,
        h2hRecords: recDelta.h2hRecords,
        tacticRecords: recDelta.tacticRecords,
        totalMatches: draft.totalMatches + 1,
        totalWins: draft.totalWins + (myWon ? 1 : 0),
        cupWins: draft.cupWins + gotCup,
        daily: { ...draft.daily, matchesPlayed: draft.daily.matchesPlayed + 1 },
        lastTickAt: Date.now(),
      };
    }

    if (summaries.length) {
      setState(draft);
      setOfflineReport({ rounds: summaries, totalBp, totalGems, salesSettled });
      if (manualsEarned > 0) {
        notify(`부재중 승리 보상으로 훈련 교본 +${manualsEarned}개를 획득했습니다!`, 'info');
      }
      if (draft.season.completed) {
        setSeasonSettlement(buildSettlementWithSponsor(draft.season, draft));
      }
    }
  };

  useEffect(() => {
    runOfflineCatchup();
    const onVis = () => {
      if (!document.hidden) runOfflineCatchup();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Live Hybrid Auto-Timer tick while active
  useEffect(() => {
    if (!state?.settings.autoTimerEnabled) return;
    autoTickSecRef.current = state.settings.autoTimerSec;
    setSecondsToNextAutoTick(state.settings.autoTimerSec);
    const id = setInterval(() => {
      const cur = stateRef.current;
      if (!cur || !cur.settings.autoTimerEnabled || cur.season.completed || liveMatchRef.current || packReveal) return;
      if (autoTickSecRef.current <= 1) {
        autoTickSecRef.current = cur.settings.autoTimerSec;
        setSecondsToNextAutoTick(cur.settings.autoTimerSec);
        playLeagueMatches(1, false);
      } else {
        autoTickSecRef.current -= 1;
        setSecondsToNextAutoTick(autoTickSecRef.current);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [state?.settings.autoTimerEnabled, state?.settings.autoTimerSec, state?.season.completed, !!liveMatch, !!packReveal]);

  const startNewClub = (clubName: string, clubYearKey: string) => {
    const fallbackName =
      CLUBS[CLUB_YEAR_BY_KEY[clubYearKey]?.clubId || '']?.name || '맨체스터 유나이티드';
    const fresh = createStarterState({ clubName: clubName.trim() || fallbackName, clubYearKey });
    setState(fresh);
    setActiveTab('home');
    setSeasonSettlement(null);
    notify(`${fresh.clubName} 구단이 창단되었습니다!`, 'success');
  };

  const applyPendingSalesAndTrends = (draft: GameState, roundNum: number): { next: GameState; soldNotes: string[] } => {
    let earnedBp = 0;
    const soldNotes: string[] = [];
    const remaining = [];
    for (const ps of draft.pendingSales) {
      if (ps.roundsLeft <= 1) {
        earnedBp += ps.askPrice;
        soldNotes.push(`${ps.cardName} +${ps.enh} 판매 완료 (+${ps.askPrice.toLocaleString()} BP)`);
      } else {
        remaining.push({ ...ps, roundsLeft: ps.roundsLeft - 1 });
      }
    }
    const trends = updateMarketTrends(draft.marketTrends, roundNum * 19 + draft.season.seasonNo * 7);
    const nextTheme = stepMarketTheme(draft.marketTheme, roundNum + draft.season.seasonNo * 31);
    const nextHistory = advanceMarketHistory(
      draft.marketHistory,
      trends,
      nextTheme,
      draft.season.seasonNo,
      roundNum
    );
    const featuredListings =
      roundNum % 2 === 0
        ? generateFeaturedListings(roundNum + draft.season.seasonNo * 100, trends, nextTheme)
        : draft.featuredListings;

    return {
      next: {
        ...draft,
        bp: draft.bp + earnedBp,
        pendingSales: remaining,
        marketTrends: trends,
        marketTheme: nextTheme,
        marketHistory: nextHistory,
        featuredListings,
      },
      soldNotes,
    };
  };

  const playLeagueMatches = (count: number, watchLive: boolean) => {
    const cur = stateRef.current;
    if (!cur || cur.season.completed) return;

    const draft = normalizeDaily(cur);
    const resolvedCheck = resolveStarters(draft.starters, draft.cards, draft.formation);
    if (!resolvedCheck.some((m) => m.template.posGroup !== 'GK')) {
      notify('선발 라인업에 최소 1명 이상의 필드 선수를 배치해 주세요.', 'warn');
      return;
    }
    const curCodex = evaluateCodex(draft);
    const hof = getHallOfFameBonuses(draft.hallOfFame);
    const bpMult = 1 + (curCodex.buffs.matchBpBonusPct + hof.matchBpBonusPct) / 100;
    const extraOvrBonus = curCodex.buffs.globalOvrBonus + hof.globalOvrBonus;

    if (watchLive) {
      const nextInfo = findPlayerNextMatch(draft.season);
      if (!nextInfo) return;
      const playerSim = buildPlayerSimInput(draft, extraOvrBonus);
      const oppSim = aiTeamToSimInput(nextInfo.opponent, draft.season.divisionIdx);
      const homeSim = nextInfo.isHome ? playerSim : oppSim;
      const awaySim = nextInfo.isHome ? oppSim : playerSim;
      const div = DIVISIONS[draft.season.divisionIdx] || DIVISIONS[0];

      const sortedStandings = sortStandings(draft.season.standings);
      const myRank = sortedStandings.findIndex((s) => s.teamId === 'PLAYER') + 1;
      const oppRank = sortedStandings.findIndex((s) => s.teamId === nextInfo.opponent.id) + 1;
      const rivalry = findMatchRivalry(
        homeSim.clubId,
        awaySim.clubId,
        nextInfo.isHome ? myRank : oppRank,
        nextInfo.isHome ? oppRank : myRank,
        nextInfo.round
      );

      const res = simulateMatch(homeSim, awaySim, {
        mode: 'LEAGUE',
        round: nextInfo.round,
        isPlayerHome: nextInfo.isHome,
      });
      const pWin = nextInfo.isHome ? res.homeScore > res.awayScore : res.awayScore > res.homeScore;
      const pDraw = res.homeScore === res.awayScore;
      const rivalBpMult = rivalry
        ? pWin
          ? 1 + rivalry.bpBonusPct / 100
          : pDraw
          ? 1 + (rivalry.bpBonusPct * 0.4) / 100
          : 1
        : 1;
      res.rewardBp =
        Math.round((div.matchRewardBp * (pWin ? 1.25 : pDraw ? 0.85 : 0.6) * bpMult * rivalBpMult) / 100) * 100;
      res.rewardGems = (pWin ? 12 : pDraw ? 6 : 3) + (rivalry && pWin ? rivalry.bonusGems : 0);
      res.rivalry = rivalry;

      liveSessionRef.current = {
        kind: 'LEAGUE',
        playerSim,
        homeSim,
        awaySim,
        isPlayerHome: nextInfo.isHome,
        round: nextInfo.round,
        committed: false,
      };
      liveTacticsUsedRef.current = [];
      liveMatchRef.current = res;
      setLiveTacticsUsed([]);
      setLiveMatch(res);
      return;
    }

    let accDraft = draft;
    let lastMatch: MatchResult | null = null;
    let totalBp = 0;
    let totalGems = 0;
    let totalManuals = 0;
    const notes: string[] = [];

    const steps = Math.min(count, 18 - accDraft.season.round);
    for (let i = 0; i < steps; i++) {
      if (accDraft.season.completed) break;
      const stepCodex = evaluateCodex(accDraft);
      const stepHof = getHallOfFameBonuses(accDraft.hallOfFame);
      const stepBpMult = 1 + (stepCodex.buffs.matchBpBonusPct + stepHof.matchBpBonusPct) / 100;
      const playerSim = buildPlayerSimInput(accDraft, stepCodex.buffs.globalOvrBonus + stepHof.globalOvrBonus);
      const { nextSeason, playerMatch, cupEventNote, cupRewardBp, cupRewardGems } = advanceSeasonRound(
        accDraft.season,
        playerSim
      );
      const earnedBp = Math.round(((playerMatch.rewardBp + cupRewardBp) * stepBpMult) / 100) * 100;
      const earnedGems = playerMatch.rewardGems + cupRewardGems;
      lastMatch = { ...playerMatch, rewardBp: earnedBp, rewardGems: earnedGems };
      totalBp += earnedBp;
      totalGems += earnedGems;
      if (cupEventNote) notes.push(cupEventNote);
      const myWonStep = playerMatch.isPlayerHome
        ? playerMatch.homeScore > playerMatch.awayScore
        : playerMatch.awayScore > playerMatch.homeScore;
      if (playerMatch.rivalry && myWonStep) {
        notes.push(`🔥 [${playerMatch.rivalry.name}] 라이벌전 승리 보너스 (+${playerMatch.rivalry.bpBonusPct}% BP · +${playerMatch.rivalry.bonusGems} 젬)`);
      }

      const updatedCards = applyMatchCareerStats(accDraft.cards, playerMatch);
      const myWon = playerMatch.isPlayerHome
        ? playerMatch.homeScore > playerMatch.awayScore
        : playerMatch.awayScore > playerMatch.homeScore;
      const gotCup = nextSeason.cup.championId === 'PLAYER' && !accDraft.season.cup.championId ? 1 : 0;
      const manAdd = (myWon ? 1 : 0) + (gotCup ? 2 : 0);
      totalManuals += manAdd;

      const recDelta = applyLeagueAnalyticsRecords(accDraft, playerMatch);
      accDraft = {
        ...accDraft,
        bp: accDraft.bp + earnedBp,
        gems: accDraft.gems + earnedGems,
        trainManuals: accDraft.trainManuals + manAdd,
        cards: updatedCards,
        season: nextSeason,
        h2hRecords: recDelta.h2hRecords,
        tacticRecords: recDelta.tacticRecords,
        totalMatches: accDraft.totalMatches + 1,
        totalWins: accDraft.totalWins + (myWon ? 1 : 0),
        cupWins: accDraft.cupWins + gotCup,
        daily: { ...accDraft.daily, matchesPlayed: accDraft.daily.matchesPlayed + 1 },
        lastTickAt: Date.now(),
      };

      const marketPass = applyPendingSalesAndTrends(accDraft, nextSeason.round);
      accDraft = marketPass.next;
      notes.push(...marketPass.soldNotes);
    }

    setState(accDraft);

    if (lastMatch) {
      const mySc = lastMatch.isPlayerHome ? lastMatch.homeScore : lastMatch.awayScore;
      const opSc = lastMatch.isPlayerHome ? lastMatch.awayScore : lastMatch.homeScore;
      const outcome = mySc > opSc ? '승리' : mySc < opSc ? '패배' : '무승부';
      if (steps === 1) {
        notify(
          `R${lastMatch.round} ${outcome} (${mySc}:${opSc}) · +${totalBp.toLocaleString()} BP${totalManuals ? ` · 교본 +${totalManuals}` : ''}`,
          mySc > opSc ? 'success' : 'info'
        );
      } else {
        notify(`${steps}경기 시뮬 완료 · +${totalBp.toLocaleString()} BP · +${totalGems} 젬 · 교본 +${totalManuals}`, 'success');
      }
      for (const n of notes.slice(0, 2)) notify(n, 'success');
    }

    if (accDraft.season.completed) {
      setSeasonSettlement(buildSettlementWithSponsor(accDraft.season, accDraft));
    }
  };

  const playFriendlyVsClubYear = (clubYearKey: string, watchLive: boolean) => {
    const cur = stateRef.current;
    const cy = CLUB_YEAR_BY_KEY[clubYearKey];
    if (!cur || !cy) return;
    const curCodex = evaluateCodex(cur);
    const hof = getHallOfFameBonuses(cur.hallOfFame);
    const playerSim = buildPlayerSimInput(cur, curCodex.buffs.globalOvrBonus + hof.globalOvrBonus);
    if (!playerSim.starters.some((s) => s.group !== 'GK')) {
      notify('선발 라인업에 최소 1명 이상의 필드 선수를 배치해 주세요.', 'warn');
      return;
    }
    const div = DIVISIONS[cur.season.divisionIdx] || DIVISIONS[0];
    const friendlyEntry = buildAiTeamEntry(`FRIENDLY_${cy.key}`, cy, div.aiAvgEnh, '4-3-3', 'GEGENPRESS');
    const oppSim = aiTeamToSimInput(friendlyEntry, cur.season.divisionIdx);

    const res = simulateMatch(playerSim, oppSim, {
      mode: 'FRIENDLY',
      isPlayerHome: true,
      rewardBp: 12000,
      rewardGems: 5,
    });
    const bp =
      Math.round((12000 * (1 + (curCodex.buffs.matchBpBonusPct + hof.matchBpBonusPct) / 100)) / 100) * 100;
    const gems = res.homeScore > res.awayScore ? 10 : 4;
    res.rewardBp = bp;
    res.rewardGems = gems;
    res.rivalry = findMatchRivalry(playerSim.clubId, oppSim.clubId);

    if (watchLive) {
      liveSessionRef.current = {
        kind: 'FRIENDLY',
        playerSim,
        homeSim: playerSim,
        awaySim: oppSim,
        isPlayerHome: true,
        committed: false,
      };
      liveTacticsUsedRef.current = [];
      liveMatchRef.current = res;
      setLiveTacticsUsed([]);
      setLiveMatch(res);
      return;
    }

    const won = res.homeScore > res.awayScore;
    setState((prev) =>
      prev
        ? {
            ...prev,
            bp: prev.bp + bp,
            gems: prev.gems + gems,
            trainManuals: prev.trainManuals + (won ? 1 : 0),
            totalMatches: prev.totalMatches + 1,
            totalWins: prev.totalWins + (won ? 1 : 0),
          }
        : prev
    );
    notify(`친선전 ${res.homeScore}:${res.awayScore} vs ${cy.title} · +${bp.toLocaleString()} BP`, 'info');
  };

  const triggerLiveTacticCard = (cardId: LiveTacticCardId, currentCursor: number) => {
    const curMatch = liveMatchRef.current;
    const sess = liveSessionRef.current;
    const curState = stateRef.current;
    if (!curMatch || !sess || !curState) return;
    const usedNow = liveTacticsUsedRef.current;
    if (usedNow.length >= 2 || usedNow.includes(cardId)) return;

    const matchMode = sess.kind === 'SPECIAL_CUP' ? 'CUP' : sess.kind;
    const updated = applyLiveTacticCard(
      curMatch,
      currentCursor,
      cardId,
      sess.homeSim,
      sess.awaySim,
      {
        mode: matchMode,
        round: sess.round,
        isPlayerHome: sess.isPlayerHome,
        knockout: sess.kind === 'SPECIAL_CUP',
        rewardBp: curMatch.rewardBp,
        rewardGems: curMatch.rewardGems,
      },
      usedNow
    );

    updated.rivalry = curMatch.rivalry;
    if (sess.kind === 'LEAGUE') {
      const div = DIVISIONS[curState.season.divisionIdx] || DIVISIONS[0];
      const hof = getHallOfFameBonuses(curState.hallOfFame);
      const bpMult = 1 + ((codexRef.current?.buffs.matchBpBonusPct || 0) + hof.matchBpBonusPct) / 100;
      const pWin = sess.isPlayerHome ? updated.homeScore > updated.awayScore : updated.awayScore > updated.homeScore;
      const pDraw = updated.homeScore === updated.awayScore;
      const rivalBpMult = curMatch.rivalry
        ? pWin
          ? 1 + curMatch.rivalry.bpBonusPct / 100
          : pDraw
          ? 1 + (curMatch.rivalry.bpBonusPct * 0.4) / 100
          : 1
        : 1;
      updated.rewardBp =
        Math.round((div.matchRewardBp * (pWin ? 1.25 : pDraw ? 0.85 : 0.6) * bpMult * rivalBpMult) / 100) * 100;
      updated.rewardGems = (pWin ? 12 : pDraw ? 6 : 3) + (curMatch.rivalry && pWin ? curMatch.rivalry.bonusGems : 0);
    } else if (sess.kind === 'SPECIAL_CUP' && curState.specialCup) {
      const preview = applySpecialCupMatchResult(curState.specialCup, updated);
      updated.rewardBp = preview.rewardBp;
      updated.rewardGems = preview.rewardGems;
    } else if (sess.kind === 'FRIENDLY') {
      updated.rewardGems = updated.homeScore > updated.awayScore ? 10 : 4;
    }

    const nextUsed = [...usedNow, cardId];
    liveTacticsUsedRef.current = nextUsed;
    liveMatchRef.current = updated;
    setLiveTacticsUsed(nextUsed);
    setLiveMatch(updated);
    const meta = LIVE_TACTIC_CARDS.find((c) => c.id === cardId);
    notify(`작전 카드 발동: ${meta?.name || cardId}!`, 'success');
  };

  const closeLiveMatch = () => {
    const finalMatch = liveMatchRef.current;
    const sess = liveSessionRef.current;
    const cur = stateRef.current;

    if (finalMatch && sess && cur && !sess.committed) {
      sess.committed = true;
      const curCodex = evaluateCodex(cur);
      const hof = getHallOfFameBonuses(cur.hallOfFame);
      const bpMult = 1 + (curCodex.buffs.matchBpBonusPct + hof.matchBpBonusPct) / 100;

      if (sess.kind === 'LEAGUE' && !cur.season.completed && sess.round === cur.season.round + 1) {
        let draft = normalizeDaily(cur);
        const { nextSeason, playerMatch, cupEventNote, cupRewardBp, cupRewardGems } = advanceSeasonRound(
          draft.season,
          sess.playerSim,
          finalMatch
        );
        const earnedBp = Math.round(((playerMatch.rewardBp + cupRewardBp) * bpMult) / 100) * 100;
        const earnedGems = playerMatch.rewardGems + cupRewardGems;
        const updatedCards = applyMatchCareerStats(draft.cards, playerMatch);
        const myWon = playerMatch.isPlayerHome
          ? playerMatch.homeScore > playerMatch.awayScore
          : playerMatch.awayScore > playerMatch.homeScore;
        const gotCup = nextSeason.cup.championId === 'PLAYER' && !draft.season.cup.championId ? 1 : 0;
        const manAdd = (myWon ? 1 : 0) + (gotCup ? 2 : 0);

        const recDelta = applyLeagueAnalyticsRecords(draft, playerMatch);
        draft = {
          ...draft,
          bp: draft.bp + earnedBp,
          gems: draft.gems + earnedGems,
          trainManuals: draft.trainManuals + manAdd,
          cards: updatedCards,
          season: nextSeason,
          h2hRecords: recDelta.h2hRecords,
          tacticRecords: recDelta.tacticRecords,
          totalMatches: draft.totalMatches + 1,
          totalWins: draft.totalWins + (myWon ? 1 : 0),
          cupWins: draft.cupWins + gotCup,
          daily: { ...draft.daily, matchesPlayed: draft.daily.matchesPlayed + 1 },
          lastTickAt: Date.now(),
        };
        const marketPass = applyPendingSalesAndTrends(draft, nextSeason.round);
        draft = marketPass.next;
        setState(draft);

        if (playerMatch.rivalry && myWon) {
          notify(
            `🔥 [${playerMatch.rivalry.name}] 라이벌전 승리! +${playerMatch.rivalry.bpBonusPct}% BP · +${playerMatch.rivalry.bonusGems} 젬`,
            'success'
          );
        }

        if (cupEventNote) notify(cupEventNote, 'success');
        for (const n of marketPass.soldNotes.slice(0, 2)) notify(n, 'success');
        if (manAdd > 0) notify(`경기 승리! 훈련 교본 +${manAdd}개 획득`, 'info');
        if (draft.season.completed) {
          setSeasonSettlement(buildSettlementWithSponsor(draft.season, draft));
        }
      } else if (
        sess.kind === 'SPECIAL_CUP' &&
        cur.specialCup &&
        !cur.specialCup.completed &&
        sess.round === cur.specialCup.roundIdx + 1
      ) {
        const res = applySpecialCupMatchResult(cur.specialCup, finalMatch);
        const cupDef = SPECIAL_CUPS.find((c) => c.id === cur.specialCup!.cupId);
        const updatedCards = applyMatchCareerStats(cur.cards, finalMatch);
        const prevWins = cur.specialCupWins || {};
        setState((prev) =>
          prev
            ? {
                ...prev,
                bp: prev.bp + res.rewardBp,
                gems: prev.gems + res.rewardGems,
                trainManuals: prev.trainManuals + res.rewardManuals,
                protTickets: prev.protTickets + res.rewardProt,
                cards: updatedCards,
                specialCup: res.nextRun,
                specialCupWins: res.wonCup
                  ? { ...prevWins, [cur.specialCup!.cupId]: (prevWins[cur.specialCup!.cupId] || 0) + 1 }
                  : prevWins,
                totalMatches: prev.totalMatches + 1,
                totalWins: prev.totalWins + (res.wonMatch ? 1 : 0),
                cupWins: prev.cupWins + (res.wonCup ? 1 : 0),
              }
            : prev
        );
        if (res.wonCup) {
          notify(
            `🏆 ${cupDef?.name || '테마 스페셜 컵'} 우승! +${res.rewardBp.toLocaleString()} BP · +${res.rewardGems} 젬 · 보호권 +${res.rewardProt}`,
            'success'
          );
        } else if (res.wonMatch) {
          notify(`스페셜 컵 승리! 다음 라운드 진출 (+${res.rewardBp.toLocaleString()} BP)`, 'success');
        } else {
          notify(`스페셜 컵 탈락... 참가상 +${res.rewardBp.toLocaleString()} BP`, 'warn');
        }
      } else if (sess.kind === 'FRIENDLY') {
        const won = finalMatch.homeScore > finalMatch.awayScore;
        const bp = finalMatch.rewardBp;
        const gems = won ? 10 : 4;
        setState((prev) =>
          prev
            ? {
                ...prev,
                bp: prev.bp + bp,
                gems: prev.gems + gems,
                trainManuals: prev.trainManuals + (won ? 1 : 0),
                totalMatches: prev.totalMatches + 1,
                totalWins: prev.totalWins + (won ? 1 : 0),
              }
            : prev
        );
      }
    }

    liveSessionRef.current = null;
    liveTacticsUsedRef.current = [];
    liveMatchRef.current = null;
    setLiveTacticsUsed([]);
    setLiveMatch(null);
    if (stateRef.current?.season.completed && !seasonSettlement) {
      setSeasonSettlement(buildSettlementWithSponsor(stateRef.current.season, stateRef.current));
    }
  };

  const confirmNextSeason = () => {
    const cur = stateRef.current;
    if (!cur || !cur.season.completed) return;
    const st = buildSettlementWithSponsor(cur.season, cur);
    const resolved = resolveStarters(cur.starters, cur.cards, cur.formation);
    const deck = evaluateSetDecks(resolved);
    const avgOvr = resolved.length
      ? Math.round((resolved.reduce((s, m) => s + m.template.ovr, 0) / resolved.length + deck.totalAllBonus) * 10) / 10
      : 85;

    const spOutcome = st.sponsorOutcome;
    const spBp = spOutcome?.achieved ? spOutcome.rewardBp : 0;
    const spGems = spOutcome?.achieved ? spOutcome.rewardGems : 0;
    const spProt = spOutcome?.achieved ? spOutcome.rewardProt : 0;
    const spManuals = spOutcome?.achieved ? spOutcome.rewardManuals : 0;

    const myStanding = cur.season.standings.PLAYER;
    const nextSeasonNo = cur.season.seasonNo + 1;
    const nextSeason = createSeason(nextSeasonNo, st.nextDivisionIdx, {
      name: cur.clubName,
      clubId: cur.favClubId,
      ovr: avgOvr,
      tactic: cur.tactic,
      formation: cur.formation,
    });

    setState((prev) =>
      prev && prev.season.completed
        ? {
            ...prev,
            bp: prev.bp + st.rewardBp + spBp,
            gems: prev.gems + st.rewardGems + spGems,
            protTickets: prev.protTickets + st.rewardProt + spProt,
            trainManuals: prev.trainManuals + spManuals,
            leagueTitles: prev.leagueTitles + (st.rank === 1 ? 1 : 0),
            season: nextSeason,
            activeSponsor: null,
            sponsorOffers: rollSponsorOffers(nextSeasonNo, st.nextDivisionIdx),
            completedSbcs: [],
            lastTickAt: Date.now(),
            history: [
              {
                seasonNo: cur.season.seasonNo,
                divisionIdx: cur.season.divisionIdx,
                divisionName: DIVISIONS[cur.season.divisionIdx]?.name || '리그',
                rank: st.rank,
                points: myStanding?.points || 0,
                gf: myStanding?.gf || 0,
                ga: myStanding?.ga || 0,
                cupResult: st.cupResult,
                promoted: st.promoted,
                relegated: st.relegated,
                championName: st.championName,
                topScorer: st.topScorer,
                awards: st.awards,
              },
              ...prev.history,
            ].slice(0, 20),
          }
        : prev
    );
    setSeasonSettlement(null);
    if (spOutcome?.achieved) {
      notify(
        `🤝 스폰서 [${spOutcome.sponsorName}] 목표 달성! +${spBp.toLocaleString()} BP · +${spGems} 젬`,
        'success'
      );
    }
    notify(
      st.promoted
        ? `🎉 ${DIVISIONS[st.nextDivisionIdx].name} 승격 확정!`
        : `시즌 ${nextSeasonNo}이 개막했습니다!`,
      'success'
    );
  };

  const setFormation = (formation: FormationId) => {
    setState((prev) => {
      if (!prev) return prev;
      const rebuilt = autoBuildSquad(prev.cards, formation, 'BEST_OVR');
      return { ...prev, formation, starters: rebuilt.starters, bench: rebuilt.bench };
    });
    notify(`포메이션을 ${formation}(으)로 변경하고 자동 재배치했습니다.`);
  };

  const setTactic = (tactic: TacticId) => {
    setState((prev) => (prev ? { ...prev, tactic } : prev));
  };

  const setSubRule = (subRule: SubRule) => {
    setState((prev) => (prev ? { ...prev, subRule } : prev));
  };

  const assignStarter = (slotId: string, cardUid: string) => {
    setState((prev) => {
      if (!prev) return prev;
      const newCard = prev.cards.find((c) => c.uid === cardUid);
      if (!newCard) return prev;
      const newTpl = CARD_BY_ID[newCard.templateId];
      if (!newTpl) return prev;

      const nextStarters = { ...prev.starters };
      const oldUid = nextStarters[slotId];

      // Remove if same uid or same playerId was already in another starter slot
      for (const [k, v] of Object.entries(nextStarters)) {
        if (k === slotId) continue;
        if (v === cardUid) {
          if (oldUid) nextStarters[k] = oldUid;
          else delete nextStarters[k];
        } else {
          const otherCard = prev.cards.find((c) => c.uid === v);
          const otherTpl = otherCard ? CARD_BY_ID[otherCard.templateId] : undefined;
          if (otherTpl?.playerId === newTpl.playerId) {
            delete nextStarters[k];
          }
        }
      }

      nextStarters[slotId] = cardUid;
      // Remove from bench if promoted to starter
      const nextBench = prev.bench.filter((uid) => {
        if (uid === cardUid) return false;
        const bc = prev.cards.find((c) => c.uid === uid);
        const bt = bc ? CARD_BY_ID[bc.templateId] : undefined;
        return bt?.playerId !== newTpl.playerId;
      });
      return { ...prev, starters: nextStarters, bench: nextBench };
    });
  };

  const toggleBenchCard = (cardUid: string) => {
    const cur = stateRef.current;
    if (!cur) return;
    if (cur.bench.includes(cardUid)) {
      setState((prev) => (prev ? { ...prev, bench: prev.bench.filter((u) => u !== cardUid) } : prev));
      return;
    }
    if (cur.bench.length >= 5) {
      notify('후보 명단은 최대 5명까지 등록 가능합니다.', 'warn');
      return;
    }
    const curCard = cur.cards.find((c) => c.uid === cardUid);
    const curTpl = curCard ? CARD_BY_ID[curCard.templateId] : undefined;
    if (!curTpl) return;
    const curUsedPids = new Set(
      [...Object.values(cur.starters), ...cur.bench]
        .map((u) => {
          const c = cur.cards.find((x) => x.uid === u);
          return c ? CARD_BY_ID[c.templateId]?.playerId : undefined;
        })
        .filter(Boolean)
    );
    if (curUsedPids.has(curTpl.playerId)) {
      notify(`이미 동일 선수(${curTpl.name})가 선발 또는 후보에 포함되어 있습니다.`, 'warn');
      return;
    }

    setState((prev) => {
      if (!prev || prev.bench.includes(cardUid) || prev.bench.length >= 5) return prev;
      const card = prev.cards.find((c) => c.uid === cardUid);
      const tpl = card ? CARD_BY_ID[card.templateId] : undefined;
      if (!tpl) return prev;
      const usedPids = new Set(
        [...Object.values(prev.starters), ...prev.bench]
          .map((u) => {
            const c = prev.cards.find((x) => x.uid === u);
            return c ? CARD_BY_ID[c.templateId]?.playerId : undefined;
          })
          .filter(Boolean)
      );
      if (usedPids.has(tpl.playerId)) return prev;
      return { ...prev, bench: [...prev.bench, cardUid] };
    });
  };

  const runAutoBuild = (mode: AutoBuildMode, clubYearKey?: string) => {
    setState((prev) => {
      if (!prev) return prev;
      const built = autoBuildSquad(prev.cards, prev.formation, mode, clubYearKey);
      return { ...prev, starters: built.starters, bench: built.bench };
    });
    const modeToast: Record<AutoBuildMode, string> = {
      CLUB_YEAR: '구단-연도 세트덱 중심으로 스쿼드를 자동 편성했습니다!',
      DYNASTY_BRIDGE: '2~3연속 시즌 왕조 브릿지 중심으로 스쿼드를 자동 편성했습니다!',
      CLUB_ALL: '다시즌 통합 구단 올타임(올덱) 중심으로 스쿼드를 자동 편성했습니다!',
      DECADE_ALL: '10년 단위 연대 올타임(90s·00s·10s·20s) 중심으로 스쿼드를 자동 편성했습니다!',
      SINGLE_YEAR: '단일 연도·세대 올스타 케미 중심으로 자동 편성했습니다!',
      UNDERDOG_PURE: '순혈 정규군단 & 다크호스 반란군 컨셉으로 편성했습니다!',
      CREATIVE_MIX: '다국적·멀티리그 창의 하이브리드 덱으로 편성했습니다!',
      ENHANCE_CHEM: '은카/금카 강화 케미 중심으로 편성했습니다!',
      BEST_OVR: '최고 OVR 기준으로 스쿼드를 자동 편성했습니다!',
    };
    notify(modeToast[mode], 'success');
  };

  const savePreset = (index: number, name: string) => {
    if (index < 0 || index >= MAX_SQUAD_PRESETS) return;
    setState((prev) => {
      if (!prev) return prev;
      const next = Array.from({ length: MAX_SQUAD_PRESETS }, (_, idx) => prev.presets[idx] ?? null);
      const preset: SquadPreset = {
        name: name.trim() || `프리셋 ${index + 1}`,
        formation: prev.formation,
        tactic: prev.tactic,
        starters: { ...prev.starters },
        bench: prev.bench.slice(),
      };
      next[index] = preset;
      return { ...prev, presets: next };
    });
    notify(`스쿼드 프리셋 ${index + 1}번에 저장했습니다.`, 'success');
  };

  const loadPreset = (index: number) => {
    const cur = stateRef.current;
    if (!cur || !cur.presets[index]) return;
    setState((prev) => {
      if (!prev) return prev;
      const p = prev.presets[index];
      if (!p) return prev;
      const cardByUid = new Map(prev.cards.map((c) => [c.uid, c]));
      const starters: Record<string, string> = {};
      const usedUids = new Set<string>();
      const usedPids = new Set<string>();
      for (const [k, v] of Object.entries(p.starters)) {
        const card = cardByUid.get(v);
        const tpl = card ? CARD_BY_ID[card.templateId] : undefined;
        if (!card || !tpl || usedUids.has(v) || usedPids.has(tpl.playerId)) continue;
        starters[k] = v;
        usedUids.add(v);
        usedPids.add(tpl.playerId);
      }
      // Fill any vacated/sold slots cleanly without scrambling surviving preset slots
      const slots = FORMATIONS[p.formation]?.slots || [];
      for (const sl of slots) {
        if (starters[sl.slotId]) continue;
        const fallback = prev.cards
          .filter((c) => {
            const t = CARD_BY_ID[c.templateId];
            return t && !usedUids.has(c.uid) && !usedPids.has(t.playerId) && (sl.group === 'GK' ? t.pos === 'GK' : t.pos !== 'GK');
          })
          .sort((a, b) => (CARD_BY_ID[b.templateId]?.ovr || 0) - (CARD_BY_ID[a.templateId]?.ovr || 0))[0];
        if (fallback) {
          const ft = CARD_BY_ID[fallback.templateId];
          starters[sl.slotId] = fallback.uid;
          usedUids.add(fallback.uid);
          if (ft) usedPids.add(ft.playerId);
        }
      }
      const bench: string[] = [];
      for (const u of p.bench) {
        const card = cardByUid.get(u);
        const tpl = card ? CARD_BY_ID[card.templateId] : undefined;
        if (!card || !tpl || usedUids.has(u) || usedPids.has(tpl.playerId)) continue;
        bench.push(u);
        usedUids.add(u);
        usedPids.add(tpl.playerId);
      }
      return { ...prev, formation: p.formation, tactic: p.tactic, starters, bench };
    });
    notify(`프리셋 ${index + 1}번 스쿼드를 불러왔습니다.`, 'info');
  };

  const deletePreset = (index: number) => {
    const cur = stateRef.current;
    if (index < 0 || index >= MAX_SQUAD_PRESETS || !cur || !cur.presets[index]) return;
    setState((prev) => {
      if (!prev || !prev.presets[index]) return prev;
      const next = Array.from({ length: MAX_SQUAD_PRESETS }, (_, idx) => prev.presets[idx] ?? null);
      next[index] = null;
      return { ...prev, presets: next };
    });
    notify(`프리셋 ${index + 1}번을 비웠습니다.`, 'info');
  };

  const toggleLockCard = (uid: string) => {
    setState((prev) =>
      prev
        ? { ...prev, cards: prev.cards.map((c) => (c.uid === uid ? { ...c, locked: !c.locked } : c)) }
        : prev
    );
  };

  const autoPickMaterials = (targetUid: string, strategy: EnhanceMaterialStrategy = 'CHEAPEST'): string[] => {
    const cur = stateRef.current;
    if (!cur) return [];
    const target = cur.cards.find((c) => c.uid === targetUid);
    if (!target) return [];
    const equipped = new Set([...Object.values(cur.starters), ...cur.bench]);
    return suggestEnhanceMaterials(target, cur.cards, equipped, strategy).map((c) => c.uid);
  };

  const runEnhance = (targetUid: string, materialUids: string[], useProtection: boolean) => {
    const cur = stateRef.current;
    if (!cur) return null;
    const target = cur.cards.find((c) => c.uid === targetUid);
    if (!target || target.enh >= 10) return null;
    const equipped = new Set([...Object.values(cur.starters), ...cur.bench]);
    const uniqueMaterialUids = Array.from(new Set(materialUids));
    const materials = uniqueMaterialUids
      .map((u) => cur.cards.find((c) => c.uid === u))
      .filter((c): c is OwnedCard => Boolean(c && c.uid !== targetUid && !c.locked && !equipped.has(c.uid)));
    if (!materials.length) return null;

    const feeBp = calcEnhanceFeeBp(target);
    if (cur.bp < feeBp) {
      notify('강화 수수료 BP가 부족합니다.', 'error');
      return null;
    }
    const wantProt = useProtection && target.enh >= 4 && cur.protTickets > 0;
    const codexEnhBonus = codexRef.current?.buffs.enhanceRateBonus || 0;
    const outcome = executeEnhance(target, materials, wantProt, Math.random, codexEnhBonus);
    const consumedSet = new Set(outcome.consumedUids);

    if (outcome.canRecover && outcome.recoveryCostBp > 0) {
      pendingRecoveryRef.current = {
        uid: targetUid,
        expectedEnh: outcome.nextEnh,
        targetEnh: outcome.recoveryTargetEnh,
        costBp: outcome.recoveryCostBp,
      };
    } else {
      pendingRecoveryRef.current = null;
    }

    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      const prevTarget = norm.cards.find((c) => c.uid === targetUid);
      if (!prevTarget || prevTarget.enh !== target.enh || norm.bp < feeBp) return prev;
      const prevEquipped = new Set([...Object.values(norm.starters), ...norm.bench]);
      const cardByUid = new Map(norm.cards.map((c) => [c.uid, c]));
      for (const mUid of consumedSet) {
        const mc = cardByUid.get(mUid);
        if (!mc || mc.locked || prevEquipped.has(mUid)) return prev;
      }
      if (outcome.protectedUsed && norm.protTickets < 1) return prev;

      const nextCards = norm.cards
        .filter((c) => !consumedSet.has(c.uid))
        .map((c) =>
          c.uid === targetUid
            ? { ...c, enh: outcome.nextEnh, failBonus: outcome.newFailBonus }
            : c
        );
      const nextBench = norm.bench.filter((u) => !consumedSet.has(u));
      const nextStarters = { ...norm.starters };
      for (const [k, v] of Object.entries(nextStarters)) {
        if (consumedSet.has(v)) delete nextStarters[k];
      }
      const nextMaxEnh = { ...norm.codexMaxEnh };
      nextMaxEnh[target.templateId] = Math.max(nextMaxEnh[target.templateId] || 1, outcome.nextEnh);
      return {
        ...norm,
        bp: norm.bp - feeBp,
        protTickets: norm.protTickets - (outcome.protectedUsed ? 1 : 0),
        cards: nextCards,
        codexMaxEnh: nextMaxEnh,
        bench: nextBench,
        starters: nextStarters,
        totalEnhSuccess: norm.totalEnhSuccess + (outcome.success ? 1 : 0),
        daily: { ...norm.daily, enhAttempts: norm.daily.enhAttempts + 1 },
      };
    });

    return outcome;
  };

  const runSafeChainEnhance = (targetUid: string) => {
    const cur = stateRef.current;
    if (!cur) return null;
    const initTarget = cur.cards.find((c) => c.uid === targetUid);
    if (!initTarget || initTarget.enh >= 4) {
      notify('+4 안전 직행은 +1 ~ +3강 카드에서만 사용할 수 있습니다.', 'warn');
      return null;
    }

    let draftCards = cur.cards.slice();
    let draftBp = cur.bp;
    let draftBench = cur.bench.slice();
    const draftStarters = { ...cur.starters };
    const draftMaxEnh = { ...cur.codexMaxEnh };
    const codexEnhBonus = codexRef.current?.buffs.enhanceRateBonus || 0;

    const startEnh = initTarget.enh;
    let attempted = 0;
    let successes = 0;
    let spentBp = 0;
    let consumedCount = 0;

    for (let step = 0; step < 20; step++) {
      const curTarget = draftCards.find((c) => c.uid === targetUid);
      if (!curTarget || curTarget.enh >= 4) break;

      const equipped = new Set([...Object.values(draftStarters), ...draftBench]);
      const mats = suggestEnhanceMaterials(curTarget, draftCards, equipped, 'CHEAPEST');
      if (!mats.length) break;

      const feeBp = calcEnhanceFeeBp(curTarget);
      if (draftBp < feeBp) break;

      const outcome = executeEnhance(curTarget, mats, false, Math.random, codexEnhBonus);
      const consumedSet = new Set(outcome.consumedUids);
      draftBp -= feeBp;
      spentBp += feeBp;
      consumedCount += consumedSet.size;
      attempted += 1;
      if (outcome.success) successes += 1;

      draftCards = draftCards
        .filter((c) => !consumedSet.has(c.uid))
        .map((c) =>
          c.uid === targetUid
            ? { ...c, enh: outcome.nextEnh, failBonus: outcome.newFailBonus }
            : c
        );
      draftBench = draftBench.filter((u) => !consumedSet.has(u));
      for (const [k, v] of Object.entries(draftStarters)) {
        if (consumedSet.has(v)) delete draftStarters[k];
      }
      draftMaxEnh[curTarget.templateId] = Math.max(
        draftMaxEnh[curTarget.templateId] || 1,
        outcome.nextEnh
      );
    }

    if (attempted === 0) {
      notify('안전 직행을 시작할 재료 카드나 BP가 부족합니다.', 'warn');
      return null;
    }

    const finalTarget = draftCards.find((c) => c.uid === targetUid);
    const endEnh = finalTarget?.enh ?? startEnh;
    pendingRecoveryRef.current = null;

    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      const prevTarget = norm.cards.find((c) => c.uid === targetUid);
      if (!prevTarget || prevTarget.enh !== startEnh || norm.bp < spentBp) return prev;
      return {
        ...norm,
        bp: draftBp,
        cards: draftCards,
        codexMaxEnh: draftMaxEnh,
        bench: draftBench,
        starters: draftStarters,
        totalEnhSuccess: norm.totalEnhSuccess + successes,
        daily: { ...norm.daily, enhAttempts: norm.daily.enhAttempts + attempted },
      };
    });

    const tpl = CARD_BY_ID[initTarget.templateId];
    notify(
      `${endEnh >= 4 ? '⚡' : '🔥'} ${tpl?.name || '선수'} +${startEnh}→+${endEnh} 안전 직행 (${attempted}회 시도 · ${successes}성공 · -${spentBp.toLocaleString()} BP)`,
      endEnh >= 4 ? 'success' : 'info'
    );

    return {
      attempted,
      successes,
      startEnh,
      endEnh,
      spentBp,
      consumedCount,
    };
  };

  const recoverEnhance = (targetUid: string, _costBp: number): boolean => {
    const cur = stateRef.current;
    const pending = pendingRecoveryRef.current;
    if (!cur || !pending || pending.uid !== targetUid) {
      notify('현재 복구 가능한 강화 실패 기록이 없습니다.', 'warn');
      return false;
    }
    const targetCard = cur.cards.find((c) => c.uid === targetUid);
    if (!targetCard || targetCard.enh !== pending.expectedEnh || targetCard.enh >= 10) {
      pendingRecoveryRef.current = null;
      notify('복구 대상 카드 상태가 변경되어 복구할 수 없습니다.', 'warn');
      return false;
    }
    if (cur.bp < pending.costBp) {
      notify('강화 복구 BP가 부족합니다.', 'error');
      return false;
    }
    pendingRecoveryRef.current = null;
    setState((prev) => {
      if (!prev) return prev;
      const liveCard = prev.cards.find((c) => c.uid === targetUid);
      if (!liveCard || liveCard.enh !== pending.expectedEnh || prev.bp < pending.costBp) return prev;
      const recovered = Math.min(10, pending.targetEnh);
      const nextMaxEnh = { ...prev.codexMaxEnh };
      nextMaxEnh[liveCard.templateId] = Math.max(nextMaxEnh[liveCard.templateId] || 1, recovered);
      const nextCards = prev.cards.map((c) => (c.uid === targetUid ? { ...c, enh: recovered } : c));
      return {
        ...prev,
        bp: prev.bp - pending.costBp,
        cards: nextCards,
        codexMaxEnh: nextMaxEnh,
      };
    });
    notify('강화 단계가 1단계 복구되었습니다!', 'success');
    return true;
  };

  const buyMarketCard = (templateId: string, enh: number, price: number, listingId?: string): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    if (cur.bp < price) {
      notify('BP가 부족합니다.', 'error');
      return false;
    }
    if (listingId && !cur.featuredListings.some((l) => l.id === listingId)) {
      notify('이미 판매된 특가 매물입니다.', 'warn');
      return false;
    }
    const tpl = CARD_BY_ID[templateId];
    if (!tpl) return false;
    const newCard = createOwnedCard(templateId, enh);
    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      if (norm.bp < price) return prev;
      if (listingId && !norm.featuredListings.some((l) => l.id === listingId)) return prev;
      return {
        ...norm,
        bp: norm.bp - price,
        cards: [newCard, ...norm.cards],
        codex: { ...norm.codex, [templateId]: (norm.codex[templateId] || 0) + 1 },
        codexMaxEnh: {
          ...norm.codexMaxEnh,
          [templateId]: Math.max(norm.codexMaxEnh[templateId] || 1, enh),
        },
        featuredListings: listingId
          ? norm.featuredListings.filter((l) => l.id !== listingId)
          : norm.featuredListings,
        daily: { ...norm.daily, marketTrades: norm.daily.marketTrades + 1 },
      };
    });
    notify(`${tpl.name} (+${enh}) 선수를 ${price.toLocaleString()} BP로 영입했습니다!`, 'success');
    return true;
  };

  const buyFodderBundleAction = (minOvr: number, maxOvr: number, count = 5): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const bundle = selectCheapestFodderBundle(minOvr, maxOvr, count, cur.marketTrends, cur.marketTheme);
    if (!bundle.items.length) {
      notify('해당 OVR 구간에서 구매 가능한 재료 카드가 없습니다.', 'warn');
      return false;
    }
    if (cur.bp < bundle.totalPrice) {
      notify(`재료 일괄 구매 BP(${bundle.totalPrice.toLocaleString()})가 부족합니다.`, 'error');
      return false;
    }

    const newCards = bundle.items.map((it) => createOwnedCard(it.template.id, 1));
    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      if (norm.bp < bundle.totalPrice) return prev;
      const nextCodex = { ...norm.codex };
      const nextMaxEnh = { ...norm.codexMaxEnh };
      for (const it of bundle.items) {
        nextCodex[it.template.id] = (nextCodex[it.template.id] || 0) + 1;
        nextMaxEnh[it.template.id] = Math.max(nextMaxEnh[it.template.id] || 1, 1);
      }
      return {
        ...norm,
        bp: norm.bp - bundle.totalPrice,
        cards: [...newCards, ...norm.cards],
        codex: nextCodex,
        codexMaxEnh: nextMaxEnh,
        daily: { ...norm.daily, marketTrades: norm.daily.marketTrades + 1 },
      };
    });
    notify(
      `OVR ${minOvr}~${maxOvr} 강화 재료 ${bundle.items.length}장을 일괄 구매했습니다! (-${bundle.totalPrice.toLocaleString()} BP)`,
      'success'
    );
    return true;
  };

  const runAgentTradeAction = (recipeId: AgentRecipeId, materialUids: string[]): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const equipped = new Set([...Object.values(cur.starters), ...cur.bench]);
    const uniqueMaterialUids = Array.from(new Set(materialUids));
    const materials = uniqueMaterialUids
      .map((u) => cur.cards.find((c) => c.uid === u))
      .filter((c): c is OwnedCard => Boolean(c && !c.locked && !equipped.has(c.uid)));

    const outcome = executeAgentTrade(recipeId, materials, cur.codex);
    if (!outcome) {
      notify('선택한 재료 카드 수량이나 조건이 에이전트 계약과 맞지 않습니다.', 'warn');
      return false;
    }

    const consumedSet = new Set(outcome.consumedUids);
    const rewardCards = outcome.templates.map((t) => createOwnedCard(t.id, 1));
    if (pendingRecoveryRef.current && consumedSet.has(pendingRecoveryRef.current.uid)) {
      pendingRecoveryRef.current = null;
    }

    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      const prevEquipped = new Set([...Object.values(norm.starters), ...norm.bench]);
      const cardByUid = new Map(norm.cards.map((c) => [c.uid, c]));
      for (const uid of consumedSet) {
        const mc = cardByUid.get(uid);
        if (!mc || mc.locked || prevEquipped.has(uid)) return prev;
      }
      const nextCodex = { ...norm.codex };
      const nextMaxEnh = { ...norm.codexMaxEnh };
      for (const t of outcome.templates) {
        nextCodex[t.id] = (nextCodex[t.id] || 0) + 1;
        nextMaxEnh[t.id] = Math.max(nextMaxEnh[t.id] || 1, 1);
      }
      const nextStarters = { ...norm.starters };
      for (const [k, v] of Object.entries(nextStarters)) {
        if (consumedSet.has(v)) delete nextStarters[k];
      }
      return {
        ...norm,
        bp: norm.bp + outcome.rewardBp,
        protTickets: norm.protTickets + outcome.rewardProt,
        trainManuals: norm.trainManuals + outcome.rewardManuals,
        cards: [...rewardCards, ...norm.cards.filter((c) => !consumedSet.has(c.uid))],
        bench: norm.bench.filter((u) => !consumedSet.has(u)),
        starters: nextStarters,
        codex: nextCodex,
        codexMaxEnh: nextMaxEnh,
        daily: { ...norm.daily, marketTrades: norm.daily.marketTrades + 1 },
      };
    });

    if (outcome.templates.length > 0) {
      setPackReveal({
        packName: outcome.packName,
        packCount: 1,
        templates: outcome.templates,
        items: buildPackRevealItems(rewardCards, outcome.templates, cur.codex),
        bonusProtTicket: outcome.rewardProt > 0,
        bonusProtCount: outcome.rewardProt,
      });
    }
    const extraParts: string[] = [];
    if (outcome.rewardBp > 0) extraParts.push(`+${outcome.rewardBp.toLocaleString()} BP`);
    if (outcome.rewardProt > 0) extraParts.push(`보호권 +${outcome.rewardProt}`);
    if (outcome.rewardManuals > 0) extraParts.push(`교본 +${outcome.rewardManuals}`);
    notify(
      `${outcome.packName} 완료! ${extraParts.length ? extraParts.join(' · ') : `${outcome.templates.length}장 영입`}`,
      'success'
    );
    return true;
  };

  const sellCardInstant = (uid: string): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const equipped = new Set([...Object.values(cur.starters), ...cur.bench]);
    const card = cur.cards.find((c) => c.uid === uid);
    if (!card) return false;
    if (card.locked || equipped.has(uid)) {
      notify('잠금 또는 스쿼드 배치 중인 카드는 판매할 수 없습니다.', 'warn');
      return false;
    }
    const tpl = CARD_BY_ID[card.templateId];
    if (!tpl) return false;
    const fullPrice = getCardMarketPrice(tpl, card.enh, cur.marketTrends, cur.marketTheme);
    const sellBonus = (codexRef.current?.buffs.marketSellBonusPct || 0) / 100;
    const netBp = Math.round((fullPrice * Math.min(0.99, 0.9 + sellBonus)) / 100) * 100;
    if (pendingRecoveryRef.current?.uid === uid) pendingRecoveryRef.current = null;

    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      const prevEquipped = new Set([...Object.values(norm.starters), ...norm.bench]);
      const targetCard = norm.cards.find((c) => c.uid === uid);
      if (!targetCard || targetCard.locked || prevEquipped.has(uid)) return prev;
      return {
        ...norm,
        bp: norm.bp + netBp,
        cards: norm.cards.filter((c) => c.uid !== uid),
        daily: { ...norm.daily, marketTrades: norm.daily.marketTrades + 1 },
      };
    });
    notify(`${tpl.name} (+${card.enh}) 즉시 판매 +${netBp.toLocaleString()} BP`, 'success');
    return true;
  };

  const sellCardsInstantBulk = (uids: string[]): { soldCount: number; totalBp: number } => {
    const cur = stateRef.current;
    if (!cur || !uids.length) return { soldCount: 0, totalBp: 0 };
    const uidSet = new Set(uids);
    const equipped = new Set([...Object.values(cur.starters), ...cur.bench]);
    const sellBonus = (codexRef.current?.buffs.marketSellBonusPct || 0) / 100;
    const sellMult = Math.min(0.99, 0.9 + sellBonus);

    const soldUids = new Set<string>();
    let totalBp = 0;
    for (const card of cur.cards) {
      if (!uidSet.has(card.uid) || card.locked || equipped.has(card.uid)) continue;
      const tpl = CARD_BY_ID[card.templateId];
      if (!tpl) continue;
      const fullPrice = getCardMarketPrice(tpl, card.enh, cur.marketTrends, cur.marketTheme);
      totalBp += Math.round((fullPrice * sellMult) / 100) * 100;
      soldUids.add(card.uid);
    }

    const soldCount = soldUids.size;
    if (soldCount === 0) {
      notify('판매 가능한 카드가 없습니다. (잠금 또는 스쿼드 배치 카드 제외)', 'warn');
      return { soldCount: 0, totalBp: 0 };
    }
    if (pendingRecoveryRef.current && soldUids.has(pendingRecoveryRef.current.uid)) {
      pendingRecoveryRef.current = null;
    }

    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      const prevEquipped = new Set([...Object.values(norm.starters), ...norm.bench]);
      const actualSold = new Set<string>();
      let actualBp = 0;
      for (const card of norm.cards) {
        if (!soldUids.has(card.uid) || card.locked || prevEquipped.has(card.uid)) continue;
        const tpl = CARD_BY_ID[card.templateId];
        if (!tpl) continue;
        const fp = getCardMarketPrice(tpl, card.enh, norm.marketTrends, norm.marketTheme);
        actualBp += Math.round((fp * sellMult) / 100) * 100;
        actualSold.add(card.uid);
      }
      if (actualSold.size === 0) return prev;
      return {
        ...norm,
        bp: norm.bp + actualBp,
        cards: norm.cards.filter((c) => !actualSold.has(c.uid)),
        daily: { ...norm.daily, marketTrades: norm.daily.marketTrades + actualSold.size },
      };
    });
    notify(`카드 ${soldCount}장 일괄 즉시 판매 +${totalBp.toLocaleString()} BP`, 'success');
    return { soldCount, totalBp };
  };

  const listCardForSale = (uid: string): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const equipped = new Set([...Object.values(cur.starters), ...cur.bench]);
    const card = cur.cards.find((c) => c.uid === uid);
    if (!card) return false;
    if (card.locked || equipped.has(uid)) {
      notify('잠금 또는 스쿼드 배치 중인 카드는 등록할 수 없습니다.', 'warn');
      return false;
    }
    const tpl = CARD_BY_ID[card.templateId];
    if (!tpl) return false;
    const fullPrice = getCardMarketPrice(tpl, card.enh, cur.marketTrends, cur.marketTheme);
    const sellBonus = (codexRef.current?.buffs.marketSellBonusPct || 0) / 100;
    const askPrice = Math.round((fullPrice * (1.04 + sellBonus)) / 100) * 100;
    const saleId = `sale_${Date.now()}_${++saleSeq.current}`;
    if (pendingRecoveryRef.current?.uid === uid) pendingRecoveryRef.current = null;

    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      const prevEquipped = new Set([...Object.values(norm.starters), ...norm.bench]);
      const targetCard = norm.cards.find((c) => c.uid === uid);
      if (!targetCard || targetCard.locked || prevEquipped.has(uid)) return prev;
      return {
        ...norm,
        cards: norm.cards.filter((c) => c.uid !== uid),
        pendingSales: [
          ...norm.pendingSales,
          {
            id: saleId,
            cardName: tpl.name,
            templateId: tpl.id,
            enh: targetCard.enh,
            askPrice,
            roundsLeft: 1,
          },
        ],
        daily: { ...norm.daily, marketTrades: norm.daily.marketTrades + 1 },
      };
    });
    notify(`${tpl.name} (+${card.enh}) 이적시장 등록 완료 (다음 라운드 후 +${askPrice.toLocaleString()} BP 정산)`, 'info');
    return true;
  };

  const buyPack = (
    packId: PackId,
    opts?: { leagueId?: LeagueId; clubYearKey?: string; clubId?: string; decadeId?: DecadeId },
    count = 1
  ): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const daily = normalizeDaily(cur).daily;
    const def = PACK_DEFS[packId];
    let qty = Math.max(1, Math.min(20, Math.floor(count || 1)));

    if (def.currency === 'FREE') {
      if (daily.freePacksLeft <= 0) {
        notify('오늘의 무료 스카우트 팩을 모두 사용했습니다.', 'warn');
        return false;
      }
      qty = Math.min(qty, daily.freePacksLeft);
    } else if (def.currency === 'BP') {
      if (cur.bp < def.cost * qty) return notify('BP가 부족합니다.', 'error'), false;
    } else if (def.currency === 'GEM') {
      if (cur.gems < def.cost * qty) return notify('젬이 부족합니다.', 'error'), false;
    }

    const { templates, nextPity, bonusProtCount, packCount } = openPacksBatch(packId, qty, {
      ...opts,
      pityCount: cur.packPity,
      awardLuckBonusPct: codexRef.current?.buffs.packAwardLuckPct || 0,
    });
    const newCards = templates.map((t) => createOwnedCard(t.id, 1));
    const items = buildPackRevealItems(newCards, templates, cur.codex);
    const bpSpent = def.currency === 'BP' ? def.cost * packCount : 0;
    const gemSpent = def.currency === 'GEM' ? def.cost * packCount : 0;

    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      if (def.currency === 'FREE' && norm.daily.freePacksLeft < packCount) return prev;
      if (def.currency === 'BP' && norm.bp < bpSpent) return prev;
      if (def.currency === 'GEM' && norm.gems < gemSpent) return prev;

      const nextCodex = { ...norm.codex };
      const nextMaxEnh = { ...norm.codexMaxEnh };
      for (const t of templates) {
        nextCodex[t.id] = (nextCodex[t.id] || 0) + 1;
        nextMaxEnh[t.id] = Math.max(nextMaxEnh[t.id] || 1, 1);
      }
      return {
        ...norm,
        bp: norm.bp - bpSpent,
        gems: norm.gems - gemSpent,
        protTickets: norm.protTickets + bonusProtCount,
        cards: [...newCards, ...norm.cards],
        codex: nextCodex,
        codexMaxEnh: nextMaxEnh,
        packPity: nextPity,
        daily: {
          ...norm.daily,
          freePacksLeft: packId === 'FREE_DAILY' ? norm.daily.freePacksLeft - packCount : norm.daily.freePacksLeft,
          packsOpened: norm.daily.packsOpened + packCount,
        },
      };
    });

    setPackReveal({
      packName: packCount > 1 ? `${def.name} ×${packCount}` : def.name,
      packCount,
      templates,
      items,
      bonusProtTicket: bonusProtCount > 0,
      bonusProtCount,
    });
    return true;
  };

  const closePackReveal = () => setPackReveal(null);
  const closeOfflineReport = () => setOfflineReport(null);

  const claimDailyCheckIn = () => {
    const cur = stateRef.current;
    if (!cur || normalizeDaily(cur).daily.checkedIn) return;
    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      if (norm.daily.checkedIn) return prev;
      return {
        ...norm,
        bp: norm.bp + 30000,
        gems: norm.gems + 60,
        daily: { ...norm.daily, checkedIn: true },
      };
    });
    notify('출석 보상: 30,000 BP + 60 젬을 수령했습니다!', 'success');
  };

  const claimDailyMission = (missionId: string) => {
    const cur = stateRef.current;
    const def = DAILY_MISSIONS.find((m) => m.id === missionId);
    if (!cur || !def) return;
    const curNorm = normalizeDaily(cur);
    if (curNorm.daily.claimedIds.includes(missionId) || def.getProgress(curNorm) < def.target) return;
    setState((prev) => {
      if (!prev) return prev;
      const norm = normalizeDaily(prev);
      const d = norm.daily;
      if (d.claimedIds.includes(missionId) || def.getProgress(norm) < def.target) return prev;
      return {
        ...norm,
        bp: norm.bp + (def.bp || 0),
        gems: norm.gems + (def.gems || 0),
        protTickets: norm.protTickets + (def.prot || 0),
        daily: { ...d, claimedIds: [...d.claimedIds, missionId] },
      };
    });
    notify(`미션 보상 수령: ${def.rewardText}`, 'success');
  };

  const claimAlbumReward = (clubYearKey: string) => {
    const cur = stateRef.current;
    const cy = CLUB_YEAR_BY_KEY[clubYearKey];
    if (!cur || !cy || cur.claimedAlbums.includes(clubYearKey)) return;
    const seasonCards = cy.cardIds.filter((id) => CARD_BY_ID[id]?.cardClass === 'SEASON');
    const curGot = seasonCards.filter((id) => cur.codex[id]).length;
    if (curGot < Math.min(8, seasonCards.length)) return;
    setState((prev) => {
      if (!prev || prev.claimedAlbums.includes(clubYearKey)) return prev;
      const got = seasonCards.filter((id) => prev.codex[id]).length;
      if (got < Math.min(8, seasonCards.length)) return prev;
      return {
        ...prev,
        bp: prev.bp + 80000,
        gems: prev.gems + 160,
        protTickets: prev.protTickets + 1,
        trainManuals: prev.trainManuals + 3,
        claimedAlbums: [...prev.claimedAlbums, clubYearKey],
      };
    });
    notify(`${cy.title} 앨범 컬렉션 보상 수령! (+80,000 BP · +160 젬 · 보호권 1 · 교본 3)`, 'success');
  };

  const claimCodexEntry = (entryId: string): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const entry = getCodexEntryById(cur, entryId);
    if (!entry || !entry.completed || entry.claimed) return false;
    setState((prev) => {
      if (!prev || prev.claimedCollections.includes(entryId)) return prev;
      return {
        ...prev,
        bp: prev.bp + entry.reward.bp,
        gems: prev.gems + entry.reward.gems,
        trainManuals: prev.trainManuals + entry.reward.manuals,
        protTickets: prev.protTickets + (entry.reward.prot || 0),
        claimedCollections: [...prev.claimedCollections, entryId],
      };
    });
    notify(
      `도감 보상 수령: [${entry.title}] +${entry.reward.bp.toLocaleString()} BP · 교본 +${entry.reward.manuals}`,
      'success'
    );
    return true;
  };

  const trainCardSkillAction = (uid: string): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const card = cur.cards.find((c) => c.uid === uid);
    if (!card) return false;
    const cost = getSkillTrainCost(card.skillTrainLv || 0);
    if (!cost) {
      notify('이미 최대 스킬 훈련 단계(+2)에 도달했습니다.', 'info');
      return false;
    }
    if (cur.bp < cost.bp || cur.trainManuals < cost.manuals) {
      notify(`BP(${cost.bp.toLocaleString()}) 또는 훈련 교본(${cost.manuals}개)이 부족합니다.`, 'error');
      return false;
    }
    setState((prev) => {
      if (!prev || prev.bp < cost.bp || prev.trainManuals < cost.manuals) return prev;
      const prevCard = prev.cards.find((c) => c.uid === uid);
      if (!prevCard || (prevCard.skillTrainLv || 0) !== (card.skillTrainLv || 0)) return prev;
      return {
        ...prev,
        bp: prev.bp - cost.bp,
        trainManuals: prev.trainManuals - cost.manuals,
        cards: prev.cards.map((c) => (c.uid === uid ? applySkillTrainToCard(c) : c)),
      };
    });
    notify('고유 스킬 레벨이 +1 상승했습니다!', 'success');
    return true;
  };

  const changeCardSkillAction = (uid: string, nextSkillId: SkillId): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const card = cur.cards.find((c) => c.uid === uid);
    const tpl = card ? CARD_BY_ID[card.templateId] : undefined;
    if (!card || !tpl) return false;
    if ((card.trainedSkillId || tpl.skillId) === nextSkillId) {
      notify('이미 동일한 스킬을 장착 중입니다.', 'warn');
      return false;
    }
    const cost = getSkillChangeCost();
    if (cur.bp < cost.bp || cur.trainManuals < cost.manuals) {
      notify(`BP(${cost.bp.toLocaleString()}) 또는 훈련 교본(${cost.manuals}개)이 부족합니다.`, 'error');
      return false;
    }
    setState((prev) => {
      if (!prev || prev.bp < cost.bp || prev.trainManuals < cost.manuals) return prev;
      const prevCard = prev.cards.find((c) => c.uid === uid);
      if (!prevCard || (prevCard.trainedSkillId || tpl.skillId) === nextSkillId) return prev;
      return {
        ...prev,
        bp: prev.bp - cost.bp,
        trainManuals: prev.trainManuals - cost.manuals,
        cards: prev.cards.map((c) => (c.uid === uid ? applySkillChangeToCard(c, nextSkillId) : c)),
      };
    });
    notify('스킬 변경 훈련을 완료했습니다!', 'success');
    return true;
  };

  const applyCardTraitAction = (
    uid: string,
    slotIndex: 0 | 1,
    mode: 'RANDOM' | 'TARGET',
    targetTraitId?: TraitId
  ): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const card = cur.cards.find((c) => c.uid === uid);
    const tpl = card ? CARD_BY_ID[card.templateId] : undefined;
    if (!card || !tpl) return false;
    if (slotIndex + 1 > getUnlockedTraitSlots(card.enh)) {
      notify('보조 특성 2번 슬롯은 +5 은카 이상에서 해금됩니다!', 'warn');
      return false;
    }
    if (slotIndex === 1 && !card.traits?.[0]) {
      notify('보조 특성 1번 슬롯을 먼저 각인해 주세요.', 'warn');
      return false;
    }
    if (mode === 'TARGET' && !targetTraitId) {
      notify('각인할 특성을 선택해 주세요.', 'warn');
      return false;
    }
    const cost = getTraitCost(mode);
    if (cur.bp < cost.bp || cur.trainManuals < cost.manuals) {
      notify(`BP(${cost.bp.toLocaleString()}) 또는 훈련 교본(${cost.manuals}개)이 부족합니다.`, 'error');
      return false;
    }
    if (mode === 'TARGET' && targetTraitId && (card.traits || []).includes(targetTraitId)) {
      notify('이미 장착되어 있는 특성입니다.', 'warn');
      return false;
    }
    const chosen: TraitId =
      mode === 'TARGET' && targetTraitId
        ? targetTraitId
        : pickRandomTrait(tpl.posGroup, card.traits || []);

    setState((prev) => {
      if (!prev || prev.bp < cost.bp || prev.trainManuals < cost.manuals) return prev;
      const prevCard = prev.cards.find((c) => c.uid === uid);
      if (!prevCard || slotIndex + 1 > getUnlockedTraitSlots(prevCard.enh)) return prev;
      if (slotIndex === 1 && !prevCard.traits?.[0]) return prev;
      if ((prevCard.traits || []).includes(chosen)) return prev;
      return {
        ...prev,
        bp: prev.bp - cost.bp,
        trainManuals: prev.trainManuals - cost.manuals,
        cards: prev.cards.map((c) => (c.uid === uid ? applyTraitToCard(c, slotIndex, chosen) : c)),
      };
    });
    notify(`보조 특성 슬롯 ${slotIndex + 1}번에 새 특성을 각인했습니다!`, 'success');
    return true;
  };

  const applyCardStatFocusAction = (uid: string, focusId: StatFocusId): boolean => {
    const cur = stateRef.current;
    const focusDef = STAT_FOCUSES[focusId];
    if (!cur || !focusDef) return false;
    const card = cur.cards.find((c) => c.uid === uid);
    if (!card) return false;
    if (card.statFocus === focusId) {
      notify(`이미 [${focusDef.name}] 특훈이 적용되어 있습니다.`, 'info');
      return false;
    }
    const cost = getStatFocusCost();
    if (cur.bp < cost.bp || cur.trainManuals < cost.manuals) {
      notify(`BP(${cost.bp.toLocaleString()}) 또는 훈련 교본(${cost.manuals}개)이 부족합니다.`, 'error');
      return false;
    }
    setState((prev) => {
      if (!prev || prev.bp < cost.bp || prev.trainManuals < cost.manuals) return prev;
      const prevCard = prev.cards.find((c) => c.uid === uid);
      if (!prevCard || prevCard.statFocus === focusId) return prev;
      return {
        ...prev,
        bp: prev.bp - cost.bp,
        trainManuals: prev.trainManuals - cost.manuals,
        cards: prev.cards.map((c) => (c.uid === uid ? applyStatFocusToCard(c, focusId) : c)),
      };
    });
    notify(`⚡ [${focusDef.name}] 집중 육성 특훈 완료!`, 'success');
    return true;
  };

  const buyTrainManualsAction = (qty: number): boolean => {
    const cur = stateRef.current;
    const costBp = qty * MANUAL_PACK_BP_COST;
    if (!cur || qty <= 0 || cur.bp < costBp) {
      notify(`교본 구매 BP(${costBp.toLocaleString()})가 부족합니다.`, 'error');
      return false;
    }
    setState((prev) =>
      prev && prev.bp >= costBp ? { ...prev, bp: prev.bp - costBp, trainManuals: prev.trainManuals + qty } : prev
    );
    notify(`전술 훈련 교본 ${qty}개를 획득했습니다! (-${costBp.toLocaleString()} BP)`, 'success');
    return true;
  };

  const hireManagerAction = (managerId: ManagerId): boolean => {
    const cur = stateRef.current;
    const def = MANAGERS[managerId];
    if (!cur || !def) return false;
    if ((cur.ownedManagers || ['DEFAULT_COACH']).includes(managerId)) {
      notify(`${def.name} 감독은 이미 영입되어 있습니다.`, 'info');
      return false;
    }
    if (cur.bp < def.hireCostBp) {
      notify(`감독 영입 비용(${def.hireCostBp.toLocaleString()} BP)이 부족합니다.`, 'error');
      return false;
    }
    setState((prev) => {
      if (!prev || prev.bp < def.hireCostBp) return prev;
      const existingOwned = prev.ownedManagers || ['DEFAULT_COACH'];
      if (existingOwned.includes(managerId)) return prev;
      const owned = Array.from(new Set([...existingOwned, managerId]));
      return {
        ...prev,
        bp: prev.bp - def.hireCostBp,
        ownedManagers: owned,
        activeManagerId: managerId,
        managerLevels: { ...(prev.managerLevels || {}), [managerId]: 1 },
      };
    });
    notify(`🎩 명장 ${def.name} 감독 선임 완료! (${def.specialtyTag})`, 'success');
    return true;
  };

  const selectManagerAction = (managerId: ManagerId): boolean => {
    const cur = stateRef.current;
    const def = MANAGERS[managerId];
    if (!cur || !def) return false;
    const owned = cur.ownedManagers || ['DEFAULT_COACH'];
    if (managerId !== 'DEFAULT_COACH' && !owned.includes(managerId)) {
      notify('먼저 감독을 영입하세요.', 'warn');
      return false;
    }
    setState((prev) => (prev ? { ...prev, activeManagerId: managerId } : prev));
    notify(`${def.name} 감독으로 사령탑을 교체했습니다.`, 'success');
    return true;
  };

  const upgradeManagerAction = (managerId: ManagerId): boolean => {
    const cur = stateRef.current;
    const def = MANAGERS[managerId];
    if (!cur || !def) return false;
    const owned = cur.ownedManagers || ['DEFAULT_COACH'];
    if (managerId !== 'DEFAULT_COACH' && !owned.includes(managerId)) {
      notify('먼저 감독을 영입하세요.', 'warn');
      return false;
    }
    const curLv = cur.managerLevels?.[managerId] || 1;
    if (curLv >= MAX_MANAGER_LV) {
      notify('이미 최고 레벨(Lv.5)에 도달한 감독입니다.', 'info');
      return false;
    }
    const cost = getManagerUpgradeCost(curLv);
    if (!cost) return false;
    if (cur.bp < cost.bp || cur.trainManuals < cost.manuals) {
      notify(
        `전술 보수에 ${cost.bp.toLocaleString()} BP와 훈련 교본 ${cost.manuals}개가 필요합니다.`,
        'error'
      );
      return false;
    }
    setState((prev) => {
      if (!prev) return prev;
      const prevLv = prev.managerLevels?.[managerId] || 1;
      if (prevLv >= MAX_MANAGER_LV || prevLv !== curLv) return prev;
      if (prev.bp < cost.bp || prev.trainManuals < cost.manuals) return prev;
      return {
        ...prev,
        bp: prev.bp - cost.bp,
        trainManuals: prev.trainManuals - cost.manuals,
        managerLevels: { ...(prev.managerLevels || {}), [managerId]: prevLv + 1 },
      };
    });
    notify(`⭐ ${def.name} 감독 Lv.${curLv + 1} 전술 심화 완료!`, 'success');
    return true;
  };

  const startSpecialCupAction = (cupId: SpecialCupId): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    if (cur.specialCup && !cur.specialCup.completed) {
      notify('진행 중인 스페셜 컵을 먼저 완료하거나 기권하세요.', 'warn');
      return false;
    }
    const resolved = resolveStarters(cur.starters, cur.cards, cur.formation);
    const check = checkSpecialCupEligibility(cupId, resolved);
    if (!check.eligible) {
      notify(`출전 조건 미충족: ${check.reason}`, 'error');
      return false;
    }
    const run = createSpecialCupRun(cupId, cur.season.divisionIdx);
    const def = SPECIAL_CUPS.find((c) => c.id === cupId);
    setState((prev) => (prev ? { ...prev, specialCup: run } : prev));
    notify(`🏟️ ${def?.name || '스페셜 컵'} 8강 토너먼트 개막!`, 'success');
    return true;
  };

  const playSpecialCupMatchAction = (watchLive: boolean) => {
    const cur = stateRef.current;
    if (!cur || !cur.specialCup || cur.specialCup.completed) return;
    const cup = cur.specialCup;
    const resolved = resolveStarters(cur.starters, cur.cards, cur.formation);
    const check = checkSpecialCupEligibility(cup.cupId, resolved);
    if (!check.eligible) {
      notify(`현재 선발이 컵 조건에 맞지 않습니다: ${check.reason}`, 'error');
      return;
    }
    const curCodex = evaluateCodex(cur);
    const hof = getHallOfFameBonuses(cur.hallOfFame);
    const playerSim = buildPlayerSimInput(cur, curCodex.buffs.globalOvrBonus + hof.globalOvrBonus);
    if (!playerSim.starters.some((s) => s.group !== 'GK')) {
      notify('선발 라인업에 최소 1명 이상의 필드 선수를 배치해 주세요.', 'warn');
      return;
    }
    const oppSim = getSpecialCupOpponentSim(cup, cur.season.divisionIdx);
    const cupDef = SPECIAL_CUPS.find((c) => c.id === cup.cupId);

    const match = simulateMatch(playerSim, oppSim, {
      mode: 'CUP',
      round: cup.roundIdx + 1,
      isPlayerHome: true,
      knockout: true,
    });
    const res = applySpecialCupMatchResult(cup, match);
    match.rewardBp = res.rewardBp;
    match.rewardGems = res.rewardGems;

    if (watchLive) {
      liveSessionRef.current = {
        kind: 'SPECIAL_CUP',
        playerSim,
        homeSim: playerSim,
        awaySim: oppSim,
        isPlayerHome: true,
        round: cup.roundIdx + 1,
        committed: false,
      };
      liveTacticsUsedRef.current = [];
      liveMatchRef.current = match;
      setLiveTacticsUsed([]);
      setLiveMatch(match);
      return;
    }

    const updatedCards = applyMatchCareerStats(cur.cards, match);
    setState((prev) => {
      if (!prev || !prev.specialCup || prev.specialCup.completed || prev.specialCup.roundIdx !== cup.roundIdx) {
        return prev;
      }
      const prevWins = prev.specialCupWins || {};
      return {
        ...prev,
        bp: prev.bp + res.rewardBp,
        gems: prev.gems + res.rewardGems,
        trainManuals: prev.trainManuals + res.rewardManuals,
        protTickets: prev.protTickets + res.rewardProt,
        cards: updatedCards,
        specialCup: res.nextRun,
        specialCupWins: res.wonCup
          ? { ...prevWins, [cup.cupId]: (prevWins[cup.cupId] || 0) + 1 }
          : prevWins,
        totalMatches: prev.totalMatches + 1,
        totalWins: prev.totalWins + (res.wonMatch ? 1 : 0),
        cupWins: prev.cupWins + (res.wonCup ? 1 : 0),
      };
    });

    const scoreTxt = match.pkScore
      ? `${match.homeScore}:${match.awayScore} (PK ${match.pkScore[0]}:${match.pkScore[1]})`
      : `${match.homeScore}:${match.awayScore}`;
    if (res.wonCup) {
      notify(
        `🏆 ${cupDef?.name || '스페셜 컵'} 우승! (${scoreTxt}) +${res.rewardBp.toLocaleString()} BP · +${res.rewardGems} 젬 · 보호권 +${res.rewardProt}`,
        'success'
      );
    } else if (res.wonMatch) {
      notify(`스페셜 컵 ${['8강', '4강', '결승'][cup.roundIdx]} 승리 (${scoreTxt}) · +${res.rewardBp.toLocaleString()} BP`, 'success');
    } else {
      notify(`스페셜 컵 ${['8강', '4강', '결승'][cup.roundIdx]} 패배 (${scoreTxt}) · +${res.rewardBp.toLocaleString()} BP`, 'warn');
    }
  };

  const abandonSpecialCupAction = () => {
    setState((prev) => (prev ? { ...prev, specialCup: null } : prev));
  };

  const inductHallOfFame = (uid: string): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    const card = cur.cards.find((c) => c.uid === uid);
    if (!card) return false;
    const tpl = CARD_BY_ID[card.templateId];
    if (!tpl) return false;
    const existing = cur.hallOfFame || [];
    const chk = checkHallOfFameEligibility(card, existing);
    if (!chk.eligible) {
      notify(chk.reason, 'warn');
      return false;
    }
    const entry = createHallOfFameEntry(card, tpl, cur.season.seasonNo, chk.suggestedTitle);
    setState((prev) => {
      if (!prev) return prev;
      const prevHof = prev.hallOfFame || [];
      if (prevHof.some((h) => h.uid === uid) || prevHof.length >= MAX_HOF_SLOTS) return prev;
      if (!prev.cards.some((c) => c.uid === uid)) return prev;
      return {
        ...prev,
        gems: prev.gems + 30,
        cards: prev.cards.map((c) => (c.uid === uid ? { ...c, locked: true } : c)),
        hallOfFame: [entry, ...prevHof],
      };
    });
    notify(`🏛️ ${tpl.name} (${tpl.season}) 구단 명예의 전당 헌액! (+30 젬 · 영구 보너스 강화)`, 'success');
    return true;
  };

  const selectSponsorAction = (offerId: string): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    if (cur.activeSponsor && cur.activeSponsor.seasonNo === cur.season.seasonNo) {
      notify('이번 시즌 스폰서 계약이 이미 체결되어 있습니다.', 'warn');
      return false;
    }
    const offer = (cur.sponsorOffers || []).find((o) => o.offerId === offerId);
    if (!offer) return false;
    setState((prev) =>
      prev
        ? {
            ...prev,
            activeSponsor: {
              ...offer,
              seasonNo: prev.season.seasonNo,
              signedAt: Date.now(),
            },
          }
        : prev
    );
    notify(`🤝 [${offer.sponsorName}] 스폰서 계약 체결! (${offer.goalLabel})`, 'success');
    return true;
  };

  const runSbcAction = (challengeId: SbcChallengeId, materialUids: string[]): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    if ((cur.completedSbcs || []).includes(challengeId)) {
      notify('이미 이번 시즌에 완료한 SBC 챌린지입니다.', 'warn');
      return false;
    }
    const equipped = new Set([...Object.values(cur.starters), ...cur.bench]);
    const uniqueMaterialUids = Array.from(new Set(materialUids));
    const matCards = uniqueMaterialUids
      .map((u) => cur.cards.find((c) => c.uid === u))
      .filter((c): c is OwnedCard => Boolean(c && !c.locked && !equipped.has(c.uid)));

    const outcome = executeSbcChallenge(challengeId, matCards, cur.codex);
    if (!outcome) {
      notify('SBC 제출 조건을 아직 충족하지 못했습니다.', 'error');
      return false;
    }

    const def = SBC_CHALLENGES.find((c) => c.id === challengeId);
    const consumedSet = new Set(outcome.consumedUids);
    const newCards = outcome.templates.map((t) => createOwnedCard(t.id, outcome.grantedEnh));
    if (pendingRecoveryRef.current && consumedSet.has(pendingRecoveryRef.current.uid)) {
      pendingRecoveryRef.current = null;
    }

    setState((prev) => {
      if (!prev || (prev.completedSbcs || []).includes(challengeId)) return prev;
      const prevEquipped = new Set([...Object.values(prev.starters), ...prev.bench]);
      const cardByUid = new Map(prev.cards.map((c) => [c.uid, c]));
      for (const uid of consumedSet) {
        const mc = cardByUid.get(uid);
        if (!mc || mc.locked || prevEquipped.has(uid)) return prev;
      }
      const nextCodex = { ...prev.codex };
      const nextMaxEnh = { ...prev.codexMaxEnh };
      for (const c of newCards) {
        nextCodex[c.templateId] = (nextCodex[c.templateId] || 0) + 1;
        nextMaxEnh[c.templateId] = Math.max(nextMaxEnh[c.templateId] || 1, c.enh);
      }
      return {
        ...prev,
        bp: prev.bp + outcome.rewardBp,
        protTickets: prev.protTickets + outcome.rewardProt,
        trainManuals: prev.trainManuals + outcome.rewardManuals,
        cards: [...newCards, ...prev.cards.filter((c) => !consumedSet.has(c.uid))],
        codex: nextCodex,
        codexMaxEnh: nextMaxEnh,
        completedSbcs: [...(prev.completedSbcs || []), challengeId],
      };
    });

    if (outcome.templates.length > 0) {
      setPackReveal({
        packName: outcome.packName,
        packCount: 1,
        templates: outcome.templates,
        items: buildPackRevealItems(newCards, outcome.templates, cur.codex),
        bonusProtTicket: outcome.rewardProt > 0,
        bonusProtCount: outcome.rewardProt,
      });
    }
    notify(
      `🏆 [${def?.title || 'SBC'}] 완료! ${outcome.grantedEnh > 1 ? `+${outcome.grantedEnh} 은카 ` : ''}${outcome.templates[0]?.name || ''} 획득!`,
      'success'
    );
    return true;
  };

  const playPromotionPlayoffAction = (): boolean => {
    const cur = stateRef.current;
    if (!cur || !cur.season.completed || cur.season.playoff) return false;
    const base = settleCompletedSeason(cur.season);
    if (!base.playoffEligible || !base.playoffOpponentId) return false;

    const oppTeam = cur.season.teams[base.playoffOpponentId];
    if (!oppTeam) return false;

    const curCodex = evaluateCodex(cur);
    const hof = getHallOfFameBonuses(cur.hallOfFame);
    const playerSim = buildPlayerSimInput(cur, curCodex.buffs.globalOvrBonus + hof.globalOvrBonus);
    if (!playerSim.starters.some((s) => s.group !== 'GK')) {
      notify('선발 라인업에 최소 1명 이상의 필드 선수를 배치해 주세요.', 'warn');
      return false;
    }
    const oppSim = aiTeamToSimInput(oppTeam, cur.season.divisionIdx);
    const isHome = base.rank === 3;

    const res = simulateMatch(isHome ? playerSim : oppSim, isHome ? oppSim : playerSim, {
      mode: 'CUP',
      round: 19,
      knockout: true,
      isPlayerHome: isHome,
    });
    const myScore = isHome ? res.homeScore : res.awayScore;
    const oppScore = isHome ? res.awayScore : res.homeScore;
    const won =
      myScore > oppScore || (myScore === oppScore && Boolean(res.pkScore && (isHome ? res.pkScore[0] > res.pkScore[1] : res.pkScore[1] > res.pkScore[0])));

    const playoff: PlayoffResult = {
      opponentId: base.playoffOpponentId,
      opponentName: oppTeam.name,
      myScore,
      oppScore,
      pkScore: res.pkScore,
      won,
    };

    const nextSeason = { ...cur.season, playoff };
    setState((prev) => (prev ? { ...prev, season: nextSeason } : prev));
    setSeasonSettlement(buildSettlementWithSponsor(nextSeason, cur));
    notify(
      won
        ? `🎉 승격 플레이오프 승리 vs ${oppTeam.name} (${myScore}:${oppScore})! 상위 디비전 승격!`
        : `승격 플레이오프 석패 vs ${oppTeam.name} (${myScore}:${oppScore}) · 다음 시즌 재도전!`,
      won ? 'success' : 'warn'
    );
    return true;
  };

  const runDeckTestSeriesAction = (
    clubYearKey: string,
    aiEnh: number,
    games = 10
  ): DeckSimSeriesSummary | null => {
    const cur = stateRef.current;
    if (!cur) return null;
    const curCodex = evaluateCodex(cur);
    const hof = getHallOfFameBonuses(cur.hallOfFame);
    const playerSim = buildPlayerSimInput(cur, curCodex.buffs.globalOvrBonus + hof.globalOvrBonus);
    if (!playerSim.starters.some((s) => s.group !== 'GK')) {
      notify('선발 라인업에 최소 1명 이상의 필드 선수를 배치해 주세요.', 'warn');
      return null;
    }
    return runDeckSeriesSimulation(playerSim, clubYearKey, aiEnh, cur.season.divisionIdx, games);
  };

  const toggleWishlist = (templateId: string) => {
    const tpl = CARD_BY_ID[templateId];
    if (!tpl) return;
    const exists = (stateRef.current?.wishlist || []).includes(templateId);
    setState((prev) => {
      if (!prev) return prev;
      const curList = prev.wishlist || [];
      const nextList = curList.includes(templateId)
        ? curList.filter((id) => id !== templateId)
        : [templateId, ...curList];
      return { ...prev, wishlist: nextList };
    });
    notify(
      exists ? `${tpl.name} 카드를 위시리스트에서 제거했습니다.` : `⭐ ${tpl.name} (${tpl.season}) 위시리스트에 담았습니다!`,
      'info'
    );
  };

  const jumpToMarket = (preset: MarketQuickFilterPreset) => {
    setMarketQuickFilter(preset);
    setActiveTab('market');
  };

  const clearMarketQuickFilter = () => setMarketQuickFilter(null);

  const updateSettings = (patch: Partial<GameState['settings']>) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            lastTickAt: Date.now(),
            settings: { ...prev.settings, ...patch },
          }
        : prev
    );
  };

  const exportSaveJson = () => JSON.stringify(stateRef.current, null, 2);

  const importSaveJson = (raw: string): boolean => {
    try {
      const parsed = JSON.parse(raw) as GameState;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.cards) || !parsed.season) {
        notify('유효하지 않은 세이브 파일 형식입니다.', 'error');
        return false;
      }
      const next = normalizeDaily(parsed);
      pendingRecoveryRef.current = null;
      liveSessionRef.current = null;
      liveTacticsUsedRef.current = [];
      liveMatchRef.current = null;
      setLiveTacticsUsed([]);
      setLiveMatch(null);
      setPackReveal(null);
      setOfflineReport(null);
      setEnhanceTargetUid(null);
      inspectCard(null);
      setSeasonSettlement(next.season.completed ? buildSettlementWithSponsor(next.season, next) : null);
      setState(next);
      notify('세이브 데이터를 성공적으로 불러왔습니다!', 'success');
      return true;
    } catch {
      notify('JSON 파싱에 실패했습니다.', 'error');
      return false;
    }
  };

  const resetAllData = () => {
    localStorage.removeItem(SAVE_KEY);
    pendingRecoveryRef.current = null;
    liveSessionRef.current = null;
    liveTacticsUsedRef.current = [];
    liveMatchRef.current = null;
    setState(null);
    setSeasonSettlement(null);
    setLiveTacticsUsed([]);
    setLiveMatch(null);
    setPackReveal(null);
    setOfflineReport(null);
    setEnhanceTargetUid(null);
    inspectCard(null);
  };

  const value = useMemo<GameContextValue>(
    () => ({
      state,
      codexReport,
      activeTab,
      setActiveTab,
      enhanceTargetUid,
      setEnhanceTargetUid,
      liveMatch,
      liveTacticUsed,
      liveTacticsUsed,
      triggerLiveTacticCard,
      closeLiveMatch,
      packReveal,
      closePackReveal,
      inspectedCardUidOrTpl,
      inspectCard,
      offlineReport,
      closeOfflineReport,
      seasonSettlement,
      confirmNextSeason,
      toasts,
      notify,
      secondsToNextAutoTick,
      startNewClub,
      playLeagueMatches,
      playFriendlyVsClubYear,
      setFormation,
      setTactic,
      setSubRule,
      assignStarter,
      toggleBenchCard,
      runAutoBuild,
      savePreset,
      loadPreset,
      deletePreset,
      toggleLockCard,
      runEnhance,
      runSafeChainEnhance,
      recoverEnhance,
      buyMarketCard,
      buyFodderBundleAction,
      runAgentTradeAction,
      sellCardInstant,
      sellCardsInstantBulk,
      listCardForSale,
      buyPack,
      claimDailyCheckIn,
      claimDailyMission,
      claimAlbumReward,
      claimCodexEntry,
      trainCardSkillAction,
      changeCardSkillAction,
      applyCardTraitAction,
      applyCardStatFocusAction,
      buyTrainManualsAction,
      hireManagerAction,
      selectManagerAction,
      upgradeManagerAction,
      startSpecialCupAction,
      playSpecialCupMatchAction,
      abandonSpecialCupAction,
      inductHallOfFame,
      selectSponsorAction,
      runSbcAction,
      playPromotionPlayoffAction,
      runDeckTestSeriesAction,
      toggleWishlist,
      marketQuickFilter,
      jumpToMarket,
      clearMarketQuickFilter,
      updateSettings,
      exportSaveJson,
      importSaveJson,
      resetAllData,
      autoPickMaterials,
    }),
    [
      state,
      codexReport,
      activeTab,
      enhanceTargetUid,
      marketQuickFilter,
      liveMatch,
      liveTacticUsed,
      liveTacticsUsed,
      packReveal,
      inspectedCardUidOrTpl,
      offlineReport,
      seasonSettlement,
      toasts,
      secondsToNextAutoTick,
    ]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
