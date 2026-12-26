/**
 * A track's chip settings, as its Chip Settings dialog and the agent change them.
 *
 * The SID's filter and model and the AY's variant, clock and stereo drive the
 * sound, and nothing edited them: a track kept the settings it was made with.
 */
import { AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import { ayTrack, sidTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { AyConfig, SidConfig } from "@/tools/chiptune/lib/types";
import { CHIP_CLOCKS, chipConfigWith, chipSettingsOfOtherChip } from "../chipConfig";
import { setChipConfig } from "../editorActions";

const SID = sidTrack().chipConfig as SidConfig;
const AY = ayTrack().chipConfig as AyConfig;

describe("chipConfigWith", () => {
  it("changes the SID settings it is given and keeps the rest", () => {
    expect(chipConfigWith(SID, { model: "8580", filterCharacter: "8580-linear", volume: 9 })).toEqual({
      ...SID,
      model: "8580",
      filterCharacter: "8580-linear",
      volume: 9,
    });
  });

  it("changes one part of the filter and keeps the others", () => {
    expect(chipConfigWith(SID, { filter: { cutoff: 800 } })).toEqual({ ...SID, filter: { ...SID.filter, cutoff: 800 } });
    expect(chipConfigWith(SID, { filter: { highpass: true, lowpass: false } })).toEqual({ ...SID, filter: { ...SID.filter, highpass: true, lowpass: false } });
  });

  it("holds each number to what the chip's register can hold, as a song that is opened is held", () => {
    const filter = (changes: Partial<SidConfig["filter"]>) => (chipConfigWith(SID, { filter: changes }) as SidConfig).filter;

    // The cutoff is eleven bits, the resonance and the volume four.
    expect(filter({ cutoff: 5000 }).cutoff).toBe(2047);
    expect(filter({ cutoff: -1 }).cutoff).toBe(0);
    expect(filter({ cutoff: 1000.6 }).cutoff).toBe(1001);
    expect(filter({ resonance: 99 }).resonance).toBe(15);
    expect((chipConfigWith(SID, { volume: -4 }) as SidConfig).volume).toBe(0);
    expect(chipConfigWith(SID, { clockHz: 50 }).clockHz).toBe(100_000);
    expect(chipConfigWith(AY, { clockHz: 9e9 }).clockHz).toBe(8_000_000);
  });

  it("changes an AY's variant, clock and stereo", () => {
    expect(chipConfigWith(AY, { variant: "ym2149", stereoMode: "acb", clockHz: AY_CLOCKS.atariSt })).toEqual({
      kind: "ay",
      variant: "ym2149",
      stereoMode: "acb",
      clockHz: 2_000_000,
    });
  });

  it("takes nothing of the other chip's", () => {
    expect(chipConfigWith(AY, { model: "8580", filter: { cutoff: 10 } })).toEqual(AY);
    expect(chipConfigWith(SID, { variant: "ym2149", stereoMode: "abc" })).toEqual(SID);
  });
});

describe("chipSettingsOfOtherChip", () => {
  it("names the settings that are not this chip's, so a caller can say so", () => {
    expect(chipSettingsOfOtherChip("ay", { model: "8580", clockHz: 1_000_000, filter: { cutoff: 4 } })).toEqual(["model", "filter"]);
    expect(chipSettingsOfOtherChip("sid", { variant: "ym2149", stereoMode: "abc", volume: 3 })).toEqual(["variant", "stereoMode"]);
    expect(chipSettingsOfOtherChip("sid", { clockHz: SID_CLOCKS.ntsc, filter: { resonance: 3 } })).toEqual([]);
  });
});

describe("CHIP_CLOCKS", () => {
  it("offers the clock of each machine the chips were in", () => {
    expect(CHIP_CLOCKS.ay.map((clock) => clock.hz)).toEqual([AY_CLOCKS.zxSpectrum, AY_CLOCKS.amstradCpc, AY_CLOCKS.msx, AY_CLOCKS.atariSt]);
    expect(CHIP_CLOCKS.sid.map((clock) => [clock.label, clock.hz])).toEqual([
      ["PAL C64", SID_CLOCKS.pal],
      ["NTSC C64", SID_CLOCKS.ntsc],
    ]);
  });
});

describe("setChipConfig", () => {
  const song = () => makeSong({ tracks: [ayTrack({ id: "lead" }), sidTrack({ id: "bass" })] });

  it("changes the one track's chip, as a step named for the history", () => {
    const before = song();
    const made = setChipConfig(before, "bass", { filter: { cutoff: 300 } });

    expect((made.song.tracks[1].chipConfig as SidConfig).filter.cutoff).toBe(300);
    expect(made.song.tracks[0]).toBe(before.tracks[0]);
    expect(made.label).toBe("Changed chip settings");
  });

  it("changes nothing for a track that is not in the song", () => {
    const before = song();

    expect(setChipConfig(before, "nowhere", { clockHz: 1_000_000 }).song.tracks).toEqual(before.tracks);
  });
});
