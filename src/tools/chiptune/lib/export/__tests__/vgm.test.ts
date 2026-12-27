import { encodeVgm, MAX_VGM_CHIPS, VGM_VERSION, vgmCoverage } from "../vgm";
import { logSongRegisters } from "../registerLog";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { addTrack, updateTrack } from "@/tools/chiptune/lib/model/reducers";
import type { AyConfig, AyInstrument, Song } from "@/tools/chiptune/lib/types";
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import { makeClip, makeNote, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";

const blip = builtinSongs().find((song) => song.metadata.name === "Blip Test")!;
const lullaby = builtinSongs().find((song) => song.metadata.name === "SID Lullaby")!;
const neon = builtinSongs().find((song) => song.metadata.name === "Neon Arcade")!;

const META = { title: "Test", author: "Nobody" };

/** Build a song of `count` AY tracks, optionally with the last on another clock. */
function aySong(count: number, lastClockHz?: number): Song {
  let song = createSong("AYs");
  for (let index = 0; index < count; index += 1) song = addTrack(song, "ay").song;

  if (lastClockHz !== undefined) {
    const track = song.tracks[song.tracks.length - 1];
    const config = { ...(track.chipConfig as AyConfig), clockHz: lastClockHz };
    song = updateTrack(song, track.id, { chipConfig: config }).song;
  }
  return song;
}

// ---------------------------------------------------------------------------
// A reader, so the tests assert on parsed header fields rather than offsets.
// ---------------------------------------------------------------------------

function u32(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
  );
}

const ident = (bytes: Uint8Array) => String.fromCharCode(...bytes.slice(0, 4));
const dataStart = (bytes: Uint8Array) => 0x34 + u32(bytes, 0x34);

/** Every command in the data block, so the stream can be checked as commands. */
function readCommands(bytes: Uint8Array): { code: number; data: number[] }[] {
  const commands: { code: number; data: number[] }[] = [];
  let at = dataStart(bytes);

  for (;;) {
    const code = bytes[at++];
    if (code === 0x66 || at > bytes.length) {
      commands.push({ code: 0x66, data: [] });
      return commands;
    }
    const size = code === 0xa0 ? 2 : code === 0x61 ? 2 : 0;
    commands.push({ code, data: Array.from(bytes.slice(at, at + size)) });
    at += size;
  }
}

// ---------------------------------------------------------------------------

describe("vgmCoverage", () => {
  it("takes an AY track", () => {
    const coverage = vgmCoverage(logSongRegisters(blip));

    expect(coverage.included).toHaveLength(1);
    expect(coverage.excluded).toEqual([]);
  });

  it("leaves out every SID track and says why, rather than dropping them silently", () => {
    const coverage = vgmCoverage(logSongRegisters(lullaby));

    expect(coverage.included).toEqual([]);
    expect(coverage.excluded).toHaveLength(lullaby.tracks.length);
    // Why, and no more: where a track that is left out goes is the same for every one of them, and is said once.
    for (const entry of coverage.excluded) expect(entry.reason).toBe("VGM has no SID chip.");
  });

  it("stops at VGM's two-chip limit", () => {
    const coverage = vgmCoverage(logSongRegisters(aySong(3)));

    expect(coverage.included).toHaveLength(MAX_VGM_CHIPS);
    expect(coverage.excluded).toHaveLength(1);
    expect(coverage.excluded[0].reason).toMatch(/at most 2 AY chips/);
  });

  it("refuses a second AY on a different clock, which would play at the wrong pitch", () => {
    // Both AY chips share one clock field in the header. Including a track that
    // runs at another clock would transpose it without saying so.
    const coverage = vgmCoverage(logSongRegisters(aySong(2, 2_000_000)));

    expect(coverage.included).toHaveLength(1);
    expect(coverage.excluded[0].reason).toMatch(/share one clock field/);
  });

  /*
   * The header has one byte for the kind of chip, and both chips of a file
   * are that kind. A song with an AY-3-8910 track and a YM2149 track, which a
   * file or a link can bring, was written whole under the first track's kind:
   * the second then plays with the wrong chip's levels, and nothing said so.
   */
  describe("a second AY track of the other kind of chip", () => {
    function mixedKinds(): Song {
      const song = aySong(2);
      const track = song.tracks[1];
      return updateTrack(song, track.id, { chipConfig: { ...(track.chipConfig as AyConfig), variant: "ym2149" } }).song;
    }

    it("is left out, with both kinds named", () => {
      const coverage = vgmCoverage(logSongRegisters(mixedKinds()));

      expect(coverage.included.map((track) => track.variant)).toEqual(["ay-3-8910"]);
      expect(coverage.excluded).toHaveLength(1);
      expect(coverage.excluded[0].reason).toBe(
        "Both AY chips share one chip type, and this track is a YM2149 where the first is an AY-3-8910.",
      );
    });

    it("is not in the file", () => {
      const result = encodeVgm(logSongRegisters(mixedKinds()), META);

      expect(result.included).toHaveLength(1);
      // One chip: the dual-chip bit of the clock field is clear.
      expect(u32(result.bytes, 0x74) & 0x40000000).toBe(0);
    });

    it("is taken where both tracks are the same kind, whichever it is", () => {
      let song = aySong(2);
      for (const track of song.tracks) song = updateTrack(song, track.id, { chipConfig: { ...(track.chipConfig as AyConfig), variant: "ym2149" } }).song;

      const coverage = vgmCoverage(logSongRegisters(song));

      expect(coverage.included).toHaveLength(2);
      expect(coverage.excluded).toEqual([]);
    });
  });

  it("accounts for every track of the mixed flagship, one way or the other", () => {
    // The flagship has more AY tracks than VGM holds and SID tracks it cannot
    // hold at all, so it exercises both exclusions at once. Whichever way each
    // track goes, none may simply disappear.
    const coverage = vgmCoverage(logSongRegisters(neon));

    expect(coverage.included.every((track) => track.chip === "ay")).toBe(true);
    expect(coverage.included.length).toBeGreaterThan(0);
    expect(coverage.excluded.some((entry) => entry.track.chip === "sid")).toBe(true);
    expect(coverage.included.length + coverage.excluded.length).toBe(neon.tracks.length);
  });
});

