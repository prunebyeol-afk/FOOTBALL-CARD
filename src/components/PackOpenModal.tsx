import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, ShieldCheck, Sparkles, Unlock, X, Zap } from 'lucide-react';
import { CARD_CLASS_META, CLUBS } from '../data/leaguesMeta';
import { SKILLS } from '../data/skills';
import { getCardMarketPrice } from '../engine/market';
import { playPackFlip, playWalkoutReveal, playWalkoutTease } from '../engine/sound';
import { useGame } from '../store/gameStore';
import { OwnedCard } from '../types/game';
import { ClubCrest } from './ClubCrest';
import { PlayerCard } from './PlayerCard';

export const PackOpenModal: React.FC = () => {
  const {
    state,
    codexReport,
    packReveal,
    closePackReveal,
    inspectCard,
    toggleLockCard,
    sellCardInstant,
    sellCardsInstantBulk,
  } = useGame();
  const [revealedCount, setRevealedCount] = useState(0);
  const [walkoutStage, setWalkoutStage] = useState<0 | 1 | 2 | 3>(0);

  const soundOn = state?.settings.soundEnabled !== false;
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const flipIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAnimTimers = () => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
    if (flipIntervalRef.current) {
      clearInterval(flipIntervalRef.current);
      flipIntervalRef.current = null;
    }
  };

  useEffect(() => {
    clearAnimTimers();
    if (!packReveal) {
      setRevealedCount(0);
      setWalkoutStage(0);
      return;
    }
    const top = packReveal.templates[0];
    const hasWalkout = Boolean(
      top &&
        (top.cardClass === 'ICON' ||
          top.cardClass === 'BALLON' ||
          top.cardClass === 'PRIME' ||
          top.cardClass === 'UCL_HERO' ||
          top.cardClass === 'MVP' ||
          top.ovr >= 91)
    );
    if (state?.settings.fastAnim) {
      setWalkoutStage(3);
      setRevealedCount(packReveal.templates.length);
      if (hasWalkout) playWalkoutReveal(soundOn);
      return;
    }

    setRevealedCount(0);
    setWalkoutStage(hasWalkout ? 0 : 3);
    const stepMs = packReveal.templates.length > 10 ? 55 : 210;

    const startCardFlips = () => {
      flipIntervalRef.current = setInterval(() => {
        setRevealedCount((n) => {
          if (!packReveal || n >= packReveal.templates.length) {
            if (flipIntervalRef.current) {
              clearInterval(flipIntervalRef.current);
              flipIntervalRef.current = null;
            }
            return n;
          }
          playPackFlip(soundOn);
          return n + 1;
        });
      }, stepMs);
    };

    if (hasWalkout) {
      playWalkoutTease(0, soundOn);
      timersRef.current.push(
        setTimeout(() => {
          setWalkoutStage(1);
          playWalkoutTease(1, soundOn);
        }, 420)
      );
      timersRef.current.push(
        setTimeout(() => {
          setWalkoutStage(2);
          playWalkoutTease(2, soundOn);
        }, 840)
      );
      timersRef.current.push(
        setTimeout(() => {
          setWalkoutStage(3);
          playWalkoutReveal(soundOn);
          startCardFlips();
        }, 1240)
      );
    } else {
      startCardFlips();
    }

    return clearAnimTimers;
  }, [packReveal, state?.settings.fastAnim, soundOn]);

  const cardByUid = useMemo(() => {
    const map = new Map<string, OwnedCard>();
    if (!state) return map;
    for (const c of state.cards) map.set(c.uid, c);
    return map;
  }, [state]);

  if (!packReveal || !state) return null;

  const topCard = packReveal.templates[0];
  const isWalkout = Boolean(
    topCard &&
      (topCard.cardClass === 'ICON' ||
        topCard.cardClass === 'BALLON' ||
        topCard.cardClass === 'PRIME' ||
        topCard.cardClass === 'UCL_HERO' ||
        topCard.cardClass === 'MVP' ||
        topCard.ovr >= 91)
  );
  const isCompact = packReveal.templates.length > 8;
  const protCount = packReveal.bonusProtCount ?? (packReveal.bonusProtTicket ? 1 : 0);
  const sellBonus = (codexReport?.buffs.marketSellBonusPct || 0) / 100;
  const sellMult = Math.min(0.99, 0.9 + sellBonus);

  const revealAllInstant = () => {
    clearAnimTimers();
    setWalkoutStage(3);
    setRevealedCount(packReveal.templates.length);
  };

  let newCodexCount = 0;
  let ownedRemaining = 0;
  const bulkSellUids: string[] = [];
  let bulkSellTotalBp = 0;

  if (packReveal.items) {
    for (const item of packReveal.items) {
      if (item.isNewCodex) newCodexCount += 1;
      const owned = cardByUid.get(item.uid);
      if (!owned) continue;
      ownedRemaining += 1;
      if (!owned.locked && owned.enh <= 1 && !item.isNewCodex && item.template.cardClass === 'SEASON' && item.template.ovr <= 82) {
        const fullPrice = getCardMarketPrice(item.template, owned.enh, state.marketTrends, state.marketTheme);
        bulkSellTotalBp += Math.round((fullPrice * sellMult) / 100) * 100;
        bulkSellUids.push(owned.uid);
      }
    }
  }

  return (
    <div className="modal-backdrop" onClick={closePackReveal}>
      <div className="modal-panel modal-lg pack-reveal-modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div>
            <span className="modal-sub">SCOUT PACK OPENED</span>
            <h2>
              <Sparkles size={18} /> {packReveal.packName}
            </h2>
          </div>
          <div className="pack-head-right">
            {revealedCount < packReveal.templates.length && (
              <button type="button" className="btn btn-xs btn-secondary" onClick={revealAllInstant}>
                <Zap size={13} /> 즉시 전체 공개
              </button>
            )}
            <button type="button" className="icon-btn" onClick={closePackReveal} aria-label="닫기">
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="modal-body">
          {isWalkout && (
            <div className={`walkout-banner walkout-cinema stage-${walkoutStage}`}>
              <div className="wo-steps">
                <span className={walkoutStage >= 0 ? 'on' : ''}>1. 국적·클래스</span>
                <span className={walkoutStage >= 1 ? 'on' : ''}>2. 구단·포지션</span>
                <span className={walkoutStage >= 2 ? 'on' : ''}>3. OVR·고유스킬</span>
                <span className={walkoutStage >= 3 ? 'on' : ''}>★ 영웅 등장</span>
              </div>
              {walkoutStage === 0 && (
                <div className="wo-stage-body">
                  <small>NATIONALITY &amp; CLASS</small>
                  <b>
                    {topCard.nation} · {CARD_CLASS_META[topCard.cardClass].name}
                  </b>
                </div>
              )}
              {walkoutStage === 1 && (
                <div className="wo-stage-body wo-mid">
                  <ClubCrest clubId={topCard.clubId} size="md" />
                  <div>
                    <small>{topCard.season} ERA</small>
                    <b>
                      {CLUBS[topCard.clubId]?.name || topCard.clubId} · {topCard.pos}
                    </b>
                  </div>
                </div>
              )}
              {walkoutStage === 2 && (
                <div className="wo-stage-body">
                  <small>SIGNATURE TEASE</small>
                  <b>
                    OVR {topCard.ovr} · {SKILLS[topCard.skillId]?.name || topCard.skillId}
                  </b>
                </div>
              )}
              {walkoutStage >= 3 && (
                <div className="wo-stage-body wo-mid">
                  <ClubCrest clubId={topCard.clubId} size="sm" />
                  <div>
                    <small>★ WALKOUT HERO</small>
                    <b>
                      {topCard.name} ({CARD_CLASS_META[topCard.cardClass].name} · OVR {topCard.ovr})
                    </b>
                  </div>
                </div>
              )}
            </div>
          )}

          {protCount > 0 && (
            <div className="prot-bonus-banner">
              <ShieldCheck size={16} /> 보너스 획득: <b>강화 보호권 +{protCount}개</b>!
            </div>
          )}

          {packReveal.items && revealedCount >= packReveal.templates.length && (
            <div className="pack-summary-bar">
              <span>
                총 <b>{packReveal.templates.length}장</b> 개봉
              </span>
              <span>
                신규 도감 <b className="emerald">{newCodexCount}장</b>
              </span>
              <span>
                보관함 유지 <b>{ownedRemaining}장</b>
              </span>
            </div>
          )}

          <div className={`pack-reveal-grid ${isCompact ? 'compact' : ''}`}>
            {packReveal.templates.map((tpl, i) => {
              const shown = i < revealedCount;
              const item = packReveal.items?.[i];
              const owned = item ? cardByUid.get(item.uid) : undefined;
              const fullPrice = getCardMarketPrice(
                tpl,
                owned?.enh ?? item?.enh ?? 1,
                state.marketTrends,
                state.marketTheme
              );
              const netSellBp = Math.round((fullPrice * sellMult) / 100) * 100;

              return (
                <div key={item?.uid || `${tpl.id}_${i}`} className={`pack-slot ${shown ? 'shown' : 'hidden-slot'}`}>
                  {shown ? (
                    <>
                      {item && (
                        <div className="pack-slot-flags">
                          {item.isNewCodex ? (
                            <span className="pack-new-badge">NEW 도감</span>
                          ) : (
                            <span className="pack-dup-badge">중복</span>
                          )}
                        </div>
                      )}
                      <PlayerCard
                        template={tpl}
                        card={owned}
                        size={isCompact ? 'sm' : 'md'}
                        onClick={() =>
                          inspectCard(owned ? { uid: owned.uid, templateId: tpl.id } : { templateId: tpl.id })
                        }
                      />
                      {item ? (
                        owned ? (
                          <div className="pack-slot-actions">
                            <button
                              type="button"
                              className={`btn btn-xs ${owned.locked ? 'btn-primary' : 'btn-ghost'}`}
                              onClick={() => toggleLockCard(owned.uid)}
                              title={owned.locked ? '잠금 해제' : '카드 잠금'}
                              aria-label={owned.locked ? `${tpl.name} 잠금 해제` : `${tpl.name} 잠금`}
                            >
                              {owned.locked ? <Lock size={12} /> : <Unlock size={12} />}
                            </button>
                            <button
                              type="button"
                              className="btn btn-xs btn-secondary"
                              disabled={owned.locked}
                              onClick={() => sellCardInstant(owned.uid)}
                              title={owned.locked ? '잠금 해제 후 판매 가능' : '즉시 판매'}
                            >
                              +{netSellBp.toLocaleString()}
                            </button>
                          </div>
                        ) : (
                          <span className="pack-sold-pill">판매 완료</span>
                        )
                      ) : (
                        <span className="pack-price-lbl">{fullPrice.toLocaleString()} BP</span>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      className="pack-card-back"
                      onClick={revealAllInstant}
                      aria-label="클릭하여 즉시 모두 공개"
                      title="클릭하여 즉시 모두 공개"
                    >
                      <img src="/art/pack-gold.png" alt="" className="pack-back-img" draggable={false} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <footer className="modal-footer">
          {revealedCount < packReveal.templates.length ? (
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={revealAllInstant}
            >
              모두 즉시 공개 ({packReveal.templates.length}장)
            </button>
          ) : (
            <div className="pack-footer-actions">
              {bulkSellUids.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => sellCardsInstantBulk(bulkSellUids)}
                >
                  중복·저OVR(≤82) 일괄 판매 ({bulkSellUids.length}장 · +{bulkSellTotalBp.toLocaleString()} BP)
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={closePackReveal}>
                보관함에 수령 완료
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
};
