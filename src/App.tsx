import React, { Suspense, lazy } from 'react';
import {
  BookOpen,
  Clock,
  Coins,
  FileText,
  Gem,
  Hammer,
  Home,
  Shield,
  ShoppingBag,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CardDetailModal } from './components/CardDetailModal';
import { ClubCrest } from './components/ClubCrest';
import { MatchBroadcastModal } from './components/MatchBroadcastModal';
import { OfflineReportModal, SeasonSettlementModal } from './components/OfflineReportModal';
import { OnboardingModal } from './components/OnboardingModal';
import { PackOpenModal } from './components/PackOpenModal';
import { DIVISIONS } from './data/leaguesMeta';
import { GameProvider, useGame } from './store/gameStore';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const SquadPage = lazy(() => import('./pages/SquadPage').then((m) => ({ default: m.SquadPage })));
const EnhancePage = lazy(() => import('./pages/EnhancePage').then((m) => ({ default: m.EnhancePage })));
const MarketPage = lazy(() => import('./pages/MarketPage').then((m) => ({ default: m.MarketPage })));
const CollectionPage = lazy(() => import('./pages/CollectionPage').then((m) => ({ default: m.CollectionPage })));
const LeaguePage = lazy(() => import('./pages/LeaguePage').then((m) => ({ default: m.LeaguePage })));

type TabKey = 'home' | 'squad' | 'enhance' | 'market' | 'collection' | 'league';

const NAV_ITEMS: { key: TabKey; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { key: 'home', label: '로비', shortLabel: '홈', icon: <Home size={15} /> },
  { key: 'squad', label: '스쿼드', shortLabel: '스쿼드', icon: <Users size={15} /> },
  { key: 'enhance', label: '강화·훈련', shortLabel: '강화·훈련', icon: <Hammer size={15} /> },
  { key: 'market', label: '이적시장', shortLabel: '시장', icon: <ShoppingBag size={15} /> },
  { key: 'collection', label: '도감', shortLabel: '도감', icon: <BookOpen size={15} /> },
  { key: 'league', label: '리그·컵', shortLabel: '리그', icon: <Trophy size={15} /> },
];

const AppShell: React.FC = () => {
  const {
    state,
    codexReport,
    activeTab,
    setActiveTab,
    toasts,
    secondsToNextAutoTick,
    updateSettings,
  } = useGame();

  if (!state) {
    return (
      <>
        <OnboardingModal />
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item tone-${t.tone}`}>
              {t.message}
            </div>
          ))}
        </div>
      </>
    );
  }

  const divMeta = DIVISIONS[state.season.divisionIdx] || DIVISIONS[0];
  const hasHomeBadge = !state.daily.checkedIn || state.daily.freePacksLeft > 0;
  const hasMarketBadge = state.pendingSales.length > 0;
  const hasCollectionBadge = (codexReport?.claimableCount || 0) > 0;

  const renderBadge = (key: TabKey) => {
    if (key === 'home' && hasHomeBadge) return <span className="nav-dot" />;
    if (key === 'market' && hasMarketBadge) return <span className="nav-dot" />;
    if (key === 'collection' && hasCollectionBadge) return <span className="nav-dot" />;
    return null;
  };

  return (
    <div className={`app-shell ${activeTab === 'home' ? 'is-lobby' : 'is-subpage'}`}>
      {/* Minimal Broadcast HUD Topbar */}
      <header className="game-topbar">
        <div className="topbar-row-primary">
          <button
            type="button"
            className="tb-brand-club"
            onClick={() => setActiveTab('home')}
            title="게임 로비로 이동"
          >
            <span className="tb-wordmark">FC</span>
            <ClubCrest clubId={state.favClubId} size="sm" />
            <div className="tb-club-txt">
              <b>{state.clubName}</b>
              <small>
                S{state.season.seasonNo} · {divMeta.name} ·{' '}
                {state.season.completed ? '정산 대기' : `R${Math.min(18, state.season.round + 1)}/18`}
              </small>
            </div>
          </button>

          <div className="topbar-right-hud">
            <div className="topbar-currencies">
              <div className="curr-pill bp" title="보유 BP">
                <Coins size={13} />
                <span>{state.bp.toLocaleString()}</span>
                <small>BP</small>
              </div>

              <div className="curr-pill gem" title="보유 젬">
                <Gem size={13} />
                <span>{state.gems.toLocaleString()}</span>
              </div>

              <div className="curr-pill prot" title="강화 보호권">
                <Shield size={13} />
                <span>{state.protTickets}</span>
              </div>

              <div className="curr-pill manual" title="전술 훈련 교본">
                <FileText size={13} />
                <span>{state.trainManuals ?? 0}</span>
              </div>
            </div>

            <div className="tb-quick-ctls">
              <button
                type="button"
                className={`hud-timer-pill ${state.settings.autoTimerEnabled ? 'on' : ''}`}
                onClick={() => updateSettings({ autoTimerEnabled: !state.settings.autoTimerEnabled })}
                title="하이브리드 자동 일정 전환"
              >
                <Clock size={12} />
                <span>
                  {state.settings.autoTimerEnabled ? `AUTO ${secondsToNextAutoTick}s` : '수동'}
                </span>
              </button>

              <button
                type="button"
                className={`hud-sound-btn ${state.settings.soundEnabled !== false ? 'on' : ''}`}
                onClick={() => updateSettings({ soundEnabled: state.settings.soundEnabled === false })}
                title={state.settings.soundEnabled !== false ? '효과음 켜짐' : '효과음 꺼짐'}
                aria-label="효과음 토글"
              >
                {state.settings.soundEnabled !== false ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="app-main">
        <main className="main-content">
          <Suspense fallback={<div className="page-loading">화면을 불러오는 중...</div>}>
            {activeTab === 'home' && <DashboardPage />}
            {activeTab === 'squad' && <SquadPage />}
            {activeTab === 'enhance' && <EnhancePage />}
            {activeTab === 'market' && <MarketPage />}
            {activeTab === 'collection' && <CollectionPage />}
            {activeTab === 'league' && <LeaguePage />}
          </Suspense>
        </main>
      </div>

      {/* Unified Floating Bottom Game Dock (Desktop & Mobile) */}
      <nav className="game-dock" aria-label="주 메뉴">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`dock-btn ${activeTab === item.key ? 'active' : ''}`}
            onClick={() => setActiveTab(item.key)}
          >
            <span className="dock-ico">
              {item.icon}
              {renderBadge(item.key)}
            </span>
            <span className="dock-lbl-full">{item.label}</span>
            <span className="dock-lbl-short">{item.shortLabel}</span>
          </button>
        ))}
      </nav>

      {/* Modals & Toasts */}
      <MatchBroadcastModal />
      <PackOpenModal />
      <OfflineReportModal />
      <SeasonSettlementModal />
      <CardDetailModal />

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item tone-${t.tone}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <GameProvider>
      <AppShell />
    </GameProvider>
  );
};

export default App;
