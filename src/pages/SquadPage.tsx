import React, { useMemo, useState } from 'react';
import { Award, Check, Crown, Layers, Shield, Sparkles, Swords, Users, Wand2 } from 'lucide-react';
import { CARD_BY_ID } from '../data/catalog';
import { CARD_CLASS_META, CLUBS, FORMATIONS, LEAGUES, LEGEND_DUOS, TACTICS } from '../data/leaguesMeta';
import { MANAGERS, MANAGER_ORDER, MAX_MANAGER_LV, getManagerEffectiveMods, getManagerUpgradeCost } from '../data/managers';
import { SKILLS, doesSkillCounter } from '../data/skills';
import { getEffectiveOvr, getEffectiveSkillId, getEffectiveStats, getPositionPenalty } from '../engine/cards';
import { getHallOfFameBonuses } from '../engine/hallOfFame';
import { getMainStatLabels } from '../engine/statDetails';
import { findPlayerNextMatch } from '../engine/league';
import { AutoBuildMode, DECADE_DEFS, combineMatchMods, evaluateSetDecks, formatMatchModsTags, resolveStarters } from '../engine/setDecks';
import { evaluateSquadStatProfile } from '../engine/statDetails';
import { MAX_SQUAD_PRESETS, useGame } from '../store/gameStore';
import { FormationId, ManagerId, SubRule, TacticId } from '../types/game';
import { PlayerCard } from '../components/PlayerCard';
import { SkillBadge } from '../components/SkillBadge';

