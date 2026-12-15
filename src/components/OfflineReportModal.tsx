import React from 'react';
import { Clock, Trophy, X } from 'lucide-react';
import { DIVISIONS } from '../data/leaguesMeta';
import { useGame } from '../store/gameStore';

export const OfflineReportModal: React.FC = () => {
  const { offlineReport, closeOfflineReport } = useGame();
  if (!offlineReport) return null;

  return (
    <div className="modal-backdrop" onClick={closeOfflineReport}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div>
            <span className="modal-sub">HYBRID AUTO-SCHEDULE REPORT</span>
            <h2>
              <Clock size={18} /> 부재중 자동 리그 진행 결과
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={closeOfflineReport} aria-label="닫기">
            <X size={20} />
          </button>
        </header>

        <div className="modal-body">
          <div className="offline-kpi">
            <div>
              <small>진행 경기</small>
              <b>{offlineReport.rounds.length}경기</b>
            </div>
            <div>
              <small>누적 BP</small>
              <b>+{offlineReport.totalBp.toLocaleString()}</b>
            </div>
            <div>
              <small>누적 젬</small>
              <b>+{offlineReport.totalGems}</b>
            </div>
          </div>

          <div className="offline-list">
            {offlineReport.rounds.map((r) => {
              const res = r.myScore > r.oppScore ? 'W' : r.myScore < r.oppScore ? 'L' : 'D';
              return (
                <div key={r.round} className="offline-row">
                  <span className="off-rd">R{r.round}</span>
                  <span className={`res-dot ${res}`}>{res === 'W' ? '승' : res === 'L' ? '패' : '무'}</span>
                  <div className="off-main">
                    <b>
                      vs {r.opponentName} ({r.myScore}:{r.oppScore})
                    </b>
                    {r.cupNote && <small className="gold">{r.cupNote}</small>}
                  </div>
                  <span className="off-bp">+{r.bpEarned.toLocaleString()}</span>
                </div>
              );
            })}
          </div>

          {offlineReport.salesSettled.length > 0 && (
            <div className="offline-sales">
              <b>이적시장 판매 정산</b>
              {offlineReport.salesSettled.map((s, i) => (
                <div key={i} className="small">
                  {s.cardName} → +{s.bp.toLocaleString()} BP
                </div>
              ))}
            </div>
          )}
        </div>

        <footer className="modal-footer">
          <button type="button" className="btn btn-primary btn-block" onClick={closeOfflineReport}>
            확인
          </button>
        </footer>
      </div>
    </div>
  );
};

