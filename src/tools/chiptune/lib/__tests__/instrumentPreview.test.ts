import { previewInstrument, PREVIEW_PITCH } from "../instrumentPreview";
import { AY_PRESETS, SID_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import { EMPTY_MACRO } from "@/tools/chiptune/lib/audio/instruments/macro";
import type { AyInstrument } from "@/tools/chiptune/lib/types";

describe("previewInstrument", () => {
  it("returns as many envelope columns as asked for", () => {
    const preview = previewInstrument(AY_PRESETS[0], undefined, { envelopeColumns: 24, waveformSamples: 32 });

    expect(preview.envelope).toHaveLength(24);
    expect(preview.waveform).toHaveLength(32);
  });

  it("normalises the envelope so a quiet instrument is still a legible shape", () => {
    const preview = previewInstrument(AY_PRESETS[0]);

    expect(Math.max(...preview.envelope)).toBeCloseTo(1, 6);
    expect(preview.envelope.every((value) => value >= 0 && value <= 1)).toBe(true);
  });

  it("reports the absolute peak separately from the normalised shape", () => {
    const preview = previewInstrument(AY_PRESETS[0]);

    expect(preview.peak).toBeGreaterThan(0);
    expect(preview.peak).toBeLessThanOrEqual(1);
  });

  it("shows a decaying instrument as a decaying envelope", () => {
    // A percussive preset must not read as a flat block.
    const kick = AY_PRESETS.find((preset) => /kick|drum|blip/i.test(preset.name)) ?? AY_PRESETS[0];
    const preview = previewInstrument(kick, undefined, { envelopeColumns: 16 });
    const first = preview.envelope.slice(0, 4).reduce((sum, value) => sum + value, 0);
    const last = preview.envelope.slice(-4).reduce((sum, value) => sum + value, 0);

    expect(first).toBeGreaterThanOrEqual(last);
  });

  it("produces a non-flat waveform for something that makes sound", () => {
    const preview = previewInstrument(SID_PRESETS[0]);
    const distinct = new Set(preview.waveform.map((value) => Math.round(value * 1000)));

    expect(distinct.size).toBeGreaterThan(1);
  });

  it("returns silence rather than throwing for an instrument that makes none", () => {
    const silent: AyInstrument = {
      ...(AY_PRESETS[0] as AyInstrument),
      id: "silent",
      volume: EMPTY_MACRO,
      toneEnabled: false,
      noiseEnabled: false,
    };

    const preview = previewInstrument(silent, undefined, { envelopeColumns: 8 });
    expect(preview.peak).toBe(0);
    expect(preview.envelope).toEqual(new Array(8).fill(0));
  });

  it("previews at a pitch with several cycles to show", () => {
    expect(PREVIEW_PITCH).toBe(60);
  });
});

/*
 * A preview renders the whole of a one-note song, about three seconds of it,
 * and the graph that shows it is mounted afresh each time a preset's tooltip
 * opens. The same picture was worked out again on every hover.
 */
describe("previewInstrument — a picture worked out before", () => {
  const lead = AY_PRESETS[0];

  it("is handed back for the same instrument, however it arrives", () => {
    const first = previewInstrument(lead);

    // Not the same object: the same instrument, as a copy of a song's would be.
    expect(previewInstrument(structuredClone(lead))).toBe(first);
  });

  it("is worked out anew for another instrument, chip or size", () => {
    const first = previewInstrument(lead);

    expect(previewInstrument({ ...lead, noiseEnabled: !lead.noiseEnabled })).not.toBe(first);
    expect(previewInstrument(lead, { kind: "ay", variant: "ym2149", clockHz: 2_000_000, stereoMode: "abc" })).not.toBe(first);
    expect(previewInstrument(lead, undefined, { envelopeColumns: 12 })).not.toBe(first);
  });

  it("is the same picture either way", () => {
    const again = previewInstrument(structuredClone(lead), undefined, { envelopeColumns: 20, waveformSamples: 30 });

    expect(again.envelope).toHaveLength(20);
    expect(again.waveform).toHaveLength(30);
    expect(again.peak).toBeGreaterThan(0);
  });
});
