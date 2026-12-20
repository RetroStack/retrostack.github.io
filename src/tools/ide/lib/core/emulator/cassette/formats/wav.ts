/**
 * WAV file format parser — PCM audio tape recordings.
 *
 * Standard RIFF/WAVE format containing raw audio samples from
 * cassette tape recordings. Format-agnostic — works with any system.
 *
 * Decode: zero-crossing detection with hysteresis to extract transitions.
 * Encode: synthesize square wave audio from transitions.
 *
 * Supported: 8-bit unsigned PCM, 16-bit signed LE PCM, mono and stereo.
 *
 * Structure:
 *   RIFF header: "RIFF" + file size + "WAVE"
 *   fmt chunk: format details (sample rate, bit depth, channels)
 *   data chunk: raw PCM samples
 *
 * Systems: Cross-platform — any cassette recording.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";

import { readU16, readU32 } from "./bytes";
import { assertTapeDuration } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";

function readI16(data: Uint8Array, offset: number): number {
  const val = data[offset] | (data[offset + 1] << 8);
  return val >= 0x8000 ? val - 0x10000 : val;
}

function matchTag(data: Uint8Array, offset: number, tag: string): boolean {
  for (let i = 0; i < tag.length; i++) {
    if (data[offset + i] !== tag.charCodeAt(i)) return false;
  }
  return true;
}

interface WavInfo {
  sampleRate: number;
  bitsPerSample: number;
  numChannels: number;
  dataOffset: number;
  dataSize: number;
}

function parseWavHeader(data: Uint8Array): WavInfo | null {
  if (data.length < 44) return null;
  if (!matchTag(data, 0, "RIFF")) return null;
  if (!matchTag(data, 8, "WAVE")) return null;

  let sampleRate = 0;
  let bitsPerSample = 0;
  let numChannels = 0;
  let dataOffset = 0;
  let dataSize = 0;

  // Scan chunks. Every bound here guards a hostile or truncated file: a corrupt size
  // could otherwise stall the loop or walk `offset` backwards forever.
  let offset = 12;
  while (offset + 8 <= data.length) {
    const chunkSize = readU32(data, offset + 4);
    if (matchTag(data, offset, "data")) {
      // The data is the last thing that matters, and its declared size is the
      // one most often wrong: a recording cut short says more than is there,
      // and a recorder that streams writes 0 or FFFFFFFFH and never comes
      // back. Asked before the bounds test below, which threw such a chunk
      // out unseen: the recording then decoded to no audio at all.
      dataOffset = offset + 8;
      const present = data.length - dataOffset;
      dataSize = chunkSize === 0 || chunkSize > present ? present : chunkSize;
      break;
    }
    if (chunkSize <= 0 || offset + 8 + chunkSize > data.length) {
      // Truncated or nonsensical chunk — stop rather than seek past the end.
      break;
    }

    if (matchTag(data, offset, "fmt ")) {
      // bitsPerSample lives at offset+22, so a short fmt chunk must not be read.
      if (chunkSize < 16) return null;
      const audioFormat = readU16(data, offset + 8);
      if (audioFormat !== 1) return null; // Only PCM
      numChannels = readU16(data, offset + 10);
      sampleRate = readU32(data, offset + 12);
      bitsPerSample = readU16(data, offset + 22);
    }

    offset += 8 + chunkSize;
    // Chunks are word-aligned
    if (chunkSize % 2 !== 0) offset++;
  }

  // numChannels or bitsPerSample of zero makes blockAlign zero downstream, and
  // dataSize/0 is Infinity — which the sample loop treats as "run forever", hanging the
  // tab on a malformed file. This is reachable from the tape converter on the main
  // thread, where a try/catch cannot rescue a hang.
  if (sampleRate === 0 || dataOffset === 0) return null;
  if (numChannels < 1 || (bitsPerSample !== 8 && bitsPerSample !== 16)) return null;

  // Never trust a declared size over the bytes actually present.
  dataSize = Math.min(dataSize, data.length - dataOffset);
  if (dataSize <= 0) return null;

  return { sampleRate, bitsPerSample, numChannels, dataOffset, dataSize };
}

/**
 * Extract transitions from WAV audio using zero-crossing detection
 * with hysteresis to avoid noise-triggered false crossings.
 */
function wavToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  const info = parseWavHeader(data);
  if (!info) return [];

  const { sampleRate, bitsPerSample, numChannels, dataOffset, dataSize } = info;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = bytesPerSample * numChannels;
  // parseWavHeader rejects the values that would make this zero, but division by it is
  // the actual hang, so guard at the point of use too.
  if (blockAlign <= 0) return [];
  const numSamples = Math.floor(dataSize / blockAlign);

  if (!Number.isFinite(numSamples) || numSamples <= 0) return [];

  // Read samples (use channel 0 only for stereo)
  function readSample(index: number): number {
    const byteOffset = dataOffset + index * blockAlign;
    if (byteOffset + bytesPerSample > data.length) return 0;
    if (bitsPerSample === 8) {
      return (data[byteOffset] - 128) / 128; // Unsigned to [-1, 1]
    } else {
      return readI16(data, byteOffset) / 32768; // Signed to [-1, 1]
    }
  }

  // Hysteresis-based zero-crossing detection
  const thresholdHigh = 0.05;
  const thresholdLow = -0.05;
  const transitions: Transition[] = [];
  let currentLevel = false;

  for (let i = 0; i < numSamples; i++) {
    const sample = readSample(i);

    if (!currentLevel && sample > thresholdHigh) {
      currentLevel = true;
      const tState = Math.round(i * (clockHz / sampleRate));
      transitions.push({ tState, level: true });
    } else if (currentLevel && sample < thresholdLow) {
      currentLevel = false;
      const tState = Math.round(i * (clockHz / sampleRate));
      transitions.push({ tState, level: false });
    }
  }

  return transitions;
}

/**
 * Synthesize WAV audio from transitions.
 */
function transitionsToWav(transitions: Transition[], clockHz: number): Uint8Array {
  if (transitions.length === 0) return new Uint8Array(0);

  const sampleRate = 44100;
  const bitsPerSample = 16;
  const numChannels = 1;
  const lastTState = transitions[transitions.length - 1].tState;
  const durationSec = lastTState / clockHz;
  // The samples are allocated from this number alone.
  assertTapeDuration(durationSec);
  const numSamples = Math.ceil(durationSec * sampleRate);
  const bytesPerSample = bitsPerSample / 8;
  const dataSize = numSamples * bytesPerSample;

  // Generate samples
  const samples = new Int16Array(numSamples);
  let tIdx = 0;
  let currentLevel = false;

  for (let i = 0; i < numSamples; i++) {
    // A sample has the level the signal is at by its end. Taken from where
    // the sample starts, the last one started before the tape's last change,
    // and that edge was never written.
    const tState = ((i + 1) / sampleRate) * clockHz;
    while (tIdx < transitions.length && transitions[tIdx].tState <= tState) {
      currentLevel = transitions[tIdx].level;
      tIdx++;
    }
    samples[i] = currentLevel ? 24576 : -24576; // ~75% of max amplitude
  }

  // Build WAV file
  const headerSize = 44;
  const fileSize = headerSize + dataSize;
  const wav = new Uint8Array(fileSize);
  const view = new DataView(wav.buffer);

  // RIFF header
  wav.set([0x52, 0x49, 0x46, 0x46], 0); // "RIFF"
  view.setUint32(4, fileSize - 8, true);
  wav.set([0x57, 0x41, 0x56, 0x45], 8); // "WAVE"

  // fmt chunk
  wav.set([0x66, 0x6d, 0x74, 0x20], 12); // "fmt "
  view.setUint32(16, 16, true); // chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true); // byte rate
  view.setUint16(32, numChannels * bytesPerSample, true); // block align
  view.setUint16(34, bitsPerSample, true);

  // data chunk
  wav.set([0x64, 0x61, 0x74, 0x61], 36); // "data"
  view.setUint32(40, dataSize, true);

  // Sample data
  for (let i = 0; i < numSamples; i++) {
    view.setInt16(44 + i * 2, samples[i], true);
  }

  return wav;
}

/** Detect WAV by RIFF/WAVE magic */
function detectWav(data: Uint8Array): boolean {
  if (data.length < 12) return false;
  return matchTag(data, 0, "RIFF") && matchTag(data, 8, "WAVE");
}

export const wavFormat: CassetteFormat = {
  id: "wav",
  name: "WAV (PCM Audio)",
  extensions: [".wav"],
  priority: 70,
  detect: detectWav,
  toTransitions: wavToTransitions,
  fromTransitions: transitionsToWav,
};
