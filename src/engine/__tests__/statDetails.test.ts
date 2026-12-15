import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, CATALOG, CLUB_YEAR_BY_KEY } from '../../data/catalog';
import { CURATED_PROFILES, STAT_FOCUSES, STAT_FOCUS_LIST } from '../../data/playerProfiles';
import { FORMATIONS } from '../../data/leaguesMeta';
import { calcPositionOvr, CAREER_CURVES } from '../../data/statCalibration';
import { OwnedCard } from '../../types/game';
import {
  getEffectiveStats,
  getEnhPositionBonus,
  getStatBreakdown,
  getStatFocusMultiplier,
} from '../cards';
import { simulateMatch, SimParticipant } from '../matchEngine';
import { openPack } from '../market';
import { evaluateSetDecks } from '../setDecks';
import {
  computePlayerFeelProfile,
  evaluateSquadStatProfile,
  getDetailedStats,
  getMainStatLabels,
  getPlayerProfile,
  getStatTier,
  getTopAndBottomSubStats,
  GK_SUBSTAT_ITEMS,
  SUBSTAT_GROUPS,
} from '../statDetails';
import { applyStatFocusToCard, getStatFocusCost } from '../training';

function makeOwned(templateId: string, enh = 1, statFocus?: OwnedCard['statFocus']): OwnedCard {
  return {
    uid: `u_${templateId}_${enh}`,
    templateId,
    enh,
    locked: false,
    acquiredAt: 1,
    failBonus: 0,
    career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 },
    statFocus,
  };
}

