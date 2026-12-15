import { CardClass, CardTemplate, LeagueId, PlayerStats, PosGroup, Position, SkillId } from '../../types/game';
import { CARD_CLASS_META } from '../leaguesMeta';
import { calibrateSquadCards } from '../statCalibration';

export type RawCardTuple = [
  idSuffix: string,
  playerId: string,
  name: string,
  nation: string,
  cardClass: CardClass,
  pos: Position,
  altPos: Position[],
  ovr: number,
  stats: [pac: number, sho: number, pas: number, dri: number, def: number, phy: number],
  skillId: SkillId,
  skillLv: 1 | 2 | 3,
  jerseyNo: number,
  awardNote?: string
];

export interface RawClubYearConfig {
  clubId: string;
  leagueId: LeagueId;
  season: string;
  year: number;
  title: string;
  subtitle: string;
  preserveSeasonRatings?: boolean;
  players: RawCardTuple[];
}

export function getPosGroup(pos: Position): PosGroup {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'CDM' || pos === 'CM' || pos === 'CAM') return 'MID';
  return 'ATK';
}

export function calcBasePrice(ovr: number, cardClass: CardClass): number {
  const diff = Math.max(0, ovr - 72);
  const ovrBase = Math.round((800 + Math.pow(diff, 2.25) * 42) / 100) * 100;
  return Math.round((ovrBase * CARD_CLASS_META[cardClass].priceMult) / 100) * 100;
}

export function makeStats(s: [number, number, number, number, number, number]): PlayerStats {
  return { pac: s[0], sho: s[1], pas: s[2], dri: s[3], def: s[4], phy: s[5] };
}

export function buildClubYearCards(cfg: RawClubYearConfig): {
  cards: CardTemplate[];
  meta: {
    key: string;
    clubId: string;
    leagueId: LeagueId;
    season: string;
    year: number;
    title: string;
    subtitle: string;
    cardIds: string[];
  };
} {
  const seasonKey = cfg.season.replace(/[^0-9]/g, '');
  const rawCards: CardTemplate[] = cfg.players.map((p) => {
    const [idSuffix, playerId, name, nation, cardClass, pos, altPos, ovr, stats, skillId, skillLv, jerseyNo, awardNote] = p;
    const id = `${cfg.clubId}_${seasonKey}_${idSuffix}`;
    return {
      id,
      playerId,
      name,
      leagueId: cfg.leagueId,
      clubId: cfg.clubId,
      season: cfg.season,
      year: cfg.year,
      nation,
      cardClass,
      pos,
      altPos,
      posGroup: getPosGroup(pos),
      ovr,
      stats: makeStats(stats),
      skillId,
      skillLv,
      jerseyNo,
      awardNote,
      basePrice: calcBasePrice(ovr, cardClass),
    };
  });

  const cards = calibrateSquadCards(rawCards, calcBasePrice, cfg.preserveSeasonRatings);

  return {
    cards,
    meta: {
      key: `${cfg.clubId}:${cfg.season}`,
      clubId: cfg.clubId,
      leagueId: cfg.leagueId,
      season: cfg.season,
      year: cfg.year,
      title: cfg.title,
      subtitle: cfg.subtitle,
      cardIds: cards.map((c) => c.id),
    },
  };
}
