// Lightweight zero-asset Web Audio synthesizer for UI, packs, enhancement & match goal chimes.

let audioCtx: AudioContext | null = null;

function getCtx(enabled?: boolean): AudioContext | null {
  if (enabled === false) return null;
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  offsetSec = 0,
  type: OscillatorType = 'triangle',
  gainPeak = 0.08,
  freqEnd?: number
) {
  try {
    const start = ctx.currentTime + offsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // ignore Web Audio autoplay or context limits
  }
}

export function playClick(enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  tone(ctx, 560, 0.045, 0, 'sine', 0.04, 720);
}

export function playPackFlip(enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  tone(ctx, 392, 0.08, 0, 'triangle', 0.05, 587);
}

export function playWalkoutTease(stage: 0 | 1 | 2, enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  if (stage === 0) {
    tone(ctx, 220, 0.22, 0, 'sine', 0.05, 330);
    tone(ctx, 110, 0.28, 0, 'triangle', 0.05);
  } else if (stage === 1) {
    tone(ctx, 329.63, 0.2, 0, 'triangle', 0.06, 440);
    tone(ctx, 146.83, 0.26, 0, 'sine', 0.05);
  } else {
    tone(ctx, 440, 0.24, 0, 'triangle', 0.07, 587.3);
    tone(ctx, 659.25, 0.2, 0.08, 'sine', 0.06);
  }
}

export function playWalkoutReveal(enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  // Ascending brass-like arpeggio + sub punch
  tone(ctx, 130.8, 0.28, 0, 'sawtooth', 0.05);
  tone(ctx, 392.0, 0.14, 0.02, 'triangle', 0.07);
  tone(ctx, 493.9, 0.14, 0.11, 'triangle', 0.07);
  tone(ctx, 587.3, 0.16, 0.20, 'triangle', 0.08);
  tone(ctx, 784.0, 0.42, 0.30, 'triangle', 0.10);
}

export function playEnhanceCharge(enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  tone(ctx, 220, 0.45, 0, 'sine', 0.06, 620);
}

export function playEnhanceTick(step: number, highTier: boolean, enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  const base = highTier ? 380 + step * 95 : 300 + step * 75;
  tone(ctx, base, 0.09, 0, 'triangle', highTier ? 0.07 : 0.05, base * 1.18);
}

export function playEnhanceSuccess(nextEnh: number, enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  if (nextEnh >= 8) {
    // Gold +8+ grand fanfare
    tone(ctx, 523.25, 0.14, 0, 'triangle', 0.09);
    tone(ctx, 659.25, 0.14, 0.09, 'triangle', 0.09);
    tone(ctx, 783.99, 0.16, 0.18, 'triangle', 0.09);
    tone(ctx, 1046.5, 0.45, 0.27, 'sawtooth', 0.07);
  } else if (nextEnh >= 5) {
    // Silver +5 crisp chord
    tone(ctx, 440, 0.12, 0, 'triangle', 0.08);
    tone(ctx, 554.37, 0.14, 0.08, 'triangle', 0.08);
    tone(ctx, 659.25, 0.32, 0.16, 'triangle', 0.09);
  } else {
    tone(ctx, 523.25, 0.11, 0, 'triangle', 0.07);
    tone(ctx, 659.25, 0.22, 0.08, 'triangle', 0.08);
  }
}

export function playEnhanceFail(protectedUsed: boolean, enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  if (protectedUsed) {
    // Shield block metallic ping
    tone(ctx, 660, 0.14, 0, 'sine', 0.07);
    tone(ctx, 520, 0.18, 0.08, 'sine', 0.06);
  } else {
    tone(ctx, 290, 0.18, 0, 'sawtooth', 0.06, 140);
    tone(ctx, 210, 0.24, 0.14, 'sawtooth', 0.05, 110);
  }
}

export function playGoalHorn(enabled = true) {
  const ctx = getCtx(enabled);
  if (!ctx) return;
  tone(ctx, 349.23, 0.16, 0, 'triangle', 0.08);
  tone(ctx, 440.0, 0.16, 0.10, 'triangle', 0.08);
  tone(ctx, 523.25, 0.36, 0.20, 'triangle', 0.10);
}
