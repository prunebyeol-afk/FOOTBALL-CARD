import { CardClass, LeagueId, Position, SkillId } from '../../types/game';
import { calcPositionOvr } from '../statCalibration';
import { RawCardTuple, buildClubYearCards } from './builder';

export type TenurePlayer = [
  code: string,
  playerId: string,
  name: string,
  nation: string,
  pos: Position,
  altPos: Position[],
  peakOvr: number,
  peakStats: [pac: number, sho: number, pas: number, dri: number, def: number, phy: number],
  skillId: SkillId,
  jerseyNo: number,
  birthYear: number
];

export type SeasonXiEntry = string | [code: string, ovrDelta?: number, posOverride?: Position];

export interface ClubSeasonSpec {
  season: string;
  year: number;
  subtitle: string;
  /** +2 title/dynasty, +1 contender, 0 top4/solid, -1/-2 mid/transition, -3/-4 dark-age/relegation */
  teamTier: number;
  /** Exact 12 real-life starters/key contributors for that season */
  xi: SeasonXiEntry[];
  /** Single standout special/award card for that season */
  star: [code: string, cardClass: CardClass, ovrDelta: number, awardNote: string];
}

export interface ClubTimelineConfig {
  clubId: string;
  leagueId: LeagueId;
  clubTitle: string;
  players: TenurePlayer[];
  seasons: ClubSeasonSpec[];
}

