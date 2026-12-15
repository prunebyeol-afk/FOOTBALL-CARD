import React, { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Heart,
  PackageOpen,
  Repeat,
  Search,
  ShoppingBag,
  Tag,
  TrendingUp,
  Wand2,
  Zap,
} from 'lucide-react';
import { CARD_BY_ID, CATALOG, CLUB_YEARS, getSeasonEra, parseSeasonStartYear } from '../data/catalog';
import { CARD_CLASS_META, CLUBS, LEAGUES, LEAGUE_ORDER } from '../data/leaguesMeta';
import { SKILLS } from '../data/skills';
import { AGENT_RECIPES, autoPickAgentMaterials, canCardFitAgentRecipe } from '../engine/agent';
import { getEffectiveOvr, getEffectiveStats } from '../engine/cards';
import { getHallOfFameBonuses } from '../engine/hallOfFame';
import {
  SBC_CHALLENGES,
  autoPickSbcMaterials,
  validateSbcSubmission,
} from '../engine/sbc';
import { DECADE_DEFS, DecadeId, evaluateSetDecks, resolveStarters } from '../engine/setDecks';
import { getMainStatLabels, getStatTier } from '../engine/statDetails';
import {
  FODDER_TIERS,
  PACK_DEFS,
  PackId,
  getCardMarketPrice,
  selectCheapestFodderBundle,
} from '../engine/market';
import { createOwnedCard, useGame } from '../store/gameStore';
import { AgentRecipeId, CardClass, LeagueId, MarketHistoryPoint, PlayerStats, PosGroup, SbcChallengeId, SkillId } from '../types/game';
import { PlayerCard } from '../components/PlayerCard';
import { ClubYearPicker } from '../components/ClubYearPicker';

function getPackArtSrc(pid: PackId): string {
  if (pid === 'AWARD_SPECIAL' || pid === 'MULTI_CLASS_SPECIAL') return '/art/pack-special.png';
  if (
    pid === 'CLUB_YEAR_TARGET' ||
    pid === 'CLUB_ALL_TARGET' ||
    pid === 'DECADE_ALL_TARGET' ||
    pid === 'LEAGUE_TARGET'
  )
    return '/art/pack-gold.png';
  return '/art/pack-standard.png';
}

