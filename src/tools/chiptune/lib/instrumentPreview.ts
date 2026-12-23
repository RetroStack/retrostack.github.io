/**
 * A picture of what an instrument sounds like.
 *
 * The character editor's transform toolbar shows the actual pixel result in the
 * tooltip before you commit; the musical equivalent is showing the waveform an
 * instrument produces before you choose it. It is this tool's signature
 * interaction, and it transfers directly.
 *
 * Pure and synchronous. A preview renders the whole of a one-note song, the
 * note and the time kept for its release, about three seconds at a thumbnail's
 * sample rate: the graph spans all of it, so none of it can be left out. That
 * is not well under a frame, and the graph is mounted afresh each time a
 * tooltip opens, so a picture is worked out once and kept.
 */

import { renderSongToBuffers } from "@/tools/chiptune/lib/audio/renderer";
import { auditionSong } from "@/tools/chiptune/lib/playback/audition";
import type { ChipConfig, Instrument } from "@/tools/chiptune/lib/types";

/** Rate for a thumbnail. Far below audio quality, and it only has to look right. */
const PREVIEW_SAMPLE_RATE = 8000;

/** Middle C: high enough to show a few cycles, low enough not to alias at 8 kHz. */
export const PREVIEW_PITCH = 60;

export interface InstrumentPreview {
  /** Peak magnitude per column, in 0..1 — the envelope over the whole note. */
  envelope: number[];
  /** Raw samples from the first cycles, for the waveform shape. */
  waveform: number[];
  /** Loudest sample anywhere in the note. */
  peak: number;
}

/**
 * Render an instrument and reduce it to something drawable.
 *
 * Two views, because they answer different questions: the envelope says how the
 * note evolves — is it a stab, a pad, a decaying blip — and the waveform says
 * what it is made of.
 */
export function previewInstrument(
  instrument: Instrument,
  chipConfig?: ChipConfig,
  options: { envelopeColumns?: number; waveformSamples?: number } = {},
): InstrumentPreview {
  const columns = Math.max(1, options.envelopeColumns ?? 48);
  const waveformSamples = Math.max(1, options.waveformSamples ?? 96);

  // By what the picture is made from, not by which object brought it: a
  // song's copy of a preset is the same instrument.
  const key = JSON.stringify([instrument, chipConfig ?? null, columns, waveformSamples]);
  const kept = previews.get(key);
  if (kept) return kept;

  const preview = renderPreview(instrument, chipConfig, columns, waveformSamples);
  // The oldest goes first: a Map keeps its keys in the order they were added.
  if (previews.size >= PREVIEWS_KEPT) previews.delete(previews.keys().next().value as string);
  previews.set(key, preview);
  return preview;
}

/** Pictures worked out so far. Every preset of both chips fits several times over. */
const PREVIEWS_KEPT = 128;
const previews = new Map<string, InstrumentPreview>();

function renderPreview(instrument: Instrument, chipConfig: ChipConfig | undefined, columns: number, waveformSamples: number): InstrumentPreview {
  const song = auditionSong(PREVIEW_PITCH, instrument, chipConfig);
  const block = renderSongToBuffers(song, { sampleRate: PREVIEW_SAMPLE_RATE, quality: "fast" });
  const samples = block.left;

  if (samples.length === 0) {
    return { envelope: new Array(columns).fill(0), waveform: new Array(waveformSamples).fill(0), peak: 0 };
  }

  const envelope: number[] = [];
  const perColumn = samples.length / columns;
  let peak = 0;

  for (let column = 0; column < columns; column++) {
    const from = Math.floor(column * perColumn);
    const to = Math.min(samples.length, Math.floor((column + 1) * perColumn));
    let columnPeak = 0;
    for (let index = from; index < to; index++) {
      const magnitude = Math.abs(samples[index]);
      if (magnitude > columnPeak) columnPeak = magnitude;
    }
    envelope.push(columnPeak);
    if (columnPeak > peak) peak = columnPeak;
  }

  // Normalise the envelope so a quiet instrument is still legible as a shape.
  // The peak is reported separately for anyone who needs the absolute level.
  if (peak > 0) {
    for (let column = 0; column < envelope.length; column++) envelope[column] /= peak;
  }

  // The waveform is taken a little way in, past the attack, where the shape has
  // settled into whatever the instrument actually is.
  const start = Math.min(samples.length - 1, Math.floor(samples.length * 0.15));
  const waveform: number[] = [];
  for (let index = 0; index < waveformSamples; index++) {
    const position = start + index;
    waveform.push(position < samples.length ? samples[position] : 0);
  }

  return { envelope, waveform, peak };
}
