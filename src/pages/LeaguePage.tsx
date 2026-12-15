import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Calendar,
  CheckCircle2,
  Crown,
  Download,
  Lock,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  Star,
  Swords,
  Trophy,
  Upload,
} from 'lucide-react';
import { CARD_BY_ID, CLUB_YEARS } from '../data/catalog';
import { CARD_CLASS_META, DIVISIONS } from '../data/leaguesMeta';
import {
  DeckSimSeriesSummary,
  buildSeasonScheduleView,
  diagnoseSquadWeaknesses,
} from '../engine/analytics';
import {
  MAX_HOF_SLOTS,
  buildClubCareerRecords,
  checkHallOfFameEligibility,
  getHallOfFameBonuses,
} from '../engine/hallOfFame';
import { sortStandings, evaluateAiRosterDeck, findPlayerNextMatch } from '../engine/league';
import { evaluateSetDecks, resolveStarters } from '../engine/setDecks';
import { SPECIAL_CUPS, checkSpecialCupEligibility } from '../engine/specialCups';
import { evaluateSponsorProgress } from '../engine/sponsors';
import { useGame } from '../store/gameStore';
import { ClubCrest } from '../components/ClubCrest';
import { ClubYearPicker } from '../components/ClubYearPicker';

export const LeaguePage: React.FC = () => {
  const {
    state,
    codexReport,
    playFriendlyVsClubYear,
    startSpecialCupAction,
    playSpecialCupMatchAction,
    abandonSpecialCupAction,
    inductHallOfFame,
    selectSponsorAction,
    runDeckTestSeriesAction,
    setTactic,
    jumpToMarket,
    inspectCard,
    updateSettings,
    exportSaveJson,
    importSaveJson,
    resetAllData,
    notify,
  } = useGame();

  const [subTab, setSubTab] = useState<'league' | 'analytics' | 'records' | 'special' | 'settings'>('league');
  const [friendlyCyKey, setFriendlyCyKey] = useState(CLUB_YEARS[0]?.key || 'MUN:07-08');
  const [simCyKey, setSimCyKey] = useState(CLUB_YEARS[0]?.key || 'MUN:07-08');
  const [simAiEnh, setSimAiEnh] = useState<number>(3);
  const [simSummary, setSimSummary] = useState<DeckSimSeriesSummary | null>(null);
  const [importText, setImportText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [selectedHistoryIdx, setSelectedHistoryIdx] = useState(0);

  const rawStandings = state?.season.standings;
  const rawLeaders = state?.season.playerLeaders;

  const standings = useMemo(() => (rawStandings ? sortStandings(rawStandings) : []), [rawStandings]);

  const resolved = useMemo(
    () => (state ? resolveStarters(state.starters, state.cards, state.formation) : []),
    [state]
  );

  const topGoals = useMemo(
    () => (rawLeaders ? Object.values(rawLeaders).sort((a, b) => b.goals - a.goals).slice(0, 8) : []),
    [rawLeaders]
  );
  const topAssists = useMemo(
    () => (rawLeaders ? Object.values(rawLeaders).sort((a, b) => b.assists - a.assists).slice(0, 8) : []),
    [rawLeaders]
  );
  const topRating = useMemo(
    () =>
      rawLeaders
        ? Object.values(rawLeaders)
            .filter((p) => p.gp >= 3)
            .sort((a, b) => b.ratingSum / b.gp - a.ratingSum / a.gp)
            .slice(0, 8)
        : [],
    [rawLeaders]
  );

  const clubRecords = useMemo(() => (state ? buildClubCareerRecords(state.cards) : null), [state?.cards]);
  const hofEntries = state?.hallOfFame || [];
  const hofBonuses = useMemo(() => getHallOfFameBonuses(hofEntries), [hofEntries]);

  const hofCandidates = useMemo(() => {
    if (!state) return [];
    return state.cards
      .map((card) => {
        const template = CARD_BY_ID[card.templateId];
        if (!template) return null;
        const chk = checkHallOfFameEligibility(card, state.hallOfFame || []);
        if (!chk.eligible) return null;
        const score = card.career.goals * 2 + card.career.assists * 2 + card.career.mom * 3 + card.career.gp + card.enh * 2;
        return { card, template, chk, score };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [state?.cards, state?.hallOfFame]);

  const deck = useMemo(() => evaluateSetDecks(resolved), [resolved]);
  const scheduleView = useMemo(
    () => (state ? buildSeasonScheduleView(state.season) : []),
    [state?.season]
  );
  const nextInfo = useMemo(
    () => (state ? findPlayerNextMatch(state.season) : null),
    [state?.season]
  );
  const analyticsReport = useMemo(
    () =>
      state
        ? diagnoseSquadWeaknesses(
            resolved,
            deck,
            nextInfo?.opponent.tactic,
            state.h2hRecords,
            state.tacticRecords,
            (codexReport?.buffs.globalOvrBonus || 0) + hofBonuses.globalOvrBonus
          )
        : null,
    [state, resolved, deck, nextInfo, codexReport, hofBonuses.globalOvrBonus]
  );
  const activeSponsorProgress = useMemo(() => {
    if (!state || !state.activeSponsor || state.activeSponsor.seasonNo !== state.season.seasonNo) return null;
    return evaluateSponsorProgress(state.activeSponsor, state);
  }, [state]);

  if (!state) return null;

  const div = DIVISIONS[state.season.divisionIdx] || DIVISIONS[0];

  const cupByRound = (rIdx: 0 | 1 | 2) => state.season.cup.matches.filter((m) => m.roundIdx === rIdx);

  const handleDownloadSave = () => {
    const json = exportSaveJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fc_dynasty_${state.clubName}_S${state.season.seasonNo}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('세이브 파일을 다운로드했습니다.', 'success');
  };

  const hasActiveSpecial = Boolean(state.specialCup && !state.specialCup.completed);

  return (
    <div className="page-stack">
      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${subTab === 'league' ? 'active' : ''}`}
          onClick={() => setSubTab('league')}
        >
          <Trophy size={16} /> 리그 순위 · 컵 · 스폰서
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setSubTab('analytics')}
        >
          <Activity size={16} /> 일정 · 전력분석 · 시뮬
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'records' ? 'active' : ''}`}
          onClick={() => setSubTab('records')}
        >
          <Crown size={16} /> 명예의 전당 · 기록실
          {hofCandidates.length > 0 && <em className="dot-badge">{hofCandidates.length}</em>}
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'special' ? 'active' : ''}`}
          onClick={() => setSubTab('special')}
        >
          <Award size={16} /> 스페셜 테마 컵 ({SPECIAL_CUPS.length})
          {hasActiveSpecial && <em className="dot-badge">진행</em>}
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'settings' ? 'active' : ''}`}
          onClick={() => setSubTab('settings')}
        >
          <Settings size={16} /> 커리어 · 환경설정
        </button>
      </div>

      {subTab === 'league' && (
        <div className="page-stack">
          {/* Season Sponsor Contract Bar */}
          <section className="card-panel sponsor-panel">
            <div className="panel-head wrap-head">
              <div>
                <span className="panel-sub">SEASON {state.season.seasonNo} SPONSOR CONTRACT</span>
                <h3>🤝 구단 메인 스폰서십 계약</h3>
              </div>
              {activeSponsorProgress && state.activeSponsor ? (
                <span className={`tag-pill ${activeSponsorProgress.achieved ? 'up' : 'gold'}`}>
                  {state.activeSponsor.sponsorName} · {activeSponsorProgress.progressText}
                </span>
              ) : (
                <small className="muted">목표 1개를 선택해 계약하면 시즌 결산 시 추가 보상을 획득합니다</small>
              )}
            </div>

            {state.activeSponsor && state.activeSponsor.seasonNo === state.season.seasonNo && activeSponsorProgress ? (
              <div className={`sponsor-active-bar ${activeSponsorProgress.achieved ? 'achieved' : ''}`}>
                <div className="sab-left">
                  <b>
                    {state.activeSponsor.sponsorName} — {state.activeSponsor.goalLabel}
                  </b>
                  <small className="muted">{state.activeSponsor.tagline}</small>
                </div>
                <div className="sab-right">
                  <span className={activeSponsorProgress.achieved ? 'up' : 'gold'}>
                    {activeSponsorProgress.progressText}
                  </span>
                  <small className="muted">
                    성공 보상: +{state.activeSponsor.rewardBp.toLocaleString()} BP · +{state.activeSponsor.rewardGems} 젬
                    {state.activeSponsor.rewardProt > 0 ? ` · 보호권 +${state.activeSponsor.rewardProt}` : ''}
                    {state.activeSponsor.rewardManuals > 0 ? ` · 교본 +${state.activeSponsor.rewardManuals}` : ''}
                  </small>
                </div>
              </div>
            ) : (
              <div className="sponsor-grid">
                {(state.sponsorOffers || []).map((offer) => (
                  <div key={offer.offerId} className={`sponsor-card tier-${offer.tier.toLowerCase()}`}>
                    <div className="sc-top">
                      <b>{offer.sponsorName}</b>
                      <span className="tag-pill">
                        {offer.tier === 'SAFE' ? '안정형' : offer.tier === 'CHALLENGE' ? '도전형' : '하이리스크'}
                      </span>
                    </div>
                    <p className="small">{offer.goalLabel}</p>
                    <small className="muted">{offer.tagline}</small>
                    <div className="sc-rew-line">
                      <span>+{offer.rewardBp.toLocaleString()} BP</span>
                      <span>+{offer.rewardGems} 젬</span>
                      {offer.rewardProt > 0 && <span>보호권+{offer.rewardProt}</span>}
                      {offer.rewardManuals > 0 && <span>교본+{offer.rewardManuals}</span>}
                    </div>
                    <button
                      type="button"
                      className="btn btn-xs btn-primary btn-block"
                      onClick={() => selectSponsorAction(offer.offerId)}
                    >
                      스폰서 계약 체결
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="page-grid league-grid">
          {/* Left Main Column */}
          <div className="col-main">
            {/* Full Standings */}
            <section className="card-panel">
              <div className="panel-head">
                <div>
                  <span className="panel-sub">시즌 {state.season.seasonNo} 순위표</span>
                  <h2>
                    {div.name} ({state.season.round}/18R)
                  </h2>
                </div>
                <span className="muted small">
                  {[
                    state.season.divisionIdx < DIVISIONS.length - 1 ? '1~2위 승격 · 3~4위 승격 PO' : '최상위 디비전',
                    state.season.divisionIdx > 0 ? '9~10위 강등' : '강등 없음',
                  ].join(' · ')}
                </span>
              </div>
              <div className="table-scroll">
                <table className="full-table">
                  <thead>
                    <tr>
                      <th>순위</th>
                      <th className="left">구단</th>
                      <th>경기</th>
                      <th>승</th>
                      <th>무</th>
                      <th>패</th>
                      <th>득</th>
                      <th>실</th>
                      <th>득실</th>
                      <th>승점</th>
                      <th>최근폼</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.map((st, idx) => {
                      const team = state.season.teams[st.teamId];
                      const isMe = st.teamId === 'PLAYER';
                      const zoneCls =
                        idx < 2 && state.season.divisionIdx < DIVISIONS.length - 1
                          ? 'zone-up'
                          : idx >= 8 && state.season.divisionIdx > 0
                          ? 'zone-dn'
                          : '';
                      return (
                        <tr key={st.teamId} className={`${isMe ? 'me-row' : ''} ${zoneCls}`}>
                          <td>{idx + 1}</td>
                          <td className="left name-cell">
                            <ClubCrest clubId={team?.clubId || 'MUN'} size="xs" />
                            <span>{team?.name}</span>
                          </td>
                          <td>{st.played}</td>
                          <td>{st.won}</td>
                          <td>{st.drawn}</td>
                          <td>{st.lost}</td>
                          <td>{st.gf}</td>
                          <td>{st.ga}</td>
                          <td>{st.gf - st.ga >= 0 ? `+${st.gf - st.ga}` : st.gf - st.ga}</td>
                          <td>
                            <b>{st.points}</b>
                          </td>
                          <td>
                            <div className="form-dots">
                              {st.form.map((f, fi) => (
                                <i key={fi} className={`f-dot ${f}`}>
                                  {f === 'W' ? '승' : f === 'D' ? '무' : '패'}
                                </i>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Season Knockout Cup */}
            <section className="card-panel">
              <div className="panel-head">
                <h3>
                  <Trophy size={16} /> 시즌 컵 토너먼트 (6R 8강 · 12R 4강 · 18R 결승)
                </h3>
              </div>
              <div className="cup-bracket">
                {([0, 1, 2] as const).map((rIdx) => {
                  const title = rIdx === 0 ? '8강전 (6R)' : rIdx === 1 ? '4강전 (12R)' : '결승전 (18R)';
                  const list = cupByRound(rIdx);
                  return (
                    <div key={rIdx} className="cup-col">
                      <h4>{title}</h4>
                      {list.length > 0 ? (
                        list.map((cm) => {
                          const h = state.season.teams[cm.homeTeamId];
                          const a = state.season.teams[cm.awayTeamId];
                          return (
                            <div key={cm.id} className="cup-match-box">
                              <div className={`cm-team ${cm.winnerId === cm.homeTeamId ? 'win' : ''} ${cm.homeTeamId === 'PLAYER' ? 'me' : ''}`}>
                                <span>{h?.name || cm.homeTeamId}</span>
                                <b>{cm.homeScore ?? '-'}</b>
                              </div>
                              <div className={`cm-team ${cm.winnerId === cm.awayTeamId ? 'win' : ''} ${cm.awayTeamId === 'PLAYER' ? 'me' : ''}`}>
                                <span>{a?.name || cm.awayTeamId}</span>
                                <b>{cm.awayScore ?? '-'}</b>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="cup-tbd">이전 라운드 종료 후 배정</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Title Race & Friendly Challenge */}
          <div className="col-side">
            {/* Personal Title Race */}
            <section className="card-panel">
              <div className="panel-head">
                <h3>
                  <Award size={16} /> 시즌 개인 타이틀 경쟁
                </h3>
              </div>
              <div className="leaders-grid">
                <div className="leader-box">
                  <h4>득점 순위</h4>
                  {topGoals.map((p, i) => (
                    <div key={p.playerId + p.teamId} className={`ld-row ${p.isPlayer ? 'me' : ''}`}>
                      <span>{i + 1}. {p.name}</span>
                      <small className="muted">{p.teamName}</small>
                      <b>{p.goals}골</b>
                    </div>
                  ))}
                  {topGoals.length === 0 && <small className="muted">아직 기록이 없습니다.</small>}
                </div>

                <div className="leader-box">
                  <h4>도움 순위</h4>
                  {topAssists.map((p, i) => (
                    <div key={p.playerId + p.teamId} className={`ld-row ${p.isPlayer ? 'me' : ''}`}>
                      <span>{i + 1}. {p.name}</span>
                      <small className="muted">{p.teamName}</small>
                      <b>{p.assists}도움</b>
                    </div>
                  ))}
                  {topAssists.length === 0 && <small className="muted">아직 기록이 없습니다.</small>}
                </div>

                <div className="leader-box">
                  <h4>평균 평점 (3경기↑)</h4>
                  {topRating.map((p, i) => (
                    <div key={p.playerId + p.teamId} className={`ld-row ${p.isPlayer ? 'me' : ''}`}>
                      <span>{i + 1}. {p.name}</span>
                      <small className="muted">{p.teamName}</small>
                      <b>{(p.ratingSum / p.gp).toFixed(2)}</b>
                    </div>
                  ))}
                  {topRating.length === 0 && <small className="muted">3경기 이후 집계됩니다.</small>}
                </div>
              </div>
            </section>

            {/* Friendly Match */}
            <section className="card-panel">
              <div className="panel-head">
                <h3>
                  <Swords size={16} /> 전설 구단-연도 친선전
                </h3>
              </div>
              <p className="muted small" style={{ marginBottom: 10 }}>
                원하는 역대 구단-연도 팀과 상성·스킬 테스트 친선경기를 치르고 BP를 획득하세요.
              </p>
              <ClubYearPicker
                value={friendlyCyKey}
                onChange={setFriendlyCyKey}
                ariaPrefix="친선전 상대"
              />
              <div className="row-btns" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm grow-btn"
                  onClick={() => playFriendlyVsClubYear(friendlyCyKey, true)}
                >
                  친선전 중계
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => playFriendlyVsClubYear(friendlyCyKey, false)}
                >
                  빠른 결과
                </button>
              </div>
            </section>
          </div>
        </div>
        </div>
      )}

      {/* TAB: 18R SCHEDULE, DIAGNOSTICS & 10-GAME DECK SIMULATOR */}
      {subTab === 'analytics' && analyticsReport && (
        <div className="page-stack">
          {/* Weakest Position & Tactic Advice + 10-Game Simulator */}
          <div className="page-grid league-grid">
            <div className="col-main">
              <section className="card-panel">
                <div className="panel-head wrap-head">
                  <div>
                    <h2>
                      <Activity size={17} className="gold" /> 스쿼드 약점 포지션 &amp; 전술 진단
                    </h2>
                    <span className="panel-sub">현재 선발 평균 적용 OVR {analyticsReport.teamAvgOvr.toFixed(1)} 기준</span>
                  </div>
                  {analyticsReport.recommendedNextTactic && nextInfo && (
                    <button
                      type="button"
                      className="btn btn-xs btn-primary"
                      onClick={() => {
                        setTactic(analyticsReport.recommendedNextTactic!.tacticId);
                        notify(
                          `전술을 [${analyticsReport.recommendedNextTactic!.name}](으)로 변경했습니다!`,
                          'success'
                        );
                      }}
                    >
                      추천 전술 [{analyticsReport.recommendedNextTactic.name}] 바로 적용
                    </button>
                  )}
                </div>

                {analyticsReport.weakestSlot && (
                  <div className="weakest-callout">
                    <div>
                      <b>
                        🔍 최우선 보강 자리: {analyticsReport.weakestSlot.slotPos} ({analyticsReport.weakestSlot.playerName} · OVR{' '}
                        {analyticsReport.weakestSlot.effectiveOvr})
                      </b>
                      <small className="muted"> · {analyticsReport.weakestSlot.advice}</small>
                    </div>
                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      onClick={() => jumpToMarket({})}
                    >
                      이적시장 보강 →
                    </button>
                  </div>
                )}

                <div className="diag-grid">
                  {analyticsReport.slots.map((sl) => (
                    <div key={sl.slotId} className={`diag-item sev-${sl.severity.toLowerCase()}`}>
                      <span className="diag-pos">{sl.slotPos}</span>
                      <div className="diag-meta">
                        <b>{sl.playerName}</b>
                        <small>{sl.advice}</small>
                      </div>
                      <div className="diag-ovr">
                        <b>{sl.effectiveOvr}</b>
                        {sl.avgRating !== null && <small>평점 {sl.avgRating.toFixed(2)}</small>}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 18R Full Schedule & Derby/Cup Calendar */}
              <section className="card-panel">
                <div className="panel-head wrap-head">
                  <h2>
                    <Calendar size={17} className="gold" /> 시즌 {state.season.seasonNo} · 18R 일정표 · 더비 캘린더
                  </h2>
                  <small className="muted">더비(🔥) · 컵 라운드(🏆) · 다음 경기 강조</small>
                </div>
                <div className="schedule-grid">
                  {scheduleView.map((item) => {
                    const isNext = item.round === state.season.round + 1 && !state.season.completed;
                    return (
                      <div
                        key={item.round}
                        className={`sched-cell ${item.played ? 'played' : ''} ${isNext ? 'is-next' : ''} ${
                          item.outcome ? `res-${item.outcome.toLowerCase()}` : ''
                        }`}
                      >
                        <div className="sc-head-line">
                          <b>R{item.round}</b>
                          <span className="muted">{item.isHome ? '홈' : '원정'}</span>
                          {item.cupCheckpointLabel && <em className="sc-cup-tag">🏆 {item.cupCheckpointLabel}</em>}
                        </div>
                        <div className="sc-opp-line">
                          <ClubCrest clubId={item.opponent.clubId} size="xs" />
                          <span>{item.opponent.name}</span>
                        </div>
                        <div className="sc-foot-line">
                          {item.rivalry && <span className="sc-derby-tag">🔥 {item.rivalry.name}</span>}
                          {item.played ? (
                            <b className={item.outcome === 'W' ? 'up' : item.outcome === 'L' ? 'dn' : 'gold'}>
                              {item.myScore !== undefined ? `${item.myScore}:${item.oppScore}` : '완료'}
                            </b>
                          ) : isNext ? (
                            <b className="gold">NEXT MATCH</b>
                          ) : (
                            <small className="muted">OVR ~{item.opponent.ovr}</small>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            <div className="col-side">
              {/* 10-Game Synchronous Deck Benchmark Simulator */}
              <section className="card-panel">
                <div className="panel-head">
                  <h3>
                    <Swords size={16} className="gold" /> 10경기 연속 덱 테스트 시뮬레이터
                  </h3>
                </div>
                <p className="muted small" style={{ marginBottom: 8 }}>
                  리그/컵 일정과 무관하게 현재 내 덱을 역대 전설 구단-연도와 10연전 모의 대결시켜 승률·스킬 발동을 검증합니다.
                </p>
                <div className="sim-controls">
                  <ClubYearPicker
                    value={simCyKey}
                    onChange={setSimCyKey}
                    ariaPrefix="시뮬 상대"
                  />
                  <select
                    aria-label="상대 강화 단계 선택"
                    className="select-input sm"
                    value={simAiEnh}
                    onChange={(e) => setSimAiEnh(Number(e.target.value))}
                  >
                    <option value={1}>상대 +1강</option>
                    <option value={3}>상대 +3강</option>
                    <option value={5}>상대 +5 은카</option>
                    <option value={8}>상대 +8 금카</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm btn-block"
                    onClick={() => {
                      const res = runDeckTestSeriesAction(simCyKey, simAiEnh, 10);
                      setSimSummary(res);
                    }}
                  >
                    10연전 덱 벤치마크 실행!
                  </button>
                </div>

                {simSummary && (
                  <div className="sim-result-box">
                    <div className="sim-res-top">
                      <b>vs {simSummary.targetTitle} (+{simSummary.targetEnh}강)</b>
                      <span className="gold">
                        승률 {simSummary.winRatePct}% ({simSummary.wins}승 {simSummary.draws}무 {simSummary.losses}패)
                      </span>
                    </div>
                    <div className="sim-res-kpis">
                      <span>평균 득/실 <b>{simSummary.avgGf} : {simSummary.avgGa}</b></span>
                      <span>평균 점유율 <b>{simSummary.avgPossession}%</b></span>
                      <span>스킬 발동 <b>{simSummary.avgSkillTriggers}회</b></span>
                      {simSummary.topScorerName && (
                        <span>최다 득점 <b>{simSummary.topScorerName} ({simSummary.topScorerGoals}G)</b></span>
                      )}
                    </div>
                    <div className="sim-scores-strip">
                      {simSummary.scores.map((s) => (
                        <span key={s.round} className={`sim-score-pill res-${s.result.toLowerCase()}`}>
                          G{s.round} {s.myScore}:{s.oppScore}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Club H2H & Tactic Records */}
              <section className="card-panel">
                <div className="panel-head">
                  <h3>구단별 상대전적(H2H) · 전술 승률</h3>
                </div>
                <div className="leaders-grid">
                  <div className="leader-box">
                    <h4>전술별 공식전 성적</h4>
                    {analyticsReport.tacticSummary.length > 0 ? (
                      analyticsReport.tacticSummary.map((t) => (
                        <div key={t.id} className="ld-row">
                          <span>{t.name}</span>
                          <small className="muted">
                            {t.record.played}전 {t.record.won}승 {t.record.drawn}무 {t.record.lost}패
                          </small>
                          <b className="gold">{t.winPct}%</b>
                        </div>
                      ))
                    ) : (
                      <small className="muted">공식 경기 진행 후 집계됩니다.</small>
                    )}
                  </div>
                  <div className="leader-box">
                    <h4>구단별 상대전적 (최다 대결)</h4>
                    {analyticsReport.h2hTop.length > 0 ? (
                      analyticsReport.h2hTop.map((h) => (
                        <div key={h.clubId} className="ld-row">
                          <span>{h.name}</span>
                          <small className="muted">
                            {h.won}승 {h.drawn}무 {h.lost}패
                          </small>
                          <b>{h.gf}:{h.ga}</b>
                        </div>
                      ))
                    ) : (
                      <small className="muted">아직 상대전적 기록이 없습니다.</small>
                    )}
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* TAB: HALL OF FAME & CLUB RECORDS */}
      {subTab === 'records' && clubRecords && (
        <div className="page-stack">
          {/* Hall of Fame Showcase */}
          <section className="card-panel hof-panel">
            <div className="panel-head wrap-head">
              <div className="row-title">
                <Crown size={17} className="gold" />
                <div>
                  <h2>
                    구단 명예의 전당 ({hofEntries.length}/{MAX_HOF_SLOTS})
                  </h2>
                  <span className="panel-sub">헌액 1명당 경기 BP +3% (최대 +15%) · 3명/6명 달성 시 구단 전체 OVR +1/+2</span>
                </div>
              </div>
              <div className="row-btns">
                <span className="tag-pill gold">경기 BP +{hofBonuses.matchBpBonusPct}%</span>
                <span className="tag-pill up">구단 OVR +{hofBonuses.globalOvrBonus}</span>
              </div>
            </div>

            {hofEntries.length > 0 ? (
              <div className="hof-grid">
                {hofEntries.map((entry) => {
                  const meta = CARD_CLASS_META[entry.cardClass];
                  return (
                    <div
                      key={entry.uid}
                      className="hof-card"
                      onClick={() => inspectCard({ uid: entry.uid, templateId: entry.templateId })}
                    >
                      <div className="hof-card-top">
                        <ClubCrest clubId={entry.clubId} size="xs" />
                        <span className="hof-badge" style={{ background: meta?.badgeColor || '#b48a3e' }}>
                          {entry.pos} · +{entry.enh}강
                        </span>
                        <span className="hof-ovr gold">{entry.ovr}</span>
                      </div>
                      <div className="hof-name">
                        <b>{entry.name}</b>
                        <small>{entry.season} · {entry.title}</small>
                      </div>
                      <div className="hof-stats-line">
                        <span>{entry.statsSnapshot.gp}경기</span>
                        <span>{entry.statsSnapshot.goals}골</span>
                        <span>{entry.statsSnapshot.assists}도움</span>
                        <span>MOM {entry.statsSnapshot.mom}</span>
                        <span>평점 {entry.statsSnapshot.avgRating.toFixed(2)}</span>
                      </div>
                      <div className="hof-foot">
                        <span><Lock size={11} /> S{entry.inductedSeason} 헌액</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="hof-empty">
                아직 명예의 전당에 헌액된 전설이 없습니다. 통산 10경기·8골·6도움·무실점 5회·MOM 4회 또는 +8강 달성 선수를 헌액하세요.
              </div>
            )}

            {hofCandidates.length > 0 && (
              <div className="hof-cand-section">
                <h4>
                  <Star size={14} className="gold" /> 헌액 가능 선수 ({hofCandidates.length}명)
                </h4>
                <div className="hof-cand-grid">
                  {hofCandidates.map(({ card, template, chk }) => (
                    <div key={card.uid} className="hof-cand-row">
                      <ClubCrest clubId={template.clubId} size="xs" />
                      <div className="hof-cand-info">
                        <b>
                          {template.name} <small>({template.season} · +{card.enh}강)</small>
                        </b>
                        <small className="muted">
                          {card.career.gp}경기 · {card.career.goals}골 {card.career.assists}도움 · MOM {card.career.mom} · {chk.suggestedTitle}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="btn btn-xs btn-primary"
                        onClick={() => inductHallOfFame(card.uid)}
                      >
                        헌액 (+30 젬)
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* All-Time Club Career Records */}
          <section className="card-panel">
            <div className="panel-head wrap-head">
              <h2>
                <Trophy size={16} className="gold" /> 구단 통산 기록실 (All-Time Leaders)
              </h2>
              <small className="muted">현재 보유 카드들의 공식 경기 누적 기록 TOP 5</small>
            </div>
            <div className="records-grid">
              {[
                { title: '최다 출장', rows: clubRecords.mostApps, fmt: (v: number) => `${v}경기` },
                { title: '최다 득점', rows: clubRecords.topScorers, fmt: (v: number) => `${v}골` },
                { title: '최다 도움', rows: clubRecords.topAssisters, fmt: (v: number) => `${v}도움` },
                { title: '최다 MOM', rows: clubRecords.mostMom, fmt: (v: number) => `${v}회` },
                { title: 'GK 최다 무실점', rows: clubRecords.mostCleanSheets, fmt: (v: number) => `${v}회` },
                { title: '최고 평균 평점 (3G↑)', rows: clubRecords.bestAvgRating, fmt: (v: number) => v.toFixed(2) },
              ].map((cat) => (
                <div key={cat.title} className="leader-box record-cat-box">
                  <h4>{cat.title}</h4>
                  {cat.rows.length > 0 ? (
                    cat.rows.map((r, idx) => (
                      <div
                        key={r.card.uid}
                        className="ld-row clickable"
                        onClick={() => inspectCard({ uid: r.card.uid, templateId: r.template.id })}
                      >
                        <span>
                          {idx + 1}. {r.template.name}
                        </span>
                        <small className="muted">
                          {r.template.season} +{r.card.enh}
                        </small>
                        <b className="gold">{cat.fmt(r.value)}</b>
                      </div>
                    ))
                  ) : (
                    <small className="muted">공식 경기 출전 후 집계됩니다.</small>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Past Seasons Best XI & Awards Archive */}
          <section className="card-panel">
            <div className="panel-head wrap-head">
              <h2>
                <Award size={16} className="gold" /> 역대 시즌 수상 · 베스트 XI 아카이브
              </h2>
              {state.history.length > 0 && (
                <div className="row-btns">
                  {state.history.slice(0, 8).map((h, idx) => (
                    <button
                      key={h.seasonNo}
                      type="button"
                      className={`chip-btn sm ${selectedHistoryIdx === idx ? 'active' : ''}`}
                      onClick={() => setSelectedHistoryIdx(idx)}
                    >
                      S{h.seasonNo} ({h.rank}위)
                    </button>
                  ))}
                </div>
              )}
            </div>

            {state.history.length > 0 ? (
              (() => {
                const entry = state.history[Math.min(selectedHistoryIdx, state.history.length - 1)];
                const aw = entry.awards;
                return (
                  <div className="archive-detail">
                    <div className="archive-head-strip">
                      <span>
                        시즌 {entry.seasonNo} · <b>{entry.divisionName}</b>
                      </span>
                      <span>
                        순위 <b className="gold">{entry.rank}위</b> ({entry.points}점 · {entry.gf}득 {entry.ga}실)
                      </span>
                      <span>
                        챔피언 <b>{entry.championName}</b> · 컵 <b>{entry.cupResult}</b>
                      </span>
                    </div>

                    {aw ? (
                      <>
                        <div className="saw-prizes">
                          {aw.mvp && (
                            <span className={`saw-prize ${aw.mvp.isPlayer ? 'me' : ''}`}>
                              🏅 시즌 MVP: <b>{aw.mvp.name}</b> ({aw.mvp.teamName} · {aw.mvp.avgRating.toFixed(2)})
                            </span>
                          )}
                          {aw.topScorer && (
                            <span className={`saw-prize ${aw.topScorer.isPlayer ? 'me' : ''}`}>
                              ⚽ 득점왕: <b>{aw.topScorer.name}</b> ({aw.topScorer.goals}골)
                            </span>
                          )}
                          {aw.topAssister && (
                            <span className={`saw-prize ${aw.topAssister.isPlayer ? 'me' : ''}`}>
                              🎯 도움왕: <b>{aw.topAssister.name}</b> ({aw.topAssister.assists}도움)
                            </span>
                          )}
                          {aw.bestGk && (
                            <span className={`saw-prize ${aw.bestGk.isPlayer ? 'me' : ''}`}>
                              🧤 최고 GK: <b>{aw.bestGk.name}</b> ({aw.bestGk.cleanSheets}CS)
                            </span>
                          )}
                        </div>

                        {aw.bestXi.length > 0 && (
                          <div className="best-xi-grid">
                            {aw.bestXi.map((p) => (
                              <div
                                key={`${p.teamId}_${p.playerId}`}
                                className={`best-xi-card ${p.isPlayer ? 'me' : ''}`}
                                onClick={() => inspectCard({ templateId: p.templateId })}
                              >
                                <span className="xi-pos">{p.pos}</span>
                                <div className="xi-meta">
                                  <b>{p.name}</b>
                                  <small>{p.teamName}</small>
                                </div>
                                <div className="xi-stat">
                                  <b>{p.avgRating.toFixed(2)}</b>
                                  <small>
                                    {p.posGroup === 'GK' ? `${p.cleanSheets}CS` : `${p.goals}G ${p.assists}A`}
                                  </small>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <small className="muted">
                        이 시즌의 득점왕: {entry.topScorer ? `${entry.topScorer.name} (${entry.topScorer.goals}골)` : '기록 없음'}
                      </small>
                    )}
                  </div>
                );
              })()
            ) : (
              <small className="muted">18라운드 시즌을 완주하면 시즌 MVP·득점왕·베스트 XI가 영구 보존됩니다.</small>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: SPECIAL THEME CUPS (Full Width) */}
      {subTab === 'special' && (
        <section className="card-panel">
          <div className="panel-head wrap-head">
            <div>
              <h2>
                <Trophy size={17} className="gold" /> 테마 스페셜 컵 챌린지 (8강 → 4강 → 결승)
              </h2>
            </div>
            <small className="muted">특정 빌드·테마 스쿼드 편성 시 도전할 수 있는 3라운드 녹아웃 대회</small>
          </div>

          {state.specialCup && (() => {
            const sc = state.specialCup;
            const cupDef = SPECIAL_CUPS.find((c) => c.id === sc.cupId);
            const curOpp = sc.opponents[sc.roundIdx];
            const roundNames = ['8강전', '4강전', '결승전'];
            return (
              <div className="active-sc-banner" style={{ borderColor: cupDef?.accent || 'var(--gold)' }}>
                <div className="asc-top">
                  <div>
                    <b>{cupDef?.name}</b>
                    <small className="muted">
                      {' '}
                      ·{' '}
                      {sc.completed
                        ? sc.wonCup
                          ? '🏆 우승 완료!'
                          : '대회 종료'
                        : `현재 단계: ${roundNames[sc.roundIdx]}`}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={abandonSpecialCupAction}
                  >
                    {sc.completed ? '완료 닫기' : '기권'}
                  </button>
                </div>

                {sc.results.length > 0 && (
                  <div className="sc-results-row">
                    {sc.results.map((r) => (
                      <span key={r.roundIdx} className={`tag-pill ${r.won ? 'up' : 'dn'}`}>
                        {roundNames[r.roundIdx]} {r.myScore}:{r.oppScore}
                        {r.pkScore ? ` (PK ${r.pkScore[0]}:${r.pkScore[1]})` : ''} vs {r.oppName}
                      </span>
                    ))}
                  </div>
                )}

                {!sc.completed && curOpp && (() => {
                  const oppBuildTag = evaluateAiRosterDeck(curOpp).buildTags.slice(0, 2).join(' · ');
                  return (
                    <div className="asc-next">
                      <div className="asc-opp-col">
                        <small className="muted">{roundNames[sc.roundIdx]} 상대</small>
                        <div className="asc-opp-name">
                          <b>{curOpp.name}</b>
                          {oppBuildTag && <span className="tag-pill">{oppBuildTag}</span>}
                        </div>
                      </div>
                      <div className="row-btns">
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => playSpecialCupMatchAction(true)}
                        >
                          <Play size={14} /> 중계 관전
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => playSpecialCupMatchAction(false)}
                        >
                          빠른 시뮬
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })()}

          <div className="special-cup-grid">
            {SPECIAL_CUPS.map((cup) => {
              const check = checkSpecialCupEligibility(cup.id, resolved);
              const wins = state.specialCupWins?.[cup.id] || 0;
              const isRunning = Boolean(state.specialCup && !state.specialCup.completed);
              return (
                <div
                  key={cup.id}
                  className={`sc-card ${check.eligible ? 'eligible' : ''}`}
                  style={{ borderTopColor: cup.accent }}
                >
                  <div className="sc-head">
                    <b>{cup.name}</b>
                    {wins > 0 && <span className="tag-pill gold">🏆 {wins}회 우승</span>}
                  </div>
                  <small className="muted">{cup.subtitle}</small>
                  <p className="small">
                    <b>조건:</b> {cup.ruleText}
                  </p>
                  <div className="sc-status-row">
                    <span className={check.eligible ? 'up small' : 'dn small'}>
                      {check.eligible ? <CheckCircle2 size={12} /> : <ShieldAlert size={12} />} {check.progressText}
                    </span>
                    <small className="gold">
                      우승 {(cup.winBp / 1000).toFixed(0)}K BP · {cup.winGems}젬 · 보호권+{cup.winProt}
                    </small>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-xs btn-block ${check.eligible && !isRunning ? 'btn-primary' : 'btn-ghost'}`}
                    disabled={!check.eligible || isRunning}
                    onClick={() => startSpecialCupAction(cup.id)}
                  >
                    {isRunning
                      ? state.specialCup?.cupId === cup.id
                        ? '현재 진행 중'
                        : '다른 컵 진행 중'
                      : check.eligible
                      ? '8강 도전 시작'
                      : check.reason}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: CAREER & SETTINGS */}
      {subTab === 'settings' && (
        <div className="page-grid league-grid">
          <div className="col-main">
            {/* Trophy & History */}
            <section className="card-panel">
              <div className="panel-head">
                <h3>구단 커리어 & 우승 기록</h3>
              </div>
              <div className="career-kpis">
                <div>
                  <small>통산 경기</small>
                  <b>{state.totalMatches}전 {state.totalWins}승</b>
                </div>
                <div>
                  <small>리그 우승</small>
                  <b>{state.leagueTitles}회</b>
                </div>
                <div>
                  <small>시즌 컵 우승</small>
                  <b>{state.cupWins}회</b>
                </div>
                <div>
                  <small>강화 성공</small>
                  <b>{state.totalEnhSuccess}회</b>
                </div>
              </div>
              <div className="history-list">
                {state.history.map((h) => (
                  <div key={h.seasonNo} className="hist-item">
                    <b>
                      S{h.seasonNo} · {h.divisionName}
                    </b>
                    <span className={h.rank === 1 ? 'gold' : ''}>
                      {h.rank}위 ({h.points}점) · {h.cupResult}
                    </span>
                  </div>
                ))}
                {state.history.length === 0 && (
                  <small className="muted">첫 시즌을 완주하면 구단 연혁이 기록됩니다.</small>
                )}
              </div>
            </section>
          </div>

          <div className="col-side">
            {/* Settings & Save */}
            <section className="card-panel">
              <div className="panel-head">
                <h3>
                  <Settings size={16} /> 환경 설정 & 세이브 관리
                </h3>
              </div>

              <div className="setting-row">
                <span>강화 / 팩 개봉 빠른 연출</span>
                <button
                  type="button"
                  className={`toggle-pill ${state.settings.fastAnim ? 'on' : ''}`}
                  onClick={() => updateSettings({ fastAnim: !state.settings.fastAnim })}
                >
                  {state.settings.fastAnim ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="setting-row">
                <span>효과음 & 경기 사운드</span>
                <button
                  type="button"
                  className={`toggle-pill ${state.settings.soundEnabled !== false ? 'on' : ''}`}
                  onClick={() => updateSettings({ soundEnabled: state.settings.soundEnabled === false })}
                >
                  {state.settings.soundEnabled !== false ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="setting-row">
                <span>자동 진행 타이머</span>
                <button
                  type="button"
                  className={`toggle-pill ${state.settings.autoTimerEnabled ? 'on' : ''}`}
                  onClick={() => updateSettings({ autoTimerEnabled: !state.settings.autoTimerEnabled })}
                >
                  {state.settings.autoTimerEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="save-actions" style={{ marginTop: 12 }}>
                <button type="button" className="btn btn-secondary btn-sm btn-block" onClick={handleDownloadSave}>
                  <Download size={14} /> 세이브 JSON 파일 백업
                </button>

                <textarea
                  rows={2}
                  className="text-area"
                  placeholder="백업한 JSON 붙여넣기..."
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-block"
                  disabled={!importText.trim()}
                  onClick={() => {
                    if (importSaveJson(importText)) setImportText('');
                  }}
                >
                  <Upload size={14} /> 세이브 불러오기
                </button>

                {!confirmReset ? (
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm btn-block"
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={14} /> 새 구단으로 초기화
                  </button>
                ) : (
                  <div className="row-btns">
                    <button type="button" className="btn btn-danger btn-sm grow-btn" onClick={resetAllData}>
                      정말 초기화
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(false)}>
                      취소
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