export const SeasonSettlementModal: React.FC = () => {
  const { state, seasonSettlement, confirmNextSeason, playPromotionPlayoffAction } = useGame();
  if (!state || !seasonSettlement) return null;

  const curDiv = DIVISIONS[state.season.divisionIdx];
  const nextDiv = DIVISIONS[seasonSettlement.nextDivisionIdx];
  const promoDiv = DIVISIONS[Math.min(DIVISIONS.length - 1, state.season.divisionIdx + 1)];

  return (
    <div className="modal-backdrop">
      <div className="modal-panel">
        <header className="modal-header">
          <div>
            <span className="modal-sub">SEASON {state.season.seasonNo} COMPLETED</span>
            <h2>
              <Trophy size={18} /> 시즌 최종 결산
            </h2>
          </div>
        </header>

        <div className="modal-body settle-body">
          <div className="settle-rank-hero">
            <small>{curDiv?.name}</small>
            <strong>최종 {seasonSettlement.rank}위</strong>
            {seasonSettlement.promoted && (
              <span className="promo-badge up">🎉 {nextDiv?.name} 승격 확정!</span>
            )}
            {seasonSettlement.relegated && (
              <span className="promo-badge dn">▼ {nextDiv?.name} 강등</span>
            )}
            {!seasonSettlement.promoted && !seasonSettlement.relegated && (
              <span className="promo-badge keep">{curDiv?.name} 잔류</span>
            )}
          </div>

          <div className="settle-kv">
            <span>리그 챔피언</span>
            <b>{seasonSettlement.championName}</b>
          </div>
          <div className="settle-kv">
            <span>시즌 컵 성적</span>
            <b>{seasonSettlement.cupResult}</b>
          </div>
          {seasonSettlement.topScorer && (
            <div className="settle-kv">
              <span>디비전 득점왕</span>
              <b>
                {seasonSettlement.topScorer.name} ({seasonSettlement.topScorer.goals}골)
              </b>
            </div>
          )}

          {seasonSettlement.awards && (seasonSettlement.awards.mvp || seasonSettlement.awards.bestXi.length > 0) && (
            <div className="settlement-awards-box">
              <div className="saw-head">
                <b>시즌 개인상 & 베스트 XI</b>
              </div>
              <div className="saw-prizes">
                {seasonSettlement.awards.mvp && (
                  <span className={`saw-prize ${seasonSettlement.awards.mvp.isPlayer ? 'me' : ''}`}>
                    🏅 MVP <b>{seasonSettlement.awards.mvp.name}</b> ({seasonSettlement.awards.mvp.avgRating.toFixed(2)})
                  </span>
                )}
                {seasonSettlement.awards.topAssister && (
                  <span className={`saw-prize ${seasonSettlement.awards.topAssister.isPlayer ? 'me' : ''}`}>
                    🎯 도움왕 <b>{seasonSettlement.awards.topAssister.name}</b> ({seasonSettlement.awards.topAssister.assists}도움)
                  </span>
                )}
                {seasonSettlement.awards.bestGk && (
                  <span className={`saw-prize ${seasonSettlement.awards.bestGk.isPlayer ? 'me' : ''}`}>
                    🧤 최고 GK <b>{seasonSettlement.awards.bestGk.name}</b> ({seasonSettlement.awards.bestGk.cleanSheets}CS)
                  </span>
                )}
              </div>
              {seasonSettlement.awards.bestXi.length > 0 && (
                <div className="saw-xi-row">
                  {seasonSettlement.awards.bestXi.map((p) => (
                    <span
                      key={`${p.teamId}_${p.playerId}`}
                      className={`xi-chip ${p.isPlayer ? 'me' : ''}`}
                      title={`${p.teamName} · ${p.goals}골 ${p.assists}도움 · 평점 ${p.avgRating.toFixed(2)}`}
                    >
                      <em>{p.pos}</em> <b>{p.name}</b>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {seasonSettlement.sponsorOutcome && (
            <div className={`playoff-cta-box ${seasonSettlement.sponsorOutcome.achieved ? 'won' : ''}`}>
              <b>
                🤝 스폰서 [{seasonSettlement.sponsorOutcome.sponsorName}] ·{' '}
                {seasonSettlement.sponsorOutcome.achieved ? '목표 달성 성공!' : '목표 미달성'}
              </b>
              <small className="muted">{seasonSettlement.sponsorOutcome.goalLabel}</small>
              {seasonSettlement.sponsorOutcome.achieved && (
                <div className="rew-row">
                  <span>+{seasonSettlement.sponsorOutcome.rewardBp.toLocaleString()} BP</span>
                  <span>+{seasonSettlement.sponsorOutcome.rewardGems} 젬</span>
                  {seasonSettlement.sponsorOutcome.rewardProt > 0 && (
                    <span>+보호권 {seasonSettlement.sponsorOutcome.rewardProt}개</span>
                  )}
                  {seasonSettlement.sponsorOutcome.rewardManuals > 0 && (
                    <span>+교본 {seasonSettlement.sponsorOutcome.rewardManuals}개</span>
                  )}
                </div>
              )}
            </div>
          )}

          {seasonSettlement.playoffEligible && (
            <div className={`playoff-cta-box ${seasonSettlement.playoffResult?.won ? 'won' : ''}`}>
              {seasonSettlement.playoffResult ? (
                <>
                  <b>
                    {seasonSettlement.playoffResult.won ? '🎉 승격 플레이오프 승리!' : '승격 플레이오프 종료'} vs{' '}
                    {seasonSettlement.playoffResult.opponentName}
                  </b>
                  <span className={seasonSettlement.playoffResult.won ? 'up' : 'dn'}>
                    스코어 {seasonSettlement.playoffResult.myScore} : {seasonSettlement.playoffResult.oppScore}
                    {seasonSettlement.playoffResult.pkScore
                      ? ` (PK ${seasonSettlement.playoffResult.pkScore[0]}:${seasonSettlement.playoffResult.pkScore[1]})`
                      : ''}
                    {seasonSettlement.playoffResult.won ? ' · 승격 + 40,000 BP + 40 젬!' : ' · 현 디비전 잔류'}
                  </span>
                </>
              ) : (
                <>
                  <b>
                    🔥 3·4위 승격 플레이오프 단판전! (vs {seasonSettlement.playoffOpponentName || '플레이오프 상대'})
                  </b>
                  <small className="muted">단판 승부 승리 시 {promoDiv?.name} 승격 + 40,000 BP + 40 젬 추가 획득</small>
                  <button type="button" className="btn btn-primary btn-sm" onClick={playPromotionPlayoffAction}>
                    승격 플레이오프 단판전 치르기!
                  </button>
                </>
              )}
            </div>
          )}

          <div className="settle-rewards">
            <b>시즌 순위 보상</b>
            <div className="rew-row">
              <span>+{seasonSettlement.rewardBp.toLocaleString()} BP</span>
              <span>+{seasonSettlement.rewardGems} 젬</span>
              {seasonSettlement.rewardProt > 0 && <span>+강화 보호권 {seasonSettlement.rewardProt}개</span>}
            </div>
          </div>
        </div>

        <footer className="modal-footer">
          <button type="button" className="btn btn-primary btn-block" onClick={confirmNextSeason}>
            보상 수령 & 다음 시즌 개막
          </button>
        </footer>
      </div>
    </div>
  );
};