describe("encodeVgm", () => {
  it("writes a file a player will recognise", () => {
    const { bytes } = encodeVgm(logSongRegisters(blip), META);

    expect(ident(bytes)).toBe("Vgm ");
    expect(u32(bytes, 0x08)).toBe(VGM_VERSION);
    expect(u32(bytes, 0x04)).toBe(bytes.length - 4);
  });

  it("points at its data and its tag with the relative offsets the format uses", () => {
    const { bytes } = encodeVgm(logSongRegisters(blip), META);

    expect(dataStart(bytes)).toBe(0x80);
    const gd3 = 0x14 + u32(bytes, 0x14);
    expect(String.fromCharCode(...bytes.slice(gd3, gd3 + 4))).toBe("Gd3 ");
  });

  it("states the AY clock, which is what sets the pitch on playback", () => {
    const log = logSongRegisters(blip);
    const { bytes } = encodeVgm(log, META);

    expect(u32(bytes, 0x74) & 0x3fff_ffff).toBe(log.tracks[0].clockHz);
  });

  it("distinguishes an AY-3-8910 from a YM2149, which have different volume tables", () => {
    const song = aySong(1);
    const ay = { ...(song.tracks[0].chipConfig as AyConfig), variant: "ay-3-8910" as const };
    const ym = { ...ay, variant: "ym2149" as const };

    const asAy = encodeVgm(logSongRegisters(updateTrack(song, song.tracks[0].id, { chipConfig: ay }).song), META);
    const asYm = encodeVgm(logSongRegisters(updateTrack(song, song.tracks[0].id, { chipConfig: ym }).song), META);

    expect(asAy.bytes[0x78]).toBe(0x00);
    expect(asYm.bytes[0x78]).toBe(0x10);
  });

  it("sets the dual-chip bit only when there really are two", () => {
    const one = encodeVgm(logSongRegisters(aySong(1)), META);
    const two = encodeVgm(logSongRegisters(aySong(2)), META);

    expect(u32(one.bytes, 0x74) & 0x4000_0000).toBe(0);
    expect(u32(two.bytes, 0x74) & 0x4000_0000).toBe(0x4000_0000);
  });

  it("ends the stream, or a player reads past the data", () => {
    const commands = readCommands(encodeVgm(logSongRegisters(blip), META).bytes);
    expect(commands[commands.length - 1].code).toBe(0x66);
  });

  /*
   * Writing the AY's envelope shape register starts the envelope again, even
   * with the value it already holds: that is how a note on the envelope is
   * struck. The file leaves out writes that repeat a register's value, and
   * left these out with them, so in a VGM only the first note of a run on a
   * one-shot envelope sounded.
   */
  it("writes the envelope shape for every note that strikes it, though the value repeats", () => {
    const thump: AyInstrument = {
      ...(findPreset("ay-buzz-bass") as AyInstrument),
      id: "thump",
      hardwareEnvelope: { enabled: true, shape: 0b0000, period: 600, syncToNote: false },
    };
    const pattern = makePattern({
      lengthRows: 16,
      notes: [0, 4, 8].map((startRow, index) => makeNote({ id: `n${index}`, startRow, lengthRows: 4, pitch: 36, instrumentId: thump.id, voiceLock: 0 })),
    });
    const song = makeSong({
      tracks: [ayTrack({ id: "ay", clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [thump.id]: thump },
    });

    const commands = readCommands(encodeVgm(logSongRegisters(song), META).bytes);

    const shapeWrites = commands.filter((command) => command.code === 0xa0 && command.data[0] === 0x0d);
    expect(shapeWrites.map((command) => command.data[1])).toEqual([0, 0, 0]);
    // Nothing else is written over and over: the tone period is sent once for the three notes.
    expect(commands.filter((command) => command.code === 0xa0 && command.data[0] === 0x00)).toHaveLength(1);
  });

  it("waits one frame per frame, at the song's own rate", () => {
    const log = logSongRegisters(blip);
    const commands = readCommands(encodeVgm(log, META).bytes);

    // 0x63 is the single-byte 50 Hz wait; using it rather than the three-byte
    // form is most of the difference in a file's size.
    expect(commands.filter((command) => command.code === 0x63)).toHaveLength(log.frames.length);
    expect(commands.filter((command) => command.code === 0x61)).toHaveLength(0);
  });

  it("reports the total length in samples", () => {
    const log = logSongRegisters(blip);
    const { bytes } = encodeVgm(log, META);

    expect(u32(bytes, 0x18)).toBe(log.frames.length * 882);
  });

  it("writes register writes as AY commands", () => {
    const commands = readCommands(encodeVgm(logSongRegisters(blip), META).bytes);
    const writes = commands.filter((command) => command.code === 0xa0);

    expect(writes.length).toBeGreaterThan(0);
    for (const write of writes) {
      expect(write.data[0] & 0x7f).toBeLessThan(16);
      expect(write.data[1]).toBeLessThanOrEqual(0xff);
    }
  });

  it("addresses the second chip with the high bit", () => {
    const commands = readCommands(encodeVgm(logSongRegisters(aySong(2)), META).bytes);
    const writes = commands.filter((command) => command.code === 0xa0);

    expect(writes.some((write) => (write.data[0] & 0x80) === 0)).toBe(true);
    expect(writes.some((write) => (write.data[0] & 0x80) !== 0)).toBe(true);
  });

  it("writes nothing for a track it excluded", () => {
    // A SID-only song produces a valid but empty VGM rather than a file whose
    // AY commands are actually SID registers.
    const commands = readCommands(encodeVgm(logSongRegisters(lullaby), META).bytes);

    expect(commands.filter((command) => command.code === 0xa0)).toHaveLength(0);
  });

  it("carries the title and author, so a player shows more than a filename", () => {
    const { bytes } = encodeVgm(logSongRegisters(blip), { title: "Blip Test", author: "RetroStack" });
    const text = String.fromCharCode(...bytes.slice(0x14 + u32(bytes, 0x14))).replace(/\0/g, "");

    expect(text).toContain("Blip Test");
    expect(text).toContain("RetroStack");
  });

  it("is smaller than the untrimmed stream would be", () => {
    const log = logSongRegisters(blip);
    const { bytes } = encodeVgm(log, META);
    const naive = log.frames.flat().length * 3;

    expect(bytes.length).toBeLessThan(naive);
  });

  it("encodes a song with no tracks as a valid empty file", () => {
    const { bytes, included } = encodeVgm(logSongRegisters(createSong("Empty")), META);

    expect(included).toEqual([]);
    expect(ident(bytes)).toBe("Vgm ");
    expect(u32(bytes, 0x74)).toBe(0);
  });
});
