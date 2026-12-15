import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Flame, Pause, Play, ShieldAlert, Sparkles, Trophy, X, Zap } from 'lucide-react';
import { CLUBS } from '../data/leaguesMeta';
import { SKILLS } from '../data/skills';
import { LIVE_TACTIC_CARDS } from '../engine/matchEngine';
import { playGoalHorn } from '../engine/sound';
import { useGame } from '../store/gameStore';
import { LiveTacticCardId, MatchEvent, MatchResult } from '../types/game';
import { ClubCrest } from './ClubCrest';

const HOME_FORM_DOTS: [number, number][] = [
  [12, 50],
  [28, 18], [24, 39], [24, 61], [28, 82],
  [48, 25], [44, 50], [48, 75],
  [70, 22], [75, 50], [70, 78],
];
const AWAY_FORM_DOTS: [number, number][] = [
  [188, 50],
  [172, 18], [176, 39], [176, 61], [172, 82],
  [152, 25], [156, 50], [152, 75],
  [130, 22], [125, 50], [130, 78],
];

function isHighlightEvent(ev: MatchEvent, idx: number, total: number): boolean {
  return (
    idx === 0 ||
    idx === total - 1 ||
    ev.type === 'GOAL' ||
    ev.type === 'SAVE' ||
    ev.type === 'TACTIC' ||
    ev.type === 'HALFTIME' ||
    Boolean(ev.skillTrigger) ||
    Boolean(ev.skillCounter)
  );
}

