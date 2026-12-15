import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, GitCompare, Heart, Lock, ShieldCheck, Sparkles, TrendingUp, Unlock, X } from 'lucide-react';
import { CARD_BY_ID, CATALOG, CLUB_YEAR_BY_KEY, getClubYearKey, parseSeasonStartYear } from '../data/catalog';
import { CARD_CLASS_META, CLUBS, LEAGUES } from '../data/leaguesMeta';
import { STAT_FOCUSES } from '../data/playerProfiles';
import { getMultiPositionOvrs } from '../data/statCalibration';
import { SKILLS } from '../data/skills';
import { TRAITS } from '../data/traits';
import {
  getEffectiveOvr,
  getEffectiveSkillId,
  getEffectiveSkillLevel,
  getEffectiveStats,
  getEnhOvrBonus,
  getStatBreakdown,
} from '../engine/cards';
import { getCardMarketPrice } from '../engine/market';
import { getHallOfFameBonuses } from '../engine/hallOfFame';
import { evaluateSetDecks, resolveStarters } from '../engine/setDecks';
import {
  GK_SUBSTAT_ITEMS,
  SUBSTAT_GROUPS,
  computeDetailedStats,
  computePlayerFeelProfile,
  getDetailedStats,
  getMainStatLabels,
  getPlayerProfile,
  getStatTier,
  getTopAndBottomSubStats,
} from '../engine/statDetails';
import { useGame } from '../store/gameStore';
import { PlayerCard } from './PlayerCard';
import { SkillBadge } from './SkillBadge';
import { StatRadarChart } from './StatRadarChart';

