/**
 * RIFF/WAVE encoder and minimal decoder for rendered audio.
 *
 * Takes planar `Float32Array` channels in the range [-1, 1] — the form every
 * DSP path in this codebase produces — and writes interleaved little-endian
 * PCM. The decoder exists so encode/decode round-trips can be asserted in
 * tests; it is deliberately not a general-purpose reader.
 *
 * Structure written:
 *   "RIFF" + (fileSize - 8) + "WAVE"
 *   "fmt " + 16 + PCM format block
 *   "data" + byteLength + interleaved samples
 *
 * 8-bit PCM is unsigned with a 128 centre, per the specification; 16- and
 * 24-bit are signed two's complement. Sample conversion is symmetric
 * (`x * MAX`), so a value decoded from a file re-encodes to the same integer.
 *
 * The cassette tool has its own RIFF codec for tape transitions
 * (`tools/ide/.../cassette/formats/wav.ts`). That one synthesises square waves
 * from edge timings and lives behind the cross-tool import ban; this is the
 * general audio-sample encoder and is the one new code should use.
 */

/** Bit depths this module writes and reads. */
export type WavBitDepth = 8 | 16 | 24;

/** Planar audio decoded from a WAV file. */
export interface DecodedWav {
  sampleRate: number;
  bitDepth: WavBitDepth;
  /** One `Float32Array` per channel, each `frameCount` long, in [-1, 1]. */
  channels: Float32Array[];
}

const RIFF_HEADER_BYTES = 44;

function writeTag(view: DataView, offset: number, tag: string): void {
  for (let i = 0; i < tag.length; i++) {
    view.setUint8(offset + i, tag.charCodeAt(i));
  }
}

function matchTag(bytes: Uint8Array, offset: number, tag: string): boolean {
  if (offset + tag.length > bytes.length) return false;
  for (let i = 0; i < tag.length; i++) {
    if (bytes[offset + i] !== tag.charCodeAt(i)) return false;
  }
  return true;
}

/** Clamp to [-1, 1]. Guards against NaN, which would otherwise write garbage. */
function clampSample(value: number): number {
  if (Number.isNaN(value)) return 0;
  if (value > 1) return 1;
  if (value < -1) return -1;
  return value;
}

/**
 * Byte length `encodeWavPcm` will produce. Used to show a size estimate before
 * committing to a render that can run to tens of megabytes.
 */
export function estimateWavBytes(frameCount: number, channelCount: number, bitDepth: WavBitDepth): number {
  return RIFF_HEADER_BYTES + frameCount * channelCount * (bitDepth / 8);
}

/**
 * Encode planar float channels as a PCM WAV file.
 *
 * Every channel must be the same length; the shortest would otherwise silently
 * truncate the render, which is exactly the kind of bug that only shows up in
 * an exported file. Throws instead.
 */
export function encodeWavPcm(
  channels: Float32Array[],
  sampleRate: number,
  bitDepth: WavBitDepth = 16,
): Uint8Array {
  if (channels.length === 0) {
    throw new Error("encodeWavPcm: at least one channel is required");
  }
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new Error(`encodeWavPcm: invalid sample rate ${sampleRate}`);
  }

  const frameCount = channels[0].length;
  for (const channel of channels) {
    if (channel.length !== frameCount) {
      throw new Error("encodeWavPcm: all channels must have the same length");
    }
  }

  const channelCount = channels.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = channelCount * bytesPerSample;
  const dataBytes = frameCount * blockAlign;
  const buffer = new ArrayBuffer(RIFF_HEADER_BYTES + dataBytes);
  const view = new DataView(buffer);

  writeTag(view, 0, "RIFF");
  view.setUint32(4, RIFF_HEADER_BYTES - 8 + dataBytes, true);
  writeTag(view, 8, "WAVE");

  writeTag(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM fmt chunk length
  view.setUint16(20, 1, true); // format 1 = uncompressed PCM
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // byte rate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  writeTag(view, 36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = RIFF_HEADER_BYTES;
  for (let frame = 0; frame < frameCount; frame++) {
    for (let channel = 0; channel < channelCount; channel++) {
      const sample = clampSample(channels[channel][frame]);
      switch (bitDepth) {
        case 8:
          view.setUint8(offset, Math.round(sample * 127) + 128);
          offset += 1;
          break;
        case 16:
          view.setInt16(offset, Math.round(sample * 32767), true);
          offset += 2;
          break;
        case 24: {
          const value = Math.round(sample * 8388607);
          view.setUint8(offset, value & 0xff);
          view.setUint8(offset + 1, (value >> 8) & 0xff);
          view.setUint8(offset + 2, (value >> 16) & 0xff);
          offset += 3;
          break;
        }
      }
    }
  }

  return new Uint8Array(buffer);
}

/**
 * Decode a PCM WAV produced by `encodeWavPcm`.
 *
 * Chunk scanning is bounded at every step: a corrupt size field could otherwise
 * stall the loop or walk the offset backwards. Returns `null` rather than
 * throwing for anything it does not understand, so callers can fall back.
 */
export function decodeWavPcm(bytes: Uint8Array): DecodedWav | null {
  if (bytes.length < RIFF_HEADER_BYTES) return null;
  if (!matchTag(bytes, 0, "RIFF") || !matchTag(bytes, 8, "WAVE")) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  let sampleRate = 0;
  let bitDepth = 0;
  let channelCount = 0;
  let dataOffset = -1;
  let dataBytes = 0;

  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkSize < 0 || offset + 8 + chunkSize > bytes.length) break;

    if (matchTag(bytes, offset, "fmt ") && chunkSize >= 16) {
      channelCount = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      bitDepth = view.getUint16(offset + 22, true);
    } else if (matchTag(bytes, offset, "data")) {
      dataOffset = offset + 8;
      dataBytes = chunkSize;
    }

    // Chunks are word-aligned: an odd size carries a pad byte.
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || channelCount <= 0 || sampleRate <= 0) return null;
  if (bitDepth !== 8 && bitDepth !== 16 && bitDepth !== 24) return null;

  const bytesPerSample = bitDepth / 8;
  const blockAlign = channelCount * bytesPerSample;
  const frameCount = Math.floor(dataBytes / blockAlign);

  const channels: Float32Array[] = [];
  for (let channel = 0; channel < channelCount; channel++) {
    channels.push(new Float32Array(frameCount));
  }

  let position = dataOffset;
  for (let frame = 0; frame < frameCount; frame++) {
    for (let channel = 0; channel < channelCount; channel++) {
      switch (bitDepth) {
        case 8:
          channels[channel][frame] = (view.getUint8(position) - 128) / 127;
          position += 1;
          break;
        case 16:
          channels[channel][frame] = view.getInt16(position, true) / 32767;
          position += 2;
          break;
        case 24: {
          const raw =
            view.getUint8(position) | (view.getUint8(position + 1) << 8) | (view.getUint8(position + 2) << 16);
          // Sign-extend from 24 to 32 bits.
          const signed = raw & 0x800000 ? raw - 0x1000000 : raw;
          channels[channel][frame] = signed / 8388607;
          position += 3;
          break;
        }
      }
    }
  }

  return { sampleRate, bitDepth: bitDepth as WavBitDepth, channels };
}