export const SquadPage: React.FC = () => {
  const {
    state,
    codexReport,
    setFormation,
    setTactic,
    setSubRule,
    assignStarter,
    toggleBenchCard,
    runAutoBuild,
    savePreset,
    loadPreset,
    deletePreset,
    inspectCard,
    hireManagerAction,
    selectManagerAction,
    upgradeManagerAction,
  } = useGame();

  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [highlightedDeckId, setHighlightedDeckId] = useState<string | null>(null);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [dropTargetSlotId, setDropTargetSlotId] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [sideTab, setSideTab] = useState<'deck' | 'managers' | 'tactics'>('deck');
  const [activeAutoMode, setActiveAutoMode] = useState<AutoBuildMode>('CLUB_YEAR');

  const handleAutoBuild = (mode: AutoBuildMode) => {
    setActiveAutoMode(mode);
    runAutoBuild(mode);
  };

  const cards = state?.cards || [];
  const starters = state?.starters || {};
  const bench = state?.bench || [];
  const formation = state?.formation || '4-3-3';
  const form = FORMATIONS[formation] || FORMATIONS['4-3-3'];
  const codexOvrBonus =
    (codexReport?.buffs.globalOvrBonus || 0) + getHallOfFameBonuses(state?.hallOfFame).globalOvrBonus;

  const resolved = useMemo(
    () => resolveStarters(starters, cards, formation),
    [starters, cards, formation]
  );
  const deck = useMemo(() => evaluateSetDecks(resolved), [resolved]);
  const activeManagerId: ManagerId =
    state?.activeManagerId && MANAGERS[state.activeManagerId] ? state.activeManagerId : 'DEFAULT_COACH';
  const activeManagerDef = MANAGERS[activeManagerId];
  const activeManagerLv = state?.managerLevels?.[activeManagerId] || 1;
  const managerUpgradeCost = getManagerUpgradeCost(activeManagerLv);
  const ownedManagersSet = useMemo(
    () => new Set(state?.ownedManagers || ['DEFAULT_COACH']),
    [state?.ownedManagers]
  );
  const managerMods = useMemo(
    () => (state ? getManagerEffectiveMods(activeManagerId, activeManagerLv, state.tactic) : {}),
    [activeManagerId, activeManagerLv, state?.tactic]
  );
  const passiveTags = useMemo(
    () => formatMatchModsTags(combineMatchMods(deck.matchMods, managerMods)),
    [deck.matchMods, managerMods]
  );
  const squadProfile = useMemo(
    () =>
      evaluateSquadStatProfile(
        resolved,
        state?.tactic || 'POSSESSION',
        deck.totalAllBonus + codexOvrBonus
      ),
    [resolved, state?.tactic, deck.totalAllBonus, codexOvrBonus]
  );

  const highlightedUids = useMemo(() => {
    if (!highlightedDeckId) return null;
    const found = deck.effects.find((e) => e.id === highlightedDeckId);
    return found ? new Set(found.memberUids) : null;
  }, [highlightedDeckId, deck.effects]);

  const avgOvr = useMemo(() => {
    if (!resolved.length) return 75;
    const total = resolved.reduce(
      (s, m) => s + getEffectiveOvr(m.card, m.slotPos, deck.totalAllBonus + codexOvrBonus),
      0
    );
    return Math.round((total / resolved.length) * 10) / 10;
  }, [resolved, deck.totalAllBonus, codexOvrBonus]);

  const presetSummaries = useMemo(() => {
    return Array.from({ length: MAX_SQUAD_PRESETS }, (_, idx) => {
      const p = state?.presets[idx] ?? null;
      if (!p) return null;
      const pResolved = resolveStarters(p.starters, cards, p.formation);
      const pDeck = evaluateSetDecks(pResolved);
      const pAvg = pResolved.length
        ? Math.round(
            (pResolved.reduce(
              (sum, m) => sum + getEffectiveOvr(m.card, m.slotPos, pDeck.totalAllBonus + codexOvrBonus),
              0
            ) /
              pResolved.length) *
              10
          ) / 10
        : 0;
      const topEffect =
        pDeck.activeEffects.find((e) => e.role === 'PRIMARY') ||
        pDeck.activeEffects.slice().sort((a, b) => b.allBonus - a.allBonus)[0];
      return {
        starterCount: pResolved.length,
        avgOvr: pAvg,
        topDeckName: topEffect ? topEffect.name : null,
        totalBonus: pDeck.totalAllBonus,
      };
    });
  }, [state?.presets, cards, codexOvrBonus]);

  const chemistryLinks = useMemo(() => {
    type ChemTier = 'legend' | 'clubYear' | 'soft';
    interface ChemEdge {
      key: string;
      aId: string;
      bId: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      tier: ChemTier;
      dist: number;
    }

    const cardByUid = new Map(cards.map((c) => [c.uid, c]));
    const nodes = form.slots
      .map((slot) => {
        const uid = starters[slot.slotId];
        const card = uid ? cardByUid.get(uid) : undefined;
        const tpl = card ? CARD_BY_ID[card.templateId] : undefined;
        if (!tpl) return null;
        const visualY = Math.min(86.5, Math.max(13, slot.y));
        return {
          slotId: slot.slotId,
          x: slot.x,
          y: visualY * 1.32,
          tpl,
        };
      })
      .filter((n): n is NonNullable<typeof n> => Boolean(n));

    const nodeByPid = new Map(nodes.map((n) => [n.tpl.playerId, n]));
    const legendEdges = new Map<string, ChemEdge>();

    for (const duo of LEGEND_DUOS) {
      if (!duo.playerIds.every((pid) => nodeByPid.has(pid))) continue;
      for (let i = 0; i < duo.playerIds.length; i++) {
        for (let j = i + 1; j < duo.playerIds.length; j++) {
          const a = nodeByPid.get(duo.playerIds[i])!;
          const b = nodeByPid.get(duo.playerIds[j])!;
          const [first, second] = a.slotId < b.slotId ? [a, b] : [b, a];
          const key = `${first.slotId}::${second.slotId}`;
          legendEdges.set(key, {
            key,
            aId: first.slotId,
            bId: second.slotId,
            x1: first.x,
            y1: first.y,
            x2: second.x,
            y2: second.y,
            tier: 'legend',
            dist: Math.hypot(first.x - second.x, first.y - second.y),
          });
        }
      }
    }

    const candidatesBySlot = new Map<string, ChemEdge[]>();
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const [first, second] = a.slotId < b.slotId ? [a, b] : [b, a];
        const key = `${first.slotId}::${second.slotId}`;
        if (legendEdges.has(key)) continue;

        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist > 44) continue;

        let tier: ChemTier | null = null;
        if (a.tpl.clubId === b.tpl.clubId && a.tpl.season === b.tpl.season) {
          tier = 'clubYear';
        } else if (
          a.tpl.clubId === b.tpl.clubId ||
          a.tpl.nation === b.tpl.nation ||
          a.tpl.leagueId === b.tpl.leagueId
        ) {
          tier = 'soft';
        }
        if (!tier) continue;

        const edge: ChemEdge = {
          key,
          aId: first.slotId,
          bId: second.slotId,
          x1: first.x,
          y1: first.y,
          x2: second.x,
          y2: second.y,
          tier,
          dist,
        };
        const arrA = candidatesBySlot.get(first.slotId) || [];
        arrA.push(edge);
        candidatesBySlot.set(first.slotId, arrA);
        const arrB = candidatesBySlot.get(second.slotId) || [];
        arrB.push(edge);
        candidatesBySlot.set(second.slotId, arrB);
      }
    }

    const keptNonLegend = new Map<string, ChemEdge>();
    for (const edges of candidatesBySlot.values()) {
      edges
        .sort((e1, e2) => {
          const r1 = e1.tier === 'clubYear' ? 0 : 1;
          const r2 = e2.tier === 'clubYear' ? 0 : 1;
          return r1 - r2 || e1.dist - e2.dist;
        })
        .slice(0, 3)
        .forEach((e) => keptNonLegend.set(e.key, e));
    }

    return [...keptNonLegend.values(), ...legendEdges.values()];
  }, [form.slots, starters, cards]);

  const activeSlot = form.slots.find((s) => s.slotId === selectedSlotId) || null;
  const currentStarterInSlot = activeSlot
    ? resolved.find((r) => r.slotId === activeSlot.slotId) || null
    : null;

  const candidates = useMemo(() => {
    if (!activeSlot) return [];
    const starterByUid = new Map<string, string>();
    for (const [k, v] of Object.entries(starters)) starterByUid.set(v, k);

    const currentStarterOvr = currentStarterInSlot
      ? getEffectiveOvr(currentStarterInSlot.card, activeSlot.pos, deck.totalAllBonus + codexOvrBonus)
      : 0;
    const currentStarterStats = currentStarterInSlot
      ? getEffectiveStats(currentStarterInSlot.card, deck.totalAllBonus + codexOvrBonus, activeSlot.pos)
      : null;

    return cards
      .slice()
      .sort((a, b) => {
        const ta = CARD_BY_ID[a.templateId];
        const tb = CARD_BY_ID[b.templateId];
        const fitA = ta && getPositionPenalty(ta, activeSlot.pos) === 0 ? 15 : 0;
        const fitB = tb && getPositionPenalty(tb, activeSlot.pos) === 0 ? 15 : 0;
        return (
          getEffectiveOvr(b, activeSlot.pos) +
          fitB -
          (getEffectiveOvr(a, activeSlot.pos) + fitA)
        );
      })
      .map((card) => {
        const tpl = CARD_BY_ID[card.templateId]!;
        if (!tpl) return null;
        const inSlot = starterByUid.get(card.uid);
        const dupSlot =
          !inSlot || inSlot === activeSlot.slotId
            ? resolved.find((r) => r.slotId !== activeSlot.slotId && r.template.playerId === tpl.playerId)
            : undefined;
        let nextResolved = resolved
          .filter((r) => !dupSlot || r.slotId !== dupSlot.slotId)
          .map((r) => {
            if (r.slotId === activeSlot.slotId) {
              return { ...r, card, template: tpl };
            }
            if (inSlot && inSlot !== activeSlot.slotId && r.slotId === inSlot && currentStarterInSlot) {
              return { ...r, card: currentStarterInSlot.card, template: currentStarterInSlot.template };
            }
            return r;
          });
        if (!currentStarterInSlot) {
          if (inSlot && inSlot !== activeSlot.slotId) {
            nextResolved = nextResolved.filter((r) => r.slotId !== inSlot);
          }
          nextResolved.push({
            slotId: activeSlot.slotId,
            slotPos: activeSlot.pos,
            card,
            template: tpl,
          });
        }
        const simDeck = evaluateSetDecks(nextResolved);
        const setDeckDelta = simDeck.totalAllBonus - deck.totalAllBonus;
        const ovrAtSlot = getEffectiveOvr(card, activeSlot.pos, simDeck.totalAllBonus + codexOvrBonus);
        const ovrDelta = currentStarterInSlot ? ovrAtSlot - currentStarterOvr : 0;
        const candStats = getEffectiveStats(card, simDeck.totalAllBonus + codexOvrBonus, activeSlot.pos);
        const statDeltas = currentStarterStats
          ? getMainStatLabels(tpl.posGroup)
              .map((m) => ({ short: m.short, diff: candStats[m.key] - currentStarterStats[m.key] }))
              .filter((d) => d.diff !== 0)
              .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
              .slice(0, 2)
          : [];
        return {
          card,
          tpl,
          inSlot,
          replacesSamePlayer: Boolean(dupSlot),
          ovrAtSlot,
          ovrDelta,
          setDeckDelta,
          statDeltas,
          pen: getPositionPenalty(tpl, activeSlot.pos),
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [activeSlot, cards, starters, resolved, currentStarterInSlot, deck.totalAllBonus, codexOvrBonus]);

  const nextMatch = useMemo(() => (state ? findPlayerNextMatch(state.season) : null), [state?.season]);
  const mySkillsSummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of resolved) {
      const sk = getEffectiveSkillId(m.card, m.template);
      map.set(sk, (map.get(sk) || 0) + 1);
    }
    return [...map.entries()];
  }, [resolved]);

  const benchCards = bench.map((u) => cards.find((c) => c.uid === u)).filter(Boolean);

  const comboMatrix = useMemo(() => {
    const cyMap = new Map<
      string,
      { key: string; clubId: string; season: string; label: string; count: number }
    >();
    const clubAllMap = new Map<
      string,
      { clubId: string; name: string; count: number; seasons: Set<string> }
    >();
    const seasonMap = new Map<string, number>();
    const leagueMap = new Map<string, number>();
    const specialClassMap = new Map<string, number>();
    let seasonPureCount = 0;
    let silverCount = 0;
    let goldCount = 0;

    const pidSet = new Set<string>();
    for (const m of resolved) {
      pidSet.add(m.template.playerId);
      const cyKey = `${m.template.clubId}:${m.template.season}`;
      const existingCy = cyMap.get(cyKey);
      const clubShort = CLUBS[m.template.clubId]?.shortName || m.template.clubId;
      if (existingCy) {
        existingCy.count += 1;
      } else {
        cyMap.set(cyKey, {
          key: cyKey,
          clubId: m.template.clubId,
          season: m.template.season,
          label: `${m.template.season} ${clubShort}`,
          count: 1,
        });
      }

      const ca = clubAllMap.get(m.template.clubId);
      if (ca) {
        ca.count += 1;
        ca.seasons.add(m.template.season);
      } else {
        clubAllMap.set(m.template.clubId, {
          clubId: m.template.clubId,
          name: clubShort,
          count: 1,
          seasons: new Set([m.template.season]),
        });
      }

      seasonMap.set(m.template.season, (seasonMap.get(m.template.season) || 0) + 1);
      leagueMap.set(m.template.leagueId, (leagueMap.get(m.template.leagueId) || 0) + 1);

      if (m.template.cardClass === 'SEASON') {
        seasonPureCount += 1;
      } else {
        specialClassMap.set(
          m.template.cardClass,
          (specialClassMap.get(m.template.cardClass) || 0) + 1
        );
      }

      if (m.card.enh >= 5) silverCount += 1;
      if (m.card.enh >= 8) goldCount += 1;
    }

    const topClubAllRaw = [...clubAllMap.values()].sort((a, b) => b.count - a.count)[0];
    const topClubAll = topClubAllRaw
      ? {
          clubId: topClubAllRaw.clubId,
          name: topClubAllRaw.name,
          count: topClubAllRaw.count,
          distinctSeasons: topClubAllRaw.seasons.size,
        }
      : null;
    const topClubYears = [...cyMap.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 2);
    const topSeasons = [...seasonMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([season, count]) => ({ season, count }));
    const topLeagueEntry = [...leagueMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const topLeague = topLeagueEntry
      ? {
          id: topLeagueEntry[0],
          name: LEAGUES[topLeagueEntry[0] as keyof typeof LEAGUES]?.shortName || topLeagueEntry[0],
          count: topLeagueEntry[1],
        }
      : null;

    const specialClasses = [...specialClassMap.entries()]
      .map(([cls, count]) => ({
        cls,
        meta: CARD_CLASS_META[cls as keyof typeof CARD_CLASS_META],
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const activeDuos: { id: string; name: string; bonus: number }[] = [];
    const nearDuos: { id: string; name: string; matched: number; total: number; bonus: number }[] = [];
    for (const duo of LEGEND_DUOS) {
      const matched = duo.playerIds.filter((pid) => pidSet.has(pid)).length;
      if (matched === duo.playerIds.length) {
        activeDuos.push({ id: duo.id, name: duo.name, bonus: duo.bonus });
      } else if (matched > 0) {
        nearDuos.push({
          id: duo.id,
          name: duo.name,
          matched,
          total: duo.playerIds.length,
          bonus: duo.bonus,
        });
      }
    }

    const decadeBuckets = DECADE_DEFS.map((dec) => {
      const matched = resolved.filter((m) => dec.match(m.template.year));
      return {
        id: dec.id,
        shortName: dec.shortName,
        count: matched.length,
        distinctYears: new Set(matched.map((m) => m.template.year)).size,
      };
    }).sort((a, b) => b.count - a.count || b.distinctYears - a.distinctYears);
    const topDecade = decadeBuckets[0]?.count > 0 ? decadeBuckets[0] : null;

    return {
      topClubAll,
      topClubYears,
      topDecade,
      topSeasons,
      distinctSeasons: seasonMap.size,
      topLeague,
      distinctLeagues: leagueMap.size,
      seasonPureCount,
      specialClasses,
      silverCount,
      goldCount,
      activeDuos,
      nearDuos: nearDuos.sort((a, b) => b.matched / b.total - a.matched / a.total).slice(0, 2),
    };
  }, [resolved]);

  const handleCardDragStart = (e: React.DragEvent, uid: string) => {
    e.dataTransfer.setData('text/plain', uid);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingUid(uid);
  };

  const handleCardDragEnd = () => {
    setDraggingUid(null);
    setDropTargetSlotId(null);
  };

  const handleSlotDragOver = (e: React.DragEvent, slotId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropTargetSlotId !== slotId) setDropTargetSlotId(slotId);
  };

  const handleSlotDrop = (e: React.DragEvent, slotId: string) => {
    e.preventDefault();
    const uid = e.dataTransfer.getData('text/plain') || draggingUid;
    if (uid && state && state.starters[slotId] !== uid) {
      assignStarter(slotId, uid);
      setSelectedSlotId(null);
    }
    setDraggingUid(null);
    setDropTargetSlotId(null);
  };

  const nonStarterCandidates = useMemo(() => {
    const starterUids = new Set(Object.values(starters));
    const benchSet = new Set(bench);
    const usedPids = new Set<string>(resolved.map((m) => m.template.playerId));
    for (const uid of bench) {
      const bc = cards.find((c) => c.uid === uid);
      const bt = bc ? CARD_BY_ID[bc.templateId] : undefined;
      if (bt) usedPids.add(bt.playerId);
    }
    return cards
      .filter((c) => {
        const tpl = CARD_BY_ID[c.templateId];
        return (
          tpl &&
          !starterUids.has(c.uid) &&
          !benchSet.has(c.uid) &&
          !usedPids.has(tpl.playerId) &&
          tpl.pos !== 'GK'
        );
      })
      .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a))
      .slice(0, 18);
  }, [cards, starters, bench, resolved]);

  if (!state) return null;

  return (
    <div className="page-grid squad-grid">
      {/* Pitch & Formation Column */}
      <div className="col-main">
        <section className="card-panel">
          <div className="panel-head wrap-head">
            <div>
              <h2>
                팀 평균 OVR <b className="gold">{avgOvr.toFixed(1)}</b>{' '}
                <small className="up">
                  (세트덱 +{deck.totalAllBonus}
                  {codexOvrBonus > 0 ? ` · 도감 +${codexOvrBonus}` : ''})
                </small>
              </h2>
            </div>

            <div className="auto-build-btns">
              {(
                [
                  { mode: 'CLUB_YEAR', label: '구단-연도', icon: true },
                  { mode: 'DYNASTY_BRIDGE', label: '왕조 브릿지' },
                  { mode: 'CLUB_ALL', label: '구단 올덱' },
                  { mode: 'DECADE_ALL', label: '연대 올타임' },
                  { mode: 'SINGLE_YEAR', label: '연도·세대 올스타' },
                  { mode: 'UNDERDOG_PURE', label: '순혈·언더독' },
                  { mode: 'CREATIVE_MIX', label: '창의 하이브리드' },
                  { mode: 'ENHANCE_CHEM', label: '은카·금카' },
                  { mode: 'BEST_OVR', label: '최강 OVR' },
                ] as const
              ).map(({ mode, label, ...rest }) => (
                <button
                  key={mode}
                  type="button"
                  className={`btn ${activeAutoMode === mode ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                  onClick={() => handleAutoBuild(mode)}
                >
                  {'icon' in rest && rest.icon ? <Wand2 size={14} /> : null} {label}
                </button>
              ))}
            </div>
          </div>

          {/* Formation Selector */}
          <div className="chip-strip">
            {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => (
              <button
                key={fid}
                type="button"
                className={`chip-btn ${state.formation === fid ? 'active' : ''}`}
                onClick={() => {
                  setFormation(fid);
                  setSelectedSlotId(null);
                }}
              >
                {fid === '4-1-2-1-2' ? '4-1-2-1-2 다이아' : fid}
              </button>
            ))}
          </div>

          <div className="squad-line-bar" title={squadProfile.affinityNote}>
            <div className="slb-meters">
              {(
                [
                  { label: 'ATK', val: squadProfile.atk },
                  { label: 'MID', val: squadProfile.mid },
                  { label: 'DEF', val: squadProfile.def },
                  { label: 'GK', val: squadProfile.gk },
                ] as const
              ).map((it) => (
                <div key={it.label} className="slb-meter-item">
                  <div className="slb-m-top">
                    <span>{it.label}</span>
                    <b>{it.val}</b>
                  </div>
                  <div className="slb-m-track">
                    <div
                      className="slb-m-fill"
                      style={{ width: `${Math.min(100, Math.max(20, (it.val - 60) * 1.8))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <span className="slb-affinity">
              {TACTICS[state.tactic].name} 궁합{' '}
              <b className={squadProfile.tacticAffinityBonus >= 0 ? 'up' : 'dn'}>
                {squadProfile.tacticAffinityPct}% (
                {squadProfile.tacticAffinityBonus >= 0 ? '+' : ''}
                {squadProfile.tacticAffinityBonus.toFixed(1)})
              </b>
            </span>
          </div>

          {/* Interactive 2D Pitch */}
          <div className="squad-pitch">
            <img src="/art/pitch-turf.png" alt="" className="pitch-turf-img" draggable={false} />
            <svg viewBox="0 0 100 132" className="pitch-bg-svg" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <radialGradient id="sqPitchGlow" cx="50%" cy="48%" r="60%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.04)" />
                  <stop offset="100%" stopColor="rgba(4,12,8,0.48)" />
                </radialGradient>
                <filter id="chemGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="0.9" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <rect width="100" height="132" fill="url(#sqPitchGlow)" />
              <g fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="0.65">
                <rect x="4" y="4" width="92" height="124" />
                <line x1="4" y1="66" x2="96" y2="66" />
                <circle cx="50" cy="66" r="11.5" />
                <circle cx="50" cy="66" r="0.9" fill="rgba(255,255,255,0.5)" />
                <rect x="23" y="4" width="54" height="18" />
                <rect x="35" y="4" width="30" height="6.5" />
                <rect x="42" y="2.2" width="16" height="1.8" />
                <path d="M40 22 A11 11 0 0 0 60 22" />
                <circle cx="50" cy="14.5" r="0.7" fill="rgba(255,255,255,0.45)" />
                <rect x="23" y="110" width="54" height="18" />
                <rect x="35" y="121.5" width="30" height="6.5" />
                <rect x="42" y="128" width="16" height="1.8" />
                <path d="M40 110 A11 11 0 0 1 60 110" />
                <circle cx="50" cy="117.5" r="0.7" fill="rgba(255,255,255,0.45)" />
                <path d="M4 7.5 A3.5 3.5 0 0 0 7.5 4" />
                <path d="M92.5 4 A3.5 3.5 0 0 0 96 7.5" />
                <path d="M4 124.5 A3.5 3.5 0 0 1 7.5 128" />
                <path d="M92.5 128 A3.5 3.5 0 0 1 96 124.5" />
              </g>
              <g className="pitch-chem-links" strokeLinecap="round">
                {chemistryLinks.map((lnk) =>
                  lnk.tier === 'legend' ? (
                    <line
                      key={lnk.key}
                      x1={lnk.x1}
                      y1={lnk.y1}
                      x2={lnk.x2}
                      y2={lnk.y2}
                      stroke="#f5c451"
                      strokeWidth="1.15"
                      strokeOpacity="0.92"
                      filter="url(#chemGlow)"
                    />
                  ) : lnk.tier === 'clubYear' ? (
                    <line
                      key={lnk.key}
                      x1={lnk.x1}
                      y1={lnk.y1}
                      x2={lnk.x2}
                      y2={lnk.y2}
                      stroke="#00e87b"
                      strokeWidth="0.95"
                      strokeOpacity="0.82"
                      filter="url(#chemGlow)"
                    />
                  ) : (
                    <line
                      key={lnk.key}
                      x1={lnk.x1}
                      y1={lnk.y1}
                      x2={lnk.x2}
                      y2={lnk.y2}
                      stroke="rgba(255,255,255,0.34)"
                      strokeWidth="0.55"
                      strokeDasharray="1.8 1.5"
                    />
                  )
                )}
              </g>
            </svg>

            {form.slots.map((slot) => {
              const uid = state.starters[slot.slotId];
              const card = state.cards.find((c) => c.uid === uid);
              const tpl = card ? CARD_BY_ID[card.templateId] : undefined;
              const isSel = selectedSlotId === slot.slotId;
              const isLit = highlightedUids && uid ? highlightedUids.has(uid) : false;
              const isDim = highlightedUids && uid ? !highlightedUids.has(uid) : false;
              const isDragging = Boolean(uid && draggingUid === uid);
              const isDropTarget = Boolean(
                dropTargetSlotId === slot.slotId && draggingUid && draggingUid !== uid
              );
              const visualY = Math.min(86.5, Math.max(13, slot.y));

              return (
                <div
                  key={slot.slotId}
                  className={[
                    'pitch-slot',
                    isSel ? 'selected' : '',
                    isDragging ? 'is-dragging' : '',
                    isDropTarget ? 'is-drop-target' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ left: `${slot.x}%`, top: `${visualY}%` }}
                  draggable={Boolean(card)}
                  onDragStart={(e) => card && handleCardDragStart(e, card.uid)}
                  onDragEnd={handleCardDragEnd}
                  onDragOver={(e) => handleSlotDragOver(e, slot.slotId)}
                  onDragLeave={() => {
                    if (dropTargetSlotId === slot.slotId) setDropTargetSlotId(null);
                  }}
                  onDrop={(e) => handleSlotDrop(e, slot.slotId)}
                >
                  {card && tpl ? (
                    <PlayerCard
                      card={card}
                      template={tpl}
                      slotPos={slot.pos}
                      setDeckBonus={deck.totalAllBonus + codexOvrBonus}
                      size="xs"
                      selected={isSel}
                      highlighted={isLit}
                      dimmed={isDim}
                      onClick={() => setSelectedSlotId(isSel ? null : slot.slotId)}
                    />
                  ) : (
                    <button
                      type="button"
                      className={`empty-slot-btn ${isSel ? 'selected' : ''}`}
                      onClick={() => setSelectedSlotId(slot.slotId)}
                    >
                      +
                    </button>
                  )}
                  <span className="slot-pos-tag">{slot.label}</span>
                  {isDropTarget && <span className="slot-drop-badge">교체</span>}
                </div>
              );
            })}
          </div>

          <div className="pitch-chem-legend">
            <span className="pcl-item">
              <i className="pcl-dot legend" /> 레전드 듀오
            </span>
            <span className="pcl-item">
              <i className="pcl-dot club-year" /> 구단-연도 케미
            </span>
            <span className="pcl-item">
              <i className="pcl-dot soft" /> 구단·국가·리그 연결
            </span>
            <span className="muted small pcl-hint">
              드래그&amp;드롭으로 즉시 맞교체 · 클릭 시 후보 비교
            </span>
          </div>
        </section>

        {/* Slot Replacement Picker when slot selected */}
        {activeSlot && (
          <section className="card-panel slot-picker-panel">
            <div className="panel-head">
              <h3>
                {activeSlot.label === activeSlot.pos
                  ? activeSlot.label
                  : `${activeSlot.label} (${activeSlot.pos})`}{' '}
                자리 교체 선수 선택
              </h3>
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => setSelectedSlotId(null)}>
                닫기
              </button>
            </div>
            <div className="candidate-list">
              {candidates.slice(0, 20).map(({ card, tpl, inSlot, replacesSamePlayer, ovrAtSlot, ovrDelta, setDeckDelta, statDeltas, pen }) => {
                const isCurrent = inSlot === activeSlot.slotId;
                return (
                  <div
                    key={card.uid}
                    className={`cand-row ${isCurrent ? 'current' : ''}`}
                    draggable={!isCurrent}
                    onDragStart={(e) => !isCurrent && handleCardDragStart(e, card.uid)}
                    onDragEnd={handleCardDragEnd}
                  >
                    <PlayerCard
                      card={card}
                      template={tpl}
                      size="xs"
                      onClick={() => inspectCard({ uid: card.uid, templateId: tpl.id })}
                    />
                    <div className="cand-info">
                      <b>
                        {tpl.name} <small className="muted">+{card.enh}</small>
                      </b>
                      <small className="muted">
                        {tpl.season} {tpl.clubId} · {tpl.pos} · {SKILLS[getEffectiveSkillId(card, tpl)]?.shortTag}
                      </small>
                      {!isCurrent && currentStarterInSlot && (
                        <div className="cand-delta-row">
                          <span className={ovrDelta > 0 ? 'up' : ovrDelta < 0 ? 'dn' : 'muted'}>
                            OVR {ovrDelta > 0 ? `+${ovrDelta}` : ovrDelta}
                          </span>
                          {setDeckDelta !== 0 && (
                            <span className={setDeckDelta > 0 ? 'up' : 'dn'}>
                              세트덱 {setDeckDelta > 0 ? `+${setDeckDelta}` : setDeckDelta}
                            </span>
                          )}
                          {statDeltas.map((sd) => (
                            <span key={sd.short} className={sd.diff > 0 ? 'up' : 'dn'}>
                              {sd.short} {sd.diff > 0 ? `+${sd.diff}` : sd.diff}
                            </span>
                          ))}
                        </div>
                      )}
                      {replacesSamePlayer && <small className="gold">동일 선수 다른 시즌 교체(기존 자리 비워짐)</small>}
                      {pen > 0 && <small className="dn">포지션 불일치 -{pen}</small>}
                    </div>
                    <div className="cand-right">
                      <b className="cand-ovr">{ovrAtSlot}</b>
                      <button
                        type="button"
                        className={`btn btn-xs ${isCurrent ? 'btn-ghost' : 'btn-primary'}`}
                        disabled={isCurrent}
                        onClick={() => {
                          assignStarter(activeSlot.slotId, card.uid);
                          setSelectedSlotId(null);
                        }}
                      >
                        {isCurrent ? '배치중' : inSlot ? '맞교체' : '배치'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Bench & Substitution Rule */}
        <section className="card-panel">
          <div className="panel-head">
            <h3>
              <Users size={16} /> 후보 벤치 ({benchCards.length}/5명)
            </h3>
            <select
              aria-label="교체 방침"
              className="select-input sm"
              value={state.subRule}
              onChange={(e) => setSubRule(e.target.value as SubRule)}
            >
              <option value="AUTO_STAMINA">자동 교체: 체력 저하 우선</option>
              <option value="PROTECT_LEAD">자동 교체: 리드 시 수비 강화</option>
              <option value="CHASE_GOAL">자동 교체: 추격 시 공격 강화</option>
              <option value="NONE">교체 안 함 (선발 풀타임)</option>
            </select>
          </div>
          <div className="bench-strip">
            {benchCards.map((c) => {
              if (!c) return null;
              const tpl = CARD_BY_ID[c.templateId];
              return (
                <div
                  key={c.uid}
                  className="bench-item"
                  draggable
                  onDragStart={(e) => handleCardDragStart(e, c.uid)}
                  onDragEnd={handleCardDragEnd}
                  title="피치 포지션에 드래그해 즉시 투입하거나 클릭해 제외"
                >
                  <PlayerCard
                    card={c}
                    template={tpl}
                    size="sm"
                    onClick={() => toggleBenchCard(c.uid)}
                  />
                  <button
                    type="button"
                    className="link-btn small"
                    onClick={() => toggleBenchCard(c.uid)}
                  >
                    제외
                  </button>
                </div>
              );
            })}
            {benchCards.length === 0 && (
              <span className="muted small">아래 대기 선수에서 최대 5명까지 후보로 등록하세요.</span>
            )}
          </div>
          {benchCards.length < 5 && nonStarterCandidates.length > 0 && (
            <div className="bench-add-box">
              <small className="muted">후보 추가 가능 선수 (터치 시 등록):</small>
              <div className="bench-add-grid">
                {nonStarterCandidates.slice(0, 8).map((c) => {
                  const tpl = CARD_BY_ID[c.templateId]!;
                  const inBench = state.bench.includes(c.uid);
                  return (
                    <button
                      key={c.uid}
                      type="button"
                      className={`chip-btn ${inBench ? 'active' : ''}`}
                      onClick={() => toggleBenchCard(c.uid)}
                    >
                      {tpl.pos} {tpl.name} (+{c.enh})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Set-Decks, Tactics & Presets Side Column */}
      <div className="col-side">
        <div className="side-tab-bar" role="tablist" aria-label="스쿼드 관리 패널">
          <button
            type="button"
            role="tab"
            aria-selected={sideTab === 'deck'}
            className={`side-tab-btn ${sideTab === 'deck' ? 'active' : ''}`}
            onClick={() => setSideTab('deck')}
          >
            세트덱 · 케미 (+{deck.totalAllBonus})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sideTab === 'managers'}
            className={`side-tab-btn ${sideTab === 'managers' ? 'active' : ''}`}
            onClick={() => setSideTab('managers')}
          >
            명장 감독 (Lv.{activeManagerLv})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sideTab === 'tactics'}
            className={`side-tab-btn ${sideTab === 'tactics' ? 'active' : ''}`}
            onClick={() => setSideTab('tactics')}
          >
            전술 · 프리셋
          </button>
        </div>

        {/* Interactive Set-Deck Panel */}
        {sideTab === 'deck' && (
          <section className="card-panel">
          <div className="panel-head">
            <h3>
              <Layers size={16} /> 창의 복합 세트덱 &amp; 빌드 케미
            </h3>
            {highlightedDeckId && (
              <button
                type="button"
                className="link-btn"
                onClick={() => setHighlightedDeckId(null)}
              >
                강조 해제
              </button>
            )}
          </div>

          {passiveTags.length > 0 && (
            <div className="build-passives-bar">
              <span className="panel-sub">활성 빌드 패시브</span>
              <div className="passive-pills">
                {passiveTags.map((tag) => (
                  <span key={tag} className="passive-pill">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 1-Glance Year / Alumni / Special-Class Synergy Matrix */}
          <div className="synergy-matrix-board" aria-label="한눈에 보는 연도·동문·특수클래스 조합표">
            <div className="smb-head">
              <b>연도 · 동문 · 특수클래스 조합표</b>
              <span className="smb-total-badge">총 세트덱 +{deck.totalAllBonus} ALL</span>
            </div>
            <div className="smb-grid">
              <div className="smb-cell">
                <span className="smb-lbl">동문 · 올덱 코어</span>
                {comboMatrix.topClubAll && (
                  <div className="smb-cy-row">
                    <div className="smb-cy-top">
                      <b>
                        {comboMatrix.topClubAll.name} 올타임
                        {comboMatrix.topClubAll.distinctSeasons >= 2
                          ? ` (${comboMatrix.topClubAll.distinctSeasons}시즌)`
                          : ''}
                      </b>
                      <span>{comboMatrix.topClubAll.count}명</span>
                    </div>
                    <div className="smb-milestones" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {[5, 8, 11].map((ms) => (
                        <span
                          key={ms}
                          className={`smb-pip ${comboMatrix.topClubAll!.count >= ms ? 'hit' : ''}`}
                        >
                          {ms}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {comboMatrix.topClubYears.slice(0, 1).map((cy) => (
                  <div key={cy.key} className="smb-cy-row">
                    <div className="smb-cy-top">
                      <b>{cy.label}</b>
                      <span>{cy.count}명</span>
                    </div>
                    <div className="smb-milestones">
                      {[3, 5, 8, 11].map((ms) => (
                        <span
                          key={ms}
                          className={`smb-pip ${cy.count >= ms ? 'hit' : ''}`}
                        >
                          {ms}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="smb-cell">
                <span className="smb-lbl">연도 · 연대 올타임</span>
                {comboMatrix.topDecade && (
                  <div className="smb-cy-row">
                    <div className="smb-cy-top">
                      <b>
                        {comboMatrix.topDecade.shortName}
                        {comboMatrix.topDecade.distinctYears >= 2
                          ? ` (${comboMatrix.topDecade.distinctYears}연도)`
                          : ''}
                      </b>
                      <span>{comboMatrix.topDecade.count}명</span>
                    </div>
                    <div className="smb-milestones" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {[5, 8, 11].map((ms) => (
                        <span
                          key={ms}
                          className={`smb-pip ${comboMatrix.topDecade!.count >= ms ? 'hit' : ''}`}
                        >
                          {ms}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {comboMatrix.topSeasons.slice(0, 1).map((s) => (
                  <div key={s.season} className="smb-kv-line">
                    <span>{s.season} 시즌</span>
                    <b>{s.count}명</b>
                  </div>
                ))}
                {comboMatrix.topLeague && (
                  <div className="smb-kv-line accent">
                    <span>주력 {comboMatrix.topLeague.name}</span>
                    <b>{comboMatrix.topLeague.count}/11</b>
                  </div>
                )}
                <small className="smb-note">
                  {comboMatrix.distinctSeasons}개 연도 · {comboMatrix.distinctLeagues}개 리그
                </small>
              </div>

              <div className="smb-cell">
                <span className="smb-lbl">특수클래스 · 순혈 · 강화</span>
                <div className="smb-kv-line">
                  <span>정규 순혈 (LIVE)</span>
                  <b className={comboMatrix.seasonPureCount >= 8 ? 'up' : ''}>
                    {comboMatrix.seasonPureCount}/8
                  </b>
                </div>
                <div className="smb-kv-line">
                  <span>은카(+5↑) / 금카(+8↑)</span>
                  <b>
                    {comboMatrix.silverCount} · {comboMatrix.goldCount}
                  </b>
                </div>
                <div className="smb-cls-chips">
                  {comboMatrix.specialClasses.length > 0 ? (
                    comboMatrix.specialClasses.slice(0, 4).map((sc) => (
                      <span
                        key={sc.cls}
                        className="smb-cls-tag"
                        style={{
                          backgroundColor: sc.meta?.badgeColor || '#1e293b',
                          color: sc.meta?.textColor || '#ffffff',
                        }}
                      >
                        {sc.meta?.shortName || sc.cls} ×{sc.count}
                      </span>
                    ))
                  ) : (
                    <span className="smb-note">특수 클래스 없음 (순혈 구성)</span>
                  )}
                </div>
              </div>

              <div className="smb-cell">
                <span className="smb-lbl">레전드 듀오 시너지</span>
                {comboMatrix.activeDuos.map((d) => (
                  <div key={d.id} className="smb-duo-row active">
                    <b>✓ {d.name}</b>
                    <span>+{d.bonus}</span>
                  </div>
                ))}
                {comboMatrix.nearDuos.slice(0, comboMatrix.activeDuos.length > 0 ? 1 : 2).map((d) => (
                  <div key={d.id} className="smb-duo-row near">
                    <span>{d.name}</span>
                    <small>
                      {d.matched}/{d.total}
                    </small>
                  </div>
                ))}
                {comboMatrix.activeDuos.length === 0 && comboMatrix.nearDuos.length === 0 && (
                  <span className="smb-note">유명 듀오 조합 시 추가 보너스 발동</span>
                )}
              </div>
            </div>
          </div>

          <div className="setdeck-list">
            {deck.effects.map((ef) => {
              const isLit = highlightedDeckId === ef.id;
              const roleLabels: Record<NonNullable<typeof ef.role>, string> = {
                PRIMARY: '메인',
                SUB: '서브',
                LEAGUE: '리그',
                PHILOSOPHY: '철학',
                STYLE: '스타일',
                THEME: '테마',
                ENHANCE: '강화',
                DUO: '듀오',
              };
              return (
                <button
                  key={ef.id}
                  type="button"
                  className={`setdeck-row ${ef.active ? 'active' : 'near'} ${isLit ? 'selected' : ''}`}
                  onClick={() => setHighlightedDeckId(isLit ? null : ef.id)}
                >
                  <div className="sd-main">
                    <div className="sd-title">
                      {ef.role && (
                        <span className={`sd-role-tag role-${ef.role.toLowerCase()}`}>
                          {roleLabels[ef.role]}
                        </span>
                      )}
                      <b>{ef.name}</b>
                      <span className="sd-tier">{ef.tierLabel}</span>
                    </div>
                    <small className="muted">{ef.description}</small>
                    {ef.passiveLabel && <small className="sd-passive">{ef.passiveLabel}</small>}
                    {ef.statNote && <small className="gold">{ef.statNote}</small>}
                  </div>
                  <div className="sd-bonus">
                    {ef.active ? (
                      <span className="up">{ef.allBonus > 0 ? `+${ef.allBonus} ALL` : '특수 패시브'}</span>
                    ) : (
                      <span className="muted">
                        {ef.count}/{ef.targetCount}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
            {deck.effects.length === 0 && (
              <p className="muted small">선발에 선수를 배치하면 구단·연도·전술 스타일·테마 케미가 계산됩니다.</p>
            )}
          </div>
        </section>
        )}

        {/* Legendary Managers */}
        {sideTab === 'managers' && (
        <section className="card-panel">
          <div className="panel-head wrap-head">
            <h3>
              <Crown size={16} className="gold" /> 명장 감독 & 전술 패시브
            </h3>
            <span className="tag-pill">
              Lv.{activeManagerLv}/{MAX_MANAGER_LV}
            </span>
          </div>

          <div className="active-manager-box" style={{ borderColor: activeManagerDef.accent }}>
            <div className="am-top">
              <div>
                <b>{activeManagerDef.name}</b>
                <small className="muted">
                  {' '}
                  · {activeManagerDef.title} ({activeManagerDef.nation})
                </small>
              </div>
              <span
                className={`tac-match-pill ${
                  state.tactic === activeManagerDef.preferredTactic ? 'matched' : ''
                }`}
              >
                선호: {TACTICS[activeManagerDef.preferredTactic].name}
                {state.tactic === activeManagerDef.preferredTactic ? ' ✓' : ''}
              </span>
            </div>
            <div className="am-spec up">{activeManagerDef.specialtyTag}</div>
            <p className="small muted">{activeManagerDef.description}</p>
            {managerUpgradeCost ? (
              <button
                type="button"
                className="btn btn-xs btn-secondary"
                disabled={
                  state.bp < managerUpgradeCost.bp ||
                  state.trainManuals < managerUpgradeCost.manuals
                }
                onClick={() => upgradeManagerAction(activeManagerId)}
              >
                <Award size={13} /> 감독 전술 심화 Lv.{activeManagerLv + 1} (
                {(managerUpgradeCost.bp / 1000).toFixed(0)}K BP · 교본 {managerUpgradeCost.manuals})
              </button>
            ) : (
              <span className="tag-pill">MAX 전술 마스터</span>
            )}
          </div>

          <div className="manager-grid">
            {MANAGER_ORDER.map((mid) => {
              const def = MANAGERS[mid];
              const isOwned = mid === 'DEFAULT_COACH' || ownedManagersSet.has(mid);
              const isActive = mid === activeManagerId;
              const lv = state.managerLevels?.[mid] || 1;
              return (
                <div
                  key={mid}
                  className={`manager-card ${isActive ? 'active' : ''}`}
                  style={{ borderLeftColor: def.accent }}
                >
                  <div className="mc-head">
                    <b>{def.name}</b>
                    {isOwned && <small className="muted">Lv.{lv}</small>}
                  </div>
                  <small className="muted">{def.specialtyTag}</small>
                  <div className="mc-foot">
                    <span className="tag-pill">{TACTICS[def.preferredTactic].name}</span>
                    {isActive ? (
                      <span className="up small">사령탑 중</span>
                    ) : isOwned ? (
                      <button
                        type="button"
                        className="btn btn-xs btn-secondary"
                        onClick={() => selectManagerAction(mid)}
                      >
                        선임
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-xs btn-primary"
                        disabled={state.bp < def.hireCostBp}
                        onClick={() => hireManagerAction(mid)}
                      >
                        영입 {(def.hireCostBp / 1000).toFixed(0)}K
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        )}

        {/* Tactics & Skill Matchup */}
        {sideTab === 'tactics' && (
        <>
        <section className="card-panel">
          <div className="panel-head">
            <h3>
              <Swords size={16} /> 팀 전술 & 상성
            </h3>
            {nextMatch && (
              <small className="muted">
                다음 상대: {TACTICS[nextMatch.opponent.tactic].name}
              </small>
            )}
          </div>
          <div className="tactics-grid">
            {(Object.keys(TACTICS) as TacticId[]).map((tid) => {
              const tac = TACTICS[tid];
              const isOn = state.tactic === tid;
              const beatsNext = nextMatch && tac.beats === nextMatch.opponent.tactic;
              return (
                <button
                  key={tid}
                  type="button"
                  className={`tactic-card ${isOn ? 'active' : ''}`}
                  onClick={() => setTactic(tid)}
                >
                  <div className="tc-top">
                    <b>{tac.name}</b>
                    {beatsNext && <span className="rec-pill">추천 상성</span>}
                  </div>
                  <small className="muted">{tac.description}</small>
                  <span className="tc-vs">
                    강함 ▶ {TACTICS[tac.beats].name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="team-skills-box">
            <h4>
              <Sparkles size={14} /> 선발 고유 스킬 구성 ({resolved.length}명)
            </h4>
            <div className="ts-pills">
              {mySkillsSummary.map(([skId, cnt]) => {
                const counterNext =
                  nextMatch &&
                  nextMatch.opponent.roster.some((r) => {
                    const oppSk = CARD_BY_ID[r.templateId]?.skillId;
                    return oppSk ? doesSkillCounter(skId as never, oppSk) : false;
                  });
                return (
                  <span key={skId} className={`ts-pill ${counterNext ? 'counter' : ''}`}>
                    <SkillBadge skillId={skId as never} compact /> <span className="ts-cnt">×{cnt}</span>
                    {counterNext && <em className="ts-counter-tag">카운터!</em>}
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* Presets */}
        <section className="card-panel">
          <div className="panel-head">
            <h3>
              <Shield size={16} /> 스쿼드 프리셋 ({MAX_SQUAD_PRESETS}슬롯)
            </h3>
          </div>
          <div className="preset-save-row">
            <input
              type="text"
              className="text-input sm"
              placeholder="프리셋 이름 (예: 08바르샤 · 암흑기덱)"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
            />
          </div>
          <div className="presets-list">
            {Array.from({ length: MAX_SQUAD_PRESETS }, (_, idx) => {
              const p = state.presets[idx] ?? null;
              const sum = presetSummaries[idx];
              return (
                <div key={idx} className="preset-row">
                  <div className="preset-info">
                    <b>{p ? p.name : `빈 슬롯 ${idx + 1}`}</b>
                    {p && sum ? (
                      <div className="preset-meta-pills">
                        <span className="muted">
                          {p.formation} · {TACTICS[p.tactic].name}
                        </span>
                        <em className="pmp-ovr">OVR {sum.avgOvr.toFixed(1)}</em>
                        <span className="pmp-cnt">{sum.starterCount}/11명</span>
                        {sum.topDeckName && (
                          <em className="pmp-deck">
                            {sum.topDeckName} (+{sum.totalBonus})
                          </em>
                        )}
                      </div>
                    ) : (
                      <small className="muted">저장된 편성 없음</small>
                    )}
                  </div>
                  <div className="row-btns">
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => savePreset(idx, presetName || `편성 ${idx + 1}`)}
                    >
                      저장
                    </button>
                    {p && (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={() => loadPreset(idx)}
                        >
                          <Check size={12} /> 불러오기
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() => deletePreset(idx)}
                        >
                          삭제
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        </>
        )}
      </div>
    </div>
  );
};
