import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FastForward,
  Gift,
  Play,
  ShieldCheck,
  Swords,
  Trophy,
} from 'lucide-react';
import { CARD_BY_ID } from '../data/catalog';
import { CLUBS, DIVISIONS, TACTICS } from '../data/leaguesMeta';
import { findMatchRivalry } from '../data/rivalries';
import { doesSkillCounter } from '../data/skills';
import { getEffectiveOvr, getEffectiveSkillId } from '../engine/cards';
import { getHallOfFameBonuses } from '../engine/hallOfFame';
import { evaluateAiRosterDeck, findPlayerNextMatch, sortStandings } from '../engine/league';
import { evaluateSetDecks, resolveStarters } from '../engine/setDecks';
import { DAILY_MISSIONS, useGame } from '../store/gameStore';
import { ClubCrest } from '../components/ClubCrest';
import { PlayerCard } from '../components/PlayerCard';
import { SkillBadge } from '../components/SkillBadge';

export const DashboardPage: React.FC = () => {
  const {
    state,
    codexReport,
    setActiveTab,
    playLeagueMatches,
    updateSettings,
    secondsToNextAutoTick,
    claimDailyCheckIn,
    claimDailyMission,
    inspectCard,
    jumpToMarket,
  } = useGame();

  const hasPendingOps = Boolean(
    state &&
      (!state.daily.checkedIn ||
        DAILY_MISSIONS.some(
          (m) => !state.daily.claimedIds.includes(m.id) && m.getProgress(state) >= m.target
        ))
  );
  const [opsTab, setOpsTab] = useState<'missions' | 'standings'>(() =>
    hasPendingOps ? 'missions' : 'standings'
  );

  const resolved = useMemo(
    () => (state ? resolveStarters(state.starters, state.cards, state.formation) : []),
    [state]
  );
  const deck = useMemo(() => evaluateSetDecks(resolved), [resolved]);
  const codexOvrBonus = codexReport?.buffs.globalOvrBonus || 0;
  const hofOvrBonus = getHallOfFameBonuses(state?.hallOfFame).globalOvrBonus;
  const totalGlobalOvr = codexOvrBonus + hofOvrBonus;

  const myAvgOvr = useMemo(() => {
    if (!resolved.length) return 75;
    const sum = resolved.reduce(
      (s, m) => s + getEffectiveOvr(m.card, m.slotPos, deck.totalAllBonus + totalGlobalOvr),
      0
    );
    return Math.round((sum / resolved.length) * 10) / 10;
  }, [resolved, deck.totalAllBonus, totalGlobalOvr]);

  const aceTrio = useMemo(() => {
    return [...resolved]
      .sort(
        (a, b) =>
          getEffectiveOvr(b.card, b.slotPos, deck.totalAllBonus + totalGlobalOvr) -
          getEffectiveOvr(a.card, a.slotPos, deck.totalAllBonus + totalGlobalOvr)
      )
      .slice(0, 3);
  }, [resolved, deck.totalAllBonus, totalGlobalOvr]);

  const podiumTrio = useMemo(() => {
    if (aceTrio.length === 3) return [aceTrio[1], aceTrio[0], aceTrio[2]];
    return aceTrio;
  }, [aceTrio]);

  const nextMatch = useMemo(() => (state ? findPlayerNextMatch(state.season) : null), [state?.season]);
  const standings = useMemo(
    () => (state ? sortStandings(state.season.standings) : []),
    [state?.season.standings]
  );
  const myRank = standings.findIndex((s) => s.teamId === 'PLAYER') + 1;
  const nextRivalry = useMemo(() => {
    if (!nextMatch || !state) return undefined;
    const oppRank = standings.findIndex((s) => s.teamId === nextMatch.opponent.id) + 1;
    return findMatchRivalry(
      state.favClubId,
      nextMatch.opponent.clubId,
      myRank,
      oppRank,
      nextMatch.round
    );
  }, [nextMatch, state?.favClubId, standings, myRank]);

  const oppScouting = useMemo(() => {
    if (!nextMatch || !state) return null;
    const opp = nextMatch.opponent;
    const oppTac = TACTICS[opp.tactic];
    const myTac = TACTICS[state.tactic];
    const tacRelation =
      myTac.beats === opp.tactic
        ? '유리 (+전술 상성)'
        : oppTac.beats === state.tactic
        ? '불리 (상성 열세)'
        : '호각';

    const oppSkills = opp.roster.map((r) => CARD_BY_ID[r.templateId]?.skillId).filter(Boolean);
    const uniqueOppSkills = [...new Set(oppSkills)].slice(0, 3);
    const oppDeck = evaluateAiRosterDeck(opp);

    const mySkills = resolved.map((m) => getEffectiveSkillId(m.card, m.template));
    const counterCount = uniqueOppSkills.filter((oppSk) =>
      mySkills.some((mySk) => doesSkillCounter(mySk, oppSk))
    ).length;

    return {
      oppTac,
      tacRelation,
      uniqueOppSkills,
      counterCount,
      oppBuildTags: oppDeck.buildTags.slice(0, 2),
    };
  }, [nextMatch, state?.tactic, resolved]);

  const topScorer = useMemo(
    () => (state ? Object.values(state.season.playerLeaders).sort((a, b) => b.goals - a.goals)[0] : undefined),
    [state?.season.playerLeaders]
  );

  const cupStatusText = useMemo(() => {
    if (!state) return '';
    if (state.season.cup.championId === 'PLAYER') return '시즌 컵 우승';
    if (state.season.cup.eliminated) return '시즌 컵 탈락';
    const nextCupRound = state.season.round < 6 ? '6R 8강전' : state.season.round < 12 ? '12R 4강전' : '18R 결승전';
    return `컵 ${nextCupRound}`;
  }, [state?.season.cup, state?.season.round]);

  const lobbyComboSummary = useMemo(() => {
    const cyCounts = new Map<string, { label: string; count: number }>();
    let pureCount = 0;
    let specialCount = 0;
    let silverCount = 0;
    for (const m of resolved) {
      const k = `${m.template.clubId}:${m.template.season}`;
      const prev = cyCounts.get(k);
      if (prev) {
        prev.count += 1;
      } else {
        cyCounts.set(k, {
          label: `${m.template.season} ${CLUBS[m.template.clubId]?.shortName || m.template.clubId}`,
          count: 1,
        });
      }
      if (m.template.cardClass === 'SEASON') pureCount += 1;
      else specialCount += 1;
      if (m.card.enh >= 5) silverCount += 1;
    }
    const topClubYear = [...cyCounts.values()].sort((a, b) => b.count - a.count)[0] || null;
    const activeDuoCount = deck.activeEffects.filter((e) => e.role === 'DUO').length;
    return { topClubYear, pureCount, specialCount, silverCount, activeDuoCount };
  }, [resolved, deck.activeEffects]);

  if (!state) return null;

  const div = DIVISIONS[state.season.divisionIdx] || DIVISIONS[0];
  const lastMatch = state.season.recentMatches[0];
  const topAceUid = aceTrio[0]?.card.uid;
  const freePacks = state.daily.freePacksLeft;
  const pendingSales = state.pendingSales.length;
  const codexClaims = codexReport?.claimableCount || 0;

  return (
    <div
      className="lobby-canvas"
      style={
        {
          '--home-c': CLUBS[state.favClubId]?.primary || '#059669',
          '--away-c': nextMatch ? CLUBS[nextMatch.opponent.clubId]?.primary || '#0284c7' : '#059669',
        } as React.CSSProperties
      }
    >
      <div className="lobby-arena">
        {/* LEFT COLUMN: Frameless Matchday Broadcast Dossier */}
        <aside className="lobby-match-dossier">
          <div className="lmd-kicker">
            <span className="lmd-kicker-txt">
              {nextMatch
                ? `MATCHDAY ${nextMatch.round}/18 · ${div.name} · ${nextMatch.isHome ? 'HOME' : 'AWAY'}`
                : `SEASON ${state.season.seasonNo} COMPLETE · ${div.name}`}
            </span>
            <span className="lmd-rank">
              현재 <b>{myRank}위</b>
            </span>
          </div>

          <div className="lmd-cup-line">
            <span>{cupStatusText}</span>
            {nextRivalry && (
              <span
                className="lmd-derby"
                title={`${nextRivalry.subtitle} · 승리 시 BP +${nextRivalry.bpBonusPct}% & 젬 +${nextRivalry.bonusGems}`}
              >
                🔥 {nextRivalry.name} +{nextRivalry.bpBonusPct}%
              </span>
            )}
          </div>

          {nextMatch && oppScouting ? (
            <>
              <div className="lmd-versus">
                <div className="lmd-team me">
                  <ClubCrest clubId={state.favClubId} size="md" />
                  <div className="lmd-team-meta">
                    <b>{state.clubName}</b>
                    <small>{TACTICS[state.tactic].name}</small>
                  </div>
                  <div className="lmd-team-ovr">{myAvgOvr.toFixed(1)}</div>
                </div>

                <div className="lmd-vs-rule">
                  <span>VS</span>
                </div>

                <div className="lmd-team op">
                  <ClubCrest clubId={nextMatch.opponent.clubId} size="md" />
                  <div className="lmd-team-meta">
                    <b>{nextMatch.opponent.name}</b>
                    <small>{oppScouting.oppTac.name}</small>
                  </div>
                  <div className="lmd-team-ovr">{nextMatch.opponent.ovr.toFixed(1)}</div>
                </div>
              </div>

              {(() => {
                const diff = myAvgOvr - nextMatch.opponent.ovr;
                const homeShare = Math.max(30, Math.min(70, 50 + diff * 2.2));
                return (
                  <div
                    className="lmd-power-bar"
                    title={`전력 비교: ${myAvgOvr.toFixed(1)} vs ${nextMatch.opponent.ovr.toFixed(1)}`}
                  >
                    <div className="mpb-fill-home" style={{ width: `${homeShare.toFixed(1)}%` }} />
                    <div className="mpb-fill-away" style={{ width: `${(100 - homeShare).toFixed(1)}%` }} />
                  </div>
                );
              })()}

              <div className="lmd-scout">
                <div className="lmd-scout-metrics">
                  <span>
                    <Swords size={13} /> 전술{' '}
                    <b
                      className={
                        oppScouting.tacRelation.includes('유리')
                          ? 'up'
                          : oppScouting.tacRelation.includes('불리')
                          ? 'dn'
                          : ''
                      }
                    >
                      {oppScouting.tacRelation}
                    </b>
                  </span>
                  <span>
                    <ShieldCheck size={13} /> 카운터 <b>{oppScouting.counterCount}종</b>
                  </span>
                </div>
                {oppScouting.uniqueOppSkills.length > 0 && (
                  <div className="scout-skills">
                    {oppScouting.uniqueOppSkills.map((sk) => (
                      <SkillBadge key={sk} skillId={sk} level={2} compact />
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="season-done-banner">
              <Trophy size={20} />
              <span>시즌 18라운드가 모두 완료되었습니다. 결산 창에서 보상을 수령하세요.</span>
            </div>
          )}

          {(freePacks > 0 || codexClaims > 0 || pendingSales > 0) && (
            <div className="lobby-quick-alerts">
              {freePacks > 0 && (
                <button
                  type="button"
                  className="lqa-link is-volt"
                  onClick={() => jumpToMarket({ subTab: 'packs' })}
                >
                  무료 팩 {freePacks}장 개봉 가능 ↗
                </button>
              )}
              {codexClaims > 0 && (
                <button
                  type="button"
                  className="lqa-link is-gold"
                  onClick={() => setActiveTab('collection')}
                >
                  도감 영구 보상 {codexClaims}건 수령 ↗
                </button>
              )}
              {pendingSales > 0 && (
                <button
                  type="button"
                  className="lqa-link"
                  onClick={() => setActiveTab('market')}
                >
                  이적시장 판매 정산 {pendingSales}건 ↗
                </button>
              )}
            </div>
          )}
        </aside>

        {/* CENTER STAGE: Open Stadium Ace Trio Showcase */}
        <section className="lobby-hero-stage" aria-label="핵심 에이스 쇼케이스">
          <div className="hero-club-headline">
            <div className="hero-stat-line">
              <span className="hero-ovr-tag">
                OVR <b>{myAvgOvr.toFixed(1)}</b>
              </span>
              <span className="hero-sep">·</span>
              <span>
                {state.formation === '4-1-2-1-2' ? '4-1-2-1-2 다이아' : state.formation}
              </span>
              <span className="hero-sep">·</span>
              <span>{TACTICS[state.tactic].name}</span>
              <span className="hero-sep">·</span>
              <span className="hero-deck-bonus">
                세트덱 <b>+{deck.totalAllBonus}</b>
              </span>
            </div>
            <button
              type="button"
              className="hero-squad-link"
              onClick={() => setActiveTab('squad')}
            >
              스쿼드 편성 ↗
            </button>
          </div>

          <div className="hero-podium-frame">
            <div className="hero-floor-glow" aria-hidden="true" />
            <div className="hero-podium">
              {podiumTrio.map((m) => {
                const isCenter = podiumTrio.length === 3 && m.card.uid === topAceUid;
                return (
                  <div
                    key={m.card.uid}
                    className={`hero-podium-slot ${isCenter ? 'is-center-ace' : ''}`}
                  >
                    <PlayerCard
                      card={m.card}
                      template={m.template}
                      slotPos={m.slotPos}
                      setDeckBonus={deck.totalAllBonus + totalGlobalOvr}
                      size="md"
                      badgeText={m.card.uid === topAceUid ? 'ACE' : m.slotPos}
                      onClick={() => inspectCard({ uid: m.card.uid, templateId: m.template.id })}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="hero-set-ribbon">
            {deck.activeEffects.length > 0 ? (
              deck.activeEffects.slice(0, 4).map((ef) => (
                <span key={ef.id} className="hero-set-item">
                  <b>{ef.name}</b>
                  <small>{ef.tierLabel}</small>
                  <em>{ef.allBonus > 0 ? `+${ef.allBonus}` : '특수'}</em>
                </span>
              ))
            ) : (
              <span className="muted small">같은 구단-연도 5명 이상 배치 시 세트덱이 발동합니다.</span>
            )}
          </div>

          <button
            type="button"
            className="hero-combo-summary"
            onClick={() => setActiveTab('squad')}
            title="스쿼드 조합표·포메이션 화면으로 이동"
          >
            {lobbyComboSummary.topClubYear && (
              <span>
                동문 <b>{lobbyComboSummary.topClubYear.label} ({lobbyComboSummary.topClubYear.count})</b>
              </span>
            )}
            <span>
              정규 <b>{lobbyComboSummary.pureCount}</b> · 특수클래스 <b>{lobbyComboSummary.specialCount}</b>
            </span>
            <span>
              은카+5 <b>{lobbyComboSummary.silverCount}</b> · 듀오 <b>{lobbyComboSummary.activeDuoCount}</b>
            </span>
            <span className="hcs-cta">조합표 ↗</span>
          </button>
        </section>

        {/* RIGHT RAIL: Frameless Translucent Ops Rail */}
        <aside className="lobby-ops-rail">
          <div className="ops-rail-head">
            <div className="ops-rail-tabs">
              <button
                type="button"
                className={`ops-tab-btn ${opsTab === 'missions' ? 'active' : ''}`}
                onClick={() => setOpsTab('missions')}
              >
                <Gift size={13} /> 일과 · 출석
                {hasPendingOps && <span className="ready-dot" />}
              </button>
              <button
                type="button"
                className={`ops-tab-btn ${opsTab === 'standings' ? 'active' : ''}`}
                onClick={() => setOpsTab('standings')}
              >
                <Trophy size={13} /> 순위표
              </button>
            </div>

            {opsTab === 'missions' ? (
              !state.daily.checkedIn ? (
                <button type="button" className="btn-volt-inline" onClick={claimDailyCheckIn}>
                  출석 +3만BP
                </button>
              ) : (
                <span className="done-tag">
                  <CheckCircle2 size={13} /> 완료
                </span>
              )
            ) : (
              <button type="button" className="link-btn" onClick={() => setActiveTab('league')}>
                전체 순위 ↗
              </button>
            )}
          </div>

          <div className="ops-rail-body">
            {opsTab === 'missions' ? (
              <div className="missions-list">
                {DAILY_MISSIONS.map((m) => {
                  const prog = Math.min(m.target, m.getProgress(state));
                  const claimed = state.daily.claimedIds.includes(m.id);
                  const ready = !claimed && prog >= m.target;
                  return (
                    <div
                      key={m.id}
                      className={`mission-row ${claimed ? 'claimed' : ready ? 'ready' : ''}`}
                    >
                      <div className="ms-info">
                        <b>{m.label}</b>
                        <small className="muted">{m.rewardText}</small>
                      </div>
                      {claimed ? (
                        <span className="ms-done">완료</span>
                      ) : ready ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={() => claimDailyMission(m.id)}
                        >
                          수령
                        </button>
                      ) : (
                        <span className="ms-prog">
                          {prog}/{m.target}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th className="left">구단</th>
                      <th>경기</th>
                      <th>득실</th>
                      <th>승점</th>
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
                          <td>{st.gf - st.ga >= 0 ? `+${st.gf - st.ga}` : st.gf - st.ga}</td>
                          <td>
                            <b>{st.points}</b>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {topScorer && (
                  <div className="leader-note">
                    득점 1위: <b>{topScorer.name}</b> ({topScorer.teamName}) · {topScorer.goals}골
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>

      {/* BOTTOM COMMAND STRIP: Dominant Matchday Launch Bar */}
      <div className="lobby-launch-bar">
        <div className="launch-cta-group">
          <button
            type="button"
            className="btn-matchday-hero"
            disabled={!nextMatch}
            onClick={() => playLeagueMatches(1, true)}
          >
            <Play size={18} fill="currentColor" />
            <span>MATCHDAY 중계 관전</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary launch-sub-btn"
            disabled={!nextMatch}
            onClick={() => playLeagueMatches(1, false)}
          >
            1경기 진행
          </button>

          <button
            type="button"
            className="btn btn-ghost launch-sub-btn"
            disabled={!nextMatch}
            onClick={() => playLeagueMatches(3, false)}
          >
            <FastForward size={13} /> 3경기
          </button>

          <button
            type="button"
            className="btn btn-ghost launch-sub-btn"
            disabled={!nextMatch}
            onClick={() => playLeagueMatches(18 - state.season.round, false)}
          >
            시즌 완주
          </button>
        </div>

        <div className="launch-meta-group">
          <div className="launch-timer">
            <Clock size={13} className={state.settings.autoTimerEnabled ? 'pulse-icon' : 'muted'} />
            <div className="timer-sec-group">
              {([15, 30, 60] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`chip-btn ${
                    state.settings.autoTimerSec === sec
                      ? state.settings.autoTimerEnabled
                        ? 'active'
                        : 'dim-active'
                      : ''
                  }`}
                  onClick={() => updateSettings({ autoTimerSec: sec })}
                >
                  {sec}초
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`toggle-pill ${state.settings.autoTimerEnabled ? 'on' : ''}`}
              onClick={() =>
                updateSettings({ autoTimerEnabled: !state.settings.autoTimerEnabled })
              }
            >
              {state.settings.autoTimerEnabled ? `AUTO ON · ${secondsToNextAutoTick}s` : 'AUTO OFF'}
            </button>
          </div>

          {lastMatch && (
            <div className="launch-last-ticker">
              <span className="llt-tag">직전 R{lastMatch.round}</span>
              <span>
                <b>{lastMatch.homeName}</b> {lastMatch.homeScore}:{lastMatch.awayScore}{' '}
                <b>{lastMatch.awayName}</b>
              </span>
              <small className="gold">
                MOM {lastMatch.mom.name} ({lastMatch.mom.rating.toFixed(1)})
              </small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
