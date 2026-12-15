export type LeagueId =
  | 'EPL'
  | 'LALIGA'
  | 'BUNDES'
  | 'SERIE'
  | 'LIGUE1'
  | 'NATIONAL'
  | 'WORLD';

export type CardClass =
  | 'SEASON'
  | 'TOTS'
  | 'MVP'
  | 'SCORER'
  | 'PLAYMAKER'
  | 'GOLDEN_GLOVE'
  | 'ROOKIE'
  | 'UCL_HERO'
  | 'BALLON'
  | 'ICON'
  | 'WONDERKID'
  | 'RETRO'
  | 'CAPTAIN'
  | 'CLUTCH'
  | 'PRIME';

export type Position = 'GK' | 'CB' | 'LB' | 'RB' | 'CDM' | 'CM' | 'CAM' | 'LW' | 'RW' | 'ST';
export type PosGroup = 'GK' | 'DEF' | 'MID' | 'ATK';

export type SkillId =
  | 'LINE_BREAKER'
  | 'FINESSE_CURVE'
  | 'TARGET_HEADER'
  | 'CRACK_DRIBBLE'
  | 'KILL_PASS'
  | 'PRESS_RESIST'
  | 'ENGINE_B2B'
  | 'BACKSPACE_COVER'
  | 'AERIAL_FORTRESS'
  | 'MID_VACUUM'
  | 'SUPER_SAVE'
  | 'SWEEPER_KEEPER';

export type TraitId =
  | 'CLUTCH_FINISHER'
  | 'IRON_LUNGS'
  | 'BIG_MATCH'
  | 'SET_PIECE_MASTER'
  | 'SUPER_SUB'
  | 'CAPTAIN_AURA'
  | 'SKILL_SURGE'
  | 'COUNTER_PROOF'
  | 'PENALTY_WALL'
  | 'CLEAN_SHEET_HUNTER'
  | 'QUICK_TRANSITION'
  | 'PLAYOFF_ACE';

export interface TraitDef {
  id: TraitId;
  name: string;
  shortTag: string;
  color: string;
  zones: PosGroup[];
  description: string;
  effectText: string;
}

export type LiveTacticCardId =
  | 'ALL_OUT_ATTACK'
  | 'PARK_THE_BUS'
  | 'SUPER_SUB_JOKER'
  | 'SKILL_OVERDRIVE'
  | 'COUNTER_STRIKE';

export type TacticId = 'POSSESSION' | 'GEGENPRESS' | 'COUNTER' | 'WING_PLAY' | 'LOW_BLOCK';

export type FormationId = '4-3-3' | '4-2-3-1' | '4-4-2' | '4-1-2-1-2' | '3-5-2' | '3-4-3' | '4-1-4-1';

export type KitPattern = 'plain' | 'stripes' | 'sleeves' | 'sash' | 'hoops';

export interface PlayerStats {
  pac: number;
  sho: number;
  pas: number;
  dri: number;
  def: number;
  phy: number;
}

export type PreferredFoot = 'RIGHT' | 'LEFT';
export type WorkRate = 'HIGH' | 'MED' | 'LOW';
export type BodyType = 'LEAN' | 'NORMAL' | 'STOCKY';

export type StatFocusId =
  | 'HUNTER'
  | 'FINISHER'
  | 'HAWK'
  | 'ENGINE'
  | 'ARCHITECT'
  | 'MAESTRO'
  | 'SHADOW'
  | 'ANCHOR'
  | 'SENTINEL'
  | 'CAT'
  | 'WALL'
  | 'ALL_ROUND';

export interface PlayerProfile {
  preferredFoot: PreferredFoot;
  weakFoot: 1 | 2 | 3 | 4 | 5;
  skillMoves: 1 | 2 | 3 | 4 | 5;
  atkWorkRate: WorkRate;
  defWorkRate: WorkRate;
  heightCm: number;
  bodyType: BodyType;
  archetype: string;
}

