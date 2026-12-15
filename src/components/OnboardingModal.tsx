import React, { useMemo, useState } from 'react';
import { Search, Sparkles, Trophy, Upload } from 'lucide-react';
import {
  CARD_BY_ID,
  CLUB_YEARS,
  CLUB_YEAR_BY_KEY,
  getSeasonEra,
  parseSeasonStartYear,
} from '../data/catalog';
import { CLUBS, LEAGUES, LEAGUE_ORDER } from '../data/leaguesMeta';
import { useGame } from '../store/gameStore';
import { LeagueId } from '../types/game';
import { ClubCrest } from './ClubCrest';
import { PlayerCard } from './PlayerCard';

const QUICK_START_PICKS: { key: string; label: string; tag: string }[] = [
  { key: 'MUN:07-08', label: '맨유 07-08', tag: '더블·호날두' },
  { key: 'FCB:08-09', label: '바르샤 08-09', tag: '트레블·메시' },
  { key: 'PAR:98-99', label: '파르마 98-99', tag: '황금기 컬트' },
  { key: 'BLB:94-95', label: '블랙번 94-95', tag: '우승 동화' },
  { key: 'LEI:15-16', label: '레스터 15-16', tag: '언더독 보정' },
  { key: 'KOR:2002', label: '대한민국 2002', tag: '4강 신화' },
];

type EraFilter = 'ALL' | '90s' | '00s' | '10s' | '20s';

