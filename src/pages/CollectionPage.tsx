import React, { useMemo, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Compass, Flame, Gift, Heart, Search, ShoppingBag, Sparkles } from 'lucide-react';
import { CARD_BY_ID, CATALOG, CLUB_YEARS, getSeasonEra, parseSeasonStartYear } from '../data/catalog';
import { CHEMISTRY_RECIPES, ChemistryGroup } from '../data/chemistryGuide';
import { CARD_CLASS_META, CLUBS, LEAGUES, LEAGUE_ORDER } from '../data/leaguesMeta';
import { getEffectiveOvr, getEffectiveStats } from '../engine/cards';
import { CodexAxis } from '../engine/codex';
import { getCardMarketPrice } from '../engine/market';
import { useGame } from '../store/gameStore';
import { CardClass, LeagueId, PlayerStats, PosGroup } from '../types/game';
import { ClubCrest } from '../components/ClubCrest';
import { PlayerCard } from '../components/PlayerCard';

const AXIS_FILTERS: { key: 'ALL' | 'READY' | CodexAxis; label: string }[] = [
  { key: 'ALL', label: '전체 도감' },
  { key: 'READY', label: '수령 가능' },
  { key: 'TOTAL', label: '종합 수집' },
  { key: 'LEAGUE', label: '7대 리그·국대' },
  { key: 'AWARD', label: '수상 · 아이콘' },
  { key: 'NATION', label: '국적별' },
  { key: 'ENHANCE', label: '+5은카 / +8금카' },
  { key: 'ALBUM', label: '연도 앨범' },
  { key: 'CHRONICLE', label: '20대 구단 연대기' },
];

const RECIPE_GROUPS: { key: 'ALL' | ChemistryGroup; label: string }[] = [
  { key: 'ALL', label: '전체 레시피' },
  { key: 'PRIMARY', label: '코어 덱' },
  { key: 'LEAGUE', label: '리그 · 하이브리드' },
  { key: 'PHILOSOPHY', label: '빌드 철학' },
  { key: 'STYLE', label: '전술 스타일' },
  { key: 'THEME', label: '테마 케미' },
];