export interface DetailedPlayerStats {
  // Pace & Athletic
  sprintSpeed: number;
  acceleration: number;
  reactions: number;
  // Shooting
  finishing: number;
  shotPower: number;
  longShots: number;
  positioning: number;
  volleys: number;
  penalties: number;
  // Passing
  vision: number;
  shortPass: number;
  longPass: number;
  crossing: number;
  curve: number;
  freeKick: number;
  // Dribbling
  dribbling: number;
  ballControl: number;
  agility: number;
  balance: number;
  composure: number;
  // Defending
  marking: number;
  interceptions: number;
  tackling: number;
  slidingTackle: number;
  heading: number;
  // Physical
  stamina: number;
  strength: number;
  jumping: number;
  aggression: number;
  // Goalkeeping
  gkDiving: number;
  gkHandling: number;
  gkKicking: number;
  gkPositioning: number;
  gkReflexes: number;
  gkCommand: number;
}

export interface StatBreakdownItem {
  base: number;
  enhScaled: number;
  posCore: number;
  focus: number;
  deckNet: number;
  total: number;
}

export type PlayerStatBreakdown = Record<keyof PlayerStats, StatBreakdownItem>;

export interface StatFocusDef {
  id: StatFocusId;
  name: string;
  shortTag: string;
  color: string;
  zones: PosGroup[];
  description: string;
  mainBonus: Partial<PlayerStats>;
  subBonus: Partial<DetailedPlayerStats>;
}

export interface CardTemplate {
  id: string;
  playerId: string;
  name: string;
  enName?: string;
  leagueId: LeagueId;
  clubId: string;
  season: string;
  year: number;
  nation: string;
  cardClass: CardClass;
  pos: Position;
  altPos: Position[];
  posGroup: PosGroup;
  ovr: number;
  stats: PlayerStats;
  skillId: SkillId;
  skillLv: 1 | 2 | 3;
  jerseyNo: number;
  awardNote?: string;
  basePrice: number;
}

export interface CareerStats {
  gp: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  mom: number;
  ratingSum: number;
}

export interface OwnedCard {
  uid: string;
  templateId: string;
  enh: number;
  locked: boolean;
  acquiredAt: number;
  failBonus: number;
  career: CareerStats;
  skillTrainLv?: number;
  trainedSkillId?: SkillId;
  traits?: TraitId[];
  statFocus?: StatFocusId;
}

export interface LeagueDef {
  id: LeagueId;
  name: string;
  shortName: string;
  country: string;
  color: string;
  accent: string;
}

export interface ClubDef {
  id: string;
  name: string;
  shortName: string;
  leagueId: LeagueId;
  primary: string;
  secondary: string;
  gkColor: string;
  pattern: KitPattern;
}

export interface ClubYearMeta {
  key: string; // e.g., 'BARCA:08-09'
  clubId: string;
  leagueId: LeagueId;
  season: string;
  year: number;
  title: string;
  subtitle: string;
  avgBaseOvr: number;
  underdogBonus: number;
  cardIds: string[];
}

export interface SkillDef {
  id: SkillId;
  name: string;
  zone: PosGroup;
  color: string;
  shortTag: string;
  description: string;
  effectText: string;
  counters: SkillId[];
  counteredBy: SkillId[];
  synergyWith?: SkillId[];
}

export interface FormationSlot {
  slotId: string;
  label: string;
  pos: Position;
  group: PosGroup;
  x: number;
  y: number;
}

export interface FormationDef {
  id: FormationId;
  name: string;
  styleTag: string;
  slots: FormationSlot[];
}

export interface TacticDef {
  id: TacticId;
  name: string;
  beats: TacticId;
  beatenBy: TacticId;
  atkMod: number;
  defMod: number;
  midMod: number;
  tempoMod: number;
  description: string;
}

export interface CardClassMeta {
  id: CardClass;
  name: string;
  shortName: string;
  isAwardOrSpecial: boolean;
  frameGrad: string;
  badgeColor: string;
  textColor: string;
  priceMult: number;
}

export interface SetDeckMatchMods {
  atkBonus: number;
  midBonus: number;
  defBonus: number;
  gkBonus: number;
  skillTriggerBonusPct: number;
  skillCounterBonusPct: number;
  counterResistPct: number;
  staminaDrainMult: number;
  firstHalfBonus: number;
  lateClutchBonus: number;
  giantKillerBonus: number;
  tacticEdgeBonus: number;
  tacticResistPct: number;
  subJokerBonus: number;
  tempoBonus: number;
}

