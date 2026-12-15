import { CARD_BY_ID } from '../data/catalog';
import { FORMATIONS, TACTICS } from '../data/leaguesMeta';
import { SKILLS, doesSkillCounter } from '../data/skills';
import {
  CardTemplate,
  DetailedPlayerStats,
  FormationId,
  LiveTacticCardId,
  MatchEvent,
  MatchResult,
  PlayerMatchStat,
  PlayerProfile,
  PlayerStats,
  PosGroup,
  Position,
  SetDeckMatchMods,
  SkillId,
  StatFocusId,
  SubRule,
  TacticId,
  TeamMatchBoxStats,
  TraitId,
} from '../types/game';
import { getEffectiveOvr, getEffectiveSkillId, getEffectiveSkillLevel, getEffectiveStats } from './cards';
import { createDefaultMatchMods } from './setDecks';
import {
  calcPositionSubScore,
  calcTacticAffinityFromPlayers,
  computeDetailedStats,
  getPlayerProfile,
} from './statDetails';

function hasBatchim(word: string): boolean {
  const trimmed = word.trim();
  if (!trimmed) return false;
  const code = trimmed.charCodeAt(trimmed.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  return false;
}

function hasRieulBatchim(word: string): boolean {
  const trimmed = word.trim();
  if (!trimmed) return false;
  const code = trimmed.charCodeAt(trimmed.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 === 8;
  return false;
}

function krSubject(word: string): string {
  return `${word}${hasBatchim(word) ? '이' : '가'}`;
}

function krTo(word: string): string {
  return `${word}${hasBatchim(word) && !hasRieulBatchim(word) ? '으로' : '로'}`;
}

export interface LiveTacticCardDef {
  id: LiveTacticCardId;
  name: string;
  shortTag: string;
  effectText: string;
  color: string;
}

export const LIVE_TACTIC_CARDS: LiveTacticCardDef[] = [
  {
    id: 'ALL_OUT_ATTACK',
    name: '총공격 올인',
    shortTag: '공격 +5',
    effectText: '남은 시간 공격력 +5 · 공격 전개 템포 대폭 상승',
    color: '#ff6b4a',
  },
  {
    id: 'PARK_THE_BUS',
    name: '텐백 잠그기',
    shortTag: '수비 +6',
    effectText: '남은 시간 수비력 +6 · 골키퍼 선방 +4 · 실점 억제',
    color: '#22c55e',
  },
  {
    id: 'SUPER_SUB_JOKER',
    name: '에이스 조커 투입',
    shortTag: '조커 +4',
    effectText: '벤치 최고 오버롤 선수 즉시 투입 (OVR +4 버프)',
    color: '#ec4899',
  },
  {
    id: 'SKILL_OVERDRIVE',
    name: '스킬 오버드라이브',
    shortTag: '스킬폭발',
    effectText: '남은 시간 아군 고유 스킬 발동 +25%p · 카운터 +18%p',
    color: '#a855f7',
  },
  {
    id: 'COUNTER_STRIKE',
    name: '역습 전환',
    shortTag: '수비+3·역습↑',
    effectText: '남은 시간 수비+3 · 미드+3 · 역습 전개 템포 +12%',
    color: '#38bdf8',
  },
];

export interface SimParticipant {
  uid?: string;
  templateId: string;
  enh: number;
  slotPos: Position;
  group: PosGroup;
  skillTrainLv?: number;
  trainedSkillId?: SkillId;
  traits?: TraitId[];
  statFocus?: StatFocusId;
}

export interface SimTeamInput {
  name: string;
  clubId: string;
  tactic: TacticId;
  formation: FormationId;
  setDeckBonus: number;
  matchMods?: Partial<SetDeckMatchMods>;
  buildTag?: string;
  starters: SimParticipant[];
  bench: SimParticipant[];
  subRule?: SubRule;
}

interface ActiveSimPlayer {
  uid?: string;
  template: CardTemplate;
  enh: number;
  slotPos: Position;
  group: PosGroup;
  ovr: number;
  stats: PlayerStats;
  detailed: DetailedPlayerStats;
  profile: PlayerProfile;
  skillId: SkillId;
  skillLv: number;
  traits: TraitId[];
  traitSet: Set<TraitId>;
  stamina: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  saves: number;
  tackles: number;
  skillTriggers: number;
  skillCounters: number;
  ratingDelta: number;
  enteredMinute: number;
  exitedMinute: number;
  isSub: boolean;
}

function buildActiveList(
  team: SimTeamInput,
  list: SimParticipant[],
  isSub: boolean,
  options: SimulateMatchOptions
): ActiveSimPlayer[] {
  const isBigMatch = options.mode === 'CUP' || (options.round ?? 0) >= 15;
  const isPlayoff = (options.round ?? 0) >= 13;

  return list
    .map((p) => {
      const tpl = CARD_BY_ID[p.templateId];
      if (!tpl) return null;
      const traits = p.traits || [];
      const traitSet = new Set(traits);

      let traitOvrAdd = 0;
      if (isBigMatch && traitSet.has('BIG_MATCH')) traitOvrAdd += 3;
      if (isPlayoff && traitSet.has('PLAYOFF_ACE')) traitOvrAdd += 2;

      const ovr =
        getEffectiveOvr({ templateId: p.templateId, enh: p.enh }, p.slotPos, team.setDeckBonus) + traitOvrAdd;
      const stats = getEffectiveStats(
        { templateId: p.templateId, enh: p.enh, statFocus: p.statFocus },
        team.setDeckBonus + traitOvrAdd,
        p.slotPos
      );
      const detailed = computeDetailedStats(tpl, stats, p.enh, p.statFocus);
      const profile = getPlayerProfile(tpl);
      const skillId = getEffectiveSkillId({ trainedSkillId: p.trainedSkillId }, tpl);
      const skillLv = getEffectiveSkillLevel({ enh: p.enh, skillTrainLv: p.skillTrainLv }, tpl);

      return {
        uid: p.uid,
        template: tpl,
        enh: p.enh,
        slotPos: p.slotPos,
        group: p.group,
        ovr,
        stats,
        detailed,
        profile,
        skillId,
        skillLv,
        traits,
        traitSet,
        stamina: 100,
        goals: 0,
        assists: 0,
        shots: 0,
        shotsOnTarget: 0,
        saves: 0,
        tackles: 0,
        skillTriggers: 0,
        skillCounters: 0,
        ratingDelta: 0,
        enteredMinute: isSub ? 90 : 0,
        exitedMinute: 90,
        isSub,
      } as ActiveSimPlayer;
    })
    .filter(Boolean) as ActiveSimPlayer[];
}

function pickWeighted<T>(items: T[], weightFn: (item: T) => number): T {
  let total = 0;
  const weights = items.map((x) => {
    const w = Math.max(0.01, weightFn(x));
    total += w;
    return w;
  });
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

interface ActiveTacticBuff {
  side: 'home' | 'away';
  cardId: LiveTacticCardId;
}

function teamPowerMetric(
  onField: ActiveSimPlayer[],
  tacticId: TacticId,
  oppTacticId: TacticId,
  side: 'home' | 'away',
  minute: number,
  mods: SetDeckMatchMods,
  isGiantKiller: boolean,
  liveBuff?: ActiveTacticBuff | ActiveTacticBuff[]
) {
  const tac = TACTICS[tacticId];
  const oppTac = TACTICS[oppTacticId];
  const rawTacEdge =
    tac.beats === oppTacticId
      ? 3.2 + mods.tacticEdgeBonus
      : oppTac.beats === tacticId
      ? -2.2 * (1 - Math.min(0.65, mods.tacticResistPct))
      : 0;
  const tacEdge = rawTacEdge;
  const hasCaptain = onField.some((p) => p.traitSet.has('CAPTAIN_AURA'));
  const hasQuickTrans = onField.some((p) => p.traitSet.has('QUICK_TRANSITION'));
  const phaseAdd =
    (minute <= 45 ? mods.firstHalfBonus : 0) +
    (minute >= 70 ? mods.lateClutchBonus : 0) +
    (isGiantKiller ? mods.giantKillerBonus : 0);

  const avgGroup = (g: PosGroup) => {
    const list = onField.filter((p) => p.group === g);
    if (!list.length) return 75;
    return (
      list.reduce((s, p) => {
        const stamFactor = 0.86 + (p.stamina / 100) * 0.14;
        const blended = p.ovr * 0.5 + calcPositionSubScore(g, p.detailed) * 0.5;
        return s + blended * stamFactor;
      }, 0) / list.length
    );
  };

  const tacAff = calcTacticAffinityFromPlayers(onField, tacticId).bonus * 0.45;
  let atk =
    avgGroup('ATK') * tac.atkMod +
    tacEdge * 0.6 +
    (hasQuickTrans ? 0.9 : 0) +
    mods.atkBonus +
    phaseAdd +
    (tacticId === 'GEGENPRESS' || tacticId === 'COUNTER' || tacticId === 'WING_PLAY' ? tacAff : 0);
  let mid =
    avgGroup('MID') * tac.midMod +
    tacEdge * 0.8 +
    (hasCaptain ? 1.2 : 0) +
    mods.midBonus +
    phaseAdd +
    (tacticId === 'POSSESSION' ? tacAff : tacticId === 'GEGENPRESS' ? tacAff * 0.55 : 0);
  let def =
    avgGroup('DEF') * tac.defMod +
    tacEdge * 0.5 +
    (hasCaptain ? 1.2 : 0) +
    mods.defBonus +
    phaseAdd +
    (tacticId === 'LOW_BLOCK' ? tacAff : tacticId === 'COUNTER' ? tacAff * 0.5 : 0);
  let gk = avgGroup('GK') * (0.98 + tac.defMod * 0.02) + mods.gkBonus + phaseAdd * 0.7;
  let tempo = tac.tempoMod + mods.tempoBonus;

  const activeLiveBuffs = Array.isArray(liveBuff) ? liveBuff : liveBuff ? [liveBuff] : [];
  for (const lb of activeLiveBuffs) {
    if (lb.side !== side) continue;
    if (lb.cardId === 'ALL_OUT_ATTACK') {
      atk += 5;
      tempo += 0.14;
    } else if (lb.cardId === 'PARK_THE_BUS') {
      def += 6;
      gk += 4;
    } else if (lb.cardId === 'COUNTER_STRIKE') {
      def += 3;
      mid += 3;
      tempo += 0.12;
    }
  }

  return { atk, mid, def, gk, tempo };
}

export interface SimulateMatchOptions {
  mode: 'LEAGUE' | 'CUP' | 'FRIENDLY';
  round?: number;
  knockout?: boolean;
  isPlayerHome?: boolean;
  rewardBp?: number;
  rewardGems?: number;
}

interface InternalContinuation {
  matchId?: string;
  prefixEvents: MatchEvent[];
  startMinute: number;
  homeScore: number;
  awayScore: number;
  liveBuff: ActiveTacticBuff;
  liveBuffs?: ActiveTacticBuff[];
}

function runMatchCore(
  homeInput: SimTeamInput,
  awayInput: SimTeamInput,
  options: SimulateMatchOptions,
  continuation?: InternalContinuation
): MatchResult {
  const homeOnField = buildActiveList(homeInput, homeInput.starters, false, options);
  const awayOnField = buildActiveList(awayInput, awayInput.starters, false, options);
  const homeBench = buildActiveList(homeInput, homeInput.bench, true, options);
  const awayBench = buildActiveList(awayInput, awayInput.bench, true, options);

  const homeMods: SetDeckMatchMods = { ...createDefaultMatchMods(), ...(homeInput.matchMods || {}) };
  const awayMods: SetDeckMatchMods = { ...createDefaultMatchMods(), ...(awayInput.matchMods || {}) };

  const avgInit = (list: ActiveSimPlayer[]) =>
    list.length ? list.reduce((s, p) => s + p.ovr, 0) / list.length : 80;
  const homeInitAvg = avgInit(homeOnField);
  const awayInitAvg = avgInit(awayOnField);
  const homeIsGiantKiller = awayInitAvg - homeInitAvg >= 1.0 && homeMods.giantKillerBonus > 0;
  const awayIsGiantKiller = homeInitAvg - awayInitAvg >= 1.0 && awayMods.giantKillerBonus > 0;

  const homeAllArchive = [...homeOnField];
  const awayAllArchive = [...awayOnField];

  let homeScore = continuation ? continuation.homeScore : 0;
  let awayScore = continuation ? continuation.awayScore : 0;
  let homeSubsUsed = 0;
  let awaySubsUsed = 0;

  const boxHome: TeamMatchBoxStats = {
    shots: 0,
    shotsOnTarget: 0,
    possession: 50,
    saves: 0,
    tackles: 0,
    skillTriggers: 0,
    skillCounters: 0,
  };
  const boxAway: TeamMatchBoxStats = {
    shots: 0,
    shotsOnTarget: 0,
    possession: 50,
    saves: 0,
    tackles: 0,
    skillTriggers: 0,
    skillCounters: 0,
  };

  let homePossTick = 0;
  let totalTicks = 0;

  const events: MatchEvent[] = continuation ? continuation.prefixEvents.map((e) => ({ ...e })) : [];
  let evCounter = events.length;

  const pushEvent = (ev: Omit<MatchEvent, 'id' | 'homeScore' | 'awayScore'>) => {
    events.push({
      ...ev,
      id: `ev_${++evCounter}`,
      homeScore,
      awayScore,
    });
  };

  const findArchivePlayer = (pool: ActiveSimPlayer[], name?: string): ActiveSimPlayer | undefined =>
    name ? pool.find((p) => p.template.name === name) : undefined;

  // Replay prefix events into stats & player tallies if continuing live tactic!
  if (continuation) {
    for (const ev of events) {
      const atkPool = ev.side === 'home' ? homeAllArchive : awayAllArchive;
      const defPool = ev.side === 'home' ? awayAllArchive : homeAllArchive;
      const atkBox = ev.side === 'home' ? boxHome : boxAway;
      const defBox = ev.side === 'home' ? boxAway : boxHome;

      if (ev.type === 'GOAL' || ev.type === 'SAVE' || ev.type === 'MISS') {
        totalTicks++;
        if (ev.side === 'home') homePossTick++;
        atkBox.shots++;
        const shooter = findArchivePlayer(atkPool, ev.actorName);
        if (shooter) shooter.shots++;

        if (ev.type !== 'MISS') {
          atkBox.shotsOnTarget++;
          if (shooter) shooter.shotsOnTarget++;
        }
        if (ev.type === 'GOAL') {
          if (shooter) {
            shooter.goals++;
            shooter.ratingDelta += 1.05;
          }
          const assister = findArchivePlayer(atkPool, ev.assistName);
          if (assister) {
            assister.assists++;
            assister.ratingDelta += 0.6;
          }
        } else if (ev.type === 'SAVE') {
          defBox.saves++;
          const keeper = findArchivePlayer(defPool, ev.defenderName);
          if (keeper) {
            keeper.saves++;
            keeper.ratingDelta += 0.35;
          }
        }
      } else if (ev.type === 'TACKLE') {
        totalTicks++;
        if (ev.side === 'home') homePossTick++;
        defBox.tackles++;
        const defender = findArchivePlayer(defPool, ev.defenderName);
        if (defender) {
          defender.tackles++;
          defender.ratingDelta += 0.2;
        }
      } else if (ev.type === 'SUB') {
        if (ev.side === 'home') homeSubsUsed++;
        else if (ev.side === 'away') awaySubsUsed++;
        if (ev.side !== 'neutral' && ev.actorName && ev.defenderName) {
          const tField = ev.side === 'home' ? homeOnField : awayOnField;
          const tBench = ev.side === 'home' ? homeBench : awayBench;
          const tArchive = ev.side === 'home' ? homeAllArchive : awayAllArchive;
          const tMods = ev.side === 'home' ? homeMods : awayMods;
          const subIn = tBench.find((b) => b.enteredMinute === 90 && b.template.name === ev.actorName);
          const subOut = tField.find((p) => p.template.name === ev.defenderName);
          if (subIn && subOut) {
            const idx = tField.indexOf(subOut);
            subOut.exitedMinute = ev.minute;
            subIn.enteredMinute = ev.minute;
            subIn.slotPos = subOut.slotPos;
            subIn.group = subOut.group;
            if (ev.text.includes('조커')) {
              subIn.ovr += 4 + Math.round(tMods.subJokerBonus);
              subIn.stamina = 100;
            }
            tField[idx] = subIn;
            tArchive.push(subIn);
          }
        }
      }

      if (ev.skillTrigger) {
        const stBox = ev.skillTrigger.side === 'home' ? boxHome : boxAway;
        const stPool = ev.skillTrigger.side === 'home' ? homeAllArchive : awayAllArchive;
        stBox.skillTriggers++;
        const sp = findArchivePlayer(stPool, ev.skillTrigger.playerName);
        if (sp) {
          sp.skillTriggers++;
          sp.ratingDelta += 0.15;
        }
      }
      if (ev.skillCounter?.won) {
        const scBox = ev.skillCounter.side === 'home' ? boxHome : boxAway;
        const scPool = ev.skillCounter.side === 'home' ? homeAllArchive : awayAllArchive;
        scBox.skillCounters++;
        const cp = findArchivePlayer(scPool, ev.skillCounter.playerName);
        if (cp) {
          cp.skillCounters++;
          cp.ratingDelta += 0.25;
        }
      }
    }

    // Drain approximate stamina up to startMinute
    const ticksElapsed = Math.floor(continuation.startMinute / 4);
    for (const p of homeOnField) p.stamina = Math.max(54, p.stamina - ticksElapsed * (p.traitSet.has('IRON_LUNGS') ? 1.1 : 1.7));
    for (const p of awayOnField) p.stamina = Math.max(54, p.stamina - ticksElapsed * (p.traitSet.has('IRON_LUNGS') ? 1.1 : 1.7));

    // Apply tactic activation event & immediate joker effect
    const buff = continuation.liveBuff;
    const myInput = buff.side === 'home' ? homeInput : awayInput;
    const defMeta = LIVE_TACTIC_CARDS.find((c) => c.id === buff.cardId) || LIVE_TACTIC_CARDS[0];

    pushEvent({
      minute: continuation.startMinute,
      side: buff.side,
      type: 'TACTIC',
      text: `📋 [감독 작전 카드] ${myInput.name} — [${defMeta.name}] 발동! (${defMeta.effectText})`,
      ballZone: { x: 50, y: 50 },
    });

    if (buff.cardId === 'SUPER_SUB_JOKER') {
      const targetField = buff.side === 'home' ? homeOnField : awayOnField;
      const targetBench = buff.side === 'home' ? homeBench : awayBench;
      const avail = targetBench.filter((b) => b.enteredMinute === 90 && b.group !== 'GK').sort((a, b) => b.ovr - a.ovr);
      const subOut = targetField.filter((p) => p.group !== 'GK').sort((a, b) => a.stamina - b.stamina || a.ovr - b.ovr)[0];
      if (avail[0] && subOut) {
        const subIn = avail[0];
        const idx = targetField.indexOf(subOut);
        subOut.exitedMinute = continuation.startMinute;
        subIn.enteredMinute = continuation.startMinute;
        subIn.slotPos = subOut.slotPos;
        subIn.group = subOut.group;
        const buffMods = buff.side === 'home' ? homeMods : awayMods;
        subIn.ovr += 4 + Math.round(buffMods.subJokerBonus);
        subIn.stamina = 100;
        targetField[idx] = subIn;
        if (buff.side === 'home') {
          homeAllArchive.push(subIn);
          homeSubsUsed++;
        } else {
          awayAllArchive.push(subIn);
          awaySubsUsed++;
        }
        pushEvent({
          minute: continuation.startMinute,
          side: buff.side,
          type: 'SUB',
          actorName: subIn.template.name,
          defenderName: subOut.template.name,
          text: `⚡ [조커 투입] ${subIn.template.name}(OVR +4 버프) 선수가 ${subOut.template.name} 대신 그라운드를 밟습니다!`,
          ballZone: { x: 50, y: buff.side === 'home' ? 25 : 75 },
        });
      } else {
        for (const p of targetField.filter((m) => m.group === 'ATK')) {
          p.ovr += 3;
        }
      }
    }
  } else {
    const koNotes: string[] = [];
    if (homeInput.buildTag) koNotes.push(`${homeInput.name}[${homeInput.buildTag}]`);
    if (awayInput.buildTag) koNotes.push(`${awayInput.name}[${awayInput.buildTag}]`);
    if (homeIsGiantKiller) koNotes.push(`⚡ ${homeInput.name} 자이언트 킬러 발동!`);
    if (awayIsGiantKiller) koNotes.push(`⚡ ${awayInput.name} 자이언트 킬러 발동!`);
    const koExtra = koNotes.length ? ` (${koNotes.join(' · ')})` : '';
    pushEvent({
      minute: 1,
      side: 'neutral',
      type: 'KICKOFF',
      text: `${homeInput.name}(${FORMATIONS[homeInput.formation]?.name || homeInput.formation} · ${TACTICS[homeInput.tactic].name})와 ${awayInput.name}(${FORMATIONS[awayInput.formation]?.name || awayInput.formation} · ${TACTICS[awayInput.tactic].name})의 경기가 킥오프됩니다!${koExtra}`,
      ballZone: { x: 50, y: 50 },
    });
  }

  // Generate remaining match minutes
  const minutes: number[] = [];
  let m = continuation ? Math.min(89, continuation.startMinute + 3) : 3;
  while (m <= 90) {
    minutes.push(m);
    m += 3 + Math.floor(Math.random() * 3);
  }

  let halfTimeDone = continuation ? continuation.prefixEvents.some((e) => e.type === 'HALFTIME') : false;

  const performAutoSub = (
    side: 'home' | 'away',
    onField: ActiveSimPlayer[],
    bench: ActiveSimPlayer[],
    minute: number,
    subRule: SubRule,
    leadDiff: number,
    mods: SetDeckMatchMods
  ): number => {
    if (subRule === 'NONE' || !bench.length) return 0;
    const availBench = bench.filter((b) => b.enteredMinute === 90 && b.group !== 'GK');
    if (!availBench.length) return 0;

    const candidates = onField.filter((p) => p.group !== 'GK' && p.stamina < 82);
    if (!candidates.length) return 0;

    let targetOut: ActiveSimPlayer | undefined;
    if (subRule === 'PROTECT_LEAD' && leadDiff > 0) {
      targetOut = candidates.slice().sort((a, b) => (a.group === 'ATK' ? -1 : 1) || a.stamina - b.stamina)[0];
    } else if (subRule === 'CHASE_GOAL' && leadDiff <= 0) {
      targetOut = candidates.slice().sort((a, b) => (a.group === 'DEF' ? -1 : 1) || a.stamina - b.stamina)[0];
    } else {
      targetOut = candidates.slice().sort((a, b) => a.stamina - b.stamina)[0];
    }
    if (!targetOut) return 0;

    const bestIn = availBench
      .slice()
      .sort((a, b) => {
        const groupMatchA = a.group === targetOut!.group ? 8 : 0;
        const groupMatchB = b.group === targetOut!.group ? 8 : 0;
        const jokerA = a.traitSet.has('SUPER_SUB') ? 7 : 0;
        const jokerB = b.traitSet.has('SUPER_SUB') ? 7 : 0;
        const biasA = subRule === 'CHASE_GOAL' && leadDiff <= 0 && a.group === 'ATK' ? 6 : 0;
        const biasB = subRule === 'CHASE_GOAL' && leadDiff <= 0 && b.group === 'ATK' ? 6 : 0;
        return b.ovr + groupMatchB + jokerB + biasB - (a.ovr + groupMatchA + jokerA + biasA);
      })[0];
    if (!bestIn) return 0;

    const idx = onField.indexOf(targetOut);
    if (idx < 0) return 0;
    targetOut.exitedMinute = minute;
    bestIn.enteredMinute = minute;
    bestIn.slotPos = targetOut.slotPos;
    bestIn.group = targetOut.group;
    if (bestIn.traitSet.has('SUPER_SUB')) {
      bestIn.ovr += 4;
    }
    if (mods.subJokerBonus > 0) {
      bestIn.ovr += Math.round(mods.subJokerBonus);
    }
    onField[idx] = bestIn;
    if (side === 'home') homeAllArchive.push(bestIn);
    else awayAllArchive.push(bestIn);

    pushEvent({
      minute,
      side,
      type: 'SUB',
      actorName: bestIn.template.name,
      defenderName: targetOut.template.name,
      text: `${side === 'home' ? homeInput.name : awayInput.name} 선수 교체: ${targetOut.template.name} OUT → ${bestIn.template.name}(OVR ${bestIn.ovr}${bestIn.traitSet.has('SUPER_SUB') ? ' · 조커' : ''}) IN!`,
      ballZone: { x: 50, y: side === 'home' ? 25 : 75 },
    });
    return 1;
  };

  for (const minute of minutes) {
    if (!halfTimeDone && minute > 45) {
      halfTimeDone = true;
      for (const p of homeOnField) p.stamina = Math.min(100, p.stamina + 9);
      for (const p of awayOnField) p.stamina = Math.min(100, p.stamina + 9);
      pushEvent({
        minute: 45,
        side: 'neutral',
        type: 'HALFTIME',
        text: `전반 종료! 현재 스코어 ${homeInput.name} ${homeScore} : ${awayScore} ${awayInput.name}.`,
        ballZone: { x: 50, y: 50 },
      });
    }

    const homeHasEngine = homeOnField.some((p) => p.skillId === 'ENGINE_B2B');
    const awayHasEngine = awayOnField.some((p) => p.skillId === 'ENGINE_B2B');
    const hStamMult = Math.max(0.55, homeMods.staminaDrainMult);
    const aStamMult = Math.max(0.55, awayMods.staminaDrainMult);
    for (const p of homeOnField) {
      let drain = p.group === 'GK' ? 0.4 : p.skillId === 'ENGINE_B2B' ? 1.2 : homeHasEngine ? 1.8 : 2.2;
      if (p.traitSet.has('IRON_LUNGS')) drain *= 0.65;
      const stamMod = Math.max(0.68, Math.min(1.28, 1 - (p.detailed.stamina - 82) * 0.011));
      const wrMod = p.profile.defWorkRate === 'HIGH' ? 1.06 : p.profile.defWorkRate === 'LOW' ? 0.93 : 1.0;
      drain *= hStamMult * stamMod * wrMod;
      p.stamina = Math.max(48, p.stamina - drain);
    }
    for (const p of awayOnField) {
      let drain = p.group === 'GK' ? 0.4 : p.skillId === 'ENGINE_B2B' ? 1.2 : awayHasEngine ? 1.8 : 2.2;
      if (p.traitSet.has('IRON_LUNGS')) drain *= 0.65;
      const stamMod = Math.max(0.68, Math.min(1.28, 1 - (p.detailed.stamina - 82) * 0.011));
      const wrMod = p.profile.defWorkRate === 'HIGH' ? 1.06 : p.profile.defWorkRate === 'LOW' ? 0.93 : 1.0;
      drain *= aStamMult * stamMod * wrMod;
      p.stamina = Math.max(48, p.stamina - drain);
    }

    if (minute >= 62 && minute <= 80) {
      if (homeSubsUsed < 3 && Math.random() < 0.48) {
        homeSubsUsed += performAutoSub('home', homeOnField, homeBench, minute, homeInput.subRule || 'AUTO_STAMINA', homeScore - awayScore, homeMods);
      }
      if (awaySubsUsed < 3 && Math.random() < 0.48) {
        awaySubsUsed += performAutoSub('away', awayOnField, awayBench, minute, awayInput.subRule || 'AUTO_STAMINA', awayScore - homeScore, awayMods);
      }
    }

    const liveBuffs: ActiveTacticBuff[] = continuation
      ? continuation.liveBuffs && continuation.liveBuffs.length > 0
        ? continuation.liveBuffs
        : [continuation.liveBuff]
      : [];
    const hm = teamPowerMetric(homeOnField, homeInput.tactic, awayInput.tactic, 'home', minute, homeMods, homeIsGiantKiller, liveBuffs);
    const aw = teamPowerMetric(awayOnField, awayInput.tactic, homeInput.tactic, 'away', minute, awayMods, awayIsGiantKiller, liveBuffs);

    const midDiff = hm.mid - aw.mid;
    const homePossProb = Math.max(0.28, Math.min(0.72, 0.51 + midDiff * 0.015));
    totalTicks++;
    if (Math.random() < homePossProb) homePossTick++;

    const atkShare = Math.max(
      0.25,
      Math.min(0.75, 0.5 + (hm.mid + hm.atk - (aw.mid + aw.atk)) * 0.012 + (hm.tempo - aw.tempo) * 0.16)
    );
    const side: 'home' | 'away' = Math.random() < atkShare ? 'home' : 'away';
    const defSide: 'home' | 'away' = side === 'home' ? 'away' : 'home';
    const atkPool = side === 'home' ? homeOnField : awayOnField;
    const defPool = side === 'home' ? awayOnField : homeOnField;
    const atkOutfield = atkPool.filter((p) => p.group !== 'GK');
    const atkCandidatesPool = atkOutfield.length ? atkOutfield : atkPool;
    const defOutfield = defPool.filter((p) => p.group !== 'GK');
    const defCandidatesPool = defOutfield.length ? defOutfield : defPool;
    if (!atkCandidatesPool.length || !defCandidatesPool.length) continue;

    const atkBox = side === 'home' ? boxHome : boxAway;
    const defBox = side === 'home' ? boxAway : boxHome;
    const atkMetric = side === 'home' ? hm : aw;
    const defMetric = side === 'home' ? aw : hm;
    const atkLead = side === 'home' ? homeScore - awayScore : awayScore - homeScore;

    const atkInput = side === 'home' ? homeInput : awayInput;
    const hasSetPieceMaster = atkPool.some((p) => p.traitSet.has('SET_PIECE_MASTER'));
    const directFkProb = hasSetPieceMaster ? 0.065 : 0.038;
    const crossHeaderProb = atkInput.tactic === 'WING_PLAY' ? 0.135 : 0.08;
    const phaseRoll = Math.random();
    const isDirectFk = phaseRoll < directFkProb;
    const isCrossPlay = !isDirectFk && phaseRoll < directFkProb + crossHeaderProb;

    let creator = pickWeighted(
      atkCandidatesPool,
      (p) =>
        (p.group === 'MID' ? 3.2 : p.group === 'ATK' ? 1.6 : 0.7) *
        ((p.detailed.vision * 0.45 + p.detailed.shortPass * 0.4 + p.detailed.crossing * 0.15) / 80) *
        (p.traitSet.has('SET_PIECE_MASTER') ? 1.28 : 1)
    );
    let shooter = pickWeighted(
      atkCandidatesPool,
      (p) =>
        (p.group === 'ATK' ? 4.2 : p.group === 'MID' ? 1.6 : 0.3) *
        ((p.detailed.finishing * 0.52 + p.detailed.positioning * 0.4 + p.detailed.volleys * 0.08) / 80) *
        (p.profile.atkWorkRate === 'HIGH' ? 1.08 : p.profile.atkWorkRate === 'LOW' ? 0.9 : 1) *
        (p.isSub && p.traitSet.has('SUPER_SUB') ? 1.35 : 1)
    );

    if (isDirectFk) {
      const fkTaker =
        atkCandidatesPool
          .slice()
          .sort(
            (a, b) =>
              b.detailed.freeKick * 0.65 + b.detailed.curve * 0.35 -
              (a.detailed.freeKick * 0.65 + a.detailed.curve * 0.35)
          )[0] || shooter;
      shooter = fkTaker;
      creator = fkTaker;
    } else if (isCrossPlay) {
      const crosser =
        atkCandidatesPool
          .slice()
          .sort(
            (a, b) =>
              b.detailed.crossing * 0.65 + b.detailed.curve * 0.35 -
              (a.detailed.crossing * 0.65 + a.detailed.curve * 0.35)
          )[0] || creator;
      const targetCandidates = atkCandidatesPool.filter((p) => p !== crosser);
      const aerialTarget =
        (targetCandidates.length ? targetCandidates : atkCandidatesPool).slice().sort(
          (a, b) =>
            b.detailed.heading * 0.42 + b.detailed.volleys * 0.3 + b.detailed.positioning * 0.28 -
            (a.detailed.heading * 0.42 + a.detailed.volleys * 0.3 + a.detailed.positioning * 0.28)
        )[0] || shooter;
      creator = crosser;
      shooter = aerialTarget;
    }

    const defender = pickWeighted(
      defCandidatesPool,
      (p) =>
        (p.group === 'DEF' ? 3.6 : p.group === 'MID' ? 1.7 : 0.25) *
        (p.group !== 'DEF'
          ? p.profile.defWorkRate === 'HIGH'
            ? 1.22
            : p.profile.defWorkRate === 'LOW'
            ? 0.78
            : 1
          : 1) *
        ((p.detailed.tackling * 0.45 + p.detailed.interceptions * 0.35 + p.detailed.slidingTackle * 0.2) / 80)
    );
    const keeper = defPool.find((p) => p.group === 'GK') || defPool[0];

    const atkMods = side === 'home' ? homeMods : awayMods;
    const defMods = defSide === 'home' ? homeMods : awayMods;
    const atkOverdrive = liveBuffs.some((b) => b.cardId === 'SKILL_OVERDRIVE' && b.side === side) ? 0.25 : 0;
    const defOverdrive = liveBuffs.some((b) => b.cardId === 'SKILL_OVERDRIVE' && b.side === defSide) ? 0.18 : 0;

    let activeAtkSkill: { player: ActiveSimPlayer; skillId: SkillId; level: number } | undefined;
    const atkCandidates = [shooter, creator];
    for (const cand of atkCandidates) {
      const surge = cand.traitSet.has('SKILL_SURGE') ? 0.07 : 0;
      const chance =
        0.24 +
        cand.skillLv * 0.08 +
        (cand.enh >= 5 ? 0.05 : 0) +
        surge +
        atkOverdrive +
        atkMods.skillTriggerBonusPct;
      if (Math.random() < chance && SKILLS[cand.skillId].zone !== 'DEF' && SKILLS[cand.skillId].zone !== 'GK') {
        activeAtkSkill = { player: cand, skillId: cand.skillId, level: cand.skillLv };
        cand.skillTriggers++;
        cand.ratingDelta += 0.15;
        atkBox.skillTriggers++;
        break;
      }
    }

    let counterOutcome:
      | {
          player: ActiveSimPlayer;
          skillId: SkillId;
          level: number;
          won: boolean;
        }
      | undefined;

    if (activeAtkSkill) {
      const defMatch = [defender, keeper].find((d) => doesSkillCounter(d.skillId, activeAtkSkill!.skillId));
      if (defMatch) {
        const proofMod = activeAtkSkill.player.traitSet.has('COUNTER_PROOF') ? 0.14 : 0;
        const counterChance =
          0.42 +
          (defMatch.skillLv - activeAtkSkill.level) * 0.1 +
          (defMatch.detailed.interceptions - shooter.detailed.composure) * 0.008 +
          defOverdrive +
          defMods.skillCounterBonusPct -
          proofMod -
          atkMods.counterResistPct;
        const counterTriggered = Math.random() < 0.76 + (defMatch.traitSet.has('SKILL_SURGE') ? 0.08 : 0);
        if (counterTriggered) {
          const won = Math.random() < Math.max(0.18, Math.min(0.86, counterChance));
          counterOutcome = {
            player: defMatch,
            skillId: defMatch.skillId,
            level: defMatch.skillLv,
            won,
          };
          if (won) {
            defMatch.skillCounters++;
            defMatch.ratingDelta += 0.25;
            defBox.skillCounters++;
          }
        }
      }
    } else if (
      SKILLS[defender.skillId]?.zone === 'DEF' &&
      Math.random() < 0.20 + defender.skillLv * 0.06 + (defender.traitSet.has('SKILL_SURGE') ? 0.06 : 0) + defOverdrive
    ) {
      defender.skillTriggers++;
      defBox.skillTriggers++;
      counterOutcome = {
        player: defender,
        skillId: defender.skillId,
        level: defender.skillLv,
        won: Math.random() < Math.max(0.25, Math.min(0.85, 0.62 + defMods.skillCounterBonusPct * 0.5 - atkMods.counterResistPct * 0.5)),
      };
      if (counterOutcome.won) {
        defender.skillCounters++;
        defBox.skillCounters++;
      }
    }

    const nimbleEdge =
      shooter.profile.bodyType === 'LEAN' &&
      shooter.profile.heightCm <= 176 &&
      shooter.detailed.agility + shooter.detailed.balance >= 176 &&
      defender.profile.bodyType === 'STOCKY'
        ? 2.2
        : 0;
    const tankEdge =
      shooter.profile.bodyType === 'STOCKY' &&
      shooter.detailed.strength >= 88 &&
      defender.profile.bodyType === 'LEAN'
        ? 2.2
        : 0;
    const dribEdge =
      shooter.detailed.dribbling * 0.36 +
      shooter.detailed.sprintSpeed * 0.26 +
      shooter.detailed.agility * 0.2 +
      shooter.detailed.balance * 0.18 +
      shooter.profile.skillMoves * 1.4 +
      nimbleEdge +
      tankEdge -
      (defender.detailed.tackling * 0.35 +
        defender.detailed.slidingTackle * 0.2 +
        defender.detailed.sprintSpeed * 0.25 +
        defender.detailed.strength * 0.12 +
        defender.detailed.aggression * 0.08);
    let atkEdge = (atkMetric.atk - defMetric.def) * 0.013 + dribEdge * 0.0045;
    if (isCrossPlay) {
      atkEdge += (creator.detailed.crossing - defender.detailed.marking) * 0.0025;
    }
    if (activeAtkSkill) atkEdge += 0.08 + activeAtkSkill.level * 0.035;
    if (counterOutcome?.won) atkEdge -= 0.18 + counterOutcome.level * 0.03;
    else if (counterOutcome && !counterOutcome.won) atkEdge += 0.06;
    if (creator.traitSet.has('SET_PIECE_MASTER')) atkEdge += 0.04;

    const tackleProb = isDirectFk
      ? 0
      : Math.max(0.14, Math.min(0.55, 0.30 - atkEdge * 0.55 + (counterOutcome?.won && counterOutcome.player !== keeper ? 0.25 : 0)));
    const ballX = side === 'home' ? 76 + Math.random() * 18 : 6 + Math.random() * 18;
    const ballY = 25 + Math.random() * 50;

    if (Math.random() < tackleProb) {
      defender.tackles++;
      defender.ratingDelta += 0.2;
      defBox.tackles++;
      pushEvent({
        minute,
        side,
        type: 'TACKLE',
        actorName: shooter.template.name,
        defenderName: defender.template.name,
        skillTrigger: activeAtkSkill
          ? { side, playerName: activeAtkSkill.player.template.name, skillId: activeAtkSkill.skillId, level: activeAtkSkill.level }
          : undefined,
        skillCounter:
          counterOutcome && counterOutcome.player !== keeper
            ? {
                side: defSide,
                playerName: counterOutcome.player.template.name,
                skillId: counterOutcome.skillId,
                level: counterOutcome.level,
                won: counterOutcome.won,
              }
            : undefined,
        text:
          counterOutcome?.won && counterOutcome.player !== keeper
            ? `${defender.template.name}의 [${SKILLS[counterOutcome.skillId].name}] 카운터 발동! ${shooter.template.name}의 공격을 완벽하게 차단합니다.`
            : creator.template.playerId === shooter.template.playerId
            ? `${shooter.template.name}의 단독 돌파를 ${krSubject(defender.template.name)} 정확한 태클로 끊어냅니다.`
            : `${creator.template.name} → ${krTo(shooter.template.name)} 이어지던 패스를 ${krSubject(defender.template.name)} 끊어냅니다.`,
        ballZone: { x: ballX, y: ballY },
      });
      continue;
    }

    shooter.shots++;
    atkBox.shots++;
    const isMidRange = shooter.group === 'MID' || activeAtkSkill?.skillId === 'FINESSE_CURVE';
    const shotQuality = isDirectFk
      ? shooter.detailed.freeKick * 0.45 +
        shooter.detailed.curve * 0.3 +
        shooter.detailed.shotPower * 0.25
      : isCrossPlay
      ? shooter.detailed.heading * 0.35 +
        shooter.detailed.volleys * 0.35 +
        shooter.detailed.finishing * 0.3
      : isMidRange
      ? shooter.detailed.finishing * 0.35 +
        shooter.detailed.longShots * 0.28 +
        shooter.detailed.curve * 0.17 +
        shooter.detailed.shotPower * 0.2
      : shooter.detailed.finishing * 0.52 +
        shooter.detailed.shotPower * 0.24 +
        shooter.detailed.volleys * 0.08 +
        shooter.detailed.composure * 0.16;
    const onTargetProb = Math.max(
      0.32,
      Math.min(
        0.88,
        0.54 +
          (shotQuality - 82) * 0.006 +
          (activeAtkSkill ? 0.1 : 0) +
          (shooter.profile.weakFoot >= 5 ? 0.03 : 0)
      )
    );

    if (Math.random() > onTargetProb) {
      pushEvent({
        minute,
        side,
        type: 'MISS',
        actorName: shooter.template.name,
        assistName: creator !== shooter ? creator.template.name : undefined,
        skillTrigger: activeAtkSkill
          ? { side, playerName: activeAtkSkill.player.template.name, skillId: activeAtkSkill.skillId, level: activeAtkSkill.level }
          : undefined,
        text: isDirectFk
          ? `🎯 ${shooter.template.name}의 직접 프리킥이 골대 위를 아슬아슬하게 스칩니다!`
          : isCrossPlay
          ? `🎯 ${creator.template.name}의 크로스를 받은 ${shooter.template.name}의 발리/헤더가 빗나갑니다!`
          : `${shooter.template.name}의 회심의 슈팅이 골문을 살짝 벗어납니다!`,
        ballZone: { x: side === 'home' ? 96 : 4, y: ballY },
      });
      continue;
    }

    shooter.shotsOnTarget++;
    atkBox.shotsOnTarget++;

    const keeperSave =
      keeper.detailed.gkReflexes * 0.35 +
      keeper.detailed.gkDiving * 0.28 +
      keeper.detailed.gkPositioning * 0.22 +
      keeper.detailed.gkHandling * 0.15;
    const finishScore = isDirectFk
      ? shooter.detailed.freeKick * 0.5 +
        shooter.detailed.curve * 0.3 +
        shooter.detailed.shotPower * 0.2
      : isCrossPlay
      ? shooter.detailed.heading * 0.32 +
        shooter.detailed.volleys * 0.36 +
        shooter.detailed.finishing * 0.32
      : isMidRange
      ? shooter.detailed.finishing * 0.36 +
        shooter.detailed.longShots * 0.27 +
        shooter.detailed.curve * 0.17 +
        shooter.detailed.composure * 0.2
      : shooter.detailed.finishing * 0.48 +
        shooter.detailed.shotPower * 0.26 +
        shooter.detailed.volleys * 0.08 +
        shooter.detailed.composure * 0.18;
    let goalProb = 0.29 + (finishScore - keeperSave) * 0.0068 + (atkMetric.atk - defMetric.gk) * 0.0075;
    if (shooter.profile.weakFoot >= 5) {
      goalProb += 0.035;
    } else if (shooter.profile.weakFoot <= 2) {
      if (activeAtkSkill?.skillId === 'FINESSE_CURVE') goalProb += 0.025;
      if (Math.random() < 0.34) goalProb -= 0.045;
    }
    if (activeAtkSkill?.skillId === 'TARGET_HEADER' || isCrossPlay) {
      const airAtk =
        shooter.detailed.heading * 0.55 +
        shooter.detailed.jumping * 0.25 +
        shooter.detailed.strength * 0.2;
      const airDef =
        defender.detailed.heading * 0.45 +
        defender.detailed.jumping * 0.3 +
        defender.detailed.strength * 0.25;
      const heightAdv = (shooter.profile.heightCm - defender.profile.heightCm) * 0.35;
      goalProb += Math.max(-0.04, Math.min(0.06, (airAtk - airDef + heightAdv) * 0.004));
    }
    if (minute >= 70) {
      goalProb += Math.max(-0.02, Math.min(0.035, (shooter.detailed.composure - 84) * 0.003));
    }
    if (activeAtkSkill) goalProb += 0.11 + activeAtkSkill.level * 0.03;
    if (counterOutcome?.won) goalProb -= 0.18 + counterOutcome.level * 0.035;
    if (minute >= 70 && Math.abs(homeScore - awayScore) <= 1 && shooter.traitSet.has('CLUTCH_FINISHER')) {
      goalProb += 0.1;
    }
    if (atkLead < 0 && defPool.some((d) => (d.group === 'GK' || d.group === 'DEF') && d.traitSet.has('CLEAN_SHEET_HUNTER'))) {
      goalProb -= 0.06;
    }
    goalProb = Math.max(0.08, Math.min(0.68, goalProb));

    if (Math.random() < goalProb) {
      if (side === 'home') homeScore++;
      else awayScore++;

      shooter.goals++;
      shooter.ratingDelta += 1.05;
      let assister: ActiveSimPlayer | undefined;
      const assistProb = creator !== shooter ? (creator.traitSet.has('SET_PIECE_MASTER') ? 0.88 : 0.78) : 0;
      if (creator !== shooter && Math.random() < assistProb) {
        assister = creator;
        creator.assists++;
        creator.ratingDelta += 0.6;
      }

      const skillTag = activeAtkSkill ? `[${SKILLS[activeAtkSkill.skillId].name}] 발동! ` : '';
      const assistTxt = assister ? `${assister.template.name}의 패스를 받아 ` : '';
      const styleFeel =
        isDirectFk || isCrossPlay
          ? ''
          : activeAtkSkill?.skillId === 'FINESSE_CURVE'
          ? '환상 감아차기! '
          : shooter.detailed.dribbling + shooter.detailed.agility >= 190 && shooter.profile.skillMoves >= 4
          ? '유려한 탈압박 드리블 후 '
          : shooter.detailed.sprintSpeed >= 95 && activeAtkSkill?.skillId === 'LINE_BREAKER'
          ? '폭발적 치달 돌파 후 '
          : shooter.detailed.shotPower >= 95
          ? '강렬한 대포알 강슛! '
          : shooter.profile.weakFoot >= 5
          ? '완벽한 양발 마무리! '
          : '';
      const playTag = isDirectFk
        ? '🎯 프리킥 직접 골! '
        : isCrossPlay
        ? `${creator.template.name}의 택배 크로스 → `
        : `${assistTxt}${styleFeel}`;
      pushEvent({
        minute,
        side,
        type: 'GOAL',
        actorName: shooter.template.name,
        assistName: assister?.template.name,
        skillTrigger: activeAtkSkill
          ? { side, playerName: activeAtkSkill.player.template.name, skillId: activeAtkSkill.skillId, level: activeAtkSkill.level }
          : undefined,
        skillCounter: counterOutcome
          ? {
              side: defSide,
              playerName: counterOutcome.player.template.name,
              skillId: counterOutcome.skillId,
              level: counterOutcome.level,
              won: counterOutcome.won,
            }
          : undefined,
        text: `⚽ GOAL! ${skillTag}${playTag}${shooter.template.name} 선수가 골망을 흔듭니다! (${homeScore} : ${awayScore})`,
        ballZone: { x: side === 'home' ? 98 : 2, y: 50 },
      });
    } else {
      keeper.saves++;
      keeper.ratingDelta += 0.35;
      defBox.saves++;
      pushEvent({
        minute,
        side,
        type: 'SAVE',
        actorName: shooter.template.name,
        defenderName: keeper.template.name,
        skillTrigger: activeAtkSkill
          ? { side, playerName: activeAtkSkill.player.template.name, skillId: activeAtkSkill.skillId, level: activeAtkSkill.level }
          : undefined,
        skillCounter: counterOutcome
          ? {
              side: defSide,
              playerName: counterOutcome.player.template.name,
              skillId: counterOutcome.skillId,
              level: counterOutcome.level,
              won: counterOutcome.won,
            }
          : undefined,
        text:
          counterOutcome?.won && counterOutcome.player === keeper
            ? `🧤 ${keeper.template.name}의 [${SKILLS[counterOutcome.skillId].name}] 카운터 슈퍼세이브! ${shooter.template.name}의 결정적 슈팅을 막아냅니다!`
            : `🧤 ${shooter.template.name}의 유효슈팅을 ${keeper.template.name} 골키퍼가 손끝으로 쳐냅니다!`,
        ballZone: { x: side === 'home' ? 94 : 6, y: 50 },
      });
    }
  }

  let pkScore: [number, number] | undefined;
  if (options.knockout && homeScore === awayScore) {
    let pH = 4;
    let pA = 4;
    const hPkEdge = homeOnField.filter((p) => p.traitSet.has('PENALTY_WALL')).length * 0.05;
    const aPkEdge = awayOnField.filter((p) => p.traitSet.has('PENALTY_WALL')).length * 0.05;
    const avgTop5Pk = (list: ActiveSimPlayer[]) => {
      const top5 = list
        .filter((p) => p.group !== 'GK')
        .map((p) => p.detailed.penalties * 0.65 + p.detailed.composure * 0.35)
        .sort((a, b) => b - a)
        .slice(0, 5);
      return top5.length ? top5.reduce((s, x) => s + x, 0) / top5.length : 80;
    };
    const gkSaveAvg = (list: ActiveSimPlayer[]) => {
      const gk = list.find((p) => p.group === 'GK') || list[0];
      return gk
        ? gk.detailed.gkReflexes * 0.45 + gk.detailed.gkDiving * 0.35 + gk.detailed.gkPositioning * 0.2
        : 80;
    };
    const hPkDiff = avgTop5Pk(homeOnField) - gkSaveAvg(awayOnField);
    const aPkDiff = avgTop5Pk(awayOnField) - gkSaveAvg(homeOnField);
    const diff = hPkDiff - aPkDiff;
    const hWin = Math.random() < Math.max(0.28, Math.min(0.75, 0.5 + diff * 0.015 + hPkEdge - aPkEdge));
    if (hWin) pH += 1;
    else pA += 1;
    pkScore = [pH, pA];
    pushEvent({
      minute: 120,
      side: hWin ? 'home' : 'away',
      type: 'PK',
      text: `90분 무승부 후 승부차기 혈투! ${krSubject(hWin ? homeInput.name : awayInput.name)} ${pH}:${pA}로 승리합니다!`,
      ballZone: { x: 50, y: 50 },
    });
  }

  pushEvent({
    minute: pkScore ? 120 : 90,
    side: 'neutral',
    type: 'FULLTIME',
    text: `경기 종료 휘슬! 최종 스코어 ${homeInput.name} ${homeScore} : ${awayScore} ${awayInput.name}${pkScore ? ` (승부차기 ${pkScore[0]}:${pkScore[1]})` : ''}`,
    ballZone: { x: 50, y: 50 },
  });

  const homePoss = totalTicks ? Math.round((homePossTick / totalTicks) * 100) : 50;
  boxHome.possession = homePoss;
  boxAway.possession = 100 - homePoss;

  const finalizePlayers = (list: ActiveSimPlayer[], side: 'home' | 'away'): PlayerMatchStat[] => {
    const won =
      side === 'home'
        ? homeScore > awayScore || (pkScore ? pkScore[0] > pkScore[1] : false)
        : awayScore > homeScore || (pkScore ? pkScore[1] > pkScore[0] : false);
    const lost =
      side === 'home'
        ? homeScore < awayScore || (pkScore ? pkScore[0] < pkScore[1] : false)
        : awayScore < homeScore || (pkScore ? pkScore[1] < pkScore[0] : false);
    const conceded = side === 'home' ? awayScore : homeScore;

    return list.map((p) => {
      const cleanBonus = p.group === 'GK' || p.group === 'DEF' ? (conceded === 0 ? 0.55 : conceded === 1 ? 0.15 : -0.25) : 0;
      const resultBonus = won ? 0.45 : lost ? -0.3 : 0.1;
      const raw = 6.2 + p.ratingDelta + cleanBonus + resultBonus;
      const rating = Math.round(Math.max(5.0, Math.min(9.9, raw)) * 10) / 10;
      return {
        uid: p.uid,
        templateId: p.template.id,
        playerId: p.template.playerId,
        name: p.template.name,
        pos: p.slotPos,
        goals: p.goals,
        assists: p.assists,
        shots: p.shots,
        shotsOnTarget: p.shotsOnTarget,
        saves: p.saves,
        tackles: p.tackles,
        skillTriggers: p.skillTriggers,
        skillCounters: p.skillCounters,
        rating,
        playedMinutes: Math.max(10, p.exitedMinute - p.enteredMinute),
        isSub: p.isSub,
      };
    });
  };

  const homePlayers = finalizePlayers(homeAllArchive, 'home');
  const awayPlayers = finalizePlayers(awayAllArchive, 'away');

  let bestMom = {
    name: homePlayers[0]?.name || '선수',
    clubSide: 'home' as 'home' | 'away',
    rating: 6.5,
    templateId: homePlayers[0]?.templateId || '',
  };
  for (const p of homePlayers) {
    if (p.rating > bestMom.rating) {
      bestMom = { name: p.name, clubSide: 'home', rating: p.rating, templateId: p.templateId };
    }
  }
  for (const p of awayPlayers) {
    if (p.rating > bestMom.rating) {
      bestMom = { name: p.name, clubSide: 'away', rating: p.rating, templateId: p.templateId };
    }
  }

  return {
    id: continuation?.matchId || `m_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    mode: options.mode,
    round: options.round,
    homeName: homeInput.name,
    awayName: awayInput.name,
    homeClubId: homeInput.clubId,
    awayClubId: awayInput.clubId,
    homeScore,
    awayScore,
    homeStats: boxHome,
    awayStats: boxAway,
    events,
    homePlayers,
    awayPlayers,
    mom: bestMom,
    pkScore,
    isPlayerHome: options.isPlayerHome ?? true,
    rewardBp: options.rewardBp ?? 0,
    rewardGems: options.rewardGems ?? 0,
    playedAt: Date.now(),
  };
}

export function simulateMatch(
  homeInput: SimTeamInput,
  awayInput: SimTeamInput,
  options: SimulateMatchOptions
): MatchResult {
  return runMatchCore(homeInput, awayInput, options);
}

export function applyLiveTacticCard(
  baseMatch: MatchResult,
  cursorCount: number,
  cardId: LiveTacticCardId,
  homeInput: SimTeamInput,
  awayInput: SimTeamInput,
  options: SimulateMatchOptions,
  priorCardIds: LiveTacticCardId[] = []
): MatchResult {
  const safeEnd = Math.min(cursorCount, Math.max(1, baseMatch.events.length - 1));
  const prefixRaw = baseMatch.events.slice(0, Math.max(1, safeEnd));
  const prefixEvents = prefixRaw.filter((e) => e.type !== 'FULLTIME' && e.type !== 'PK');
  const last = prefixEvents[prefixEvents.length - 1] || baseMatch.events[0];
  const playerSide: 'home' | 'away' = (options.isPlayerHome ?? baseMatch.isPlayerHome) ? 'home' : 'away';
  const mergedCardIds: LiveTacticCardId[] = [...new Set<LiveTacticCardId>([...priorCardIds, cardId])];

  return runMatchCore(homeInput, awayInput, options, {
    matchId: baseMatch.id,
    prefixEvents,
    startMinute: Math.min(86, Math.max(10, last?.minute || 45)),
    homeScore: last?.homeScore ?? 0,
    awayScore: last?.awayScore ?? 0,
    liveBuff: { side: playerSide, cardId },
    liveBuffs: mergedCardIds.map((id) => ({ side: playerSide, cardId: id })),
  });
}
