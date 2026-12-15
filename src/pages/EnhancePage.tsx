import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  FileText,
  Flame,
  Hammer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import { CARD_BY_ID } from '../data/catalog';
import { getRecommendedStatFocuses } from '../data/playerProfiles';
import { SKILLS } from '../data/skills';
import { TRAITS, getRecommendedTraitsForPos } from '../data/traits';
import {
  getEffectiveOvr,
  getEffectiveSkillId,
  getEffectiveSkillLevel,
  getEffectiveStats,
  getEnhPositionBonus,
  getEnhTier,
  getEnhTierLabel,
} from '../engine/cards';
import {
  SUBSTAT_LABEL_MAP,
  computeDetailedStats,
  getMainStatLabels,
  getStatFocusMultiplier,
  getStatTier,
} from '../engine/statDetails';
import {
  EnhanceMaterialStrategy,
  EnhanceOutcome,
  calcEnhanceFeeBp,
  calcEnhanceSuccessRate,
  calcMaterialGauge,
  calcMaterialGaugeSingle,
  calcSamePlayerRateBonus,
  getDropRange,
  isSafeEnhance,
} from '../engine/enhance';
import { getCardMarketPrice, selectCheapestFodderBundle } from '../engine/market';
import { playEnhanceCharge, playEnhanceFail, playEnhanceSuccess, playEnhanceTick } from '../engine/sound';
import {
  MANUAL_PACK_BP_COST,
  MAX_SKILL_TRAIN_LV,
  getCompatibleSkills,
  getSkillChangeCost,
  getSkillTrainCost,
  getStatFocusCost,
  getTraitCost,
  getUnlockedTraitSlots,
} from '../engine/training';
import { useGame } from '../store/gameStore';
import { SkillId, TraitId } from '../types/game';
import { PlayerCard } from '../components/PlayerCard';
import { SkillBadge } from '../components/SkillBadge';