export interface SetDeckEffect {
  id: string;
  category:
    | 'CLUB_YEAR'
    | 'CLUB_DYNASTY'
    | 'CLUB_ALL'
    | 'SINGLE_YEAR'
    | 'ERA'
    | 'LEAGUE'
    | 'HYBRID'
    | 'ENHANCE'
    | 'AWARD'
    | 'PHILOSOPHY'
    | 'NATION'
    | 'STYLE'
    | 'THEME'
    | 'DUO';
  role?: 'PRIMARY' | 'SUB' | 'LEAGUE' | 'PHILOSOPHY' | 'STYLE' | 'THEME' | 'ENHANCE' | 'DUO';
  name: string;
  tierLabel: string;
  count: number;
  targetCount: number;
  allBonus: number;
  underdogBonus?: number;
  statNote?: string;
  passiveLabel?: string;
  matchMods?: Partial<SetDeckMatchMods>;
  description: string;
  memberUids: string[];
  active: boolean;
}

export interface SetDeckReport {
  totalAllBonus: number;
  effects: SetDeckEffect[];
  activeEffects: SetDeckEffect[];
  nearEffects: SetDeckEffect[];
  matchMods: SetDeckMatchMods;
  buildTags: string[];
  clubYearSummary?: {
    clubId: string;
    season: string;
    count: number;
    underdogBonus: number;
  };
}

export type SubRule = 'AUTO_STAMINA' | 'PROTECT_LEAD' | 'CHASE_GOAL' | 'NONE';

export interface SquadPreset {
  name: string;
  formation: FormationId;
  tactic: TacticId;
  starters: Record<string, string>; // slotId -> uid
  bench: string[]; // up to 5 uids
}

export interface MatchEvent {
  id: string;
  minute: number;
  side: 'home' | 'away' | 'neutral';
  type: 'KICKOFF' | 'CHANCE' | 'GOAL' | 'SAVE' | 'MISS' | 'TACKLE' | 'SUB' | 'HALFTIME' | 'FULLTIME' | 'PK' | 'TACTIC';
  actorName?: string;
  assistName?: string;
  defenderName?: string;
  skillTrigger?: {
    side: 'home' | 'away';
    playerName: string;
    skillId: SkillId;
    level: number;
  };
  skillCounter?: {
    side: 'home' | 'away';
    playerName: string;
    skillId: SkillId;
    level: number;
    won: boolean;
  };
  text: string;
  homeScore: number;
  awayScore: number;
  ballZone: { x: number; y: number };
}

export interface PlayerMatchStat {
  uid?: string;
  templateId: string;
  playerId: string;
  name: string;
  pos: Position;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  saves: number;
  tackles: number;
  skillTriggers: number;
  skillCounters: number;
  rating: number;
  playedMinutes: number;
  isSub?: boolean;
}

export interface TeamMatchBoxStats {
  shots: number;
  shotsOnTarget: number;
  possession: number;
  saves: number;
  tackles: number;
  skillTriggers: number;
  skillCounters: number;
}

export interface MatchRivalry {
  id: string;
  name: string;
  subtitle: string;
  bpBonusPct: number;
  bonusGems: number;
  isTitleClash?: boolean;
}

export interface HallOfFameEntry {
  uid: string;
  templateId: string;
  playerId: string;
  name: string;
  clubId: string;
  season: string;
  cardClass: CardClass;
  pos: Position;
  ovr: number;
  enh: number;
  inductedAt: number;
  inductedSeason: number;
  title: string;
  statsSnapshot: {
    gp: number;
    goals: number;
    assists: number;
    cleanSheets: number;
    mom: number;
    avgRating: number;
  };
}

export interface SeasonAwardPlayer {
  playerId: string;
  templateId: string;
  name: string;
  teamId: string;
  teamName: string;
  isPlayer: boolean;
  pos: Position;
  posGroup: PosGroup;
  gp: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  avgRating: number;
}

export interface SeasonAwardsSummary {
  mvp?: SeasonAwardPlayer;
  topScorer?: SeasonAwardPlayer;
  topAssister?: SeasonAwardPlayer;
  bestGk?: SeasonAwardPlayer;
  bestXi: SeasonAwardPlayer[];
}