export const MatchBroadcastModal: React.FC = () => {
  const { state, liveMatch, liveTacticsUsed, triggerLiveTacticCard, closeLiveMatch, updateSettings } = useGame();
  const [cursor, setCursor] = useState(1);
  const [paused, setPaused] = useState(false);
  const [highlightOnly, setHighlightOnly] = useState(false);
  const [keyMomentDismissed, setKeyMomentDismissed] = useState(false);
  const [keyPauseFired, setKeyPauseFired] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  const speed = state?.settings.broadcastSpeed ?? 2;
  const pauseAtKeyMoment = Boolean(state?.settings.broadcastPauseAtKeyMoment);

  useEffect(() => {
    setCursor(1);
    setPaused(false);
    setKeyMomentDismissed(false);
    setKeyPauseFired(false);
  }, [liveMatch?.id]);

  useEffect(() => {
    if (!liveMatch || paused) return;
    if (cursor >= liveMatch.events.length) return;

    let nextCursor = Math.min(liveMatch.events.length, cursor + 1);
    if (highlightOnly) {
      let found = liveMatch.events.length;
      for (let i = cursor; i < liveMatch.events.length; i++) {
        if (isHighlightEvent(liveMatch.events[i], i, liveMatch.events.length)) {
          found = i + 1;
          break;
        }
      }
      nextCursor = found;
    }

    const ms = highlightOnly
      ? speed === 4
        ? 340
        : speed === 2
        ? 680
        : 1100
      : speed === 4
      ? 220
      : speed === 2
      ? 480
      : 900;
    const timer = setTimeout(() => {
      setCursor(nextCursor);
    }, ms);
    return () => clearTimeout(timer);
  }, [liveMatch, cursor, paused, speed, highlightOnly]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [cursor]);

  useEffect(() => {
    if (!liveMatch || paused || cursor <= 1) return;
    const ev = liveMatch.events[cursor - 1];
    if (ev?.type === 'GOAL') {
      playGoalHorn(state?.settings.soundEnabled !== false);
    }
  }, [cursor, paused, liveMatch, state?.settings.soundEnabled]);

  const visibleEvents = useMemo(
    () => (liveMatch ? liveMatch.events.slice(0, cursor) : []),
    [liveMatch, cursor]
  );
  const finished = Boolean(liveMatch && cursor >= liveMatch.events.length);

  // Auto-pause once at a critical turning point when opt-in pause is enabled
  useEffect(() => {
    if (!liveMatch || finished || liveTacticsUsed.length >= 2 || keyMomentDismissed || keyPauseFired || !pauseAtKeyMoment) {
      return;
    }
    const ev = liveMatch.events[cursor - 1];
    if (!ev || ev.minute < 20 || ev.minute > 84) return;
    const mySideCheck = liveMatch.isPlayerHome ? 'home' : 'away';
    const mySc = liveMatch.isPlayerHome ? ev.homeScore : ev.awayScore;
    const opSc = liveMatch.isPlayerHome ? ev.awayScore : ev.homeScore;
    const turningPoint =
      ev.type === 'HALFTIME' ||
      (ev.type === 'GOAL' && ev.side !== mySideCheck) ||
      (ev.minute >= 60 && ev.minute <= 74 && Math.abs(mySc - opSc) <= 1);
    if (turningPoint) {
      setPaused(true);
      setKeyPauseFired(true);
    }
  }, [liveMatch, cursor, finished, liveTacticsUsed, keyMomentDismissed, keyPauseFired, pauseAtKeyMoment]);

  // Compute progressive stats from visible events
  const liveBox = useMemo(() => {
    if (!liveMatch) return null;
    let hShots = 0, aShots = 0, hSot = 0, aSot = 0, hTrig = 0, aTrig = 0;
    for (const ev of visibleEvents) {
      if (ev.type === 'GOAL' || ev.type === 'SAVE' || ev.type === 'MISS') {
        if (ev.side === 'home') hShots++;
        else if (ev.side === 'away') aShots++;
        if (ev.type !== 'MISS') {
          if (ev.side === 'home') hSot++;
          else if (ev.side === 'away') aSot++;
        }
      }
      if (ev.skillTrigger) {
        if (ev.skillTrigger.side === 'home') hTrig++;
        else aTrig++;
      }
    }
    return finished
      ? { home: liveMatch.homeStats, away: liveMatch.awayStats }
      : {
          home: { ...liveMatch.homeStats, shots: hShots, shotsOnTarget: hSot, skillTriggers: hTrig },
          away: { ...liveMatch.awayStats, shots: aShots, shotsOnTarget: aSot, skillTriggers: aTrig },
        };
  }, [visibleEvents, finished, liveMatch]);

  if (!liveMatch || !liveBox) return null;

  const latest: MatchEvent = visibleEvents[visibleEvents.length - 1] || liveMatch.events[0];
  const mySide = liveMatch.isPlayerHome ? 'home' : 'away';
  const myScore = liveMatch.isPlayerHome ? latest.homeScore : latest.awayScore;
  const opScore = liveMatch.isPlayerHome ? latest.awayScore : latest.homeScore;

  const usedSet = new Set(liveTacticsUsed);
  const tacticsRemaining = Math.max(0, 2 - liveTacticsUsed.length);

  const recommendedTacticId: LiveTacticCardId = (() => {
    const rawOrder: LiveTacticCardId[] =
      myScore < opScore
        ? ['ALL_OUT_ATTACK', 'SUPER_SUB_JOKER', 'SKILL_OVERDRIVE', 'COUNTER_STRIKE', 'PARK_THE_BUS']
        : myScore > opScore && latest.minute >= 58
        ? ['PARK_THE_BUS', 'COUNTER_STRIKE', 'SKILL_OVERDRIVE', 'SUPER_SUB_JOKER', 'ALL_OUT_ATTACK']
        : myScore === opScore && latest.minute >= 55
        ? ['SUPER_SUB_JOKER', 'COUNTER_STRIKE', 'SKILL_OVERDRIVE', 'ALL_OUT_ATTACK', 'PARK_THE_BUS']
        : ['COUNTER_STRIKE', 'SKILL_OVERDRIVE', 'SUPER_SUB_JOKER', 'ALL_OUT_ATTACK', 'PARK_THE_BUS'];
    return rawOrder.find((id) => !usedSet.has(id)) || 'SKILL_OVERDRIVE';
  })();

  const isKeyMomentWindow =
    !finished &&
    tacticsRemaining > 0 &&
    !keyMomentDismissed &&
    latest.minute >= 15 &&
    latest.minute <= 85 &&
    (latest.type === 'HALFTIME' ||
      (latest.type === 'GOAL' && latest.side !== mySide) ||
      (latest.minute >= 58 && latest.minute <= 76 && Math.abs(myScore - opScore) <= 1));

  const latestTacticCard =
    LIVE_TACTIC_CARDS.find((c) => latest.text.includes(c.name)) ||
    LIVE_TACTIC_CARDS.find((c) => c.id === liveTacticsUsed[liveTacticsUsed.length - 1]);
  const timelineEvents = visibleEvents.filter(
    (ev) => ev.type === 'GOAL' || ev.type === 'SAVE' || ev.type === 'TACTIC' || ev.type === 'HALFTIME'
  );

  const ball = latest.ballZone || { x: 50, y: 50 };
  const homeColor = CLUBS[liveMatch.homeClubId]?.primary || '#e2c16b';
  const rawAwayColor = CLUBS[liveMatch.awayClubId]?.primary || '#38bdf8';
  const awayColor = rawAwayColor === homeColor ? '#38bdf8' : rawAwayColor;

  return (
    <div className="modal-backdrop">
      <div className="modal-panel modal-xl broadcast-modal">
        <header
          className="broadcast-top"
          style={
            {
              '--home-c': homeColor,
              '--away-c': awayColor,
            } as React.CSSProperties
          }
        >
          <div className="bc-badge-row">
            <div className="row-btns">
              <span className="bc-mode-pill">
                {liveMatch.mode === 'LEAGUE' ? `리그 ${liveMatch.round}라운드` : liveMatch.mode === 'CUP' ? '시즌 컵' : '친선 경기'}
              </span>
              {liveMatch.rivalry && (
                <span className="derby-pill">
                  🔥 {liveMatch.rivalry.name} (+{liveMatch.rivalry.bpBonusPct}% BP)
                </span>
              )}
            </div>
            <span className="bc-min">{finished ? 'FULL TIME' : `${latest.minute}'`}</span>
          </div>

          <div className="bc-scoreboard">
            <div className={`bc-team ${liveMatch.isPlayerHome ? 'me' : ''}`}>
              <ClubCrest clubId={liveMatch.homeClubId} size="md" />
              <b>{liveMatch.homeName}</b>
            </div>
            <div className="bc-score-box">
              <span>{latest.homeScore}</span>
              <em>:</em>
              <span>{latest.awayScore}</span>
              {finished && liveMatch.pkScore && (
                <small className="bc-pk-sub">
                  (PK {liveMatch.pkScore[0]}:{liveMatch.pkScore[1]})
                </small>
              )}
            </div>
            <div className={`bc-team right ${!liveMatch.isPlayerHome ? 'me' : ''}`}>
              <b>{liveMatch.awayName}</b>
              <ClubCrest clubId={liveMatch.awayClubId} size="md" />
            </div>
          </div>

          <div className="bc-mini-stats">
            <span>슈팅 {liveBox.home.shots} : {liveBox.away.shots}</span>
            <span>유효슈팅 {liveBox.home.shotsOnTarget} : {liveBox.away.shotsOnTarget}</span>
            <span>점유율 {liveBox.home.possession}% : {liveBox.away.possession}%</span>
            <span>스킬 발동 {liveBox.home.skillTriggers} : {liveBox.away.skillTriggers}</span>
          </div>
        </header>

        <div className="bc-body">
        {/* 2D Live Pitch */}
        <div className="bc-pitch-wrap">
          <img src="/art/pitch-turf.png" alt="" className="bc-pitch-turf" draggable={false} />
          <svg viewBox="0 0 200 100" className="bc-pitch-svg" aria-hidden="true">
            <rect width="200" height="100" fill="rgba(5, 18, 12, 0.28)" />
            <g fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth="0.85">
              <rect x="4" y="4" width="192" height="92" />
              <line x1="100" y1="4" x2="100" y2="96" />
              <circle cx="100" cy="50" r="13" />
              <circle cx="100" cy="50" r="1.2" fill="rgba(255,255,255,0.6)" />
              <rect x="4" y="23" width="24" height="54" />
              <rect x="4" y="36" width="9" height="28" />
              <path d="M28 40 A11 11 0 0 1 28 60" />
              <circle cx="19" cy="50" r="0.9" fill="rgba(255,255,255,0.5)" />
              <rect x="172" y="23" width="24" height="54" />
              <rect x="187" y="36" width="9" height="28" />
              <path d="M172 40 A11 11 0 0 0 172 60" />
              <circle cx="181" cy="50" r="0.9" fill="rgba(255,255,255,0.5)" />
            </g>
            {(() => {
              const bx = ball.x * 1.9 + 5;
              const by = ball.y * 0.9 + 5;
              const shiftX = (bx - 100) * 0.14;
              const shiftY = (by - 50) * 0.1;
              return (
                <>
                  {HOME_FORM_DOTS.map(([hx, hy], idx) => (
                    <circle
                      key={`hp_${idx}`}
                      cx={Math.max(7, Math.min(193, idx === 0 ? hx : hx + shiftX))}
                      cy={Math.max(8, Math.min(92, idx === 0 ? hy : hy + shiftY))}
                      r="2.3"
                      fill={homeColor}
                      stroke="#ffffff"
                      strokeWidth="0.7"
                      className="bc-player-dot"
                    />
                  ))}
                  {AWAY_FORM_DOTS.map(([ax, ay], idx) => (
                    <circle
                      key={`ap_${idx}`}
                      cx={Math.max(7, Math.min(193, idx === 0 ? ax : ax + shiftX))}
                      cy={Math.max(8, Math.min(92, idx === 0 ? ay : ay + shiftY))}
                      r="2.3"
                      fill={awayColor}
                      stroke="#0f172a"
                      strokeWidth="0.7"
                      className="bc-player-dot"
                    />
                  ))}
                  <circle cx={bx} cy={by} r="6.4" fill="rgba(255,255,255,0.28)" className="bc-ball-halo" />
                  <circle
                    cx={bx}
                    cy={by}
                    r="3.2"
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth="1"
                    className="bc-ball"
                  />
                </>
              );
            })()}
          </svg>

          {/* Dramatic Broadcast Cut-In Flash for GOAL / SAVE / TACTIC */}
          {latest.type === 'GOAL' && (
            <div
              key={`cutin_${cursor}`}
              className={`bc-cutin ${latest.side === mySide ? 'is-goal-me' : 'is-goal-opp'}`}
            >
              <strong>⚽ GOAL! {latest.minute}&apos;</strong>
              <span>
                {latest.actorName || (latest.side === 'home' ? liveMatch.homeName : liveMatch.awayName)}
                {latest.assistName ? ` · 도움 ${latest.assistName}` : ''}
              </span>
            </div>
          )}
          {latest.type === 'SAVE' && (
            <div key={`cutin_${cursor}`} className="bc-cutin is-save">
              <strong>🧤 SUPER SAVE! {latest.minute}&apos;</strong>
              <span>{latest.defenderName || latest.actorName || '골키퍼'} 결정적 선방!</span>
            </div>
          )}
          {latest.type === 'TACTIC' && (
            <div key={`cutin_${cursor}`} className="bc-cutin is-tactic">
              <strong>📋 감독 작전 타임 발동! {latest.minute}&apos;</strong>
              <span>{latestTacticCard?.name || '실시간 전술 변화'}</span>
            </div>
          )}

          {/* Skill Clash Banner */}
          {(latest.skillTrigger || latest.skillCounter) && (
            <div className="bc-skill-clash">
              {latest.skillTrigger && (
                <div className="clash-chip atk">
                  <Sparkles size={13} />
                  <b>{latest.skillTrigger.playerName}</b>
                  <span>
                    {SKILLS[latest.skillTrigger.skillId]?.name} Lv.{latest.skillTrigger.level}
                  </span>
                </div>
              )}
              {latest.skillTrigger && latest.skillCounter && (
                <span className="clash-vs-pill">VS</span>
              )}
              {latest.skillCounter && (
                <div className={`clash-chip def ${latest.skillCounter.won ? 'won' : 'lost'}`}>
                  <ShieldAlert size={13} />
                  <b>{latest.skillCounter.playerName}</b>
                  <span>
                    {SKILLS[latest.skillCounter.skillId]?.name} {latest.skillCounter.won ? '카운터 성공!' : '돌파 허용'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 90-Minute Match Momentum & Event Timeline Bar */}
        <div className="bc-timeline-bar" aria-label="90분 경기 타임라인">
          <div className="bc-tl-track">
            <div
              className="bc-tl-progress"
              style={{ width: `${Math.min(100, Math.round((latest.minute / 90) * 100))}%` }}
            />
            <span className="bc-tl-mark" style={{ left: '50%' }} title="하프타임 (45')">
              HT
            </span>
            <span className="bc-tl-mark" style={{ left: '78%' }} title="클러치 구간 (70'+)">
              70&apos;
            </span>
            {timelineEvents.map((ev) => {
              const leftPct = Math.min(97, Math.max(3, Math.round((ev.minute / 90) * 100)));
              const kind = ev.type.toLowerCase();
              const icon =
                ev.type === 'GOAL' ? '⚽' : ev.type === 'SAVE' ? '🧤' : ev.type === 'TACTIC' ? '📋' : '⏸';
              return (
                <span
                  key={`pin_${ev.id}`}
                  className={`bc-tl-pin kind-${kind} side-${ev.side}`}
                  style={{ left: `${leftPct}%` }}
                  title={`${ev.minute}' ${ev.text}`}
                >
                  {icon}
                </span>
              );
            })}
          </div>
          <div className="bc-tl-meta">
            <span>0&apos;</span>
            <b>현재 {latest.minute}&apos;</b>
            <span>90&apos;</span>
          </div>
        </div>

        {/* Low-fatigue 1-Click Manager Tactic Card Strip (Up to 2x per match) */}
        {!finished && (
          <div className={`bc-tactic-bar ${isKeyMomentWindow ? 'is-key-moment' : ''}`}>
            <div className="bc-tactic-head">
              <span>
                <Zap size={13} /> 감독 작전 카드 · 남은 횟수 <b>{tacticsRemaining}/2</b>{' '}
                {isKeyMomentWindow ? (
                  <b className="gold">· ⚡ 핵심 분기점! 추천 원클릭 개입</b>
                ) : (
                  <small className="muted">(경기당 최대 2회·누적 적용)</small>
                )}
              </span>
              <div className="row-btns">
                {isKeyMomentWindow && tacticsRemaining > 0 && latest.minute >= 10 && latest.minute <= 86 && (
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    onClick={() => {
                      setPaused(false);
                      triggerLiveTacticCard(recommendedTacticId, cursor);
                    }}
                  >
                    ★ 추천 발동: {LIVE_TACTIC_CARDS.find((c) => c.id === recommendedTacticId)?.name}
                  </button>
                )}
                {paused && keyPauseFired && tacticsRemaining > 0 && (
                  <button
                    type="button"
                    className="chip-btn sm active"
                    onClick={() => {
                      setKeyMomentDismissed(true);
                      setPaused(false);
                    }}
                  >
                    개입 없이 계속 ▶
                  </button>
                )}
                <button
                  type="button"
                  className={`chip-btn sm ${pauseAtKeyMoment ? 'active' : ''}`}
                  title="후반 분기점이나 실점 시 일시정지로 작전 타이밍 알림"
                  onClick={() => updateSettings({ broadcastPauseAtKeyMoment: !pauseAtKeyMoment })}
                >
                  분기점 정지 {pauseAtKeyMoment ? 'ON' : 'OFF'}
                </button>
                {liveTacticsUsed.length > 0 && (
                  <span className="bc-tactic-done">
                    발동 ({liveTacticsUsed.length}/2):{' '}
                    {liveTacticsUsed
                      .map((id) => LIVE_TACTIC_CARDS.find((c) => c.id === id)?.name || id)
                      .join(' + ')}
                  </span>
                )}
              </div>
            </div>
            <div className="bc-tactic-btns">
              {LIVE_TACTIC_CARDS.map((card) => {
                const isActive = usedSet.has(card.id);
                const isRec = tacticsRemaining > 0 && !isActive && isKeyMomentWindow && card.id === recommendedTacticId;
                const canUse = tacticsRemaining > 0 && !isActive && latest.minute >= 10 && latest.minute <= 86;
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`bc-tactic-btn ${isActive ? 'active' : ''} ${isRec ? 'is-recommended' : ''}`}
                    disabled={!canUse}
                    title={card.effectText}
                    onClick={() => {
                      setPaused(false);
                      triggerLiveTacticCard(card.id, cursor);
                    }}
                  >
                    <b>
                      {isRec ? '★ ' : ''}
                      {card.name}
                    </b>
                    <small style={{ color: card.color }}>{card.shortTag}</small>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Play-by-Play Commentary */}
        <div className="bc-feed" ref={feedRef}>
          {visibleEvents.map((ev) => (
            <div key={ev.id} className={`bc-ev type-${ev.type.toLowerCase()} side-${ev.side}`}>
              <span className="ev-min">{ev.minute}'</span>
              <span className="ev-txt">{ev.text}</span>
            </div>
          ))}
        </div>

        {/* Post-match summary when finished */}
        {finished && (
          <div className="bc-summary">
            <div className="bc-sum-top">
              {(() => {
                const pkMy = liveMatch.pkScore ? (liveMatch.isPlayerHome ? liveMatch.pkScore[0] : liveMatch.pkScore[1]) : 0;
                const pkOp = liveMatch.pkScore ? (liveMatch.isPlayerHome ? liveMatch.pkScore[1] : liveMatch.pkScore[0]) : 0;
                const won = myScore > opScore || (myScore === opScore && pkMy > pkOp);
                const lost = myScore < opScore || (myScore === opScore && pkMy < pkOp);
                return (
                  <span className={`res-pill ${won ? 'win' : lost ? 'lose' : 'draw'}`}>
                    {won
                      ? liveMatch.pkScore && myScore === opScore
                        ? '승리 (PK)'
                        : '승리'
                      : lost
                      ? liveMatch.pkScore && myScore === opScore
                        ? '패배 (PK)'
                        : '패배'
                      : '무승부'}
                  </span>
                );
              })()}
              <span className="mom-pill">
                <Trophy size={14} /> MOM: <b>{liveMatch.mom.name}</b> ({liveMatch.mom.rating.toFixed(1)})
              </span>
              <span className="rew-pill">
                보상: <b>+{liveMatch.rewardBp.toLocaleString()} BP</b> · <b>+{liveMatch.rewardGems} 젬</b>
              </span>
            </div>
            <PlayerPerformancesRow match={liveMatch} mySide={mySide} />
          </div>
        )}
        </div>

        <footer className="bc-controls">
          {!finished ? (
            <>
              <div className="speed-group">
                {([1, 2, 4] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    className={`chip-btn ${speed === sp ? 'active' : ''}`}
                    onClick={() => updateSettings({ broadcastSpeed: sp })}
                  >
                    {sp}x
                  </button>
                ))}
                <button
                  type="button"
                  className={`chip-btn bc-highlight-btn ${highlightOnly ? 'active' : ''}`}
                  title="골 · 슈퍼 세이브 · 스킬 충돌 장면만 빠르게 감상"
                  onClick={() => setHighlightOnly((h) => !h)}
                >
                  <Flame size={13} /> 하이라이트만
                </button>
              </div>
              <button type="button" className="btn btn-secondary" onClick={() => setPaused((p) => !p)}>
                {paused ? <Play size={16} /> : <Pause size={16} />} {paused ? '재개' : '일시정지'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setCursor(liveMatch.events.length)}
              >
                <FastForward size={16} /> 결과 바로 보기
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary btn-block" onClick={closeLiveMatch}>
              <X size={16} /> 확인하고 돌아가기
            </button>
          )}
        </footer>
      </div>
    </div>
  );
};

const PlayerPerformancesRow: React.FC<{ match: MatchResult; mySide: 'home' | 'away' }> = ({ match, mySide }) => {
  const players = (mySide === 'home' ? match.homePlayers : match.awayPlayers)
    .slice()
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);

  return (
    <div className="bc-ratings-row">
      {players.map((p) => (
        <div key={p.playerId} className="bc-rat-chip">
          <span className={`rat-score ${p.rating >= 8.0 ? 'hi' : p.rating >= 7.0 ? 'mid' : ''}`}>
            {p.rating.toFixed(1)}
          </span>
          <div className="rat-meta">
            <b>{p.name}</b>
            <small>
              {p.goals > 0 ? `${p.goals}골 ` : ''}
              {p.assists > 0 ? `${p.assists}도움 ` : ''}
              {p.saves > 0 ? `${p.saves}선방 ` : ''}
              {p.tackles > 0 && p.goals === 0 ? `${p.tackles}태클` : ''}
            </small>
          </div>
        </div>
      ))}
    </div>
  );
};