describe('Detailed Attributes, Curated Profiles & Stat Focus System', () => {
  it('maps GK main stat labels accurately and differentiates GK playstyles', () => {
    const gkLabels = getMainStatLabels('GK');
    expect(gkLabels.map((l) => l.short)).toEqual(['DIV', 'HAN', 'KIC', 'POS', 'REF', 'CMD']);
    const outLabels = getMainStatLabels('ATK');
    expect(outLabels.map((l) => l.short)).toEqual(['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY']);

    const ederson = CATALOG.find((c) => c.playerId === 'ederson' && c.cardClass === 'SEASON')!;
    const cech = CATALOG.find((c) => c.playerId === 'cech' && c.cardClass === 'SEASON')!;
    const edStats = getDetailedStats(makeOwned(ederson.id, 1));
    const ceStats = getDetailedStats(makeOwned(cech.id, 1));

    expect(edStats.gkKicking).toBeGreaterThan(ceStats.gkKicking);
    expect(getPlayerProfile(ederson).preferredFoot).toBe('LEFT');
    expect(getPlayerProfile(cech).heightCm).toBeGreaterThanOrEqual(195);
  });

  it('provides authentic curated profiles and deterministic bounds for all catalog cards', () => {
    expect(Object.keys(CURATED_PROFILES).length).toBeGreaterThanOrEqual(510);
    expect(Object.keys(CAREER_CURVES).length).toBeGreaterThanOrEqual(180);
    expect(STAT_FOCUS_LIST.length).toBe(12);

    const son = CATALOG.find((c) => c.playerId === 'son')!;
    const robben = CATALOG.find((c) => c.playerId === 'robben')!;
    const messi = CATALOG.find((c) => c.playerId === 'messi')!;
    const haaland = CATALOG.find((c) => c.playerId === 'haaland')!;
    const park = CATALOG.find((c) => c.playerId === 'park')!;

    expect(getPlayerProfile(son).weakFoot).toBe(5);
    expect(getPlayerProfile(robben).weakFoot).toBe(2);
    expect(getPlayerProfile(robben).preferredFoot).toBe('LEFT');
    expect(getPlayerProfile(messi).skillMoves).toBe(5);
    expect(getPlayerProfile(haaland).heightCm).toBeGreaterThanOrEqual(194);
    expect(getPlayerProfile(haaland).bodyType).toBe('STOCKY');
    expect(getPlayerProfile(park).atkWorkRate).toBe('HIGH');
    expect(getPlayerProfile(park).defWorkRate).toBe('HIGH');

    expect(CATALOG.length).toBeGreaterThanOrEqual(11700);
    const violations: string[] = [];
    for (const tpl of CATALOG) {
      const prof = getPlayerProfile(tpl);
      if (prof.weakFoot < 1 || prof.weakFoot > 5) {
        violations.push(`${tpl.id}:weakFoot=${prof.weakFoot}`);
      }
      if (prof.heightCm < 164) {
        violations.push(`${tpl.id}:heightCm=${prof.heightCm}`);
      }
      if (prof.archetype.length <= 2) {
        violations.push(`${tpl.id}:archetype=${prof.archetype}`);
      }

      const det = getDetailedStats({ templateId: tpl.id, enh: 1 }, 0);
      const vals = Object.values(det);
      if (vals.length !== 35) {
        violations.push(`${tpl.id}:statCount=${vals.length}`);
      }
      for (const [key, v] of Object.entries(det)) {
        if (!Number.isFinite(v) || v < 25 || v > 99) {
          violations.push(`${tpl.id}:${key}=${v}`);
        }
      }
    }
    expect(violations).toEqual([]);

    expect(getStatTier(65).tier).toBe(0);
    expect(getStatTier(95).tier).toBe(3);
    expect(getStatTier(122).tier).toBe(6);
  });

  it('applies enhancement position-core bonuses and Stat Focus multipliers properly', () => {
    const kane = CATALOG.find((c) => c.playerId === 'kane' && c.pos === 'ST')!;
    expect(getEnhPositionBonus('ST', 4)).toEqual({});
    expect(getEnhPositionBonus('ST', 5)).toEqual({ sho: 2, pac: 2 });
    expect(getEnhPositionBonus('ST', 8)).toEqual({ sho: 3, pac: 3, phy: 2 });
    expect(getEnhPositionBonus('ST', 10)).toEqual({ sho: 4, pac: 4, phy: 3 });

    expect(getStatFocusMultiplier(3)).toBe(1.0);
    expect(getStatFocusMultiplier(5)).toBe(1.25);
    expect(getStatFocusMultiplier(8)).toBe(1.5);

    const baseCard = makeOwned(kane.id, 8);
    expect(getStatFocusCost().manuals).toBe(2);
    const focusedCard = applyStatFocusToCard(baseCard, 'HUNTER');
    expect(focusedCard.statFocus).toBe('HUNTER');

    const baseStats = getEffectiveStats(baseCard, 0, 'ST');
    const focusedStats = getEffectiveStats(focusedCard, 0, 'ST');
    // At +8 (1.5x), HUNTER (+3 pac, +3 sho) becomes +5 each
    expect(focusedStats.pac - baseStats.pac).toBe(Math.round((STAT_FOCUSES.HUNTER.mainBonus.pac || 0) * 1.5));
    expect(focusedStats.sho - baseStats.sho).toBe(Math.round((STAT_FOCUSES.HUNTER.mainBonus.sho || 0) * 1.5));

    const detBase = getDetailedStats(baseCard, 0, 'ST');
    const detFocused = getDetailedStats(focusedCard, 0, 'ST');
    expect(detFocused.finishing).toBeGreaterThan(detBase.finishing);
    expect(detFocused.sprintSpeed).toBeGreaterThan(detBase.sprintSpeed);
  });

  it('evaluates squad line stats, tactic affinity, and runs simulateMatch with statFocus cleanly', () => {
    const cy = CLUB_YEAR_BY_KEY['FCB:10-11'];
    const cards = cy.cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
    const used = new Set<string>();
    const resolved = FORMATIONS['4-3-3'].slots.map((slot) => {
      const pick =
        cards.find((c) => !used.has(c.playerId) && c.pos === slot.pos) ||
        cards.find((c) => !used.has(c.playerId) && (slot.pos === 'GK') === (c.pos === 'GK')) ||
        cards[0];
      used.add(pick.playerId);
      const focus: OwnedCard['statFocus'] =
        pick.posGroup === 'GK' ? 'CAT' : pick.posGroup === 'DEF' ? 'SHADOW' : pick.posGroup === 'MID' ? 'ENGINE' : 'HUNTER';
      return {
        slotId: slot.slotId,
        slotPos: slot.pos,
        card: makeOwned(pick.id, 5, focus),
        template: pick,
      };
    });

    const profile = evaluateSquadStatProfile(resolved, 'POSSESSION', 6);
    expect(profile.atk).toBeGreaterThan(80);
    expect(profile.mid).toBeGreaterThan(80);
    expect(profile.def).toBeGreaterThan(78);
    expect(profile.gk).toBeGreaterThan(78);
    expect(profile.tacticAffinityPct).toBeGreaterThanOrEqual(50);
    expect(profile.tacticAffinityPct).toBeLessThanOrEqual(100);

    const toSim = (list: typeof resolved): SimParticipant[] =>
      list.map((r) => ({
        uid: r.card.uid,
        templateId: r.template.id,
        enh: r.card.enh,
        slotPos: r.slotPos,
        group: r.template.posGroup,
        statFocus: r.card.statFocus,
      }));

    const res = simulateMatch(
      {
        name: 'FCB Test',
        clubId: 'FCB',
        tactic: 'POSSESSION',
        formation: '4-3-3',
        setDeckBonus: 6,
        starters: toSim(resolved),
        bench: [],
      },
      {
        name: 'Opponent',
        clubId: 'FCB',
        tactic: 'COUNTER',
        formation: '4-3-3',
        setDeckBonus: 4,
        starters: toSim(resolved),
        bench: [],
      },
      { mode: 'FRIENDLY', isPlayerHome: true }
    );

    expect(res.homeStats.possession + res.awayStats.possession).toBe(100);
    expect(Number.isFinite(res.homeScore)).toBe(true);
    expect(Number.isFinite(res.awayScore)).toBe(true);
  });

  it('enforces realistic multi-season career arcs, class specialization, and weakness-preserving enhancement', () => {
    const messi09 = CATALOG.find((c) => c.id === 'FCB_0809_MES_S')!;
    const messi24 = CATALOG.find((c) => c.id === 'MIA_2024_MES_S')!;
    expect(messi09.stats.pac).toBeGreaterThanOrEqual(94);
    expect(messi24.stats.pac).toBeLessThanOrEqual(75);
    expect(messi24.stats.pas).toBeGreaterThanOrEqual(94);

    const ronaldo08 = CATALOG.find((c) => c.id === 'MUN_0708_RON_S')!;
    const ronaldo18 = CATALOG.find((c) => c.id === 'RMA_1718_RON_S')!;
    expect(ronaldo08.stats.pac).toBeGreaterThan(ronaldo18.stats.pac);
    expect(ronaldo08.stats.dri).toBeGreaterThan(ronaldo18.stats.dri);
    expect(ronaldo18.stats.sho).toBeGreaterThanOrEqual(ronaldo08.stats.sho);

    const modric14 = CATALOG.find((c) => c.id === 'RMA_1314_MOD_S')!;
    const modric22 = CATALOG.find((c) => c.id === 'RMA_2122_MOD_S')!;
    expect(modric14.stats.pac).toBeGreaterThan(modric22.stats.pac);
    expect(modric22.stats.pas).toBeGreaterThanOrEqual(modric14.stats.pas);

    const kroos22 = CATALOG.find((c) => c.id === 'RMA_2122_KRO_S')!;
    expect(kroos22.stats.pac).toBeLessThanOrEqual(60);
    expect(kroos22.stats.pas).toBeGreaterThanOrEqual(95);

    const busquets24 = CATALOG.find((c) => c.id === 'MIA_2024_BUS_S')!;
    expect(busquets24.stats.pac).toBeLessThanOrEqual(50);

    const kane25 = CATALOG.find((c) => c.id === 'BAY_2425_KAN_S')!;
    expect(kane25.stats.pac).toBeLessThanOrEqual(70);
    expect(kane25.stats.pas).toBeGreaterThanOrEqual(89);

    // Weakness-preserving enhancement scaling (+8 Kroos stays slow relative to elite passing)
    const kroosEnh8 = getEffectiveStats(makeOwned(kroos22.id, 8), 0, kroos22.pos);
    const pasGain = kroosEnh8.pas - kroos22.stats.pas;
    const pacGain = kroosEnh8.pac - kroos22.stats.pac;
    expect(pasGain - pacGain).toBeGreaterThanOrEqual(6);

    // Class specialization checks
    const kaneScorer = CATALOG.find((c) => c.playerId === 'kane' && c.cardClass === 'SCORER' && c.clubId === 'BAY') ||
      CATALOG.find((c) => c.cardClass === 'SCORER')!;
    const scorerBase = CATALOG.find(
      (c) => c.cardClass === 'SEASON' && c.clubId === kaneScorer.clubId && c.season === kaneScorer.season && c.playerId === kaneScorer.playerId
    );
    if (scorerBase) {
      expect(kaneScorer.stats.sho - scorerBase.stats.sho).toBeGreaterThan(kaneScorer.stats.def - scorerBase.stats.def);
    }

    const avgOf = (cls: string) => {
      const list = CATALOG.filter((c) => c.cardClass === cls);
      return list.reduce((s, c) => s + c.ovr, 0) / list.length;
    };
    expect(avgOf('ICON')).toBeGreaterThan(avgOf('BALLON'));
    expect(avgOf('BALLON')).toBeGreaterThan(avgOf('PRIME'));
    expect(avgOf('PRIME')).toBeGreaterThan(avgOf('SEASON'));
    expect(avgOf('BALLON')).toBeGreaterThan(avgOf('MVP'));
    expect(avgOf('MVP')).toBeGreaterThan(avgOf('SEASON'));

    // Every catalog card aligns within <= 3.5 OVR of position-weighted stat reality
    for (const tpl of CATALOG) {
      const w = calcPositionOvr(tpl.pos, tpl.stats);
      expect(Math.abs(tpl.ovr - w)).toBeLessThanOrEqual(3.5);
    }
  });

  it('enforces 35-stat precision, physical frame coupling, class differentiation, StatBreakdown & knockout PK', () => {
    const outfieldCount = SUBSTAT_GROUPS.reduce((s, g) => s + g.items.length, 0);
    expect(outfieldCount).toBe(29);
    expect(GK_SUBSTAT_ITEMS.length).toBe(12);

    const juninho = CATALOG.find((c) => c.playerId === 'juninho')!;
    const muller = CATALOG.find((c) => c.playerId === 'muller')!;
    const messi = CATALOG.find((c) => c.playerId === 'messi')!;
    const haaland = CATALOG.find((c) => c.playerId === 'haaland')!;
    const beckham = CATALOG.find((c) => c.playerId === 'beckham')!;
    const gattuso = CATALOG.find((c) => c.playerId === 'gattuso')!;
    const alaba = CATALOG.find((c) => c.playerId === 'alaba')!;

    expect(getDetailedStats(makeOwned(juninho.id, 1)).freeKick).toBeGreaterThanOrEqual(95);
    expect(getDetailedStats(makeOwned(CARD_BY_ID['ICON_JUNINHO'].id, 1)).freeKick).toBeGreaterThanOrEqual(95);
    expect(getDetailedStats(makeOwned(muller.id, 1)).positioning).toBeGreaterThanOrEqual(92);
    expect(getDetailedStats(makeOwned(messi.id, 1)).balance).toBeGreaterThan(
      getDetailedStats(makeOwned(haaland.id, 1)).balance
    );
    expect(getDetailedStats(makeOwned(beckham.id, 1)).crossing).toBeGreaterThan(
      getDetailedStats(makeOwned(haaland.id, 1)).crossing
    );
    expect(getDetailedStats(makeOwned(gattuso.id, 1)).aggression).toBeGreaterThanOrEqual(92);
    expect(getPlayerProfile(alaba).preferredFoot).toBe('LEFT');

    const sakaWk = CATALOG.find((c) => c.playerId === 'saka' && c.cardClass === 'WONDERKID')!;
    const sakaPr = CATALOG.find((c) => c.playerId === 'saka' && c.cardClass === 'PRIME')!;
    expect(getDetailedStats(makeOwned(sakaPr.id, 1)).composure).toBeGreaterThan(
      getDetailedStats(makeOwned(sakaWk.id, 1)).composure
    );

    const kaneCard = makeOwned(CATALOG.find((c) => c.playerId === 'kane' && c.pos === 'ST')!.id, 8, 'FINISHER');
    const brk = getStatBreakdown(kaneCard, 5, 'ST');
    const eff = getEffectiveStats(kaneCard, 5, 'ST');
    expect(brk.sho.total).toBe(eff.sho);
    expect(brk.pac.total).toBe(eff.pac);
    expect(brk.sho.posCore).toBeGreaterThan(0);
    expect(brk.sho.focus).toBeGreaterThan(0);
    expect(brk.sho.deckNet).toBe(5);

    const kaneTpl = CATALOG.find((c) => c.id === kaneCard.templateId)!;
    const hl = getTopAndBottomSubStats(kaneTpl, getDetailedStats(kaneCard, 5, 'ST'));
    expect(hl.top4.length).toBe(4);
    expect(hl.weakest.value).toBeLessThanOrEqual(hl.top4[3].value);

    // Verify knockout simulation with new FK/Cross/PK precision paths
    const cy = CLUB_YEAR_BY_KEY['RMA:23-24'];
    const cyCards = cy.cardIds.map((id) => CARD_BY_ID[id]).filter(Boolean);
    const usedIds = new Set<string>();
    const lineup = FORMATIONS['4-3-3'].slots.map((slot) => {
      const pick =
        cyCards.find((c) => !usedIds.has(c.playerId) && c.pos === slot.pos) ||
        cyCards.find((c) => !usedIds.has(c.playerId) && (slot.pos === 'GK') === (c.pos === 'GK')) ||
        cyCards[0];
      usedIds.add(pick.playerId);
      return {
        uid: `ko_${slot.slotId}`,
        templateId: pick.id,
        enh: 5,
        slotPos: slot.pos,
        group: slot.group,
      };
    });
    const koRes = simulateMatch(
      { name: 'RMA A', clubId: 'RMA', tactic: 'WING_PLAY', formation: '4-3-3', setDeckBonus: 4, starters: lineup, bench: [] },
      { name: 'RMA B', clubId: 'RMA', tactic: 'COUNTER', formation: '4-3-3', setDeckBonus: 4, starters: lineup, bench: [] },
      { mode: 'CUP', knockout: true, isPlayerHome: true }
    );
    expect(koRes.events.length).toBeGreaterThan(5);
    if (koRes.homeScore === koRes.awayScore) {
      expect(koRes.pkScore).toBeDefined();
    }
  });

  it('captures real-life card feel archetypes, multi-era shifts, and computePlayerFeelProfile', () => {
    const ronaldo08Tpl = CATALOG.find((c) => c.id === 'MUN_0708_RON_S')!;
    const ronaldo18Tpl = CATALOG.find((c) => c.id === 'RMA_1718_RON_S')!;
    const messi09Tpl = CATALOG.find((c) => c.id === 'FCB_0809_MES_S')!;
    const messi24Tpl = CATALOG.find((c) => c.id === 'MIA_2024_MES_S')!;
    const haalandTpl = CATALOG.find((c) => c.id === 'MCI_2223_HAA_S')!;
    const vvdTpl = CATALOG.find((c) => c.id === 'LIV_1819_VVD_S')!;
    const busquetsTpl = CATALOG.find((c) => c.id === 'FCB_0809_BUS_S')!;
    const kanteTpl = CATALOG.find((c) => c.id === 'LEI_1516_KAN_S')!;
    const inzaghiTpl = CATALOG.find((c) => c.id === 'ACM_0607_INZ_S')!;
    const mbappeTpl = CATALOG.find((c) => c.playerId === 'mbappe' && c.cardClass === 'SEASON')!;
    const kroosTpl = CATALOG.find((c) => c.id === 'RMA_2122_KRO_S')!;

    const ron08 = getDetailedStats(makeOwned(ronaldo08Tpl.id, 1));
    const ron18 = getDetailedStats(makeOwned(ronaldo18Tpl.id, 1));
    const mes09 = getDetailedStats(makeOwned(messi09Tpl.id, 1));
    const mes24 = getDetailedStats(makeOwned(messi24Tpl.id, 1));
    const haa = getDetailedStats(makeOwned(haalandTpl.id, 1));
    const vvd = getDetailedStats(makeOwned(vvdTpl.id, 1));
    const bus = getDetailedStats(makeOwned(busquetsTpl.id, 1));
    const kan = getDetailedStats(makeOwned(kanteTpl.id, 1));
    const inz = getDetailedStats(makeOwned(inzaghiTpl.id, 1));
    const mbp = getDetailedStats(makeOwned(mbappeTpl.id, 1));
    const kro = getDetailedStats(makeOwned(kroosTpl.id, 1));

    // Real-life archetype truth
    expect(ron08.heading).toBeGreaterThanOrEqual(85);
    expect(ron08.jumping).toBeGreaterThanOrEqual(92);
    expect(haa.heading).toBeGreaterThanOrEqual(88);
    expect(haa.strength).toBeGreaterThanOrEqual(93);
    expect(haa.agility).toBeLessThanOrEqual(78);
    expect(vvd.composure).toBeGreaterThanOrEqual(90);
    expect(vvd.reactions).toBeGreaterThanOrEqual(89);
    expect(vvd.aggression).toBeLessThanOrEqual(86);
    expect(bus.composure).toBeGreaterThanOrEqual(92);
    expect(bus.aggression).toBeLessThanOrEqual(80);
    expect(kan.stamina).toBeGreaterThanOrEqual(95);
    expect(kan.interceptions).toBeGreaterThanOrEqual(94);
    expect(kan.heading).toBeLessThanOrEqual(68);
    expect(inz.positioning).toBeGreaterThanOrEqual(95);
    expect(inz.reactions).toBeGreaterThanOrEqual(92);
    expect(inz.longShots).toBeLessThanOrEqual(72);

    // Multi-era shifts
    expect(ron08.dribbling).toBeGreaterThan(ron18.dribbling);
    expect(ron08.agility).toBeGreaterThan(ron18.agility);
    expect(ron18.heading).toBeGreaterThan(ron08.heading);
    expect(ron18.positioning).toBeGreaterThan(ron08.positioning);
    expect(mes09.sprintSpeed).toBeGreaterThan(mes24.sprintSpeed);
    expect(mes24.freeKick).toBeGreaterThanOrEqual(mes09.freeKick);
    expect(mes24.vision).toBeGreaterThanOrEqual(mes09.vision);

    // 4-meter feel profile contrast
    const mesFeel = computePlayerFeelProfile(messi09Tpl, mes09, getPlayerProfile(messi09Tpl));
    const haaFeel = computePlayerFeelProfile(haalandTpl, haa, getPlayerProfile(haalandTpl));
    const mbpFeel = computePlayerFeelProfile(mbappeTpl, mbp, getPlayerProfile(mbappeTpl));
    const kroFeel = computePlayerFeelProfile(kroosTpl, kro, getPlayerProfile(kroosTpl));
    const getM = (fp: typeof mesFeel, k: 'dribble' | 'pace' | 'physical' | 'kick') =>
      fp.meters.find((m) => m.key === k)!.score;

    expect(getM(mesFeel, 'dribble')).toBeGreaterThan(getM(haaFeel, 'dribble') + 15);
    expect(getM(haaFeel, 'physical')).toBeGreaterThan(getM(mesFeel, 'physical') + 20);
    expect(getM(mbpFeel, 'pace')).toBeGreaterThan(getM(kroFeel, 'pace') + 25);

    // Core 20 multi-era feel & newly calibrated stars (Priority 3)
    const giggs96 = CATALOG.find((c) => c.id === 'MUN_9596_GIG_S')!;
    const giggs09 = CATALOG.find((c) => c.id === 'MUN_0809_GIG_S')!;
    const giggs96Det = getDetailedStats(makeOwned(giggs96.id, 1));
    const giggs09Det = getDetailedStats(makeOwned(giggs09.id, 1));
    expect(giggs96Det.sprintSpeed).toBeGreaterThan(giggs09Det.sprintSpeed);
    expect(giggs09Det.shortPass).toBeGreaterThanOrEqual(giggs96Det.shortPass);

    const derossiTpl = CATALOG.find((c) => c.playerId === 'derossi' && c.cardClass === 'SEASON')!;
    const owenTpl = CATALOG.find((c) => c.playerId === 'owen' && c.cardClass === 'SEASON')!;
    const canizaresTpl = CATALOG.find((c) => c.playerId === 'canizares' && c.cardClass === 'SEASON')!;
    const handanovicTpl = CATALOG.find((c) => c.playerId === 'handanovic' && c.cardClass === 'SEASON')!;

    expect(getPlayerProfile(derossiTpl).archetype).toContain('로마');
    expect(getDetailedStats(makeOwned(derossiTpl.id, 1)).aggression).toBeGreaterThanOrEqual(88);
    expect(getDetailedStats(makeOwned(derossiTpl.id, 1)).tackling).toBeGreaterThanOrEqual(86);
    expect(getPlayerProfile(owenTpl).archetype).toContain('원더보이');
    expect(getDetailedStats(makeOwned(owenTpl.id, 1)).acceleration).toBeGreaterThanOrEqual(90);
    expect(getPlayerProfile(canizaresTpl).archetype).toContain('메스타야');
    expect(getPlayerProfile(handanovicTpl).archetype).toContain('PK');
  });

  it('supports MULTI_CLASS_SPECIAL pack, rich player variants, and new class theme chemistries', () => {
    const variantSet = new Set(['WONDERKID', 'PRIME', 'CLUTCH', 'CAPTAIN', 'RETRO']);
    const pack = openPack('MULTI_CLASS_SPECIAL');
    expect(pack.templates.length).toBe(5);
    expect(pack.templates.filter((t) => variantSet.has(t.cardClass)).length).toBeGreaterThanOrEqual(2);

    for (const pid of ['messi', 'ronaldo', 'son', 'modric', 'bale', 'debruyne', 'salah']) {
      const versions = CATALOG.filter((c) => c.playerId === pid);
      expect(versions.length).toBeGreaterThanOrEqual(4);
      expect(new Set(versions.map((v) => v.cardClass)).size).toBeGreaterThanOrEqual(3);
    }

    const wkCards = CATALOG.filter((c) => c.cardClass === 'WONDERKID').slice(0, 4);
    const clutchCards = CATALOG.filter((c) => c.cardClass === 'CLUTCH' || c.cardClass === 'CAPTAIN').slice(0, 4);
    const mixedLineup = [...wkCards, ...clutchCards].map((tpl, i) => ({
      slotId: `s${i}`,
      slotPos: tpl.pos,
      card: makeOwned(tpl.id, 3),
      template: tpl,
    }));
    const deck = evaluateSetDecks(mixedLineup);
    expect(deck.activeEffects.some((e) => e.id === 'theme:NEXTGEN_SURGE')).toBe(true);
    expect(deck.activeEffects.some((e) => e.id === 'theme:BIG_MATCH_ROYAL')).toBe(true);
  });
});