export interface MatchResult {
  id: string;
  mode: 'LEAGUE' | 'CUP' | 'FRIENDLY';
  round?: number;
  homeName: string;
  awayName: string;
  homeClubId: string;
  awayClubId: string;
  homeScore: number;
  awayScore: number;
  homeStats: TeamMatchBoxStats;
  awayStats: TeamMatchBoxStats;
  events: MatchEvent[];
  homePlayers: PlayerMatchStat[];
  awayPlayers: PlayerMatchStat[];
  mom: {
    name: string;
    clubSide: 'home' | 'away';
    rating: number;
    templateId: string;
  };
  pkScore?: [number, number];
  isPlayerHome: boolean;
  rewardBp: number;
  rewardGems: number;
  rivalry?: MatchRivalry;
  playedAt: number;
}

export interface LeagueTeamEntry {
  id: string;
  isPlayer: boolean;
  name: string;
  clubId: string;
  season: string;
  ovr: number;
  tactic: TacticId;
  formation: FormationId;
  roster: { templateId: string; enh: number; slotPos: Position; group: PosGroup }[];
}

export interface LeagueStanding {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface SeasonPlayerLeader {
  playerId: string;
  templateId: string;
  name: string;
  teamId: string;
  teamName: string;
  isPlayer: boolean;
  pos: Position;
  gp: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  ratingSum: number;
}

export interface CupMatch {
  id: string;
  roundIdx: 0 | 1 | 2; // 0: QF, 1: SF, 2: Final
  homeTeamId: string;
  awayTeamId: string;
  homeScore?: number;
  awayScore?: number;
  winnerId?: string;
  pkScore?: [number, number];
}

export interface CupState {
  round: 0 | 1 | 2 | 3; // 3 = finished
  matches: CupMatch[];
  eliminated: boolean;
  championId?: string;
}

export type SponsorGoalId =
  | 'CHAMPION'
  | 'TOP_TWO'
  | 'GOAL_MACHINE'
  | 'SILVER_CORE'
  | 'GOLDEN_BOOT'
  | 'CUP_GLORY'
  | 'WIN_STREAK_12'
  | 'IRON_DEFENSE';

export type SponsorTier = 'SAFE' | 'CHALLENGE' | 'HIGH_RISK';

export interface SponsorOffer {
  offerId: string;
  sponsorName: string;
  tagline: string;
  tier: SponsorTier;
  goalId: SponsorGoalId;
  goalLabel: string;
  target: number;
  rewardBp: number;
  rewardGems: number;
  rewardProt: number;
  rewardManuals: number;
}

export interface ActiveSponsor extends SponsorOffer {
  seasonNo: number;
  signedAt: number;
}

export type SbcChallengeId =
  | 'EURO_BIG_LEAGUES'
  | 'SILVER_CRAFT_5'
  | 'DERBY_ELITE_MIX'
  | 'NATION_ALLSTAR'
  | 'ICON_SHRINE';

export interface H2HRecord {
  clubId: string;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
}

export interface TacticRecord {
  played: number;
  won: number;
  drawn: number;
  lost: number;
}

export interface PlayoffResult {
  opponentId: string;
  opponentName: string;
  myScore: number;
  oppScore: number;
  pkScore?: [number, number];
  won: boolean;
}

export interface SeasonState {
  seasonNo: number;
  divisionIdx: number;
  round: number; // 0..17
  teams: Record<string, LeagueTeamEntry>;
  schedule: [string, string][][];
  standings: Record<string, LeagueStanding>;
  playerLeaders: Record<string, SeasonPlayerLeader>;
  cup: CupState;
  recentMatches: MatchResult[];
  completed: boolean;
  playoff?: PlayoffResult;
}

export interface MarketHotTheme {
  leagueId: LeagueId;
  label: string;
  bonusPct: number;
  roundsLeft: number;
}

export interface MarketHistoryPoint {
  roundLabel: string;
  avgIndex: number;
  hotIndex: number;
}

export type AgentRecipeId = 'UNOWNED_CODEX' | 'AWARD_PROMOTE' | 'PROT_TICKET' | 'MANUAL_SUPPLY';

export interface MarketListing {
  id: string;
  templateId: string;
  enh: number;
  price: number;
  discountPct?: number;
  tag?: string;
}

export interface PendingSale {
  id: string;
  cardName: string;
  templateId: string;
  enh: number;
  askPrice: number;
  roundsLeft: number;
}

export interface SeasonHistoryEntry {
  seasonNo: number;
  divisionIdx: number;
  divisionName: string;
  rank: number;
  points: number;
  gf: number;
  ga: number;
  cupResult: string;
  promoted: boolean;
  relegated: boolean;
  championName: string;
  topScorer?: { name: string; goals: number };
  awards?: SeasonAwardsSummary;
}

export interface DailyMissionState {
  dayKey: string;
  freePacksLeft: number;
  checkedIn: boolean;
  matchesPlayed: number;
  enhAttempts: number;
  packsOpened: number;
  marketTrades: number;
  claimedIds: string[];
}

export type ManagerId =
  | 'DEFAULT_COACH'
  | 'FERGUSON'
  | 'GUARDIOLA'
  | 'MOURINHO'
  | 'KLOPP'
  | 'ANCELOTTI'
  | 'SIMEONE'
  | 'HIDDINK'
  | 'WENGER'
  | 'ZIDANE';

export interface ManagerDef {
  id: ManagerId;
  name: string;
  title: string;
  nation: string;
  preferredTactic: TacticId;
  specialtyTag: string;
  description: string;
  hireCostBp: number;
  accent: string;
  baseMods: Partial<SetDeckMatchMods>;
  tacticMatchBonus: Partial<SetDeckMatchMods>;
}

export type SpecialCupId =
  | 'WORLD_CUP'
  | 'UCL_LEGENDS'
  | 'PURE_UNDERDOG'
  | 'CLASSIC_2000S'
  | 'CREATIVE_HYBRID';

export interface SpecialCupRun {
  cupId: SpecialCupId;
  roundIdx: 0 | 1 | 2;
  opponents: LeagueTeamEntry[];
  results: {
    roundIdx: number;
    oppName: string;
    myScore: number;
    oppScore: number;
    won: boolean;
    pkScore?: [number, number];
  }[];
  completed: boolean;
  wonCup: boolean;
}

export interface GameSettings {
  autoTimerEnabled: boolean;
  autoTimerSec: 15 | 30 | 60;
  fastAnim: boolean;
  broadcastSpeed: 1 | 2 | 4;
  soundEnabled?: boolean;
  broadcastPauseAtKeyMoment?: boolean;
}

export interface GameState {
  version: number;
  clubName: string;
  favClubId: string;
  favLeagueId: LeagueId;
  bp: number;
  gems: number;
  protTickets: number;
  cards: OwnedCard[];
  codex: Record<string, number>; // templateId -> times acquired
  codexMaxEnh: Record<string, number>; // templateId -> max enh reached (+5/+8 codex)
  claimedAlbums: string[]; // clubYear keys
  claimedCollections: string[]; // multi-axis codex entry ids
  claimedMilestones: string[];
  trainManuals: number;
  formation: FormationId;
  tactic: TacticId;
  subRule: SubRule;
  starters: Record<string, string>; // slotId -> uid
  bench: string[]; // up to 5 uids
  presets: (SquadPreset | null)[];
  season: SeasonState;
  history: SeasonHistoryEntry[];
  marketTrends: Record<string, number>; // templateId -> 0.88..1.16
  marketTheme: MarketHotTheme;
  marketHistory: MarketHistoryPoint[];
  featuredListings: MarketListing[];
  pendingSales: PendingSale[];
  packPity: number;
  daily: DailyMissionState;
  settings: GameSettings;
  lastTickAt: number;
  totalMatches: number;
  totalWins: number;
  totalEnhSuccess: number;
  cupWins: number;
  leagueTitles: number;
  activeManagerId?: ManagerId;
  ownedManagers?: ManagerId[];
  managerLevels?: Record<string, number>;
  specialCup?: SpecialCupRun | null;
  specialCupWins?: Record<string, number>;
  wishlist?: string[];
  hallOfFame?: HallOfFameEntry[];
  activeSponsor?: ActiveSponsor | null;
  sponsorOffers?: SponsorOffer[];
  completedSbcs?: string[];
  h2hRecords?: Record<string, H2HRecord>;
  tacticRecords?: Partial<Record<TacticId, TacticRecord>>;
}
