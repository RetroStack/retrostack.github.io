/**
 * Votrax SC-01 Web Audio synthesis.
 *
 * Maps phoneme codes to simple oscillator configurations for approximate
 * speech synthesis. This is intentionally lo-fi — the real SC-01 used
 * formant synthesis which we approximate with filtered oscillators.
 */

import { createLogger } from "@/core/lib/log";

/** Formant frequencies for each phoneme class (Hz) — simplified model */
const VOWEL_FORMANTS: Record<number, [number, number]> = {
  // [F1, F2] approximate formant pairs
  0x00: [600, 1700],  // EH
  0x05: [700, 1100],  // A2
  0x06: [700, 1100],  // A1
  0x08: [600, 1600],  // AH2
  0x09: [300, 2200],  // I3
  0x0a: [300, 2200],  // I2
  0x0b: [300, 2200],  // I1
  0x15: [600, 1600],  // AH1
  0x16: [400, 800],   // OO1
  0x17: [400, 800],   // OO
  0x20: [700, 1100],  // A
  0x21: [700, 1100],  // AY
  0x24: [600, 1600],  // AH
  0x26: [500, 900],   // O
  0x27: [300, 2200],  // I
  0x28: [350, 900],   // U
  0x2c: [400, 2200],  // E
  0x2e: [700, 1700],  // AE
  0x33: [500, 1400],  // UH
  0x3b: [500, 1800],  // EH
};

const log = createLogger("ide");

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  return audioCtx;
}

/**
 * Play a phoneme through Web Audio.
 * Uses simple oscillators with gain envelopes for a rough approximation.
 */
export function playPhoneme(code: number, inflection: boolean, durationMs: number): void {
  try {
    const ctx = getAudioContext();
    if (ctx.state === "suspended") ctx.resume();

    const now = ctx.currentTime;
    const duration = durationMs / 1000;
    const baseFreq = inflection ? 180 : 120; // fundamental pitch

    // Silence/pause phonemes
    if (code === 0x03 || code === 0x3e || code === 0x3f) return;

    const formants = VOWEL_FORMANTS[code];

    if (formants) {
      // Voiced phoneme — oscillator at fundamental + formant filtering
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(baseFreq, now);

      // Simple bandpass approximation using a gain-modulated pair
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
      gain.gain.setValueAtTime(0.08, now + duration - 0.01);
      gain.gain.linearRampToValueAtTime(0, now + duration);

      // Low-pass filter to tame harmonics
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(formants[0], now);
      filter.Q.setValueAtTime(2, now);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } else {
      // Unvoiced/consonant phoneme — filtered noise
      const bufferSize = Math.ceil(ctx.sampleRate * duration);
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.005);
      gain.gain.setValueAtTime(0.04, now + duration - 0.005);
      gain.gain.linearRampToValueAtTime(0, now + duration);

      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(2000, now);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      source.start(now);
      source.stop(now + duration);
    }
  } catch (e) {
    // No audio here, or the browser will not start it: the speech is skipped and the machine goes on.
    log.warnOnce("votrax-audio", "the Votrax speech could not be played, so it is skipped", e);
  }
}