function clampVal(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function computeAgeOvr(pos: Position, age: number): number {
  if (pos === 'GK') {
    if (age <= 20) return -4;
    if (age === 21) return -3;
    if (age === 22) return -2;
    if (age <= 34) return 0;
    return -Math.min(5, age - 34);
  }
  if (age <= 19) return -4;
  if (age === 20) return -3;
  if (age === 21) return -2;
  if (age === 22) return -1;
  if (age <= 30) return 0;
  return -Math.min(7, Math.floor((age - 29) * 0.9));
}

function scaleSeasonStats(
  pos: Position,
  peakOvr: number,
  targetOvr: number,
  peakStats: [number, number, number, number, number, number],
  age: number
): [number, number, number, number, number, number] {
  const delta = targetOvr - peakOvr;

  if (pos === 'GK') {
    return [
      clampVal(peakStats[0] + delta, 55, 97),
      clampVal(peakStats[1] + delta, 55, 97),
      clampVal(peakStats[2] + delta, 55, 97),
      clampVal(peakStats[3] + delta, 55, 97),
      clampVal(peakStats[4] + delta, 55, 97),
      clampVal(peakStats[5] + delta, 55, 97),
    ];
  }

  const shifted = peakStats.map((st) =>
    st >= 55 ? st + delta : st + Math.round(delta * 0.4)
  ) as [number, number, number, number, number, number];

  if (age <= 21) {
    shifted[0] += 2;
    shifted[2] -= 1;
    shifted[5] -= 2;
  } else if (age >= 31) {
    shifted[0] -= Math.min(13, (age - 30) * 2);
    shifted[2] += Math.min(3, Math.floor((age - 30) / 2));
  }

  return [
    clampVal(shifted[0], 28, 97),
    clampVal(shifted[1], 28, 97),
    clampVal(shifted[2], 28, 97),
    clampVal(shifted[3], 28, 97),
    clampVal(shifted[4], 28, 97),
    clampVal(shifted[5], 28, 97),
  ];
}

function alignStatsToOvr(
  pos: Position,
  stats: [number, number, number, number, number, number],
  targetOvr: number
): [number, number, number, number, number, number] {
  const out = [...stats] as [number, number, number, number, number, number];
  for (let pass = 0; pass < 4; pass++) {
    const cur = calcPositionOvr(pos, {
      pac: out[0],
      sho: out[1],
      pas: out[2],
      dri: out[3],
      def: out[4],
      phy: out[5],
    });
    if (!Number.isFinite(cur)) break;
    const diff = targetOvr - cur;
    if (Math.abs(diff) <= 1.5) break;
    const step = diff > 0 ? Math.ceil(diff * 0.7) : Math.floor(diff * 0.7);
    if (pos === 'GK') {
      for (const idx of [0, 1, 2, 3, 4, 5]) {
        out[idx] = clampVal(out[idx] + step, 45, 98);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        if (out[i] >= 52) {
          out[i] = clampVal(out[i] + step, 28, 98);
        }
      }
    }
  }
  return out;
}

export function buildClubTimeline(cfg: ClubTimelineConfig) {
  const playerMap = new Map<string, TenurePlayer>();
  for (const p of cfg.players) {
    if (playerMap.has(p[0])) {
      throw new Error(`Duplicate player code ${p[0]} in ${cfg.clubId}`);
    }
    playerMap.set(p[0], p);
  }

  const built = cfg.seasons.map((s) => {
    const usedCodes = new Set<string>();
    const rawPlayers: RawCardTuple[] = [];
    const seasonOvrByCode = new Map<string, number>();
    const seasonEntryByCode = new Map<string, { pos: Position; altPos: Position[]; stats: [number, number, number, number, number, number]; player: TenurePlayer }>();

    for (const entry of s.xi) {
      const code = typeof entry === 'string' ? entry : entry[0];
      const ovrDelta = typeof entry === 'string' ? 0 : entry[1] ?? 0;
      const posOverride = typeof entry === 'string' ? undefined : entry[2];

      const tp = playerMap.get(code);
      if (!tp) {
        throw new Error(`Unknown player code "${code}" in ${cfg.clubId}:${s.season}`);
      }
      if (usedCodes.has(code)) {
        throw new Error(`Duplicate xi code "${code}" in ${cfg.clubId}:${s.season}`);
      }
      usedCodes.add(code);

      const [, playerId, name, nation, basePos, baseAlt, peakOvr, peakStats, skillId, jerseyNo, birthYear] = tp;
      const pos = posOverride || basePos;
      const altPos = baseAlt.filter((ap) => ap !== pos);
      const age = s.year - birthYear;
      const ageOvr = computeAgeOvr(pos, age);
      const targetOvr = clampVal(peakOvr + ageOvr + Math.round(s.teamTier * 0.7) + ovrDelta, 72, 93);
      const stats = alignStatsToOvr(pos, scaleSeasonStats(pos, peakOvr, targetOvr, peakStats, age), targetOvr);
      const skillLv: 1 | 2 | 3 = targetOvr >= 82 ? 2 : 1;

      seasonOvrByCode.set(code, targetOvr);
      seasonEntryByCode.set(code, { pos, altPos, stats, player: tp });

      rawPlayers.push([
        `${code}_S`,
        playerId,
        name,
        nation,
        'SEASON',
        pos,
        altPos,
        targetOvr,
        stats,
        skillId,
        skillLv,
        jerseyNo,
      ]);
    }

    const [starCode, starClass, starDelta, awardNote] = s.star;
    const starMeta = seasonEntryByCode.get(starCode);
    const starBaseOvr = seasonOvrByCode.get(starCode);
    if (!starMeta || starBaseOvr === undefined) {
      throw new Error(`Star code "${starCode}" must appear in xi for ${cfg.clubId}:${s.season}`);
    }
    const [, sPid, sName, sNation, , , , , sSkillId, sJerseyNo] = starMeta.player;
    const starOvr = clampVal(starBaseOvr + Math.max(2, starDelta), 82, 96);
    const bump = Math.max(2, starOvr - starBaseOvr);
    const rawStarStats = starMeta.stats.map((st) =>
      clampVal(st >= 55 ? st + bump : st + 1, 28, 98)
    ) as [number, number, number, number, number, number];
    const starStats = alignStatsToOvr(starMeta.pos, rawStarStats, starOvr);

    rawPlayers.push([
      `${starCode}_SP`,
      sPid,
      sName,
      sNation,
      starClass,
      starMeta.pos,
      starMeta.altPos,
      starOvr,
      starStats,
      sSkillId,
      3,
      sJerseyNo,
      awardNote,
    ]);

    return buildClubYearCards({
      clubId: cfg.clubId,
      leagueId: cfg.leagueId,
      season: s.season,
      year: s.year,
      title: `${s.season} ${cfg.clubTitle}`,
      subtitle: s.subtitle,
      preserveSeasonRatings: true,
      players: rawPlayers,
    });
  });

  return {
    cards: built.flatMap((b) => b.cards),
    meta: built.map((b) => b.meta),
  };
}