const MarketTrendChart: React.FC<{ points: MarketHistoryPoint[]; hotLabel: string }> = ({
  points,
  hotLabel,
}) => {
  if (!points.length) return null;
  const allVals = points.flatMap((p) => [p.avgIndex, p.hotIndex]);
  const minV = Math.min(94, ...allVals) - 1;
  const maxV = Math.max(112, ...allVals) + 1;
  const span = Math.max(1, maxV - minV);

  const w = 320;
  const h = 76;
  const toX = (i: number) => (points.length === 1 ? w / 2 : 12 + (i / (points.length - 1)) * (w - 24));
  const toY = (v: number) => h - 12 - ((v - minV) / span) * (h - 24);

  const avgPts = points.map((p, i) => `${toX(i).toFixed(1)},${toY(p.avgIndex).toFixed(1)}`).join(' ');
  const hotPts = points.map((p, i) => `${toX(i).toFixed(1)},${toY(p.hotIndex).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];

  const hotFillPts =
    points.length > 1
      ? `${toX(0).toFixed(1)},${h - 8} ${hotPts} ${toX(points.length - 1).toFixed(1)},${h - 8}`
      : '';

  return (
    <div className="market-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="market-chart-svg" aria-label="이적시장 시세 지수 차트">
        <defs>
          <linearGradient id="mktHotFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#d97706" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#d97706" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="10" y1={toY(100)} x2={w - 10} y2={toY(100)} stroke="rgba(15,31,61,0.16)" strokeDasharray="3 3" />
        {hotFillPts && <polygon points={hotFillPts} fill="url(#mktHotFill)" />}
        <polyline fill="none" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={avgPts} />
        <polyline fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={hotPts} />
        {points.map((p, i) => (
          <circle key={p.roundLabel + i} cx={toX(i)} cy={toY(p.hotIndex)} r="2.5" fill="#d97706" />
        ))}
      </svg>
      <div className="chart-legend">
        <span>
          <i className="dot sky" /> 전체 지수 <b>{last.avgIndex.toFixed(1)}</b>
        </span>
        <span>
          <i className="dot gold" /> {hotLabel} <b>{last.hotIndex.toFixed(1)}</b>
        </span>
      </div>
    </div>
  );
};

export const MarketPage: React.FC = () => {
  const {
    state,
    codexReport,
    buyMarketCard,
    buyFodderBundleAction,
    runAgentTradeAction,
    runSbcAction,
    sellCardInstant,
    listCardForSale,
    buyPack,
    inspectCard,
    toggleWishlist,
    marketQuickFilter,
    clearMarketQuickFilter,
    updateSettings,
  } = useGame();

  const [subTab, setSubTab] = useState<'buy' | 'sell' | 'agent' | 'packs'>('buy');
  const [agentMode, setAgentMode] = useState<'sbc' | 'agent'>('sbc');
  const [selectedSbc, setSelectedSbc] = useState<SbcChallengeId>('EURO_BIG_LEAGUES');
  const [sbcUids, setSbcUids] = useState<string[]>([]);
  const [compareTplId, setCompareTplId] = useState<string | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [leagueF, setLeagueF] = useState<LeagueId | 'ALL'>('ALL');
  const [clubF, setClubF] = useState<string>('ALL');
  const [seasonF, setSeasonF] = useState<string>('ALL');
  const [eraF, setEraF] = useState<'ALL' | '90s' | '00s' | '10s' | '20s'>('ALL');
  const [classF, setClassF] = useState<CardClass | 'ALL'>('ALL');
  const [posF, setPosF] = useState<PosGroup | 'ALL'>('ALL');
  const [skillF, setSkillF] = useState<SkillId | 'ALL'>('ALL');
  const [priceCap, setPriceCap] = useState<number>(0);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [onlyUnowned, setOnlyUnowned] = useState(false);
  const [displayLimit, setDisplayLimit] = useState<number>(48);
  const [sortBy, setSortBy] = useState<'ovr' | 'priceAsc' | 'priceDesc' | keyof PlayerStats>('ovr');

  const [selectedRecipe, setSelectedRecipe] = useState<AgentRecipeId>('UNOWNED_CODEX');
  const [agentUids, setAgentUids] = useState<string[]>([]);

  const [targetLeague, setTargetLeague] = useState<LeagueId>(state?.favLeagueId || 'EPL');
  const [targetCyKey, setTargetCyKey] = useState<string>(CLUB_YEARS[0]?.key || 'MUN:07-08');
  const [targetClubId, setTargetClubId] = useState<string>(state?.favClubId || 'MUN');
  const [targetDecadeId, setTargetDecadeId] = useState<DecadeId>('00-09');

  const decadePackOptions = useMemo(
    () =>
      DECADE_DEFS.map((d) => ({
        id: d.id,
        name: d.name,
        rangeLabel: d.rangeLabel,
        count: CATALOG.filter((c) => d.match(c.year)).length,
      })),
    []
  );

  const allClubPackOptions = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number; seasons: Set<string> }>();
    for (const c of CATALOG) {
      const prev = counts.get(c.clubId);
      if (prev) {
        prev.count += 1;
        prev.seasons.add(c.season);
      } else {
        counts.set(c.clubId, {
          id: c.clubId,
          name: CLUBS[c.clubId]?.name || c.clubId,
          count: 1,
          seasons: new Set([c.season]),
        });
      }
    }
    return [...counts.values()].sort((a, b) => b.count - a.count);
  }, []);

  const cards = state?.cards || [];
  const starters = state?.starters || {};
  const bench = state?.bench || [];
  const marketTrends = state?.marketTrends || {};
  const marketTheme = state?.marketTheme;
  const wishlistSet = useMemo(() => new Set(state?.wishlist || []), [state?.wishlist]);
  const ownedTplSet = useMemo(() => new Set(cards.map((c) => c.templateId)), [cards]);

  useEffect(() => {
    if (!marketQuickFilter) return;
    setSubTab(marketQuickFilter.subTab || 'buy');
    if (marketQuickFilter.searchQ !== undefined) setSearchQ(marketQuickFilter.searchQ);
    if (marketQuickFilter.leagueF !== undefined) {
      setLeagueF(marketQuickFilter.leagueF);
      if (marketQuickFilter.clubF === undefined) setClubF('ALL');
    }
    if (marketQuickFilter.clubF !== undefined) setClubF(marketQuickFilter.clubF);
    if (marketQuickFilter.seasonF !== undefined) setSeasonF(marketQuickFilter.seasonF);
    if (marketQuickFilter.eraF !== undefined) setEraF(marketQuickFilter.eraF);
    if (marketQuickFilter.posF !== undefined) setPosF(marketQuickFilter.posF);
    if (marketQuickFilter.skillF !== undefined) setSkillF(marketQuickFilter.skillF);
    if (marketQuickFilter.onlyWishlist !== undefined) setOnlyWishlist(marketQuickFilter.onlyWishlist);
    if (marketQuickFilter.onlyUnowned !== undefined) setOnlyUnowned(marketQuickFilter.onlyUnowned);
    setDisplayLimit(48);
    clearMarketQuickFilter();
  }, [marketQuickFilter, clearMarketQuickFilter]);

  useEffect(() => {
    setDisplayLimit(48);
  }, [searchQ, leagueF, clubF, seasonF, eraF, classF, posF, skillF, priceCap, onlyWishlist, onlyUnowned, sortBy]);

  const seasonOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of CATALOG) {
      if (leagueF !== 'ALL' && c.leagueId !== leagueF) continue;
      if (clubF !== 'ALL' && c.clubId !== clubF) continue;
      if (eraF !== 'ALL' && getSeasonEra(c.season, c.year) !== eraF) continue;
      const startYr = parseSeasonStartYear(c.season, c.year);
      if (!map.has(c.season)) map.set(c.season, startYr);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))
      .map(([season]) => season);
  }, [leagueF, clubF, eraF]);

  const skillOptions = useMemo(() => Object.values(SKILLS), []);

  useEffect(() => {
    if (seasonF !== 'ALL' && !seasonOptions.includes(seasonF)) {
      setSeasonF('ALL');
    }
  }, [seasonF, seasonOptions]);

  const equippedSet = useMemo(
    () => new Set([...Object.values(starters), ...bench]),
    [starters, bench]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const list = CATALOG.filter((t) => {
      if (onlyWishlist && !wishlistSet.has(t.id)) return false;
      if (onlyUnowned && ownedTplSet.has(t.id)) return false;
      if (leagueF !== 'ALL' && t.leagueId !== leagueF) return false;
      if (clubF !== 'ALL' && t.clubId !== clubF) return false;
      if (seasonF !== 'ALL' && t.season !== seasonF) return false;
      if (eraF !== 'ALL' && getSeasonEra(t.season, t.year) !== eraF) return false;
      if (classF !== 'ALL' && t.cardClass !== classF) return false;
      if (posF !== 'ALL' && t.posGroup !== posF) return false;
      if (skillF !== 'ALL' && t.skillId !== skillF) return false;
      if (priceCap > 0 && getCardMarketPrice(t, 1, marketTrends, marketTheme) > priceCap) return false;
      if (q) {
        const clubName = CLUBS[t.clubId]?.name.toLowerCase() || '';
        const shortName = CLUBS[t.clubId]?.shortName?.toLowerCase() || '';
        if (
          !t.name.toLowerCase().includes(q) &&
          !t.season.toLowerCase().includes(q) &&
          !clubName.includes(q) &&
          !shortName.includes(q) &&
          !t.clubId.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
    return list.sort((a, b) => {
      if (sortBy === 'priceAsc') {
        return getCardMarketPrice(a, 1, marketTrends, marketTheme) - getCardMarketPrice(b, 1, marketTrends, marketTheme);
      }
      if (sortBy === 'priceDesc') {
        return getCardMarketPrice(b, 1, marketTrends, marketTheme) - getCardMarketPrice(a, 1, marketTrends, marketTheme);
      }
      if (sortBy !== 'ovr') {
        return b.stats[sortBy] - a.stats[sortBy] || b.ovr - a.ovr;
      }
      return b.ovr - a.ovr || parseSeasonStartYear(b.season, b.year) - parseSeasonStartYear(a.season, a.year);
    });
  }, [
    searchQ,
    leagueF,
    clubF,
    seasonF,
    eraF,
    classF,
    posF,
    skillF,
    priceCap,
    sortBy,
    marketTrends,
    marketTheme,
    onlyWishlist,
    wishlistSet,
    onlyUnowned,
    ownedTplSet,
  ]);

  const sellableCards = useMemo(
    () =>
      cards
        .filter((c) => !c.locked && !equippedSet.has(c.uid))
        .sort((a, b) => {
          const ta = CARD_BY_ID[a.templateId];
          const tb = CARD_BY_ID[b.templateId];
          const pa = ta ? getCardMarketPrice(ta, a.enh, marketTrends, marketTheme) : 0;
          const pb = tb ? getCardMarketPrice(tb, b.enh, marketTrends, marketTheme) : 0;
          return pb - pa;
        }),
    [cards, equippedSet, marketTrends, marketTheme]
  );

  const clubOptions = useMemo(() => {
    return Object.values(CLUBS).filter((c) => leagueF === 'ALL' || c.leagueId === leagueF);
  }, [leagueF]);

  const activeRecipe = useMemo(
    () => AGENT_RECIPES.find((r) => r.id === selectedRecipe) || AGENT_RECIPES[0],
    [selectedRecipe]
  );

  const eligibleAgentPool = useMemo(
    () =>
      cards
        .filter((c) => !c.locked && !equippedSet.has(c.uid) && canCardFitAgentRecipe(c, selectedRecipe))
        .sort((a, b) => getEffectiveOvr(a) - getEffectiveOvr(b)),
    [cards, equippedSet, selectedRecipe]
  );

  const validAgentCards = useMemo(() => {
    const allowed = new Set(eligibleAgentPool.map((c) => c.uid));
    return agentUids
      .filter((u) => allowed.has(u))
      .map((u) => cards.find((c) => c.uid === u))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [agentUids, eligibleAgentPool, cards]);

  const activeSbc = useMemo(
    () => SBC_CHALLENGES.find((s) => s.id === selectedSbc) || SBC_CHALLENGES[0],
    [selectedSbc]
  );
  const sbcSelectedCards = useMemo(
    () =>
      sbcUids
        .map((u) => cards.find((c) => c.uid === u))
        .filter((c): c is NonNullable<typeof c> => Boolean(c && !c.locked && !equippedSet.has(c.uid))),
    [sbcUids, cards, equippedSet]
  );
  const sbcValidation = useMemo(
    () => validateSbcSubmission(selectedSbc, sbcSelectedCards),
    [selectedSbc, sbcSelectedCards]
  );
  const sbcPool = useMemo(
    () =>
      cards
        .filter((c) => !c.locked && !equippedSet.has(c.uid) && Boolean(CARD_BY_ID[c.templateId]))
        .sort((a, b) => getEffectiveOvr(a) - getEffectiveOvr(b)),
    [cards, equippedSet]
  );

  useEffect(() => {
    const allowedAgent = new Set(eligibleAgentPool.map((c) => c.uid));
    setAgentUids((prev) => {
      const next = prev.filter((u) => allowedAgent.has(u));
      return next.length === prev.length ? prev : next;
    });
  }, [eligibleAgentPool]);

  useEffect(() => {
    const allowedSbc = new Set(sbcPool.map((c) => c.uid));
    setSbcUids((prev) => {
      const next = prev.filter((u) => allowedSbc.has(u));
      return next.length === prev.length ? prev : next;
    });
  }, [sbcPool]);

  const resolvedStarters = useMemo(
    () => (state ? resolveStarters(state.starters, state.cards, state.formation) : []),
    [state]
  );
  const curDeck = useMemo(() => evaluateSetDecks(resolvedStarters), [resolvedStarters]);
  const totalGlobalOvr =
    (codexReport?.buffs.globalOvrBonus || 0) + getHallOfFameBonuses(state?.hallOfFame).globalOvrBonus;

  const comparePreview = useMemo(() => {
    if (!compareTplId || !state) return null;
    const tpl = CARD_BY_ID[compareTplId];
    if (!tpl) return null;
    const matchSlot =
      resolvedStarters.find((r) => r.slotPos === tpl.pos) ||
      resolvedStarters.find((r) => r.template.posGroup === tpl.posGroup) ||
      resolvedStarters[0];
    if (!matchSlot) return null;

    const previewCard = createOwnedCard(tpl.id, 1);
    const nextResolved = resolvedStarters.map((r) =>
      r.slotId === matchSlot.slotId ? { ...r, card: previewCard, template: tpl } : r
    );
    const nextDeck = evaluateSetDecks(nextResolved);
    const setDeckDelta = nextDeck.totalAllBonus - curDeck.totalAllBonus;

    const curStarterOvr = getEffectiveOvr(matchSlot.card, matchSlot.slotPos, curDeck.totalAllBonus + totalGlobalOvr);
    const newOvrAtSlot = getEffectiveOvr(previewCard, matchSlot.slotPos, nextDeck.totalAllBonus + totalGlobalOvr);
    const curStarterStats = getEffectiveStats(matchSlot.card, curDeck.totalAllBonus + totalGlobalOvr, matchSlot.slotPos);
    const newStats = getEffectiveStats(previewCard, nextDeck.totalAllBonus + totalGlobalOvr, matchSlot.slotPos);
    const labels = getMainStatLabels(tpl.posGroup).map((m) => ({
      short: m.short,
      curV: curStarterStats[m.key],
      newV: newStats[m.key],
      diff: newStats[m.key] - curStarterStats[m.key],
    }));
    return {
      tpl,
      matchSlot,
      ovrDelta: newOvrAtSlot - curStarterOvr,
      newOvrAtSlot,
      curStarterOvr,
      setDeckDelta,
      labels,
    };
  }, [compareTplId, state, resolvedStarters, curDeck.totalAllBonus, totalGlobalOvr]);

  if (!state) return null;

  const sellBonusPct = codexReport?.buffs.marketSellBonusPct || 0;
  const sellBonusRate = sellBonusPct / 100;

  const toggleAgentUid = (uid: string) => {
    setAgentUids((prev) => {
      if (prev.includes(uid)) return prev.filter((u) => u !== uid);
      if (prev.length >= activeRecipe.requiredCount) return prev;
      return [...prev, uid];
    });
  };

  const toggleSbcUid = (uid: string) => {
    setSbcUids((prev) => {
      if (prev.includes(uid)) return prev.filter((u) => u !== uid);
      if (prev.length >= activeSbc.requiredCount) return prev;
      return [...prev, uid];
    });
  };

  return (
    <div className="page-stack">
      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${subTab === 'buy' ? 'active' : ''}`}
          onClick={() => setSubTab('buy')}
        >
          <ShoppingBag size={16} /> 이적시장 구매
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'sell' ? 'active' : ''}`}
          onClick={() => setSubTab('sell')}
        >
          <Tag size={16} /> 내 카드 판매 ({sellableCards.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'agent' ? 'active' : ''}`}
          onClick={() => setSubTab('agent')}
        >
          <Repeat size={16} /> 에이전트 · SBC
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'packs' ? 'active' : ''}`}
          onClick={() => setSubTab('packs')}
        >
          <PackageOpen size={16} /> 스카우트 팩{' '}
          {state.daily.freePacksLeft > 0 && <em className="dot-badge">{state.daily.freePacksLeft}</em>}
        </button>
      </div>

      {/* Hot Demand Theme & 12-Round Index Chart (Buy / Sell tabs) */}
      {(subTab === 'buy' || subTab === 'sell') && state.marketTheme && (
        <section className="card-panel market-pulse-banner">
          <div className="pulse-left">
            <div className="hot-theme-head">
              <span className="hot-theme-pill">
                <Flame size={14} /> {state.marketTheme.label} +{state.marketTheme.bonusPct}%
              </span>
              <small className="muted">{state.marketTheme.roundsLeft}라운드 남음</small>
            </div>
            <p className="small muted">
              해당 리그 카드 시세 상승 중 · 도감 판매 보너스 +{sellBonusPct}% 적용
            </p>
          </div>
          <MarketTrendChart
            points={state.marketHistory || []}
            hotLabel={LEAGUES[state.marketTheme.leagueId]?.shortName || state.marketTheme.leagueId}
          />
        </section>
      )}

      {/* TAB 1: MARKET BUY */}
      {subTab === 'buy' && (
        <div className="page-stack">
          {/* 1-Click Fodder Bundle Strip */}
          <section className="card-panel">
            <div className="panel-head wrap-head">
              <div>
                <h3>강화 재료 5장 원클릭 일괄 구매 (최저가 자동 선별)</h3>
              </div>
            </div>
            <div className="fodder-bundle-grid">
              {FODDER_TIERS.map((tier) => {
                const bundle = selectCheapestFodderBundle(
                  tier.minOvr,
                  tier.maxOvr,
                  5,
                  marketTrends,
                  marketTheme
                );
                const canAfford = bundle.items.length > 0 && state.bp >= bundle.totalPrice;
                return (
                  <div key={tier.id} className="fodder-tier-card">
                    <b>{tier.label}</b>
                    <small className="muted">정규 시즌 5장 번들</small>
                    <button
                      type="button"
                      className={`btn btn-xs btn-block ${canAfford ? 'btn-secondary' : 'btn-ghost'}`}
                      disabled={!canAfford}
                      onClick={() => buyFodderBundleAction(tier.minOvr, tier.maxOvr, 5)}
                    >
                      5장 {bundle.totalPrice.toLocaleString()} BP
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card-panel">
            <div className="panel-head">
              <div>
                <h3>
                  <TrendingUp size={16} /> 오늘의 강화 매물 & 특가 (매 2라운드 갱신)
                </h3>
              </div>
            </div>
            <div className="featured-market-grid">
              {state.featuredListings.map((listing) => {
                const tpl = CARD_BY_ID[listing.templateId];
                if (!tpl) return null;
                const canAfford = state.bp >= listing.price;
                return (
                  <div key={listing.id} className="mkt-feat-card">
                    <PlayerCard
                      template={tpl}
                      card={{ uid: listing.id, templateId: tpl.id, enh: listing.enh, locked: false, acquiredAt: 0, failBonus: 0, career: { gp: 0, goals: 0, assists: 0, cleanSheets: 0, mom: 0, ratingSum: 0 } }}
                      size="sm"
                      badgeText={listing.tag}
                      onClick={() => inspectCard({ templateId: tpl.id })}
                    />
                    <div className="mkt-feat-meta">
                      <b>
                        {tpl.name} +{listing.enh}
                      </b>
                      <small className="muted">
                        OVR {getEffectiveOvr({ templateId: tpl.id, enh: listing.enh })} · {tpl.season} {tpl.clubId}
                      </small>
                      <button
                        type="button"
                        className={`btn btn-xs btn-block ${canAfford ? 'btn-primary' : 'btn-ghost'}`}
                        disabled={!canAfford}
                        onClick={() => buyMarketCard(tpl.id, listing.enh, listing.price, listing.id)}
                      >
                        {listing.price.toLocaleString()} BP
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card-panel">
            <div className="panel-head wrap-head">
              <h3>전체 선수 DB 이적시장 (+1 즉시 영입 · 총 {filteredCatalog.length}종)</h3>
              <div className="search-wrap">
                <Search size={15} />
                <input
                  type="search"
                  className="text-input sm"
                  placeholder="선수명, 구단, 연도(예: 08-09)..."
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                />
              </div>
            </div>

            <div className="market-filter-stack">
              <div className="filter-row-main">
                <select
                  aria-label="리그 필터"
                  className="select-input sm"
                  value={leagueF}
                  onChange={(e) => {
                    setLeagueF(e.target.value as LeagueId | 'ALL');
                    setClubF('ALL');
                    setSeasonF('ALL');
                  }}
                >
                  <option value="ALL">모든 리그 (7대 리그·국대)</option>
                  {LEAGUE_ORDER.map((lid) => (
                    <option key={lid} value={lid}>
                      {LEAGUES[lid].name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="구단 필터"
                  className="select-input sm"
                  value={clubF}
                  onChange={(e) => {
                    setClubF(e.target.value);
                    setSeasonF('ALL');
                  }}
                >
                  <option value="ALL">모든 구단</option>
                  {clubOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="연대 필터"
                  className="select-input sm"
                  value={eraF}
                  onChange={(e) => {
                    setEraF(e.target.value as 'ALL' | '90s' | '00s' | '10s' | '20s');
                    setSeasonF('ALL');
                  }}
                >
                  <option value="ALL">전 연대 (1990~현재)</option>
                  <option value="90s">1990년대 (90~99)</option>
                  <option value="00s">2000년대 (00~09)</option>
                  <option value="10s">2010년대 (10~19)</option>
                  <option value="20s">2020년대 (20~현재)</option>
                </select>

                <select
                  aria-label="시즌 필터"
                  className="select-input sm"
                  value={seasonF}
                  onChange={(e) => setSeasonF(e.target.value)}
                >
                  <option value="ALL">모든 시즌</option>
                  {seasonOptions.map((s) => (
                    <option key={s} value={s}>
                      {s} 시즌
                    </option>
                  ))}
                </select>

                <select
                  aria-label="클래스 필터"
                  className="select-input sm"
                  value={classF}
                  onChange={(e) => setClassF(e.target.value as CardClass | 'ALL')}
                >
                  <option value="ALL">모든 클래스</option>
                  {Object.values(CARD_CLASS_META).map((cm) => (
                    <option key={cm.id} value={cm.id}>
                      {cm.name}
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
                  <option value="ATK">공격수 (ATK)</option>
                  <option value="MID">미드필더 (MID)</option>
                  <option value="DEF">수비수 (DEF)</option>
                  <option value="GK">골키퍼 (GK)</option>
                </select>
              </div>

              <div className="filter-row-sub">
                <select
                  aria-label="고유스킬 필터"
                  className="select-input sm"
                  value={skillF}
                  onChange={(e) => setSkillF(e.target.value as SkillId | 'ALL')}
                >
                  <option value="ALL">모든 고유스킬</option>
                  {skillOptions.map((sk) => (
                    <option key={sk.id} value={sk.id}>
                      [{sk.zone}] {sk.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="가격 상한 필터"
                  className="select-input sm"
                  value={priceCap}
                  onChange={(e) => setPriceCap(Number(e.target.value))}
                >
                  <option value={0}>가격 제한 없음</option>
                  <option value={15000}>1.5만 BP 이하</option>
                  <option value={50000}>5만 BP 이하</option>
                  <option value={150000}>15만 BP 이하</option>
                  <option value={400000}>40만 BP 이하</option>
                </select>

                <select
                  aria-label="정렬"
                  className="select-input sm"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'ovr' | 'priceAsc' | 'priceDesc' | keyof PlayerStats)
                  }
                >
                  <option value="ovr">OVR 높은 순</option>
                  <option value="pac">스피드(PAC) 순</option>
                  <option value="sho">슈팅(SHO) 순</option>
                  <option value="pas">패스(PAS) 순</option>
                  <option value="dri">드리블(DRI) 순</option>
                  <option value="def">수비(DEF) 순</option>
                  <option value="phy">피지컬(PHY) 순</option>
                  <option value="priceDesc">가격 높은 순</option>
                  <option value="priceAsc">가격 낮은 순</option>
                </select>

                <div className="filter-row-toggles">
                  <button
                    type="button"
                    className={`chip-btn ${onlyUnowned ? 'active' : ''}`}
                    onClick={() => setOnlyUnowned((v) => !v)}
                  >
                    미보유만
                  </button>

                  <button
                    type="button"
                    className={`chip-btn ${onlyWishlist ? 'active' : ''}`}
                    onClick={() => setOnlyWishlist((v) => !v)}
                  >
                    <Heart size={13} /> 위시 ({wishlistSet.size})
                  </button>

                  {(searchQ ||
                    leagueF !== 'ALL' ||
                    clubF !== 'ALL' ||
                    seasonF !== 'ALL' ||
                    eraF !== 'ALL' ||
                    classF !== 'ALL' ||
                    posF !== 'ALL' ||
                    skillF !== 'ALL' ||
                    priceCap > 0 ||
                    onlyWishlist ||
                    onlyUnowned) && (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => {
                        setSearchQ('');
                        setLeagueF('ALL');
                        setClubF('ALL');
                        setSeasonF('ALL');
                        setEraF('ALL');
                        setClassF('ALL');
                        setPosF('ALL');
                        setSkillF('ALL');
                        setPriceCap(0);
                        setOnlyWishlist(false);
                        setOnlyUnowned(false);
                      }}
                    >
                      필터 초기화
                    </button>
                  )}
                </div>
              </div>
            </div>

            {comparePreview && (
              <div className="mkt-compare-bar">
                <div className="mcb-head">
                  <b>
                    ⚖️ 선발 비교 ({comparePreview.matchSlot.slotPos} 자리):{' '}
                    <span className="muted">{comparePreview.matchSlot.template.name} (+{comparePreview.matchSlot.card.enh})</span> →{' '}
                    <span className="gold">{comparePreview.tpl.name} (+1)</span>
                  </b>
                  <div className="row-btns">
                    <span className={comparePreview.ovrDelta > 0 ? 'up' : comparePreview.ovrDelta < 0 ? 'dn' : 'muted'}>
                      OVR {comparePreview.curStarterOvr} → {comparePreview.newOvrAtSlot} (
                      {comparePreview.ovrDelta > 0 ? `+${comparePreview.ovrDelta}` : comparePreview.ovrDelta})
                    </span>
                    <span className={comparePreview.setDeckDelta > 0 ? 'up' : comparePreview.setDeckDelta < 0 ? 'dn' : 'muted'}>
                      세트덱 {comparePreview.setDeckDelta > 0 ? `+${comparePreview.setDeckDelta}` : comparePreview.setDeckDelta}
                    </span>
                    <button type="button" className="btn btn-xs btn-ghost" onClick={() => setCompareTplId(null)}>
                      닫기
                    </button>
                  </div>
                </div>
                <div className="mcb-stats">
                  {comparePreview.labels.map((lb) => (
                    <span key={lb.short} className="mcb-stat-pill">
                      <small>{lb.short}</small> <b>{lb.newV}</b>
                      <em className={lb.diff > 0 ? 'up' : lb.diff < 0 ? 'dn' : 'muted'}>
                        ({lb.diff > 0 ? `+${lb.diff}` : lb.diff})
                      </em>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="catalog-market-grid">
              {filteredCatalog.slice(0, displayLimit).map((tpl) => {
                const price = getCardMarketPrice(tpl, 1, marketTrends, marketTheme);
                const trend = marketTrends[tpl.id] ?? 1;
                const trendPct = Math.round((trend - 1) * 100);
                const isHot = marketTheme?.leagueId === tpl.leagueId;
                const canAfford = state.bp >= price;
                const isWish = wishlistSet.has(tpl.id);
                const top2 = getMainStatLabels(tpl.posGroup)
                  .map((m) => ({ short: m.short, val: tpl.stats[m.key] }))
                  .sort((a, b) => b.val - a.val)
                  .slice(0, 2);
                return (
                  <div key={tpl.id} className="mkt-row-card">
                    <PlayerCard
                      template={tpl}
                      size="sm"
                      badgeText={isHot ? '🔥 급등' : state.codex[tpl.id] ? undefined : '미수집'}
                      onClick={() => inspectCard({ templateId: tpl.id })}
                    />
                    <div className="mkt-row-actions">
                      <div className="mkt-top2">
                        {top2.map((x) => (
                          <span key={x.short} className={getStatTier(x.val).className}>
                            {x.short} {x.val}
                          </span>
                        ))}
                      </div>
                      <span className="mkt-p-val">
                        {price.toLocaleString()} BP
                        {trendPct !== 0 && (
                          <em className={trendPct > 0 ? 'up' : 'dn'}>
                            {trendPct > 0 ? ` ▲${trendPct}%` : ` ▼${Math.abs(trendPct)}%`}
                          </em>
                        )}
                      </span>
                      <div className="mkt-btn-pair">
                        <button
                          type="button"
                          className={`btn btn-xs grow-btn ${canAfford ? 'btn-primary' : 'btn-ghost'}`}
                          disabled={!canAfford}
                          onClick={() => buyMarketCard(tpl.id, 1, price)}
                        >
                          영입
                        </button>
                        <button
                          type="button"
                          className={`btn btn-xs ${compareTplId === tpl.id ? 'btn-secondary' : 'btn-ghost'}`}
                          title="현재 선발 포지션 선수와 비교"
                          onClick={() => setCompareTplId(compareTplId === tpl.id ? null : tpl.id)}
                        >
                          비교
                        </button>
                        <button
                          type="button"
                          className={`btn btn-xs ${isWish ? 'btn-secondary' : 'btn-ghost'}`}
                          title={isWish ? '위시리스트 해제' : '위시리스트 추가'}
                          aria-label={isWish ? '위시리스트 해제' : '위시리스트 추가'}
                          onClick={() => toggleWishlist(tpl.id)}
                        >
                          <Heart size={12} fill={isWish ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {filteredCatalog.length > displayLimit && (
              <div className="row-btns" style={{ justifyContent: 'center', marginTop: 14, gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => setDisplayLimit((n) => n + 48)}
                >
                  더 보기 (+{Math.min(48, filteredCatalog.length - displayLimit)}장 · 남은{' '}
                  {(filteredCatalog.length - displayLimit).toLocaleString()}장)
                </button>
                <span className="muted small">
                  현재 {Math.min(displayLimit, filteredCatalog.length)} / {filteredCatalog.length.toLocaleString()}장 표시 중
                </span>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: SELL CARDS */}
      {subTab === 'sell' && (
        <div className="page-stack">
          {state.pendingSales.length > 0 && (
            <section className="card-panel">
              <h3>판매 대기 중인 매물 ({state.pendingSales.length}건)</h3>
              <div className="pending-sales-list">
                {state.pendingSales.map((ps) => (
                  <div key={ps.id} className="pending-sale-row">
                    <b>
                      {ps.cardName} +{ps.enh}
                    </b>
                    <span className="gold">{ps.askPrice.toLocaleString()} BP</span>
                    <small className="muted">{ps.roundsLeft}라운드 후 정산</small>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="card-panel">
            <div className="panel-head">
              <div>
                <h3>보유 카드 판매 (강화 장사 수익 실현)</h3>
                <small className="muted">
                  즉시 판매 {Math.min(99, 90 + sellBonusPct)}% · 이적시장 등록 {104 + sellBonusPct}% 정산 (급등 테마 + 도감 반영)
                </small>
              </div>
            </div>

            <div className="sell-grid">
              {sellableCards.map((c) => {
                const tpl = CARD_BY_ID[c.templateId];
                if (!tpl) return null;
                const val = getCardMarketPrice(tpl, c.enh, marketTrends, marketTheme);
                const instantPrice = Math.round((val * Math.min(0.99, 0.9 + sellBonusRate)) / 100) * 100;
                const listedPrice = Math.round((val * (1.04 + sellBonusRate)) / 100) * 100;
                const isHot = marketTheme?.leagueId === tpl.leagueId;
                return (
                  <div key={c.uid} className="sell-card-item">
                    <PlayerCard
                      card={c}
                      template={tpl}
                      size="sm"
                      badgeText={isHot ? '🔥 급등' : undefined}
                      onClick={() => inspectCard({ uid: c.uid, templateId: tpl.id })}
                    />
                    <div className="sell-actions">
                      <small className="muted">시세 {val.toLocaleString()} BP</small>
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs btn-block"
                        onClick={() => sellCardInstant(c.uid)}
                      >
                        즉시 판매 {instantPrice.toLocaleString()}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-xs btn-block"
                        onClick={() => listCardForSale(c.uid)}
                      >
                        등록 {listedPrice.toLocaleString()}
                      </button>
                    </div>
                  </div>
                );
              })}
              {sellableCards.length === 0 && (
                <p className="muted small">판매 가능한 대기 카드가 없습니다.</p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: SBC CHALLENGES & AGENT TRADE */}
      {subTab === 'agent' && (
        <div className="page-stack">
          <div className="row-btns">
            <button
              type="button"
              className={`chip-btn ${agentMode === 'sbc' ? 'active' : ''}`}
              onClick={() => setAgentMode('sbc')}
            >
              SBC 스쿼드 챌린지 ({SBC_CHALLENGES.length - (state.completedSbcs?.length || 0)}개 가능)
            </button>
            <button
              type="button"
              className={`chip-btn ${agentMode === 'agent' ? 'active' : ''}`}
              onClick={() => setAgentMode('agent')}
            >
              상시 에이전트 계약 (4종)
            </button>
          </div>

          {agentMode === 'sbc' ? (
            <>
              <section className="card-panel">
                <div className="panel-head wrap-head">
                  <div>
                    <h3>시즌 스쿼드 빌딩 챌린지 (SBC · 시즌당 1회 완료 보상)</h3>
                  </div>
                </div>
                <div className="sbc-grid">
                  {SBC_CHALLENGES.map((sc) => {
                    const isOn = selectedSbc === sc.id;
                    const done = (state.completedSbcs || []).includes(sc.id);
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        className={`agent-recipe-card ${isOn ? 'active' : ''} ${done ? 'is-done' : ''}`}
                        onClick={() => {
                          setSelectedSbc(sc.id);
                          setSbcUids([]);
                        }}
                      >
                        <div className="ar-top">
                          <b>{sc.title}</b>
                          <span className="tag-pill">{done ? '시즌 완료 ✓' : sc.badge}</span>
                        </div>
                        <small className="muted">{sc.requirementText}</small>
                        <span className="up small">{sc.rewardText}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="card-panel">
                <div className="agent-bar">
                  <div>
                    <b>
                      {activeSbc.title} ({sbcSelectedCards.length}/{activeSbc.requiredCount})
                    </b>
                    <div className="sbc-check-row">
                      {sbcValidation.checks.map((chk) => (
                        <span key={chk.label} className={`sbc-chk ${chk.met ? 'met' : ''}`}>
                          {chk.met ? '✔' : '○'} {chk.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="row-btns">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={(state.completedSbcs || []).includes(selectedSbc)}
                      onClick={() => {
                        const picked = autoPickSbcMaterials(selectedSbc, cards, equippedSet);
                        setSbcUids(picked.map((c) => c.uid));
                      }}
                    >
                      <Wand2 size={14} /> 자동 조건 채우기
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={!sbcUids.length}
                      onClick={() => setSbcUids([])}
                    >
                      비우기
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={(state.completedSbcs || []).includes(selectedSbc) || !sbcValidation.valid}
                      onClick={() => {
                        if (runSbcAction(selectedSbc, sbcUids)) {
                          setSbcUids([]);
                        }
                      }}
                    >
                      <Repeat size={14} /> SBC 제출
                    </button>
                  </div>
                </div>

                <div className="card-pick-grid" style={{ marginTop: 12 }}>
                  {sbcPool.slice(0, 36).map((card) => {
                    const tpl = CARD_BY_ID[card.templateId]!;
                    const selected = sbcUids.includes(card.uid);
                    return (
                      <PlayerCard
                        key={card.uid}
                        card={card}
                        template={tpl}
                        size="sm"
                        selected={selected}
                        badgeText={selected ? '투입' : `${tpl.leagueId} · OVR ${getEffectiveOvr(card)}`}
                        onClick={() => toggleSbcUid(card.uid)}
                      />
                    );
                  })}
                  {sbcPool.length === 0 && (
                    <div className="empty-box">
                      제출 가능한 잠금 해제·비출전 카드가 없습니다. 이적시장/팩에서 카드를 확보하세요.
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            <>
              <section className="card-panel">
                <div className="panel-head wrap-head">
                  <div>
                    <h3>에이전트 계약 교환 (중복·잉여 카드로 미보유·보호권·교본 획득)</h3>
                  </div>
                </div>

                <div className="agent-recipes-grid">
                  {AGENT_RECIPES.map((rc) => {
                    const isOn = selectedRecipe === rc.id;
                    return (
                      <button
                        key={rc.id}
                        type="button"
                        className={`agent-recipe-card ${isOn ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedRecipe(rc.id);
                          setAgentUids([]);
                        }}
                      >
                        <div className="ar-top">
                          <b>{rc.title}</b>
                          <span className="tag-pill">{rc.badge}</span>
                        </div>
                        <small className="muted">{rc.requirementText}</small>
                        <span className="up small">{rc.rewardText}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="card-panel">
                <div className="agent-bar">
                  <div className="agent-bar-info">
                    <b>
                      {activeRecipe.title} ({validAgentCards.length}/{activeRecipe.requiredCount})
                    </b>
                    <small className="muted">
                      조건: {activeRecipe.requirementText} → 보상: {activeRecipe.rewardText}
                    </small>
                  </div>
                  <div className="row-btns">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        const picked = autoPickAgentMaterials(selectedRecipe, cards, equippedSet);
                        setAgentUids(picked.map((c) => c.uid));
                      }}
                    >
                      <Wand2 size={14} /> 자동 재료 선택
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={!validAgentCards.length}
                      onClick={() => setAgentUids([])}
                    >
                      비우기
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={validAgentCards.length < activeRecipe.requiredCount}
                      onClick={() => {
                        if (runAgentTradeAction(selectedRecipe, validAgentCards.map((c) => c.uid))) {
                          setAgentUids([]);
                        }
                      }}
                    >
                      <Repeat size={14} /> 계약 교환 실행
                    </button>
                  </div>
                </div>

                <div className="card-pick-grid" style={{ marginTop: 12 }}>
                  {eligibleAgentPool.slice(0, 36).map((card) => {
                    const tpl = CARD_BY_ID[card.templateId]!;
                    const selected = agentUids.includes(card.uid);
                    return (
                      <PlayerCard
                        key={card.uid}
                        card={card}
                        template={tpl}
                        size="sm"
                        selected={selected}
                        badgeText={selected ? '선택됨' : `OVR ${getEffectiveOvr(card)}`}
                        onClick={() => toggleAgentUid(card.uid)}
                      />
                    );
                  })}
                  {eligibleAgentPool.length === 0 && (
                    <div className="empty-box">
                      현재 계약 조건({activeRecipe.requirementText})에 맞는 잠금 해제/비출전 카드가 없습니다.
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* TAB 4: SCOUT PACKS */}
      {subTab === 'packs' && (
        <div className="packs-tab-stack">
          <div className="packs-toolbar">
            <span className="muted small">
              <b>5연차 멀티 개봉</b> · <b>무료 일괄 개봉</b> · 개봉 모달에서 <b>잠금 및 중복 일괄 즉시 판매</b> 지원
            </span>
            <button
              type="button"
              className={`chip-btn ${state.settings.fastAnim ? 'active' : ''}`}
              onClick={() => updateSettings({ fastAnim: !state.settings.fastAnim })}
              title="체크 시 워크아웃·카드 뒤집기 대기 없이 원클릭 즉시 공개됩니다"
            >
              <Zap size={14} /> 즉시 개봉 모드: {state.settings.fastAnim ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="packs-grid">
            {(Object.keys(PACK_DEFS) as PackId[]).map((pid) => {
              const def = PACK_DEFS[pid];
              const isFree = def.currency === 'FREE';
              const canBuy = isFree
                ? state.daily.freePacksLeft > 0
                : def.currency === 'BP'
                ? state.bp >= def.cost
                : state.gems >= def.cost;
              const cost5 = def.cost * 5;
              const canBuy5 = !isFree && (def.currency === 'BP' ? state.bp >= cost5 : state.gems >= cost5);
              const packOpts = {
                leagueId: targetLeague,
                clubYearKey: targetCyKey,
                clubId: targetClubId,
                decadeId: targetDecadeId,
              };

              return (
                <section
                  key={pid}
                  className="card-panel pack-offer-card"
                  style={{ '--pk-accent': def.accent } as React.CSSProperties}
                >
                  <div className="pk-visual">
                    <img src={getPackArtSrc(pid)} alt="" className="pk-pack-img" draggable={false} />
                    <div className="pk-visual-meta">
                      <b>{def.name}</b>
                      <span>{def.count} CARDS</span>
                    </div>
                  </div>

                  <p className="muted small">{def.subtitle}</p>

                  {pid === 'LEAGUE_TARGET' && (
                    <select
                      aria-label="저격 리그 선택"
                      className="select-input sm"
                      value={targetLeague}
                      onChange={(e) => setTargetLeague(e.target.value as LeagueId)}
                    >
                      {LEAGUE_ORDER.map((lid) => (
                        <option key={lid} value={lid}>
                          {LEAGUES[lid].name}
                        </option>
                      ))}
                    </select>
                  )}

                  {pid === 'CLUB_YEAR_TARGET' && (
                    <ClubYearPicker
                      value={targetCyKey}
                      onChange={setTargetCyKey}
                      ariaPrefix="저격 구단 연도"
                      compact
                    />
                  )}

                  {pid === 'CLUB_ALL_TARGET' && (
                    <select
                      aria-label="올타임 구단 선택"
                      className="select-input sm"
                      value={targetClubId}
                      onChange={(e) => setTargetClubId(e.target.value)}
                    >
                      {allClubPackOptions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.seasons.size}시즌 · {c.count}명)
                        </option>
                      ))}
                    </select>
                  )}

                  {pid === 'DECADE_ALL_TARGET' && (
                    <select
                      aria-label="올타임 연대 선택"
                      className="select-input sm"
                      value={targetDecadeId}
                      onChange={(e) => setTargetDecadeId(e.target.value as DecadeId)}
                    >
                      {decadePackOptions.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.count}장)
                        </option>
                      ))}
                    </select>
                  )}

                  {pid === 'AWARD_SPECIAL' && (
                    <div className="pity-bar-box">
                      <small className="gold">ICON 천장 게이지: {state.packPity} / 10</small>
                      <div className="sb-track">
                        <div className="sb-fill" style={{ width: `${(state.packPity / 10) * 100}%` }} />
                      </div>
                    </div>
                  )}

                  <div className="pack-buy-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${canBuy ? 'btn-primary' : 'btn-ghost'}`}
                      disabled={!canBuy}
                      onClick={() => buyPack(pid, packOpts, 1)}
                    >
                      {isFree
                        ? `무료 1회 (${state.daily.freePacksLeft}팩 남음)`
                        : `${def.cost.toLocaleString()} ${def.currency === 'BP' ? 'BP' : '젬'} 개봉`}
                    </button>
                    {isFree ? (
                      state.daily.freePacksLeft > 1 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => buyPack(pid, packOpts, state.daily.freePacksLeft)}
                        >
                          무료 {state.daily.freePacksLeft}팩 일괄 개봉
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className={`btn btn-sm ${canBuy5 ? 'btn-secondary' : 'btn-ghost'}`}
                        disabled={!canBuy5}
                        onClick={() => buyPack(pid, packOpts, 5)}
                      >
                        5연차 ({cost5.toLocaleString()} {def.currency === 'BP' ? 'BP' : '젬'})
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