export const OnboardingModal: React.FC = () => {
  const { startNewClub, importSaveJson } = useGame();
  const [clubName, setClubName] = useState(CLUBS['MUN']?.name || '맨체스터 유나이티드');
  const [customNameTouched, setCustomNameTouched] = useState(false);
  const [leagueFilter, setLeagueFilter] = useState<LeagueId>('EPL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [eraFilter, setEraFilter] = useState<EraFilter>('ALL');
  const [searchQ, setSearchQ] = useState<string>('');
  const [selectedKey, setSelectedKey] = useState<string>('MUN:07-08');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');

  const syncDefaultClubName = (cyKey: string) => {
    if (customNameTouched) return;
    const cy = CLUB_YEAR_BY_KEY[cyKey] || CLUB_YEARS.find((item) => item.key === cyKey);
    if (cy) {
      setClubName(CLUBS[cy.clubId]?.name || cy.title);
    }
  };

  const leagueClubYears = useMemo(
    () => CLUB_YEARS.filter((cy) => cy.leagueId === leagueFilter),
    [leagueFilter]
  );

  const clubsInLeague = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cy of leagueClubYears) {
      counts.set(cy.clubId, (counts.get(cy.clubId) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([clubId, count]) => ({
        clubId,
        name: CLUBS[clubId]?.name || clubId,
        count,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }, [leagueClubYears]);

  const filteredClubYears = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return leagueClubYears
      .filter((cy) => {
        if (clubFilter !== 'ALL' && cy.clubId !== clubFilter) return false;
        if (eraFilter !== 'ALL' && getSeasonEra(cy.season, cy.year) !== eraFilter) return false;
        if (q) {
          const club = CLUBS[cy.clubId];
          const hay = `${cy.title} ${cy.subtitle} ${cy.season} ${club?.name || ''} ${club?.shortName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          parseSeasonStartYear(b.season, b.year) - parseSeasonStartYear(a.season, a.year) ||
          b.avgBaseOvr - a.avgBaseOvr
      );
  }, [leagueClubYears, clubFilter, eraFilter, searchQ]);

  const selectedCy = useMemo(
    () => CLUB_YEAR_BY_KEY[selectedKey] || filteredClubYears[0] || leagueClubYears[0] || CLUB_YEARS[0],
    [selectedKey, filteredClubYears, leagueClubYears]
  );

  const previewCards = useMemo(() => {
    return selectedCy.cardIds
      .map((id) => CARD_BY_ID[id])
      .filter(Boolean)
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 4);
  }, [selectedCy]);

  const selectClubYear = (cyKey: string, syncFilters = false) => {
    setSelectedKey(cyKey);
    syncDefaultClubName(cyKey);
    if (syncFilters) {
      const target = CLUB_YEAR_BY_KEY[cyKey];
      if (target) {
        setLeagueFilter(target.leagueId);
        setClubFilter(target.clubId);
        setEraFilter('ALL');
        setSearchQ('');
      }
    }
  };

  const handleSelectLeague = (lid: LeagueId) => {
    setLeagueFilter(lid);
    setClubFilter('ALL');
    setEraFilter('ALL');
    setSearchQ('');
    const candidates = CLUB_YEARS.filter((cy) => cy.leagueId === lid).sort(
      (a, b) =>
        parseSeasonStartYear(b.season, b.year) - parseSeasonStartYear(a.season, a.year) ||
        b.avgBaseOvr - a.avgBaseOvr
    );
    const first = candidates[0];
    if (first) {
      setSelectedKey(first.key);
      syncDefaultClubName(first.key);
    }
  };

  return (
    <div className="onboard-shell">
      <div className="onboard-card">
        <header className="ob-header">
          <div className="ob-brand">
            <Trophy size={24} className="gold" />
            <div>
              <h1>FC DYNASTY MANAGER</h1>
            </div>
          </div>
          <p className="ob-desc">
            유럽 5대 리그·월드 명문·국가대표 연도별 세트덱, 고유 스킬 상성 매치, 그리고 은카·금카 강화와 이적시장을 결합한
            정통 축구 카드 매니저
          </p>
        </header>

        <div className="ob-section">
          <label className="ob-label" htmlFor="ob-club-name">
            1. 구단명 입력
          </label>
          <input
            id="ob-club-name"
            type="text"
            className="text-input"
            maxLength={16}
            value={clubName}
            onChange={(e) => {
              setClubName(e.target.value);
              setCustomNameTouched(true);
            }}
            placeholder="예: 맨체스터 유나이티드"
          />
        </div>

        <div className="ob-section">
          <span className="ob-label">2. 시작 구단-연도 스타터 스쿼드 선택 (즉시 8인 세트덱 발동!)</span>

          <div className="ob-quick-picks" aria-label="추천 스타터 빠른 선택">
            <span className="ob-quick-label">추천 스타터</span>
            {QUICK_START_PICKS.filter((p) => Boolean(CLUB_YEAR_BY_KEY[p.key])).map((pick) => {
              const active = selectedCy.key === pick.key;
              return (
                <button
                  key={pick.key}
                  type="button"
                  className={`ob-quick-chip ${active ? 'active' : ''}`}
                  onClick={() => selectClubYear(pick.key, true)}
                >
                  <b>{pick.label}</b>
                  <small>{pick.tag}</small>
                </button>
              );
            })}
          </div>

          <div className="ob-league-tabs">
            {LEAGUE_ORDER.map((lid) => (
              <button
                key={lid}
                type="button"
                className={`chip-btn ${leagueFilter === lid ? 'active' : ''}`}
                onClick={() => handleSelectLeague(lid)}
              >
                {LEAGUES[lid].shortName}
              </button>
            ))}
          </div>

          <div className="ob-filter-bar">
            <select
              aria-label="구단 선택"
              className="select-input sm ob-club-select"
              value={clubFilter}
              onChange={(e) => setClubFilter(e.target.value)}
            >
              <option value="ALL">전체 구단 ({clubsInLeague.length}개)</option>
              {clubsInLeague.map((c) => (
                <option key={c.clubId} value={c.clubId}>
                  {c.name} ({c.count}시즌)
                </option>
              ))}
            </select>

            <div className="ob-search-wrap">
              <Search size={14} />
              <input
                type="search"
                aria-label="구단 및 시즌 검색"
                className="text-input sm"
                placeholder="구단·연도 검색 (예: 98-99, 파르마)..."
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
              />
            </div>

            <div className="ob-era-chips" aria-label="연대 필터">
              {(['ALL', '90s', '00s', '10s', '20s'] as EraFilter[]).map((era) => (
                <button
                  key={era}
                  type="button"
                  className={`chip-btn sm ${eraFilter === era ? 'active' : ''}`}
                  onClick={() => setEraFilter(era)}
                >
                  {era === 'ALL' ? '전체' : era}
                </button>
              ))}
            </div>

            <span className="ob-cy-count">{filteredClubYears.length}개 스쿼드</span>
          </div>

          <div className="ob-cy-grid">
            {filteredClubYears.length === 0 ? (
              <div className="ob-empty-state">
                <span>조건에 맞는 스쿼드가 없습니다.</span>
                <button
                  type="button"
                  className="btn btn-xs btn-secondary"
                  onClick={() => {
                    setClubFilter('ALL');
                    setEraFilter('ALL');
                    setSearchQ('');
                  }}
                >
                  필터 초기화
                </button>
              </div>
            ) : (
              filteredClubYears.map((cy) => {
                const club = CLUBS[cy.clubId];
                const active = selectedCy.key === cy.key;
                return (
                  <button
                    key={cy.key}
                    type="button"
                    className={`ob-cy-item ${active ? 'active' : ''}`}
                    style={{ borderLeftColor: club?.primary }}
                    onClick={() => selectClubYear(cy.key)}
                  >
                    <ClubCrest clubId={cy.clubId} size="sm" />
                    <div className="ob-cy-txt">
                      <b>{cy.title}</b>
                      <small>{cy.subtitle}</small>
                      {cy.underdogBonus > 0 && (
                        <em className="ob-comp">밸런스 보정 +{cy.underdogBonus} ALL</em>
                      )}
                    </div>
                    <span className="ob-cy-ovr">{club?.shortName}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="ob-preview-box">
          <div className="ob-prev-head">
            <span>
              <Sparkles size={14} /> <b>{selectedCy.title}</b> 핵심 카드 미리보기 (총 17장 + 180,000 BP 지급)
            </span>
          </div>
          <div className="ob-prev-cards">
            {previewCards.map((tpl) => (
              <PlayerCard key={tpl.id} template={tpl} size="sm" />
            ))}
          </div>
        </div>

        <div className="ob-footer">
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => startNewClub(clubName, selectedCy.key)}
          >
            구단 창단하고 시즌 시작하기
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setImportOpen((o) => !o)}
          >
            <Upload size={14} /> 기존 세이브 JSON 불러오기
          </button>
        </div>

        {importOpen && (
          <div className="ob-import">
            <textarea
              rows={3}
              className="text-area"
              placeholder="내보내기한 JSON 텍스트를 붙여넣으세요..."
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => importSaveJson(importText)}
            >
              불러오기 적용
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