export const EnhancePage: React.FC = () => {
  const {
    state,
    codexReport,
    enhanceTargetUid,
    setEnhanceTargetUid,
    runEnhance,
    runSafeChainEnhance,
    recoverEnhance,
    autoPickMaterials,
    listCardForSale,
    buyFodderBundleAction,
    setActiveTab,
    trainCardSkillAction,
    changeCardSkillAction,
    applyCardTraitAction,
    applyCardStatFocusAction,
    buyTrainManualsAction,
    notify,
  } = useGame();

  const [labTab, setLabTab] = useState<'enhance' | 'training'>('enhance');
  const [materialUids, setMaterialUids] = useState<string[]>([]);
  const [useProtection, setUseProtection] = useState<boolean>(false);
  const [lastOutcome, setLastOutcome] = useState<(EnhanceOutcome & { targetUid?: string }) | null>(null);
  const [animState, setAnimState] = useState<'idle' | 'rolling' | 'ok' | 'fail'>('idle');
  const [chargeProgress, setChargeProgress] = useState(0);
  const [searchQ, setSearchQ] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState<SkillId | ''>('');
  const [selectedTraitBySlot, setSelectedTraitBySlot] = useState<[TraitId, TraitId]>(['CLUTCH_FINISHER', 'IRON_LUNGS']);
  const rollTicksRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rollMainRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearRollTimers = () => {
    for (const t of rollTicksRef.current) clearTimeout(t);
    rollTicksRef.current = [];
    if (rollMainRef.current) {
      clearTimeout(rollMainRef.current);
      rollMainRef.current = null;
    }
  };

  useEffect(() => clearRollTimers, []);

  const cards = state?.cards || [];
  const starters = state?.starters || {};
  const bench = state?.bench || [];
  const marketTrends = state?.marketTrends || {};

  const equippedSet = useMemo(
    () => new Set([...Object.values(starters), ...bench]),
    [starters, bench]
  );

  const targetCard = useMemo(() => {
    if (enhanceTargetUid) {
      const found = cards.find((c) => c.uid === enhanceTargetUid);
      if (found) return found;
    }
    return cards.slice().sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a))[0] || null;
  }, [enhanceTargetUid, cards]);

  const targetTpl = targetCard ? CARD_BY_ID[targetCard.templateId] : undefined;

  useEffect(() => {
    clearRollTimers();
    setMaterialUids([]);
    setLastOutcome(null);
    setAnimState('idle');
    setChargeProgress(0);
    if (targetCard && targetTpl) {
      const compat = getCompatibleSkills(targetTpl.posGroup);
      const curSkill = getEffectiveSkillId(targetCard, targetTpl);
      setSelectedSkillId(compat.find((s) => s !== curSkill) || compat[0] || curSkill);
      const recs = getRecommendedTraitsForPos(targetTpl.posGroup);
      setSelectedTraitBySlot([recs[0]?.id || 'BIG_MATCH', recs[1]?.id || 'SKILL_SURGE']);
    }
  }, [targetCard?.uid]);

  useEffect(() => {
    if (state && state.protTickets <= 0 && useProtection) {
      setUseProtection(false);
    }
  }, [state?.protTickets, useProtection]);

  const materialCards = useMemo(
    () =>
      materialUids
        .map((u) => cards.find((c) => c.uid === u))
        .filter((c): c is NonNullable<typeof c> => Boolean(c && c.uid !== targetCard?.uid && !c.locked)),
    [materialUids, cards, targetCard?.uid]
  );

  const allFodderPool = useMemo(() => {
    return cards
      .filter((c) => {
        if (!targetCard || c.uid === targetCard.uid || c.locked || equippedSet.has(c.uid)) return false;
        return Boolean(CARD_BY_ID[c.templateId]);
      })
      .sort((a, b) => {
        const ta = CARD_BY_ID[a.templateId]!;
        const tb = CARD_BY_ID[b.templateId]!;
        const sameA = targetTpl && ta.playerId === targetTpl.playerId ? 1 : 0;
        const sameB = targetTpl && tb.playerId === targetTpl.playerId ? 1 : 0;
        return sameB - sameA || getEffectiveOvr(a) - getEffectiveOvr(b);
      });
  }, [cards, targetCard, targetTpl, equippedSet]);

  const fodderPool = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return allFodderPool;
    return allFodderPool.filter((c) => {
      const tpl = CARD_BY_ID[c.templateId];
      return Boolean(tpl && (tpl.name.toLowerCase().includes(q) || tpl.clubId.toLowerCase().includes(q)));
    });
  }, [allFodderPool, searchQ]);

  const samePlayerFodderCount = useMemo(
    () =>
      targetTpl
        ? allFodderPool.filter((c) => CARD_BY_ID[c.templateId]?.playerId === targetTpl.playerId).length
        : 0,
    [allFodderPool, targetTpl]
  );

  const targetPickerList = useMemo(
    () =>
      cards.slice().sort((a, b) => {
        const eqA = equippedSet.has(a.uid) ? 1 : 0;
        const eqB = equippedSet.has(b.uid) ? 1 : 0;
        return eqB - eqA || getEffectiveOvr(b) - getEffectiveOvr(a);
      }),
    [cards, equippedSet]
  );

  if (!state) return null;

  const codexRateBonus = codexReport?.buffs.enhanceRateBonus || 0;
  const gauge = targetCard ? calcMaterialGauge(targetCard, materialCards) : 0;
  const samePlayerRateBonus = targetCard
    ? calcSamePlayerRateBonus(targetCard, materialCards, gauge)
    : 0;
  const successRate = targetCard
    ? calcEnhanceSuccessRate(
        targetCard.enh,
        gauge,
        targetCard.failBonus || 0,
        codexRateBonus,
        samePlayerRateBonus
      )
    : 0;
  const feeBp = targetCard ? calcEnhanceFeeBp(targetCard) : 0;

  const curOvr = targetCard ? getEffectiveOvr(targetCard) : 0;
  const nextOvr = targetCard
    ? getEffectiveOvr({ templateId: targetCard.templateId, enh: Math.min(10, targetCard.enh + 1) })
    : 0;
  const curStats = targetCard ? getEffectiveStats(targetCard) : null;
  const nextStats = targetCard
    ? getEffectiveStats({
        templateId: targetCard.templateId,
        enh: Math.min(10, targetCard.enh + 1),
        statFocus: targetCard.statFocus,
      })
    : null;
  const mainStatLabels = targetTpl ? getMainStatLabels(targetTpl.posGroup) : [];
  const nextSubGains =
    targetCard && targetTpl && curStats && nextStats && targetCard.enh < 10
      ? (() => {
          const curDet = computeDetailedStats(targetTpl, curStats, targetCard.enh, targetCard.statFocus);
          const nextDet = computeDetailedStats(targetTpl, nextStats, targetCard.enh + 1, targetCard.statFocus);
          return (Object.keys(SUBSTAT_LABEL_MAP) as (keyof typeof curDet)[])
            .filter((k) => (targetTpl.posGroup === 'GK' ? true : !k.startsWith('gk')))
            .map((k) => ({ key: k, label: SUBSTAT_LABEL_MAP[k], delta: nextDet[k] - curDet[k] }))
            .filter((x) => x.delta > 0)
            .sort((a, b) => b.delta - a.delta)
            .slice(0, 4);
        })()
      : [];
  const nextPosCoreBonus =
    targetCard && targetTpl && targetCard.enh + 1 >= 5 && [5, 8, 10].includes(targetCard.enh + 1)
      ? getEnhPositionBonus(targetTpl.pos, targetCard.enh + 1)
      : null;
  const focusCost = getStatFocusCost();

  const curMarketVal = targetTpl && targetCard ? getCardMarketPrice(targetTpl, targetCard.enh, marketTrends, state.marketTheme) : 0;
  const nextMarketVal =
    targetTpl && targetCard ? getCardMarketPrice(targetTpl, Math.min(10, targetCard.enh + 1), marketTrends, state.marketTheme) : 0;

  const idealTierBounds: [number, number] =
    curOvr < 87 ? [80, 83] : curOvr < 94 ? [84, 86] : curOvr < 101 ? [87, 89] : [90, 95];
  const quickFodderBundle = selectCheapestFodderBundle(
    idealTierBounds[0],
    idealTierBounds[1],
    5,
    marketTrends,
    state.marketTheme
  );

  const toggleMaterial = (uid: string) => {
    if (animState === 'rolling') return;
    setLastOutcome(null);
    setMaterialUids((prev) => {
      if (prev.includes(uid)) return prev.filter((x) => x !== uid);
      if (prev.length >= 5) {
        notify('강화 재료는 최대 5장까지 투입할 수 있습니다.', 'warn');
        return prev;
      }
      return [...prev, uid];
    });
  };

  const handleAutoMaterials = (strategy: EnhanceMaterialStrategy = 'CHEAPEST') => {
    if (!targetCard || animState === 'rolling') return;
    setLastOutcome(null);
    const picked = autoPickMaterials(targetCard.uid, strategy);
    if (!picked.length) {
      notify(
        strategy === 'FODDER_ONLY'
          ? '투입 가능한 저OVR 시즌 재료 카드가 없습니다.'
          : '투입 가능한 대기 재료 카드가 없습니다. 이적시장/팩에서 재료를 보급하세요.',
        'warn'
      );
      return;
    }
    setMaterialUids(picked);
  };

  const handleSafeChainEnhance = () => {
    if (!targetCard || targetCard.enh >= 4 || animState === 'rolling') return;
    setLastOutcome(null);
    const res = runSafeChainEnhance(targetCard.uid);
    if (!res) return;
    setMaterialUids([]);
    if (res.endEnh > res.startEnh) {
      playEnhanceSuccess(res.endEnh, state.settings.soundEnabled !== false);
      setAnimState('ok');
      setLastOutcome({
        targetUid: targetCard.uid,
        success: true,
        prevEnh: res.startEnh,
        nextEnh: res.endEnh,
        droppedBy: 0,
        protectedUsed: false,
        newFailBonus: 0,
        canRecover: false,
        recoveryTargetEnh: res.endEnh,
        recoveryCostBp: 0,
        rateUsed: 100,
        consumedUids: [],
      });
    }
  };

  const handleExecute = () => {
    if (!targetCard || !materialCards.length || animState === 'rolling') return;
    clearRollTimers();
    setLastOutcome(null);
    const activeUid = targetCard.uid;
    const activeName = targetTpl?.name;
    const activeMatUids = materialCards.map((c) => c.uid);
    const activeUseProt = useProtection && state.protTickets > 0;
    const soundOn = state.settings.soundEnabled !== false;
    const isHighStakes = targetCard.enh >= 4;
    playEnhanceCharge(soundOn);
    const delay = state.settings.fastAnim ? 120 : isHighStakes ? 1120 : 540;
    setAnimState('rolling');
    setChargeProgress(15);

    if (!state.settings.fastAnim) {
      const steps = isHighStakes ? [320, 620, 900] : [200, 380];
      steps.forEach((ms, i) => {
        rollTicksRef.current.push(
          setTimeout(() => {
            playEnhanceTick(i + 1, isHighStakes, soundOn);
            setChargeProgress(Math.min(95, Math.round(((i + 2) / (steps.length + 1)) * 100)));
          }, ms)
        );
      });
    }

    rollMainRef.current = setTimeout(() => {
      clearRollTimers();
      setChargeProgress(100);
      const outcome = runEnhance(activeUid, activeMatUids, activeUseProt);
      if (!outcome) {
        setAnimState('idle');
        return;
      }
      setMaterialUids([]);
      setLastOutcome({ ...outcome, targetUid: activeUid });
      setAnimState(outcome.success ? 'ok' : 'fail');
      if (outcome.success) {
        playEnhanceSuccess(outcome.nextEnh, soundOn);
        notify(`🔥 강화 성공! ${activeName} +${outcome.nextEnh} (${getEnhTierLabel(outcome.nextEnh)}) 달성!`, 'success');
      } else {
        playEnhanceFail(outcome.protectedUsed, soundOn);
        if (outcome.protectedUsed) {
          notify(`🛡️ 강화 보호권 발동! +${outcome.prevEnh} 단계가 보존되었습니다.`, 'info');
        } else if (outcome.droppedBy > 0) {
          notify(`강화 실패... +${outcome.prevEnh} → +${outcome.nextEnh} 하락`, 'error');
        } else {
          notify(`안전 구간 실패 (단계 유지 · 다음 확률 +5% 누적)`, 'warn');
        }
      }
    }, delay);
  };

  const safe = targetCard ? isSafeEnhance(targetCard.enh) : true;
  const [minDrop, maxDrop] = targetCard ? getDropRange(targetCard.enh) : [0, 0];
  const willAwakenSkill = targetCard && targetTpl && targetCard.enh === 7 && getEffectiveSkillLevel(targetCard, targetTpl) < 5;

  const trainCost = targetCard ? getSkillTrainCost(targetCard.skillTrainLv || 0) : null;
  const changeCost = getSkillChangeCost();
  const rndTraitCost = getTraitCost('RANDOM');
  const tgtTraitCost = getTraitCost('TARGET');

  return (
    <div className="page-stack">
      <div className="subtab-bar wrap-head">
        <div className="row-btns">
          <button
            type="button"
            className={`subtab-btn ${labTab === 'enhance' ? 'active' : ''}`}
            onClick={() => setLabTab('enhance')}
          >
            <Hammer size={16} /> 강화실 (은카/금카)
          </button>
          <button
            type="button"
            className={`subtab-btn ${labTab === 'training' ? 'active' : ''}`}
            onClick={() => setLabTab('training')}
          >
            <BookOpen size={16} /> 스킬 훈련 · 보조 특성
          </button>
        </div>
        <div className="manual-quick-bar">
          <span className="prot-pill">
            <FileText size={14} /> 훈련 교본 <b>{state.trainManuals ?? 0}</b>개
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            disabled={state.bp < MANUAL_PACK_BP_COST}
            onClick={() => buyTrainManualsAction(1)}
          >
            +1 구매 ({(MANUAL_PACK_BP_COST / 1000).toFixed(0)}K)
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            disabled={state.bp < MANUAL_PACK_BP_COST * 5}
            onClick={() => buyTrainManualsAction(5)}
          >
            +5 구매 ({(MANUAL_PACK_BP_COST * 5 / 1000).toFixed(0)}K)
          </button>
        </div>
      </div>

      <div className="page-grid enh-grid">
        {/* Left Column: Enhancement Chamber OR Skill/Trait Lab */}
        <div className="col-main">
          {labTab === 'enhance' ? (
            <>
              <section className="card-panel enh-chamber">
                <div className="panel-head">
                  <div>
                    <h2>강화실 · 은카(+5) / 금카(+8) 도전</h2>
                  </div>
                  <div className="prot-pill">
                    <ShieldCheck size={15} /> 보호권 <b>{state.protTickets}</b>개
                  </div>
                </div>

                {targetCard && targetTpl ? (
                  <>
                    <div
                      className={`enh-stage tier-${getEnhTier(targetCard.enh).toLowerCase()} ${animState} ${
                        animState === 'ok' ? 'enh-fx-burst' : animState === 'fail' ? 'enh-fx-shake' : ''
                      }`}
                    >
                      <div className="enh-card-focus">
                        <PlayerCard card={targetCard} template={targetTpl} size="lg" />
                        {equippedSet.has(targetCard.uid) && (
                          <span className="equipped-ribbon">스쿼드 출전중</span>
                        )}
                        {animState === 'rolling' && (
                          <div className="enh-suspense-bar">
                            <b>
                              {targetCard.enh === 4
                                ? '✨ 은카 (+5) 승격 도전!'
                                : targetCard.enh === 7
                                ? '👑 금카 (+8) 각성 도전!'
                                : targetCard.enh === 9
                                ? '🔥 신화 (+10) 최고 단계 도전!'
                                : `+${targetCard.enh + 1} 강화 응축 중...`}
                            </b>
                            <div className="esb-track">
                              <div className="esb-fill" style={{ width: `${chargeProgress}%` }} />
                            </div>
                          </div>
                        )}
                        {animState === 'ok' && lastOutcome?.success && lastOutcome.nextEnh >= 5 && (
                          <div className="enh-celebration-stamp">
                            {lastOutcome.nextEnh >= 10
                              ? 'MYTHIC +10!'
                              : lastOutcome.nextEnh >= 8
                              ? 'GOLD +8!'
                              : `SILVER +${lastOutcome.nextEnh}!`}
                          </div>
                        )}
                      </div>

                      <div className="enh-delta-panel">
                        <div className="enh-step-banner">
                          <span className="enh-lv-pill">+{targetCard.enh} ({getEnhTierLabel(targetCard.enh)})</span>
                          <ArrowRight size={18} />
                          <span className="enh-lv-pill next">
                            {targetCard.enh >= 10
                              ? 'MAX +10'
                              : `+${targetCard.enh + 1} (${getEnhTierLabel(targetCard.enh + 1)})`}
                          </span>
                        </div>

                        <div className="enh-kv">
                          <span>OVR 변화</span>
                          <b>
                            {curOvr} → <em className="up">{nextOvr} (+{nextOvr - curOvr})</em>
                          </b>
                        </div>
                        <div className="enh-kv">
                          <span>이적시장 가치</span>
                          <b>
                            {curMarketVal.toLocaleString()} →{' '}
                            <em className="gold">{nextMarketVal.toLocaleString()} BP</em>
                          </b>
                        </div>
                        {curStats && nextStats && targetCard.enh < 10 && (
                          <>
                            <div className="enh-stat-preview">
                              {mainStatLabels.map((m) => {
                                const curV = curStats[m.key];
                                const nextV = nextStats[m.key];
                                const delta = nextV - curV;
                                return (
                                  <span key={m.key} className="esp-item">
                                    <small>{m.short}</small>
                                    <b className={getStatTier(nextV).className}>{curV}</b>
                                    {delta > 0 && <em className="up">+{delta}</em>}
                                  </span>
                                );
                              })}
                            </div>
                            {nextSubGains.length > 0 && (
                              <div className="enh-sub-preview">
                                <small className="muted">
                                  세부 핵심 상승{nextPosCoreBonus ? ` (+${targetCard.enh + 1}강 코어 점프!)` : ':'}
                                </small>
                                <div className="row-btns">
                                  {nextSubGains.map((g) => (
                                    <span key={g.key} className="tag-pill up">
                                      {g.label} +{g.delta}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                        <div className="enh-kv">
                          <span>실패 리스크</span>
                          {safe ? (
                            <b className="up">안전 구간 (하락 없음 · 실패 보정 +5%)</b>
                          ) : (
                            <b className="dn">
                              실패 시 {minDrop === maxDrop ? `${minDrop}` : `${minDrop}~${maxDrop}`}단계 하락
                            </b>
                          )}
                        </div>
                        {willAwakenSkill && (
                          <div className="enh-awake-tip">
                            <Sparkles size={14} /> +8 금카 달성 시 <b>고유 스킬 각성 (+1 Lv)</b> 해금!
                          </div>
                        )}

                        <div className="gauge-box">
                          <div className="gauge-head">
                            <span>
                              재료 게이지 ({gauge.toFixed(2)} / 5.00 칸)
                              {samePlayerFodderCount > 0 && (
                                <small className="gold"> · 동일 선수 재료 {samePlayerFodderCount}장 보유</small>
                              )}
                            </span>
                            <b className="rate-num">
                              성공 확률 {successRate}%
                              {(targetCard.failBonus > 0 || codexRateBonus > 0 || samePlayerRateBonus > 0) && (
                                <small className="up">
                                  {' '}
                                  ({[
                                    targetCard.failBonus > 0 ? `실패+${targetCard.failBonus}%` : '',
                                    codexRateBonus > 0 ? `도감+${codexRateBonus}%` : '',
                                    samePlayerRateBonus > 0 ? `동일선수+${samePlayerRateBonus}%` : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')})
                                </small>
                              )}
                            </b>
                          </div>
                          <div className="gauge-bars">
                            {[1, 2, 3, 4, 5].map((barIdx) => {
                              const fillPct = Math.max(0, Math.min(100, (gauge - (barIdx - 1)) * 100));
                              return (
                                <div key={barIdx} className="g-bar-seg">
                                  <div className="g-bar-fill" style={{ width: `${fillPct}%` }} />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mat-slots-row">
                      {[0, 1, 2, 3, 4].map((idx) => {
                        const mCard = materialCards[idx];
                        const mTpl = mCard ? CARD_BY_ID[mCard.templateId] : undefined;
                        return (
                          <div key={idx} className="mat-slot">
                            {mCard && mTpl ? (
                              <PlayerCard
                                card={mCard}
                                template={mTpl}
                                size="xs"
                                badgeText={`+${calcMaterialGaugeSingle(targetCard, mCard).toFixed(1)}`}
                                onClick={() => toggleMaterial(mCard.uid)}
                              />
                            ) : (
                              <div className="mat-slot-empty">+</div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="enh-controls">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={animState === 'rolling'}
                        onClick={() => handleAutoMaterials('CHEAPEST')}
                      >
                        <Wand2 size={14} /> 가성비 자동
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={animState === 'rolling' || samePlayerFodderCount === 0}
                        title="동일 선수(다른 시즌·클래스 포함) 우선 투입 시 최대 +10% 성공 보너스"
                        onClick={() => handleAutoMaterials('SAME_PLAYER')}
                      >
                        <Sparkles size={14} /> 동일선수 확률↑ ({samePlayerFodderCount})
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={animState === 'rolling'}
                        onClick={() => handleAutoMaterials('FODDER_ONLY')}
                        title="아이콘·수상카드·동일선수를 보호하고 일반 저OVR 재료만 사용"
                      >
                        저OVR 재료만
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setMaterialUids([])}
                        disabled={animState === 'rolling' || !materialUids.length}
                      >
                        비우기
                      </button>

                      {targetCard.enh < 4 && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm enh-chain-btn"
                          disabled={animState === 'rolling' || allFodderPool.length === 0 || state.bp < feeBp}
                          title="+1~+3 안전 구간을 원클릭으로 연속 강화해 +4 직행"
                          onClick={handleSafeChainEnhance}
                        >
                          <Flame size={14} /> +4 안전 직행
                        </button>
                      )}

                      {!safe && (
                        <button
                          type="button"
                          className={`chip-btn prot-toggle ${useProtection && state.protTickets > 0 ? 'active' : ''}`}
                          disabled={animState === 'rolling' || state.protTickets <= 0}
                          onClick={() => setUseProtection((p) => !p)}
                        >
                          <ShieldCheck size={14} /> 보호권 사용 ({state.protTickets})
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn-primary btn-lg grow-btn"
                        disabled={
                          targetCard.enh >= 10 ||
                          materialCards.length === 0 ||
                          state.bp < feeBp ||
                          animState === 'rolling'
                        }
                        onClick={handleExecute}
                      >
                        <Flame size={17} />
                        {animState === 'rolling'
                          ? '강화 진행 중...'
                          : targetCard.enh >= 10
                          ? '최고 단계 도달'
                          : `강화 시도 (${feeBp.toLocaleString()} BP)`}
                      </button>
                    </div>

                    {lastOutcome && lastOutcome.targetUid === targetCard.uid && (
                      <div
                        className={`enh-result-banner ${lastOutcome.success ? 'ok' : 'fail'} ${
                          lastOutcome.success && lastOutcome.nextEnh >= 10
                            ? 'enh-celebration-card tier-mythic'
                            : lastOutcome.success && lastOutcome.nextEnh >= 8
                            ? 'enh-celebration-card tier-gold'
                            : lastOutcome.success && lastOutcome.nextEnh >= 5
                            ? 'enh-celebration-card tier-silver'
                            : ''
                        }`}
                      >
                        {lastOutcome.success ? (
                          <div className="erb-row">
                            <div>
                              <b>
                                {lastOutcome.nextEnh >= 10
                                  ? '👑 +10 신화 카드 각성!'
                                  : lastOutcome.nextEnh >= 8
                                  ? `🌟 +${lastOutcome.nextEnh} 금카 대성공!`
                                  : lastOutcome.nextEnh >= 5
                                  ? `💎 +${lastOutcome.nextEnh} 은카 승격!`
                                  : `🎉 +${lastOutcome.nextEnh} 강화 성공!`}
                              </b>
                              <small>
                                현재 OVR {curOvr} · 예상 시세 {curMarketVal.toLocaleString()} BP
                                {lastOutcome.nextEnh === 8 ? ' · 고유 스킬 Lv.+1 해금!' : ''}
                              </small>
                            </div>
                            {!equippedSet.has(targetCard.uid) && !targetCard.locked && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  if (listCardForSale(targetCard.uid)) setLastOutcome(null);
                                }}
                              >
                                <TrendingUp size={14} /> 이적시장 판매 등록
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="erb-row">
                            <div>
                              <b>
                                <AlertTriangle size={15} />{' '}
                                {lastOutcome.protectedUsed
                                  ? '강화 실패 (보호권으로 단계 유지)'
                                  : lastOutcome.droppedBy > 0
                                  ? `강화 실패 (+${lastOutcome.prevEnh} → +${lastOutcome.nextEnh} 하락)`
                                  : '안전 구간 실패 (단계 유지 · 다음 확률 +5%)'}
                              </b>
                            </div>
                            {lastOutcome.canRecover && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={state.bp < lastOutcome.recoveryCostBp}
                                onClick={() => {
                                  if (recoverEnhance(targetCard.uid, lastOutcome.recoveryCostBp)) {
                                    setLastOutcome(null);
                                  }
                                }}
                              >
                                <RotateCcw size={14} /> 1단계 즉시 복구 ({lastOutcome.recoveryCostBp.toLocaleString()} BP)
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="muted">강화할 카드를 선택해 주세요.</p>
                )}
              </section>

              <section className="card-panel">
                <div className="panel-head wrap-head">
                  <h3>강화 재료 선택 (잠금·출전중 자동 제외 · 같은 선수 1.5배)</h3>
                  <div className="row-btns">
                    {quickFodderBundle.items.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        disabled={state.bp < quickFodderBundle.totalPrice}
                        onClick={() => buyFodderBundleAction(idealTierBounds[0], idealTierBounds[1], 5)}
                      >
                        +5장 즉시 보급 (OVR {idealTierBounds[0]}~{idealTierBounds[1]} ·{' '}
                        {quickFodderBundle.totalPrice.toLocaleString()} BP)
                      </button>
                    )}
                    <input
                      type="search"
                      className="text-input sm"
                      placeholder="재료 선수/구단 검색..."
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                    />
                  </div>
                </div>
                <div className="card-pick-grid">
                  {fodderPool.slice(0, 30).map((card) => {
                    const tpl = CARD_BY_ID[card.templateId]!;
                    const sel = materialUids.includes(card.uid);
                    const bars = targetCard ? calcMaterialGaugeSingle(targetCard, card) : 0;
                    const isSame = targetTpl && tpl.playerId === targetTpl.playerId;
                    return (
                      <PlayerCard
                        key={card.uid}
                        card={card}
                        template={tpl}
                        size="sm"
                        selected={sel}
                        badgeText={isSame ? `1.5x +${bars.toFixed(1)}` : `+${bars.toFixed(1)}칸`}
                        onClick={() => toggleMaterial(card.uid)}
                      />
                    );
                  })}
                  {fodderPool.length === 0 && (
                    <div className="empty-box">
                      <p className="muted small">투입할 대기 재료 카드가 없습니다.</p>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setActiveTab('market')}
                      >
                        상점/이적시장에서 재료 구하기 →
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            /* TRAINING & AUXILIARY TRAITS LAB */
            <section className="card-panel training-lab-panel">
              <div className="panel-head">
                <div>
                  <h2>고유 스킬 훈련 · 보조 특성 각인</h2>
                </div>
              </div>

              {targetCard && targetTpl ? (
                <div className="train-lab-body">
                  <div className="train-hero">
                    <PlayerCard card={targetCard} template={targetTpl} size="md" />
                    <div className="train-hero-info">
                      <h3>{targetTpl.name} <small className="gold">+{targetCard.enh}</small></h3>
                      {(() => {
                        const effId = getEffectiveSkillId(targetCard, targetTpl);
                        const effLv = getEffectiveSkillLevel(targetCard, targetTpl);
                        return (
                          <>
                            <SkillBadge skillId={effId} level={effLv} />
                            <p className="small muted">
                              기본 Lv.{targetTpl.skillLv} + 훈련 +{targetCard.skillTrainLv || 0} (최대 +{MAX_SKILL_TRAIN_LV})
                              {targetCard.enh >= 8 ? ' + 금카각성 +1' : ''}
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Skill Upgrade */}
                  <div className="train-sub-box">
                    <div className="panel-head">
                      <h4>1. 고유 스킬 레벨 훈련 (100% 확정)</h4>
                      <span className="tag-pill">
                        훈련 단계 {targetCard.skillTrainLv || 0} / {MAX_SKILL_TRAIN_LV}
                      </span>
                    </div>
                    {trainCost ? (
                      <div className="row-btns">
                        <span className="small muted">
                          필요 재화: {trainCost.bp.toLocaleString()} BP + 교본 {trainCost.manuals}개
                        </span>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={state.bp < trainCost.bp || state.trainManuals < trainCost.manuals}
                          onClick={() => trainCardSkillAction(targetCard.uid)}
                        >
                          <Sparkles size={14} /> 스킬 레벨 +1 훈련
                        </button>
                      </div>
                    ) : (
                      <p className="up small">최고 스킬 훈련 단계(+2)를 완료했습니다!</p>
                    )}
                  </div>

                  {/* Compatible Skill Change */}
                  <div className="train-sub-box">
                    <div className="panel-head">
                      <h4>2. 포지션 맞춤 고유 스킬 변경</h4>
                      <span className="muted small">
                        {changeCost.bp.toLocaleString()} BP + 교본 {changeCost.manuals}개
                      </span>
                    </div>
                    <div className="row-btns">
                      <select
                        aria-label="변경할 스킬 선택"
                        className="select-input"
                        value={selectedSkillId}
                        onChange={(e) => setSelectedSkillId(e.target.value as SkillId)}
                      >
                        {getCompatibleSkills(targetTpl.posGroup).map((skId) => (
                          <option key={skId} value={skId}>
                            {SKILLS[skId].name} ({SKILLS[skId].shortTag}) — {SKILLS[skId].effectText}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={
                          !selectedSkillId ||
                          selectedSkillId === getEffectiveSkillId(targetCard, targetTpl) ||
                          state.bp < changeCost.bp ||
                          state.trainManuals < changeCost.manuals
                        }
                        onClick={() => {
                          if (selectedSkillId) changeCardSkillAction(targetCard.uid, selectedSkillId);
                        }}
                      >
                        스킬 교체
                      </button>
                    </div>
                  </div>

                  {/* Auxiliary Trait Slots */}
                  <div className="train-sub-box">
                    <div className="panel-head">
                      <h4>3. 보조 특성 (슬롯 1 기본 · 슬롯 2는 +5 은카 해금)</h4>
                    </div>
                    <div className="trait-slots-grid">
                      {([0, 1] as const).map((slotIdx) => {
                        const unlocked = slotIdx + 1 <= getUnlockedTraitSlots(targetCard.enh);
                        const curId = targetCard.traits?.[slotIdx];
                        const curTrait = curId ? TRAITS[curId] : undefined;
                        const picks = getRecommendedTraitsForPos(targetTpl.posGroup);
                        return (
                          <div key={slotIdx} className={`trait-slot-card ${!unlocked ? 'locked' : ''}`}>
                            <div className="ts-head">
                              <b>특성 슬롯 {slotIdx + 1}</b>
                              {!unlocked ? (
                                <span className="dn small">🔒 +5 은카 달성 시 해금</span>
                              ) : curTrait ? (
                                <span className="tag-pill" style={{ borderColor: curTrait.color, color: curTrait.color }}>
                                  {curTrait.name}
                                </span>
                              ) : (
                                <span className="muted small">미장착</span>
                              )}
                            </div>

                            {!unlocked ? (
                              <p className="small muted trait-lock-hint">
                                +5 은카 강화 달성 시 두 번째 보조 특성 슬롯이 자동으로 해금됩니다.
                              </p>
                            ) : (
                              curTrait && <p className="small muted">{curTrait.effectText}</p>
                            )}

                            {unlocked && (
                              <>
                                <div className="row-btns">
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    disabled={state.bp < rndTraitCost.bp || state.trainManuals < rndTraitCost.manuals}
                                    onClick={() => applyCardTraitAction(targetCard.uid, slotIdx, 'RANDOM')}
                                  >
                                    랜덤 각인 ({(rndTraitCost.bp / 1000).toFixed(0)}K + 교본 {rndTraitCost.manuals})
                                  </button>
                                </div>
                                <div className="trait-target-row">
                                  <select
                                    aria-label={`슬롯 ${slotIdx + 1} 지정 특성`}
                                    className="select-input sm"
                                    value={selectedTraitBySlot[slotIdx]}
                                    disabled={slotIdx === 1 && !targetCard.traits?.[0]}
                                    onChange={(e) => {
                                      const val = e.target.value as TraitId;
                                      setSelectedTraitBySlot((prev) =>
                                        slotIdx === 0 ? [val, prev[1]] : [prev[0], val]
                                      );
                                    }}
                                  >
                                    {picks.map((tr) => (
                                      <option key={tr.id} value={tr.id}>
                                        {tr.name} — {tr.effectText}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-xs"
                                    disabled={
                                      (slotIdx === 1 && !targetCard.traits?.[0]) ||
                                      (targetCard.traits || []).includes(selectedTraitBySlot[slotIdx]) ||
                                      state.bp < tgtTraitCost.bp ||
                                      state.trainManuals < tgtTraitCost.manuals
                                    }
                                    onClick={() =>
                                      applyCardTraitAction(
                                        targetCard.uid,
                                        slotIdx,
                                        'TARGET',
                                        selectedTraitBySlot[slotIdx]
                                      )
                                    }
                                  >
                                    {(targetCard.traits || []).includes(selectedTraitBySlot[slotIdx])
                                      ? '장착중'
                                      : `지정 각인 (${(tgtTraitCost.bp / 1000).toFixed(0)}K + 교본 ${tgtTraitCost.manuals})`}
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Stat Focus Style Training */}
                  <div className="train-sub-box">
                    <div className="panel-head wrap-head">
                      <h4>
                        4. 스탯 특훈 · 집중 육성 스타일{' '}
                        <small className="gold">
                          (현재 배율 {getStatFocusMultiplier(targetCard.enh)}x · 은카 1.25x · 금카 1.5x)
                        </small>
                      </h4>
                      <span className="muted small">
                        {(focusCost.bp / 1000).toFixed(0)}K BP + 교본 {focusCost.manuals}개
                      </span>
                    </div>
                    <div className="focus-grid">
                      {getRecommendedStatFocuses(targetTpl.posGroup).map((f) => {
                        const isActive = targetCard.statFocus === f.id;
                        const mult = getStatFocusMultiplier(targetCard.enh);
                        const mainPreview = getMainStatLabels(targetTpl.posGroup)
                          .filter((m) => (f.mainBonus[m.key] || 0) > 0)
                          .map((m) => `${m.short} +${Math.round((f.mainBonus[m.key] || 0) * mult)}`)
                          .join(' · ');
                        const subPreviewList = (Object.entries(f.subBonus) as [keyof typeof SUBSTAT_LABEL_MAP, number][])
                          .filter(([k, d]) => d > 0 && (targetTpl.posGroup === 'GK' || !k.startsWith('gk')))
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 4)
                          .map(([k, d]) => `${SUBSTAT_LABEL_MAP[k] || k} +${Math.round(d * mult)}`);
                        return (
                          <div
                            key={f.id}
                            className={`focus-card ${isActive ? 'active' : ''}`}
                            style={{ borderLeftColor: f.color }}
                          >
                            <div className="fc-top">
                              <b style={{ color: f.color }}>{f.name}</b>
                              {isActive && <span className="tag-pill up">적용중</span>}
                            </div>
                            <div className="fc-bonus small">{mainPreview}</div>
                            {subPreviewList.length > 0 && (
                              <div className="fc-sub-bonus">{subPreviewList.join(' · ')}</div>
                            )}
                            <small className="muted">{f.description}</small>
                            {!isActive && (
                              <button
                                type="button"
                                className="btn btn-xs btn-secondary"
                                disabled={
                                  state.bp < focusCost.bp || state.trainManuals < focusCost.manuals
                                }
                                onClick={() => applyCardStatFocusAction(targetCard.uid, f.id)}
                              >
                                특훈 장착
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="muted">훈련할 카드를 선택해 주세요.</p>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Target Card Selector */}
        <div className="col-side">
          <section className="card-panel">
            <div className="panel-head">
              <h3>대상 카드 선택</h3>
              <span className="muted small">{state.cards.length}장 보유</span>
            </div>
            <div className="target-list">
              {targetPickerList.map((c) => {
                const tpl = CARD_BY_ID[c.templateId];
                if (!tpl) return null;
                const isCur = targetCard?.uid === c.uid;
                return (
                  <button
                    key={c.uid}
                    type="button"
                    className={`target-row ${isCur ? 'active' : ''}`}
                    disabled={animState === 'rolling'}
                    onClick={() => {
                      if (animState === 'rolling') return;
                      setEnhanceTargetUid(c.uid);
                      setLastOutcome(null);
                    }}
                  >
                    <span className="tr-enh">+{c.enh}</span>
                    <div className="tr-main">
                      <b>{tpl.name}</b>
                      <small className="muted">
                        {tpl.season} {tpl.clubId} · {tpl.pos}
                        {c.traits?.length ? ` · 특성${c.traits.length}` : ''}
                        {equippedSet.has(c.uid) ? ' · 선발/후보' : ''}
                      </small>
                    </div>
                    <span className="tr-ovr">{getEffectiveOvr(c)}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
