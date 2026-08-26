/**
 * Choosing a preset on an empty pattern did nothing.
 *
 * The editor answered "which instrument am I drawing with" by reading
 * `notes[0].instrumentId`, which an empty pattern has no answer for. So picking
 * a preset copied the instrument into the song, recorded "Chose Bell" in the
 * history and set the dirty flag — while the header went on reading "Square
 * Lead", the next note was saved with the old instrument, and Bell was written
 * into the file as an orphan nothing referenced. Three signals said the choice
 * had been taken and the one that mattered ignored it.
 */
import { resolveDefaultInstrument } from "@/tools/chiptune/lib/model/defaultInstrument";
import { ayTrack, sidTrack } from "./songFixtures";
import { AY_PRESETS, SID_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import type { Song } from "@/tools/chiptune/lib/types";

const AY_A = AY_PRESETS[0];
const AY_B = AY_PRESETS[1];
const SID_A = SID_PRESETS[0];

/** A song holding two AY instruments and one SID instrument. */
function song(): Song {
  return {
    instruments: {
      [AY_A.id]: AY_A,
      [AY_B.id]: AY_B,
      [SID_A.id]: SID_A,
    },
  } as unknown as Song;
}

const emptyPattern = { id: "p1", notes: [] as Array<{ instrumentId: string }> };
const patternUsing = (instrumentId: string) => ({ id: "p1", notes: [{ instrumentId }] });

describe("resolveDefaultInstrument", () => {
  it("honours a choice made on an empty pattern", () => {
    // The defect. Nothing references the chosen instrument yet, so reading it
    // back off the notes cannot find it.
    expect(
      resolveDefaultInstrument({
        song: song(),
        pattern: emptyPattern,
        track: ayTrack(),
        choice: { patternId: "p1", instrumentId: AY_B.id },
      }),
    ).toBe(AY_B.id);
  });

  it("honours a choice made with no clip open", () => {
    // The Sound panel is reachable with a track selected and no clip. A preset
    // click there used to be a no-op while a parameter slider beside it worked.
    expect(
      resolveDefaultInstrument({
        song: song(),
        pattern: null,
        track: ayTrack(),
        choice: { patternId: null, instrumentId: AY_B.id },
      }),
    ).toBe(AY_B.id);
  });

  it("prefers a choice over what the pattern already uses", () => {
    expect(
      resolveDefaultInstrument({
        song: song(),
        pattern: patternUsing(AY_A.id),
        track: ayTrack(),
        choice: { patternId: "p1", instrumentId: AY_B.id },
      }),
    ).toBe(AY_B.id);
  });

  it("ignores a choice made on a different pattern", () => {
    // Opening another clip should show what that clip is made of, not what was
    // picked while looking at the last one.
    expect(
      resolveDefaultInstrument({
        song: song(),
        pattern: patternUsing(AY_A.id),
        track: ayTrack(),
        choice: { patternId: "p2", instrumentId: AY_B.id },
      }),
    ).toBe(AY_A.id);
  });

  it("ignores a choice for the wrong chip", () => {
    // An AY instrument on a SID voice would render as silence.
    const result = resolveDefaultInstrument({
      song: song(),
      pattern: emptyPattern,
      track: sidTrack(),
      choice: { patternId: "p1", instrumentId: AY_B.id },
    });

    expect(result).toBe(SID_A.id);
  });

  it("ignores a choice naming an instrument the song no longer has", () => {
    expect(
      resolveDefaultInstrument({
        song: song(),
        pattern: patternUsing(AY_A.id),
        track: ayTrack(),
        choice: { patternId: "p1", instrumentId: "deleted" },
      }),
    ).toBe(AY_A.id);
  });

  it("falls back to what the pattern already uses", () => {
    expect(
      resolveDefaultInstrument({
        song: song(),
        pattern: patternUsing(AY_B.id),
        track: ayTrack(),
        choice: null,
      }),
    ).toBe(AY_B.id);
  });

  it("falls back to the first instrument that suits the chip", () => {
    expect(
      resolveDefaultInstrument({
        song: song(),
        pattern: emptyPattern,
        track: sidTrack(),
        choice: null,
      }),
    ).toBe(SID_A.id);
  });

  it("gives up when there is no track", () => {
    expect(
      resolveDefaultInstrument({
        song: song(),
        pattern: emptyPattern,
        track: null,
        choice: null,
      }),
    ).toBeNull();
  });

  it("gives up when nothing in the song suits the chip", () => {
    const ayOnly = { instruments: { [AY_A.id]: AY_A } } as unknown as Song;

    expect(
      resolveDefaultInstrument({
        song: ayOnly,
        pattern: emptyPattern,
        track: sidTrack(),
        choice: null,
      }),
    ).toBeNull();
  });
});