export const CollectionPage: React.FC = () => {
  const { state, codexReport, inspectCard, claimAlbumReward, claimCodexEntry, toggleWishlist, buyMarketCard, jumpToMarket } =
    useGame();
  const [subTab, setSubTab] = useState<'mastery' | 'albums' | 'awards' | 'recipes' | 'locker'>('mastery');
  const [axisFilter, setAxisFilter] = useState<'ALL' | 'READY' | CodexAxis>('ALL');
  const [showAllMastery, setShowAllMastery] = useState(false);
  const [recipeGroup, setRecipeGroup] = useState<'ALL' | ChemistryGroup>('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [leagueF, setLeagueF] = useState<LeagueId | 'ALL'>('ALL');
  const [posF, setPosF] = useState<PosGroup | 'ALL'>('ALL');
  const [enhF, setEnhF] = useState<'ALL' | 'SILVER' | 'GOLD'>('ALL');
  const [lockerSort, setLockerSort] = useState<'ovr' | keyof PlayerStats>('ovr');
  const [selectedCyKey, setSelectedCyKey] = useState<string>(CLUB_YEARS[0]?.key || 'MUN:07-08');
  const [albumClubF, setAlbumClubF] = useState<string>('ALL');
  const [albumEraF, setAlbumEraF] = useState<'ALL' | '90s' | '00s' | '10s' | '20s'>('ALL');
  const [albumSearch, setAlbumSearch] = useState('');
  const [showAllAlbums, setShowAllAlbums] = useState(false);
  const [selectedAwardCls, setSelectedAwardCls] = useState<CardClass>('BALLON');

  const cards = state?.cards || [];
  const starters = state?.starters || {};
  const bench = state?.bench || [];
  const codex = state?.codex || {};
  const codexMaxEnh = state?.codexMaxEnh || {};

  const equippedSet = useMemo(
    () => new Set([...Object.values(starters), ...bench]),
    [starters, bench]
  );

  const ownedFiltered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return cards
      .filter((c) => {
        const tpl = CARD_BY_ID[c.templateId];
        if (!tpl) return false;
        if (leagueF !== 'ALL' && tpl.leagueId !== leagueF) return false;
        if (posF !== 'ALL' && tpl.posGroup !== posF) return false;
        if (enhF === 'SILVER' && c.enh < 5) return false;
        if (enhF === 'GOLD' && c.enh < 8) return false;
        if (q) {
          const clubName = CLUBS[tpl.clubId]?.name.toLowerCase() || '';
          if (
            !tpl.name.toLowerCase().includes(q) &&
            !tpl.season.toLowerCase().includes(q) &&
            !clubName.includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (lockerSort === 'ovr') return getEffectiveOvr(b) - getEffectiveOvr(a);
        return getEffectiveStats(b)[lockerSort] - getEffectiveStats(a)[lockerSort] || getEffectiveOvr(b) - getEffectiveOvr(a);
      });
  }, [cards, leagueF, posF, enhF, searchQ, lockerSort]);

  const activeCy = useMemo(
    () => CLUB_YEARS.find((cy) => cy.key === selectedCyKey) || CLUB_YEARS[0],
    [selectedCyKey]
  );

  const wishlistSet = useMemo(() => new Set(state?.wishlist || []), [state?.wishlist]);

  const activeClubTimeline = useMemo(() => {
    const targetClub = albumClubF !== 'ALL' ? albumClubF : activeCy?.clubId;
    if (!targetClub) return [];
    const list = CLUB_YEARS.filter((cy) => cy.clubId === targetClub)
      .slice()
      .sort(
        (a, b) =>
          parseSeasonStartYear(a.season, a.year) - parseSeasonStartYear(b.season, b.year)
      );
    return list.length >= 10 ? list : [];
  }, [albumClubF, activeCy]);

  const albumClubOptions = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const cy of CLUB_YEARS) {
      const prev = counts.get(cy.clubId);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(cy.clubId, {
          id: cy.clubId,
          name: CLUBS[cy.clubId]?.name || cy.clubId,
          count: 1,
        });
      }
    }
    return [...counts.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko')
    );
  }, []);

  const awardCards = useMemo(
    () => CATALOG.filter((t) => t.cardClass === selectedAwardCls).sort((a, b) => b.ovr - a.ovr),
    [selectedAwardCls]
  );

  const wishlistCards = useMemo(
    () => (state?.wishlist || []).map((id) => CARD_BY_ID[id]).filter(Boolean),
    [state?.wishlist]
  );

  const filteredRecipes = useMemo(
    () => CHEMISTRY_RECIPES.filter((r) => recipeGroup === 'ALL' || r.group === recipeGroup),
    [recipeGroup]
  );

  const filteredMastery = useMemo(() => {
    const list = codexReport?.entries || [];
    return list
      .filter((e) => {
        if (axisFilter === 'READY') return e.completed && !e.claimed;
        if (axisFilter !== 'ALL' && e.axis !== axisFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const score = (x: typeof a) => (x.completed && !x.claimed ? 3 : !x.completed ? 2 : 1);
        const sDiff = score(b) - score(a);
        if (sDiff !== 0) return sDiff;
        return b.current / Math.max(1, b.target) - a.current / Math.max(1, a.target);
      });
  }, [codexReport, axisFilter]);

  if (!state || !codexReport) return null;

  const { buffs, summaryStats, claimableCount } = codexReport;
  const awardClasses = Object.values(CARD_CLASS_META).filter((m) => m.isAwardOrSpecial);

  return (
    <div className="page-stack">
      {/* Permanent Codex Buffs Banner */}
      <section className="card-panel codex-buff-banner">
        <div className="panel-head wrap-head">
          <div>
            <h2>
              <Sparkles size={17} className="gold" /> 도감 영구 구단 효과
            </h2>
          </div>
          <div className="codex-summary-pills">
            <span className="tag-pill">
              수집 <b>{summaryStats.uniqueOwned}</b>/{summaryStats.totalCatalog}
            </span>
            <span className="tag-pill">
              은카(+5↑) <b>{summaryStats.silverRecorded}</b>종
            </span>
            <span className="tag-pill">
              금카(+8↑) <b>{summaryStats.goldRecorded}</b>종
            </span>
            <span className="tag-pill">
              완성 앨범 <b>{summaryStats.albumsDone}</b>/{CLUB_YEARS.length}
            </span>
          </div>
        </div>

        <div className="codex-buff-grid">
          <div className="cb-kpi">
            <small>전 선수 OVR</small>
            <b className="gold">+{buffs.globalOvrBonus}</b>
          </div>
          <div className="cb-kpi">
            <small>강화 성공률</small>
            <b className="up">+{buffs.enhanceRateBonus}%</b>
          </div>
          <div className="cb-kpi">
            <small>이적시장 판매</small>
            <b className="up">+{buffs.marketSellBonusPct}%</b>
          </div>
          <div className="cb-kpi">
            <small>경기 BP 보너스</small>
            <b className="gold">+{buffs.matchBpBonusPct}%</b>
          </div>
          <div className="cb-kpi">
            <small>팩 수상운 보정</small>
            <b className="up">+{buffs.packAwardLuckPct}%</b>
          </div>
          <div className="cb-kpi">
            <small>일일 무료팩</small>
            <b className="gold">+{buffs.extraFreePacks}팩</b>
          </div>
        </div>
      </section>

      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${subTab === 'mastery' ? 'active' : ''}`}
          onClick={() => setSubTab('mastery')}
        >
          <Flame size={16} /> 도감 마스터리 {claimableCount > 0 && <span className="ready-dot">{claimableCount}</span>}
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'albums' ? 'active' : ''}`}
          onClick={() => setSubTab('albums')}
        >
          <BookOpen size={16} /> 연도 앨범 ({summaryStats.uniqueOwned}/{CATALOG.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'awards' ? 'active' : ''}`}
          onClick={() => setSubTab('awards')}
        >
          <Award size={16} /> 수상 명예관
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'recipes' ? 'active' : ''}`}
          onClick={() => setSubTab('recipes')}
        >
          <Compass size={16} /> 케미 백과 · 위시 ({wishlistCards.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'locker' ? 'active' : ''}`}
          onClick={() => setSubTab('locker')}
        >
          보관함 ({state.cards.length}장)
        </button>
      </div>

      {/* TAB 1: MULTI-AXIS CODEX MASTERY */}
      {subTab === 'mastery' && (
        <section className="card-panel">
          <div className="chip-strip">
            {AXIS_FILTERS.map((af) => (
              <button
                key={af.key}
                type="button"
                className={`chip-btn ${axisFilter === af.key ? 'active' : ''}`}
                onClick={() => setAxisFilter(af.key)}
              >
                {af.label}
                {af.key === 'READY' && claimableCount > 0 ? ` (${claimableCount})` : ''}
              </button>
            ))}
          </div>

          <div className="codex-entry-grid">
            {(axisFilter === 'ALL' && !showAllMastery ? filteredMastery.slice(0, 24) : filteredMastery).map((entry) => {
              const pct = Math.min(100, Math.round((entry.current / Math.max(1, entry.target)) * 100));
              const canClaim = entry.completed && !entry.claimed;
              return (
                <div
                  key={entry.id}
                  className={`codex-entry-card ${canClaim ? 'claimable' : entry.claimed ? 'claimed' : ''}`}
                >
                  <div className="ce-top">
                    <div>
                      <b>{entry.title}</b>
                      <small className="muted">{entry.subtitle}</small>
                    </div>
                    <span className="ce-buff-tag">{entry.buffLabel}</span>
                  </div>

                  <div className="ce-prog-row">
                    <div className="sb-track">
                      <div className="sb-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="ce-ratio">
                      {entry.current}/{entry.target}
                    </span>
                  </div>

                  <div className="ce-foot">
                    <small className="gold">
                      보상: {entry.reward.bp.toLocaleString()} BP · {entry.reward.gems} 젬 · 교본 {entry.reward.manuals}
                      {entry.reward.prot ? ` · 보호권 ${entry.reward.prot}` : ''}
                    </small>
                    {entry.claimed ? (
                      <span className="done-tag">
                        <CheckCircle2 size={13} /> 완료
                      </span>
                    ) : canClaim ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => claimCodexEntry(entry.id)}
                      >
                        <Gift size={13} /> 보상 수령
                      </button>
                    ) : (
                      <span className="muted small">진행중 ({pct}%)</span>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredMastery.length === 0 && (
              <div className="empty-box">해당 조건의 도감 항목이 없습니다.</div>
            )}
          </div>
          {axisFilter === 'ALL' && filteredMastery.length > 24 && (
            <div className="mastery-more-wrap">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAllMastery((v) => !v)}
              >
                {showAllMastery
                  ? '도감 요약(상위 24개)으로 접기'
                  : `전체 도감 ${filteredMastery.length}개 모두 펼치기 (+${filteredMastery.length - 24}개 더 보기)`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: CLUB-YEAR ALBUMS */}
      {subTab === 'albums' && (
        <div className="page-grid album-grid">
          <div className="col-side">
            <section className="card-panel">
              <div className="panel-head wrap-head">
                <h3>7대 리그·국대 연도 ({CLUB_YEARS.length}개 스쿼드)</h3>
              </div>
              <div className="chip-strip" style={{ marginBottom: 8 }}>
                {(
                  [
                    { k: 'ALL', l: '전체' },
                    { k: '90s', l: '90s' },
                    { k: '00s', l: '00s' },
                    { k: '10s', l: '10s' },
                    { k: '20s', l: '20s' },
                  ] as const
                ).map((e) => (
                  <button
                    key={e.k}
                    type="button"
                    className={`chip-btn ${albumEraF === e.k ? 'active' : ''}`}
                    onClick={() => setAlbumEraF(e.k)}
                  >
                    {e.l}
                  </button>
                ))}
              </div>
              <select
                aria-label="앨범 구단 필터"
                className="select-input sm"
                style={{ width: '100%', marginBottom: 8 }}
                value={albumClubF}
                onChange={(e) => {
                  const nextClub = e.target.value;
                  setAlbumClubF(nextClub);
                  if (nextClub !== 'ALL') {
                    const clubCys = CLUB_YEARS.filter((cy) => cy.clubId === nextClub).sort(
                      (a, b) =>
                        parseSeasonStartYear(b.season, b.year) - parseSeasonStartYear(a.season, a.year)
                    );
                    const matchingEra =
                      albumEraF === 'ALL'
                        ? clubCys
                        : clubCys.filter((cy) => getSeasonEra(cy.season, cy.year) === albumEraF);
                    if (matchingEra.length > 0) {
                      setSelectedCyKey(matchingEra[0].key);
                    } else if (clubCys[0]) {
                      setAlbumEraF('ALL');
                      setSelectedCyKey(clubCys[0].key);
                    }
                  }
                }}
              >
                <option value="ALL">모든 구단 ({CLUB_YEARS.length}개 스쿼드)</option>
                {albumClubOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.count}시즌)
                  </option>
                ))}
              </select>
              <input
                type="search"
                className="text-input sm"
                style={{ width: '100%', marginBottom: 10 }}
                placeholder="구단·연도 검색 (예: 맨유, 93-94, 아스널)..."
                value={albumSearch}
                onChange={(e) => setAlbumSearch(e.target.value)}
              />
              <div className="cy-selector-list">
                {(() => {
                  const aq = albumSearch.trim().toLowerCase();
                  const groups = LEAGUE_ORDER.map((lid) => {
                    const filteredCys = CLUB_YEARS.filter((cy) => {
                      if (cy.leagueId !== lid) return false;
                      if (albumClubF !== 'ALL' && cy.clubId !== albumClubF) return false;
                      if (albumEraF !== 'ALL' && getSeasonEra(cy.season, cy.year) !== albumEraF) return false;
                      if (aq) {
                        const clubName = CLUBS[cy.clubId]?.name.toLowerCase() || '';
                        const shortName = CLUBS[cy.clubId]?.shortName?.toLowerCase() || '';
                        if (
                          !cy.title.toLowerCase().includes(aq) &&
                          !cy.season.toLowerCase().includes(aq) &&
                          !clubName.includes(aq) &&
                          !shortName.includes(aq) &&
                          !cy.clubId.toLowerCase().includes(aq)
                        ) {
                          return false;
                        }
                      }
                      return true;
                    }).sort((a, b) => {
                      const nameA = CLUBS[a.clubId]?.name || a.clubId;
                      const nameB = CLUBS[b.clubId]?.name || b.clubId;
                      return (
                        nameA.localeCompare(nameB, 'ko') ||
                        parseSeasonStartYear(b.season, b.year) - parseSeasonStartYear(a.season, a.year)
                      );
                    });
                    return { lid, filteredCys };
                  }).filter((g) => g.filteredCys.length > 0);

                  if (groups.length === 0) {
                    return (
                      <div className="empty-box" style={{ padding: 16, textAlign: 'center' }}>
                        <p className="muted small" style={{ marginBottom: 8 }}>
                          조건에 맞는 연도 스쿼드가 없습니다.
                        </p>
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => {
                            setAlbumClubF('ALL');
                            setAlbumEraF('ALL');
                            setAlbumSearch('');
                          }}
                        >
                          필터 초기화
                        </button>
                      </div>
                    );
                  }

                  const isFiltered = albumClubF !== 'ALL' || albumEraF !== 'ALL' || Boolean(aq);
                  return groups.map(({ lid, filteredCys }) => {
                    const visibleCys =
                      isFiltered || showAllAlbums ? filteredCys : filteredCys.slice(0, 20);
                    const hiddenCount = filteredCys.length - visibleCys.length;
                    return (
                      <div key={lid} className="cy-lg-group">
                        <div className="cy-lg-head">
                          {LEAGUES[lid].name} ({filteredCys.length})
                        </div>
                        {visibleCys.map((cy) => {
                          const seasonIds = cy.cardIds.filter((id) => CARD_BY_ID[id]?.cardClass === 'SEASON');
                          const got = seasonIds.filter((id) => codex[id]).length;
                          const claimed = state.claimedAlbums.includes(cy.key);
                          const ready = !claimed && got >= Math.min(8, seasonIds.length);
                          return (
                            <button
                              key={cy.key}
                              type="button"
                              className={`cy-list-btn ${activeCy.key === cy.key ? 'active' : ''}`}
                              onClick={() => setSelectedCyKey(cy.key)}
                            >
                              <ClubCrest clubId={cy.clubId} size="xs" />
                              <div className="cy-lb-txt">
                                <b>{cy.title}</b>
                                <small className="muted">
                                  정규 {got}/{seasonIds.length} · OVR {cy.avgBaseOvr}
                                  {cy.underdogBonus > 0 ? ` · 보정+${cy.underdogBonus}` : ''}
                                </small>
                              </div>
                              {claimed ? (
                                <CheckCircle2 size={14} className="up" />
                              ) : ready ? (
                                <span className="album-ready-pill">보상</span>
                              ) : null}
                            </button>
                          );
                        })}
                        {!isFiltered && hiddenCount > 0 && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ width: '100%', marginTop: 4 }}
                            onClick={() => setShowAllAlbums(true)}
                          >
                            나머지 +{hiddenCount}개 스쿼드 모두 펼치기
                          </button>
                        )}
                        {!isFiltered && showAllAlbums && filteredCys.length > 20 && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ width: '100%', marginTop: 4 }}
                            onClick={() => setShowAllAlbums(false)}
                          >
                            상위 20개만 접어보기
                          </button>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </section>
          </div>

          <div className="col-main">
            <section className="card-panel">
              <div className="panel-head wrap-head">
                <div className="row-title">
                  <ClubCrest clubId={activeCy.clubId} size="md" />
                  <div>
                    <span className="panel-sub">{LEAGUES[activeCy.leagueId].name}</span>
                    <h2>{activeCy.title}</h2>
                    <small className="muted">
                      {activeCy.subtitle} · 평균 OVR {activeCy.avgBaseOvr}
                      {activeCy.underdogBonus > 0 ? ` · 세트덱 밸런스 보정 +${activeCy.underdogBonus} ALL` : ''}
                    </small>
                  </div>
                </div>
                <div className="row-btns">
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary"
                    onClick={() =>
                      jumpToMarket({
                        clubF: activeCy.clubId,
                        seasonF: activeCy.season,
                        onlyUnowned: true,
                      })
                    }
                  >
                    <Search size={13} /> 이적시장 저격 검색
                  </button>
                  {(() => {
                    const seasonIds = activeCy.cardIds.filter((id) => CARD_BY_ID[id]?.cardClass === 'SEASON');
                    const got = seasonIds.filter((id) => codex[id]).length;
                    const req = Math.min(8, seasonIds.length);
                    const claimed = state.claimedAlbums.includes(activeCy.key);
                    return claimed ? (
                      <span className="done-tag">
                        <CheckCircle2 size={14} /> 앨범 8인 보상 수령 완료
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={`btn btn-sm ${got >= req ? 'btn-primary' : 'btn-ghost'}`}
                        disabled={got < req}
                        onClick={() => claimAlbumReward(activeCy.key)}
                      >
                        <Gift size={14} /> 8명 수집 보상 ({got}/{req})
                      </button>
                    );
                  })()}
                </div>
              </div>

              {activeClubTimeline.length > 0 && (
                <div className="club-timeline-strip" role="navigation" aria-label="구단 35년 시즌 타임라인">
                  {activeClubTimeline.map((cy) => {
                    const sIds = cy.cardIds.filter((id) => CARD_BY_ID[id]?.cardClass === 'SEASON');
                    const got = sIds.filter((id) => codex[id]).length;
                    const claimed = state.claimedAlbums.includes(cy.key);
                    const isActive = cy.key === activeCy.key;
                    const era = getSeasonEra(cy.season, cy.year);
                    return (
                      <button
                        key={cy.key}
                        type="button"
                        className={`cts-pill era-${era} ${isActive ? 'active' : ''} ${claimed ? 'claimed' : ''}`}
                        title={`${cy.title} (${got}/${sIds.length})`}
                        onClick={() => setSelectedCyKey(cy.key)}
                      >
                        <b>{cy.season}</b>
                        <small>{got}/{sIds.length}</small>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="album-cards-grid">
                {activeCy.cardIds
                  .map((id) => CARD_BY_ID[id])
                  .filter(Boolean)
                  .sort((a, b) => b.ovr - a.ovr)
                  .map((tpl) => {
                    const collected = Boolean(codex[tpl.id]);
                    const maxRecorded = codexMaxEnh[tpl.id] || 0;
                    const ownedCount = cards.filter((c) => c.templateId === tpl.id).length;
                    const badge =
                      maxRecorded >= 8
                        ? `금카 +${maxRecorded}`
                        : maxRecorded >= 5
                        ? `은카 +${maxRecorded}`
                        : ownedCount > 0
                        ? `보유 ${ownedCount}`
                        : collected
                        ? '수집됨'
                        : '미수집';
                    const isWish = wishlistSet.has(tpl.id);
                    return (
                      <div key={tpl.id} className="album-slot">
                        <PlayerCard
                          template={tpl}
                          size="sm"
                          dimmed={!collected}
                          badgeText={badge}
                          onClick={() => inspectCard({ templateId: tpl.id })}
                        />
                        {!collected && (
                          <div className="album-card-actions">
                            <button
                              type="button"
                              className={`btn btn-xs ${isWish ? 'btn-secondary' : 'btn-ghost'}`}
                              title={isWish ? '위시리스트 해제' : '위시리스트 담기'}
                              onClick={() => toggleWishlist(tpl.id)}
                            >
                              <Heart size={11} fill={isWish ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-xs btn-ghost"
                              title="이적시장에서 이 선수 검색"
                              onClick={() =>
                                jumpToMarket({
                                  searchQ: tpl.name,
                                  clubF: tpl.clubId,
                                  seasonF: tpl.season,
                                })
                              }
                            >
                              <Search size={11} /> 시장
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: AWARD HALL OF FAME */}
      {subTab === 'awards' && (
        <section className="card-panel">
          <div className="panel-head">
            <div>
              <h3>수상 기록 기반 카드 도감 (터치 시 상세 정보 · 이적시장 영입)</h3>
            </div>
          </div>

          <div className="chip-strip">
            {awardClasses.map((cm) => {
              const total = CATALOG.filter((t) => t.cardClass === cm.id).length;
              const got = CATALOG.filter((t) => t.cardClass === cm.id && codex[t.id]).length;
              return (
                <button
                  key={cm.id}
                  type="button"
                  className={`chip-btn ${selectedAwardCls === cm.id ? 'active' : ''}`}
                  onClick={() => setSelectedAwardCls(cm.id)}
                >
                  {cm.name} ({got}/{total})
                </button>
              );
            })}
          </div>

          <div className="album-cards-grid">
            {awardCards.map((tpl) => {
              const collected = Boolean(codex[tpl.id]);
              const maxRec = codexMaxEnh[tpl.id] || 0;
              return (
                <div key={tpl.id} className="award-card-wrap">
                  <PlayerCard
                    template={tpl}
                    size="sm"
                    dimmed={!collected}
                    badgeText={maxRec >= 5 ? `+${maxRec} 기록` : collected ? '수집완료' : '미수집'}
                    onClick={() => inspectCard({ templateId: tpl.id })}
                  />
                  {tpl.awardNote && <small className="award-caption">{tpl.awardNote}</small>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 4: CHEMISTRY ENCYCLOPEDIA & WISHLIST */}
      {subTab === 'recipes' && (
        <div className="page-stack">
          <section className="card-panel">
            <div className="panel-head wrap-head">
              <div>
                <h3>
                  <Heart size={16} className="gold" /> 영입 위시리스트 ({wishlistCards.length}명)
                </h3>
              </div>
              {wishlistCards.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => jumpToMarket({ onlyWishlist: true })}
                >
                  <ShoppingBag size={14} /> 위시 전용 이적시장 이동
                </button>
              )}
            </div>
            {wishlistCards.length === 0 ? (
              <p className="muted small">
                이적시장이나 선수 상세창에서 하트(♡)를 눌러 목표 선수를 위시리스트에 담아두세요.
              </p>
            ) : (
              <div className="wishlist-grid">
                {wishlistCards.map((tpl) => {
                  const price = getCardMarketPrice(tpl, 1, state.marketTrends, state.marketTheme);
                  const canAfford = state.bp >= price;
                  return (
                    <div key={tpl.id} className="wishlist-item">
                      <PlayerCard
                        template={tpl}
                        size="xs"
                        badgeText={codex[tpl.id] ? '보유기록' : '미수집'}
                        onClick={() => inspectCard({ templateId: tpl.id })}
                      />
                      <div className="wish-meta">
                        <b>{tpl.name}</b>
                        <small className="muted">
                          {tpl.season} {tpl.clubId} · {price.toLocaleString()} BP
                        </small>
                        <div className="wish-btns">
                          <button
                            type="button"
                            className={`btn btn-xs ${canAfford ? 'btn-primary' : 'btn-ghost'}`}
                            disabled={!canAfford}
                            onClick={() => buyMarketCard(tpl.id, 1, price)}
                          >
                            영입
                          </button>
                          <button
                            type="button"
                            className="btn btn-xs btn-secondary"
                            onClick={() => jumpToMarket({ searchQ: tpl.name })}
                          >
                            시장
                          </button>
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost"
                            onClick={() => toggleWishlist(tpl.id)}
                          >
                            해제
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card-panel">
            <div className="panel-head wrap-head">
              <div>
                <h3>창의 케미 백과 · 다양성 빌드 레시피 ({CHEMISTRY_RECIPES.length}종)</h3>
              </div>
            </div>
            <div className="chip-strip">
              {RECIPE_GROUPS.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  className={`chip-btn ${recipeGroup === g.key ? 'active' : ''}`}
                  onClick={() => setRecipeGroup(g.key)}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <div className="recipe-grid">
              {filteredRecipes.map((r) => (
                <div key={r.id} className="recipe-card">
                  <div className="recipe-head">
                    <span className="tag-pill">{RECIPE_GROUPS.find((g) => g.key === r.group)?.label || r.group}</span>
                    <b className="gold">{r.bonusText}</b>
                  </div>
                  <h4>{r.name}</h4>
                  <p className="small">
                    <b>조건:</b> {r.condition}
                  </p>
                  <p className="small up">
                    <b>전술 효과:</b> {r.passiveText}
                  </p>
                  <p className="small muted">{r.tip}</p>
                  {r.marketPreset && (
                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      onClick={() => jumpToMarket(r.marketPreset!)}
                    >
                      이적시장 탐색 →
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: OWNED CARDS LOCKER */}
      {subTab === 'locker' && (
        <section className="card-panel">
          <div className="panel-head wrap-head">
            <h3>내 선수 보관함 ({ownedFiltered.length}장 표시)</h3>
            <div className="search-wrap">
              <Search size={15} />
              <input
                type="search"
                className="text-input sm"
                placeholder="선수, 구단, 연도 검색..."
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
              />
            </div>
          </div>

          <div className="filter-bar">
            <select
              aria-label="리그 필터"
              className="select-input sm"
              value={leagueF}
              onChange={(e) => setLeagueF(e.target.value as LeagueId | 'ALL')}
            >
              <option value="ALL">모든 리그</option>
              {LEAGUE_ORDER.map((lid) => (
                <option key={lid} value={lid}>
                  {LEAGUES[lid].name}
                </option>
              ))}
            </select>
            <select
              aria-label="포지션 필터"
              className="select-input sm"
              value={posF}
              onChange={(e) => setPosF(e.target.value as PosGroup | 'ALL')}
            >
              <option value="ALL">모든 포지션</option>
              <option value="ATK">공격수</option>
              <option value="MID">미드필더</option>
              <option value="DEF">수비수</option>
              <option value="GK">골키퍼</option>
            </select>
            <select
              aria-label="강화 단계 필터"
              className="select-input sm"
              value={enhF}
              onChange={(e) => setEnhF(e.target.value as 'ALL' | 'SILVER' | 'GOLD')}
            >
              <option value="ALL">모든 강화 단계</option>
              <option value="SILVER">은카 (+5 이상)</option>
              <option value="GOLD">금카 (+8 이상)</option>
            </select>
            <select
              aria-label="보관함 정렬"
              className="select-input sm"
              value={lockerSort}
              onChange={(e) => setLockerSort(e.target.value as 'ovr' | keyof PlayerStats)}
            >
              <option value="ovr">OVR 높은 순</option>
              <option value="pac">스피드(PAC) 순</option>
              <option value="sho">슈팅(SHO) 순</option>
              <option value="pas">패스(PAS) 순</option>
              <option value="dri">드리블(DRI) 순</option>
              <option value="def">수비(DEF) 순</option>
              <option value="phy">피지컬(PHY) 순</option>
            </select>
          </div>

          <div className="locker-grid">
            {ownedFiltered.map((card) => {
              const tpl = CARD_BY_ID[card.templateId];
              if (!tpl) return null;
              return (
                <PlayerCard
                  key={card.uid}
                  card={card}
                  template={tpl}
                  size="sm"
                  badgeText={equippedSet.has(card.uid) ? '출전중' : undefined}
                  onClick={() => inspectCard({ uid: card.uid, templateId: tpl.id })}
                />
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