export const CardDetailModal: React.FC = () => {
  const {
    state,
    codexReport,
    inspectedCardUidOrTpl,
    inspectCard,
    toggleLockCard,
    setEnhanceTargetUid,
    setActiveTab,
    sellCardInstant,
    listCardForSale,
    buyMarketCard,
    toggleWishlist,
    closePackReveal,
  } = useGame();

  const [applyTeamBuff, setApplyTeamBuff] = useState(true);
  const [detailTab, setDetailTab] = useState<'main' | 'sub' | 'compare'>('main');
  const [compareTarget, setCompareTarget] = useState('');

  useEffect(() => {
    setCompareTarget('');
  }, [inspectedCardUidOrTpl?.uid, inspectedCardUidOrTpl?.templateId]);

  useEffect(() => {
    if (!inspectedCardUidOrTpl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') inspectCard(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedCardUidOrTpl, inspectCard]);

  const resolvedStarters = useMemo(
    () => (state ? resolveStarters(state.starters, state.cards, state.formation) : []),
    [state]
  );
  const teamDeckBonus = useMemo(
    () =>
      state
        ? evaluateSetDecks(resolvedStarters).totalAllBonus +
          (codexReport?.buffs.globalOvrBonus || 0) +
          getHallOfFameBonuses(state.hallOfFame).globalOvrBonus
        : 0,
    [resolvedStarters, state, codexReport]
  );

  const ownedCard =
    state && inspectedCardUidOrTpl?.uid
      ? state.cards.find((c) => c.uid === inspectedCardUidOrTpl.uid)
      : undefined;
  const tpl = inspectedCardUidOrTpl
    ? CARD_BY_ID[ownedCard?.templateId || inspectedCardUidOrTpl.templateId]
    : undefined;

  const compareOptions = useMemo(() => {
    if (!state || !tpl) return [];
    const ownedSameGroup = state.cards
      .filter((c) => {
        if (ownedCard && c.uid === ownedCard.uid) return false;
        const ct = CARD_BY_ID[c.templateId];
        return Boolean(ct && ct.posGroup === tpl.posGroup && ct.id !== tpl.id);
      })
      .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a))
      .slice(0, 12)
      .map((c) => {
        const ct = CARD_BY_ID[c.templateId]!;
        return { value: `u:${c.uid}`, label: `[보유] ${ct.name} +${c.enh} (${ct.season})` };
      });

    const catSameGroup = CATALOG.filter((t) => t.posGroup === tpl.posGroup && t.id !== tpl.id)
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 18)
      .map((t) => ({
        value: `t:${t.id}`,
        label: `${t.name} +1 (${t.season} · OVR ${t.ovr})`,
      }));

    return [...ownedSameGroup, ...catSameGroup];
  }, [state, tpl, ownedCard]);

  const siblingVersions = useMemo(
    () =>
      tpl
        ? CATALOG.filter((c) => c.playerId === tpl.playerId).sort(
            (a, b) =>
              b.ovr - a.ovr ||
              parseSeasonStartYear(b.season, b.year) - parseSeasonStartYear(a.season, a.year)
          )
        : [],
    [tpl]
  );

  if (!state || !inspectedCardUidOrTpl || !tpl) return null;

  const enh = ownedCard?.enh ?? 1;
  const appliedBonus = applyTeamBuff ? teamDeckBonus : 0;
  const ovr = getEffectiveOvr({ templateId: tpl.id, enh }, undefined, appliedBonus);
  const pureStats = getEffectiveStats({ templateId: tpl.id, enh, statFocus: ownedCard?.statFocus }, 0);
  const statBreakdown = getStatBreakdown(
    { templateId: tpl.id, enh, statFocus: ownedCard?.statFocus },
    appliedBonus
  );
  const stats: typeof pureStats = {
    pac: statBreakdown.pac.total,
    sho: statBreakdown.sho.total,
    pas: statBreakdown.pas.total,
    dri: statBreakdown.dri.total,
    def: statBreakdown.def.total,
    phy: statBreakdown.phy.total,
  };
  const detailed = computeDetailedStats(tpl, stats, enh, ownedCard?.statFocus);
  const baseDetailed = getDetailedStats({ templateId: tpl.id, enh: 1 }, 0);
  const subHighlights = getTopAndBottomSubStats(tpl, detailed);
  const profile = getPlayerProfile(tpl);
  const feelProfile = computePlayerFeelProfile(tpl, detailed, profile);
  const mainLabels = getMainStatLabels(tpl.posGroup);
  const enhAdd = getEnhOvrBonus(enh);
  const skillId = getEffectiveSkillId(ownedCard, tpl);
  const skill = SKILLS[skillId];
  const skillLv = getEffectiveSkillLevel({ enh, skillTrainLv: ownedCard?.skillTrainLv }, tpl);
  const clsMeta = CARD_CLASS_META[tpl.cardClass];
  const club = CLUBS[tpl.clubId];
  const league = LEAGUES[tpl.leagueId];
  const cyMeta = CLUB_YEAR_BY_KEY[getClubYearKey(tpl.clubId, tpl.season)];
  const isWish = (state.wishlist || []).includes(tpl.id);
  const marketPrice = getCardMarketPrice(tpl, enh, state.marketTrends, state.marketTheme);
  const trend = state.marketTrends[tpl.id] ?? 1;
  const trendPct = Math.round((trend - 1) * 100);
  const isHotLeague = state.marketTheme?.leagueId === tpl.leagueId;
  const isEquipped =
    ownedCard &&
    (Object.values(state.starters).includes(ownedCard.uid) || state.bench.includes(ownedCard.uid));
  const posOvrs = tpl.posGroup !== 'GK'
    ? (() => {
        const rawList = getMultiPositionOvrs(tpl, stats);
        const shift = rawList[0] ? ovr - rawList[0].ovr : 0;
        return rawList.map((r) => ({ pos: r.pos, ovr: Math.max(40, r.ovr + shift) }));
      })()
    : [];
  const sortedMain = mainLabels
    .map((m) => ({ short: m.short, val: stats[m.key] }))
    .sort((a, b) => b.val - a.val);
  const strengthTop2 = sortedMain.slice(0, 2);
  const weakLowest = tpl.posGroup !== 'GK' ? sortedMain[sortedMain.length - 1] : null;

  const effectiveCmpValue = compareOptions.some((o) => o.value === compareTarget)
    ? compareTarget
    : compareOptions[0]?.value || '';
  const compareInfo = (() => {
    if (!effectiveCmpValue) return null;
    if (effectiveCmpValue.startsWith('u:')) {
      const uid = effectiveCmpValue.slice(2);
      const card = state.cards.find((c) => c.uid === uid);
      const ct = card ? CARD_BY_ID[card.templateId] : undefined;
      if (!card || !ct) return null;
      const cStats = getEffectiveStats(card, appliedBonus);
      const cDet = computeDetailedStats(ct, cStats, card.enh, card.statFocus);
      const cProf = getPlayerProfile(ct);
      return {
        label: `${ct.name} +${card.enh}`,
        ovr: getEffectiveOvr(card, undefined, appliedBonus),
        stats: cStats,
        detailed: cDet,
        profile: cProf,
        feel: computePlayerFeelProfile(ct, cDet, cProf),
      };
    }
    if (effectiveCmpValue.startsWith('t:')) {
      const tid = effectiveCmpValue.slice(2);
      const ct = CARD_BY_ID[tid];
      if (!ct) return null;
      const cStats = getEffectiveStats({ templateId: ct.id, enh: 1 }, appliedBonus);
      const cDet = computeDetailedStats(ct, cStats, 1);
      const cProf = getPlayerProfile(ct);
      return {
        label: `${ct.name} +1`,
        ovr: getEffectiveOvr({ templateId: ct.id, enh: 1 }, undefined, appliedBonus),
        stats: cStats,
        detailed: cDet,
        profile: cProf,
        feel: computePlayerFeelProfile(ct, cDet, cProf),
      };
    }
    return null;
  })();

  const handleGoEnhance = () => {
    if (!ownedCard) return;
    setEnhanceTargetUid(ownedCard.uid);
    closePackReveal();
    inspectCard(null);
    setActiveTab('enhance');
  };

  return (
    <div className="modal-backdrop" onClick={() => inspectCard(null)}>
      <div className="modal-panel modal-lg" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div>
            <span className="modal-sub">
              {league?.shortName} · {club?.name} ({tpl.season})
            </span>
            <h2>
              {tpl.name} <small className="muted">+{enh}</small>
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => inspectCard(null)} aria-label="닫기">
            <X size={20} />
          </button>
        </header>

        <div className="modal-body detail-grid">
          <div className="detail-card-col">
            <PlayerCard template={tpl} card={ownedCard} setDeckBonus={appliedBonus} size="lg" />
            <div className="detail-meta-pills">
              <span className="tag-pill">{tpl.nation}</span>
              <span className="tag-pill">등번호 #{tpl.jerseyNo}</span>
              <span className="tag-pill" style={{ color: clsMeta.textColor, background: clsMeta.badgeColor }}>
                {clsMeta.name}
              </span>
            </div>
            <div className="profile-badges-row">
              <span className="tag-pill">
                {profile.preferredFoot === 'LEFT' ? '왼발' : '오른발'} · 약발 {profile.weakFoot}★
              </span>
              <span className="tag-pill">개인기 {profile.skillMoves}★</span>
              <span className="tag-pill">
                참여도 {profile.atkWorkRate[0]}/{profile.defWorkRate[0]}
              </span>
              <span className="tag-pill">
                {profile.heightCm}cm · {profile.bodyType === 'LEAN' ? '마름' : profile.bodyType === 'STOCKY' ? '건장' : '보통'}
              </span>
            </div>
            <div className="archetype-banner">
              <b>{profile.archetype}</b>
              {ownedCard?.statFocus && (
                <span
                  className="tag-pill"
                  style={{
                    borderColor: STAT_FOCUSES[ownedCard.statFocus].color,
                    color: STAT_FOCUSES[ownedCard.statFocus].color,
                  }}
                >
                  특훈: {STAT_FOCUSES[ownedCard.statFocus].shortTag}
                </span>
              )}
            </div>
            <div className="strength-weakness-row">
              <span className="tag-pill">
                강점:{' '}
                <b className="up">
                  {strengthTop2.map((x) => `${x.short} ${x.val}`).join(' · ')}
                </b>
              </span>
              {weakLowest && (
                <span className="tag-pill">
                  약점:{' '}
                  <b className="dn">
                    {weakLowest.short} {weakLowest.val}
                  </b>
                </span>
              )}
            </div>
            {tpl.awardNote && (
              <div className="award-banner">
                <Sparkles size={14} /> {tpl.awardNote}
              </div>
            )}
            {cyMeta && (
              <div className="cy-note">
                소속 세트덱: <b>{cyMeta.title}</b> ({cyMeta.subtitle})
              </div>
            )}
          </div>

          <div className="detail-info-col">
            <div className="detail-ovr-box">
              <div>
                <small>적용 OVR</small>
                <strong>{ovr}</strong>
              </div>
              <div className="detail-ovr-break">
                <span>기본 {tpl.ovr}</span>
                <span>강화 +{enhAdd}</span>
                {appliedBonus > 0 && <span className="up">팀덱 +{appliedBonus}</span>}
                <span>보조포지션 {tpl.altPos.length ? tpl.altPos.join(', ') : '없음'}</span>
                {posOvrs.length > 0 && (
                  <div className="pos-ovr-chips">
                    {posOvrs.map((p) => {
                      const isPrimary = p.pos === tpl.pos;
                      const isAlt = tpl.altPos.includes(p.pos);
                      return (
                        <span key={p.pos} className={`tag-pill ${isPrimary ? 'gold' : isAlt ? 'up' : ''}`}>
                          {p.pos} <b>{p.ovr}</b>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="detail-stat-toolbar">
              <div className="row-btns">
                <button
                  type="button"
                  className={`chip-btn ${detailTab === 'main' ? 'active' : ''}`}
                  onClick={() => setDetailTab('main')}
                >
                  종합 · 레이더
                </button>
                <button
                  type="button"
                  className={`chip-btn ${detailTab === 'sub' ? 'active' : ''}`}
                  onClick={() => setDetailTab('sub')}
                >
                  세부 스탯 ({tpl.posGroup === 'GK' ? 'GK 12' : '29항목'})
                </button>
                <button
                  type="button"
                  className={`chip-btn ${detailTab === 'compare' ? 'active' : ''}`}
                  onClick={() => setDetailTab('compare')}
                >
                  <GitCompare size={13} /> 선수 비교
                </button>
              </div>
              <button
                type="button"
                className={`toggle-pill ${applyTeamBuff ? 'on' : ''}`}
                onClick={() => setApplyTeamBuff((v) => !v)}
              >
                {applyTeamBuff ? `세트덱 +${teamDeckBonus} 적용중` : '순수 카드 보기'}
              </button>
            </div>

            {detailTab === 'main' && (
              <>
                <div className="detail-radar-split">
                  <StatRadarChart
                    mainStats={stats}
                    baseStats={appliedBonus > 0 ? pureStats : undefined}
                    posGroup={tpl.posGroup}
                    size={195}
                  />
                  <div className="stat-bars grow-btn">
                    {mainLabels.map((m) => {
                      const brk = statBreakdown[m.key];
                      const diff = brk.total - brk.base;
                      const tier = getStatTier(brk.total);
                      const srcParts = [
                        `기본 ${brk.base}`,
                        brk.enhScaled > 0 ? `강화 +${brk.enhScaled}` : '',
                        brk.posCore > 0 ? `핵심 +${brk.posCore}` : '',
                        brk.focus > 0 ? `특훈 +${brk.focus}` : '',
                        brk.deckNet > 0 ? `팀덱 +${brk.deckNet}` : brk.deckNet < 0 ? `포지션 ${brk.deckNet}` : '',
                      ].filter(Boolean);
                      return (
                        <div key={m.key} className="stat-bar-wrap">
                          <div className="stat-bar-row">
                            <span className="sb-lbl">{m.label}</span>
                            <div className="sb-track">
                              <div className="sb-fill" style={{ width: `${Math.min(100, (brk.total / 130) * 100)}%` }} />
                            </div>
                            <span className="sb-val">
                              <b className={tier.className}>{brk.total}</b>
                              {diff > 0 && <small className="up"> (+{diff})</small>}
                            </span>
                          </div>
                          {diff !== 0 && <small className="stat-src-line">{srcParts.join(' · ')}</small>}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="top-sub-strip">
                  <span className="muted small">핵심 세부 강점:</span>
                  {subHighlights.top4.map((item) => (
                    <span key={item.key} className="tag-pill">
                      {item.label} <b className={getStatTier(item.value).className}>{item.value}</b>
                    </span>
                  ))}
                  <span className="tag-pill">
                    보완: {subHighlights.weakest.label} <b className="dn">{subHighlights.weakest.value}</b>
                  </span>
                </div>
                <div className="feel-profile-box">
                  <div className="fp-head">
                    <small className="gold">실제 인게임 체감 프로필</small>
                    {feelProfile.feelTags.length > 0 && (
                      <div className="feel-tags-row">
                        {feelProfile.feelTags.map((tag) => (
                          <span key={tag} className="tag-pill gold">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="feel-meters-grid">
                    {feelProfile.meters.map((fm) => (
                      <div key={fm.key} className="feel-meter">
                        <div className="fm-head">
                          <span>{fm.label}</span>
                          <b>
                            {fm.score} <em className="muted">{fm.tag}</em>
                          </b>
                        </div>
                        <div className="feel-bar-track">
                          <div
                            className="feel-bar-fill"
                            style={{ width: `${Math.min(100, Math.max(15, ((fm.score - 40) / 85) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {detailTab === 'sub' && (
              <div className="substats-panel">
                {tpl.posGroup === 'GK' ? (
                  <div className="substat-group">
                    <div className="substat-group-head">
                      <h5>GK 핵심 세부 능력치 (12항목)</h5>
                      <small className="gold">
                        AVG{' '}
                        {Math.round(
                          GK_SUBSTAT_ITEMS.reduce((s, x) => s + detailed[x.key], 0) / GK_SUBSTAT_ITEMS.length
                        )}
                      </small>
                    </div>
                    <div className="substat-items">
                      {GK_SUBSTAT_ITEMS.map((item) => {
                        const val = detailed[item.key];
                        const delta = val - baseDetailed[item.key];
                        return (
                          <div key={item.key} className="substat-bar-row">
                            <span className="ss-lbl">{item.label}</span>
                            <div className="substat-bar-track">
                              <div className="substat-bar-fill" style={{ width: `${Math.min(100, (val / 130) * 100)}%` }} />
                            </div>
                            <span className="ss-val">
                              <b className={getStatTier(val).className}>{val}</b>
                              {delta > 0 && <small className="up"> +{delta}</small>}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="substats-grid">
                    {SUBSTAT_GROUPS.map((grp) => {
                      const grpAvg = Math.round(
                        grp.items.reduce((s, it) => s + detailed[it.key], 0) / grp.items.length
                      );
                      return (
                        <div key={grp.title} className="substat-group">
                          <div className="substat-group-head">
                            <h5>{grp.title}</h5>
                            <small className="gold">AVG {grpAvg}</small>
                          </div>
                          <div className="substat-items">
                            {grp.items.map((item) => {
                              const val = detailed[item.key];
                              const delta = val - baseDetailed[item.key];
                              return (
                                <div key={item.key} className="substat-bar-row">
                                  <span className="ss-lbl">{item.label}</span>
                                  <div className="substat-bar-track">
                                    <div
                                      className="substat-bar-fill"
                                      style={{ width: `${Math.min(100, (val / 130) * 100)}%` }}
                                    />
                                  </div>
                                  <span className="ss-val">
                                    <b className={getStatTier(val).className}>{val}</b>
                                    {delta > 0 && <small className="up"> +{delta}</small>}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {detailTab === 'compare' && (
              <div className="compare-box">
                <div className="cmp-select-row">
                  <small className="muted">동일 포지션군 비교 대상:</small>
                  <select
                    aria-label="비교 선수 선택"
                    className="select-input sm grow-btn"
                    value={effectiveCmpValue}
                    onChange={(e) => setCompareTarget(e.target.value)}
                  >
                    {compareOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {compareInfo && (
                  <>
                    <div className="detail-radar-split">
                      <StatRadarChart
                        mainStats={stats}
                        compareStats={compareInfo.stats}
                        compareLabel={compareInfo.label}
                        posGroup={tpl.posGroup}
                        size={190}
                      />
                      <div className="cmp-table grow-btn">
                        <div className="cmp-row head">
                          <span>항목</span>
                          <b>{tpl.name}</b>
                          <b>{compareInfo.label}</b>
                          <span>차이</span>
                        </div>
                        <div className="cmp-row">
                          <span>OVR</span>
                          <b>{ovr}</b>
                          <b>{compareInfo.ovr}</b>
                          <b className={ovr - compareInfo.ovr >= 0 ? 'up' : 'dn'}>
                            {ovr - compareInfo.ovr >= 0 ? `+${ovr - compareInfo.ovr}` : ovr - compareInfo.ovr}
                          </b>
                        </div>
                        {(() => {
                          const myStars = profile.weakFoot + profile.skillMoves;
                          const cmpStars = compareInfo.profile.weakFoot + compareInfo.profile.skillMoves;
                          const starDiff = myStars - cmpStars;
                          return (
                            <div className="cmp-row">
                              <span>약발/개인기</span>
                              <b>{profile.weakFoot}★/{profile.skillMoves}★</b>
                              <b>{compareInfo.profile.weakFoot}★/{compareInfo.profile.skillMoves}★</b>
                              <b className={starDiff > 0 ? 'up' : starDiff < 0 ? 'dn' : 'muted'}>
                                {starDiff > 0 ? `+${starDiff}★` : starDiff < 0 ? `${starDiff}★` : '동일'}
                              </b>
                            </div>
                          );
                        })()}
                        {mainLabels.map((m) => {
                          const a = stats[m.key];
                          const b = compareInfo.stats[m.key];
                          const d = a - b;
                          return (
                            <div key={m.key} className="cmp-row">
                              <span>{m.short}</span>
                              <b className={getStatTier(a).className}>{a}</b>
                              <b className={getStatTier(b).className}>{b}</b>
                              <b className={d > 0 ? 'up' : d < 0 ? 'dn' : 'muted'}>
                                {d > 0 ? `▲${d}` : d < 0 ? `▼${Math.abs(d)}` : '0'}
                              </b>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className="cmp-sub-section">
                      <small className="muted">실제 체감 비교</small>
                      <div className="cmp-feel-strip">
                        {feelProfile.meters.map((fm, idx) => {
                          const b = compareInfo.feel.meters[idx];
                          const d = fm.score - (b?.score ?? fm.score);
                          return (
                            <div key={fm.key} className="cmp-sub-cell">
                              <span>{fm.label}</span>
                              <b>
                                {fm.score} <small className="muted">/ {b?.score ?? '-'}</small>
                              </b>
                              <em className={d > 0 ? 'up' : d < 0 ? 'dn' : 'muted'}>
                                {d > 0 ? `▲${d}` : d < 0 ? `▼${Math.abs(d)}` : '-'}
                              </em>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className="cmp-sub-section">
                      <small className="muted">핵심 세부 스탯 정밀 비교</small>
                      <div className="cmp-sub-grid">
                        {(tpl.posGroup === 'GK'
                          ? GK_SUBSTAT_ITEMS
                          : [
                              { key: 'sprintSpeed' as const, label: '최고속력' },
                              { key: 'finishing' as const, label: '골결정력' },
                              { key: 'longShots' as const, label: '중거리슛' },
                              { key: 'volleys' as const, label: '발리슛' },
                              { key: 'vision' as const, label: '시야' },
                              { key: 'crossing' as const, label: '크로스' },
                              { key: 'freeKick' as const, label: '프리킥' },
                              { key: 'dribbling' as const, label: '드리블' },
                              { key: 'balance' as const, label: '밸런스' },
                              { key: 'composure' as const, label: '침착성' },
                              { key: 'tackling' as const, label: '태클' },
                              { key: 'aggression' as const, label: '적극성' },
                            ]
                        ).map((item) => {
                          const a = detailed[item.key];
                          const b = compareInfo.detailed[item.key];
                          const d = a - b;
                          return (
                            <div key={item.key} className="cmp-sub-cell">
                              <span>{item.label}</span>
                              <b>
                                {a} <small className="muted">/ {b}</small>
                              </b>
                              <em className={d > 0 ? 'up' : d < 0 ? 'dn' : 'muted'}>
                                {d > 0 ? `▲${d}` : d < 0 ? `▼${Math.abs(d)}` : '-'}
                              </em>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="detail-skill-box">
              <div className="detail-skill-head">
                <SkillBadge skillId={skillId} level={skillLv} />
                <span className="muted small">
                  {skillLv >= 5 ? 'MAX Lv.5 마스터!' : skillLv >= 4 ? '스킬 각성!' : '고유 스킬'}
                  {ownedCard?.skillTrainLv ? ` (훈련 +${ownedCard.skillTrainLv})` : ''}
                </span>
              </div>
              <p className="small">{skill.description}</p>
              <p className="small muted">{skill.effectText}</p>
              <div className="skill-matchup-row">
                {skill.counters.length > 0 && (
                  <span className="sm-good">
                    <ShieldCheck size={13} /> 카운터 대상: {skill.counters.map((id) => SKILLS[id]?.name).join(', ')}
                  </span>
                )}
                {skill.counteredBy.length > 0 && (
                  <span className="sm-bad">
                    주의 상성: {skill.counteredBy.map((id) => SKILLS[id]?.name).join(', ')}
                  </span>
                )}
              </div>

              {ownedCard && (
                <div className="detail-traits-box">
                  <small className="muted">보조 특성 (1슬롯 기본 · 2슬롯 +5 은카 해금)</small>
                  <div className="detail-trait-slots">
                    {[0, 1].map((idx) => {
                      const tId = ownedCard.traits?.[idx];
                      const trait = tId ? TRAITS[tId] : undefined;
                      const unlocked = idx === 0 || ownedCard.enh >= 5;
                      return (
                        <div key={idx} className={`detail-trait-item ${!unlocked ? 'locked' : trait ? 'equipped' : ''}`}>
                          {!unlocked ? (
                            <span>🔒 +5 은카 달성 시 해금</span>
                          ) : trait ? (
                            <>
                              <b style={{ color: trait.color }}>{trait.name}</b>
                              <small>{trait.effectText}</small>
                            </>
                          ) : (
                            <span className="muted">슬롯 {idx + 1} 미장착</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {siblingVersions.length > 1 && (
              <div className="variant-switcher">
                <div className="vs-head">
                  <small className="muted">
                    이 선수의 다른 시즌 · 클래스 변주 ({siblingVersions.length}종)
                  </small>
                </div>
                <div className="var-chip-list">
                  {siblingVersions.map((sib) => {
                    const sibCls = CARD_CLASS_META[sib.cardClass];
                    const sibClub = CLUBS[sib.clubId];
                    const isCur = sib.id === tpl.id;
                    const bestOwned = state.cards
                      .filter((c) => c.templateId === sib.id)
                      .sort((a, b) => b.enh - a.enh)[0];
                    return (
                      <button
                        key={sib.id}
                        type="button"
                        className={`var-chip ${isCur ? 'active' : ''} ${bestOwned ? 'owned' : ''}`}
                        onClick={() => inspectCard({ uid: bestOwned?.uid, templateId: sib.id })}
                        title={`${sib.season} ${sibClub?.name || sib.clubId} · ${sibCls.name}${sib.awardNote ? ` — ${sib.awardNote}` : ''}`}
                      >
                        <span
                          className="vc-cls"
                          style={{ background: sibCls.badgeColor, color: sibCls.textColor }}
                        >
                          {sibCls.shortName}
                        </span>
                        <b>
                          {sib.season} {sibClub?.shortName || sib.clubId}
                        </b>
                        <small>
                          {sib.pos} · {sib.ovr}
                          {bestOwned ? ` (+${bestOwned.enh})` : ''}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="detail-market-box">
              <div>
                <small className="muted">현재 이적시장 시세 (+{enh})</small>
                <div className="mkt-price-row">
                  <strong>{marketPrice.toLocaleString()} BP</strong>
                  {trendPct !== 0 && (
                    <span className={`trend-badge ${trendPct > 0 ? 'up' : 'dn'}`}>
                      <TrendingUp size={12} /> {trendPct > 0 ? `+${trendPct}%` : `${trendPct}%`}
                    </span>
                  )}
                  {isHotLeague && (
                    <span className="hot-theme-pill">
                      🔥 {state.marketTheme.label} +{state.marketTheme.bonusPct}%
                    </span>
                  )}
                </div>
              </div>
              {ownedCard && ownedCard.career.gp > 0 && (
                <div className="career-mini">
                  <span>{ownedCard.career.gp}경기</span>
                  <span>{ownedCard.career.goals}골</span>
                  <span>{ownedCard.career.assists}도움</span>
                  <span>평점 {(ownedCard.career.ratingSum / ownedCard.career.gp).toFixed(1)}</span>
                </div>
              )}
            </div>

            <div className="detail-actions">
              {ownedCard ? (
                <>
                  <button type="button" className="btn btn-primary" onClick={handleGoEnhance}>
                    <ArrowUpRight size={16} /> 강화 · 스킬훈련실
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => toggleLockCard(ownedCard.uid)}>
                    {ownedCard.locked ? <Unlock size={15} /> : <Lock size={15} />}
                    {ownedCard.locked ? '잠금 해제' : '카드 잠금'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={Boolean(ownedCard.locked || isEquipped)}
                    onClick={() => {
                      if (sellCardInstant(ownedCard.uid)) inspectCard(null);
                    }}
                  >
                    즉시 판매 ({(Math.round((marketPrice * Math.min(0.99, 0.9 + (codexReport?.buffs.marketSellBonusPct || 0) / 100)) / 100) * 100).toLocaleString()} BP)
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => toggleWishlist(tpl.id)}
                  >
                    <Heart size={15} fill={isWish ? 'currentColor' : 'none'} />
                    {isWish ? '위시리스트 해제' : '위시리스트 담기'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={Boolean(ownedCard.locked || isEquipped)}
                    onClick={() => {
                      if (listCardForSale(ownedCard.uid)) inspectCard(null);
                    }}
                  >
                    이적시장 등록 ({(Math.round((marketPrice * (1.04 + (codexReport?.buffs.marketSellBonusPct || 0) / 100)) / 100) * 100).toLocaleString()} BP)
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={state.bp < marketPrice}
                    onClick={() => {
                      if (buyMarketCard(tpl.id, 1, marketPrice)) inspectCard(null);
                    }}
                  >
                    이적시장에서 +1 영입 ({marketPrice.toLocaleString()} BP)
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => toggleWishlist(tpl.id)}
                  >
                    <Heart size={15} fill={isWish ? 'currentColor' : 'none'} />
                    {isWish ? '위시리스트 해제' : '위시리스트 담기'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
