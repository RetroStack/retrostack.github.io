/**
 * What a song file's instruments, chords, sections and notes may hold.
 *
 * The validator checked a song's tempo, patterns and tracks and took the
 * rest as it came: `instruments`, `chords` and `sections` were cast to their
 * types unread. A file or a share link with an instrument that was only
 * `{ chip: "ay" }`, a chord of an unknown quality or a null in either list
 * was saved to the library and then threw on every open, in the renderer or
 * the piano roll. And two fields a note may carry were stripped on the way.
 */
import { renderSongToBuffers } from "@/tools/chiptune/lib/audio/renderer";
import { sequenceTrack } from "@/tools/chiptune/lib/audio/sequencer";
import { defaultInstrumentFor } from "@/tools/chiptune/lib/audio/instruments/presets";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { SONG_TEMPLATES } from "@/tools/chiptune/lib/content/templates";
import { decodeSongFile, encodeSongFile } from "@/tools/chiptune/lib/export/songFile";
import { EXPORT_QUALITY } from "@/tools/chiptune/lib/playback/quality";
import { audibleSong } from "./songFixtures";
import { validateSong } from "../validate";

/** A song that plays, as plain JSON, with `change` laid over it. `base` when the change refers to the song's own ids. */
function file(change: Record<string, unknown>, base = audibleSong()): Record<string, unknown> {
  return { ...(JSON.parse(JSON.stringify(base)) as Record<string, unknown>), ...change };
}
const paths = (issues: { path: string }[]) => issues.map((issue) => issue.path);

describe("a song's instruments", () => {
  it("are completed from the chip's default when a file gives only part of one, so the song still renders", () => {
    const base = audibleSong();
    const track = base.tracks[0]!;
    const pattern = Object.values(base.patterns)[0]!;
    const input = file(
      {
        instruments: { x: { chip: track.chip } },
        patterns: { [pattern.id]: { ...pattern, notes: pattern.notes.map((note) => ({ ...note, instrumentId: "x" })) } },
      },
      base,
    );

    const { song, issues } = validateSong(input);

    expect(song!.instruments.x).toEqual({ ...defaultInstrumentFor(track.chip), id: "x" });
    expect(paths(issues)).toContain("instruments.x");
    // It threw in the instrument driver, reading the steps of a macro that was not there.
    expect(() => renderSongToBuffers(song!, { sampleRate: 4000, quality: EXPORT_QUALITY })).not.toThrow();
  });

  it("are dropped, with an issue, when they are for no chip the studio has or are not objects at all", () => {
    const { song, issues } = validateSong(file({ instruments: { a: { chip: "opl3" }, b: null, c: "lead" } }));

    expect(song!.instruments).toEqual({});
    expect(paths(issues).filter((path) => path.startsWith("instruments."))).toEqual(["instruments.a", "instruments.b", "instruments.c"]);
  });

  it("have their numbers brought within what the chips take, and their macros made well-formed", () => {
    const sid = defaultInstrumentFor("sid");
    const { song } = validateSong(
      file({
        instruments: {
          s: { ...sid, id: "s", pulseWidth: 1e9, adsr: { attack: 99, decay: -3, sustain: "loud", release: 7.6 }, arpeggio: { steps: [0, "x", 1e12, 7], loopStart: 99, releaseStart: -1 } },
        },
      }),
    );

    const read = song!.instruments.s as typeof sid & { chip: "sid" };
    expect(read.pulseWidth).toBe(4095);
    expect(read.adsr).toEqual({ attack: 15, decay: 0, sustain: (sid as typeof read).adsr.sustain, release: 8 });
    expect(read.arpeggio.steps).toHaveLength(4);
    expect(read.arpeggio.steps.every((step) => Number.isFinite(step))).toBe(true);
    expect(read.arpeggio.loopStart).toBeNull();
    expect(read.arpeggio.releaseStart).toBeNull();
  });

  it("are left exactly as they are, without an issue, when nothing is wrong with them", () => {
    const ay = { ...defaultInstrumentFor("ay"), id: "mine", name: "My lead" };

    const { song, issues } = validateSong(file({ instruments: { mine: ay } }));

    expect(song!.instruments.mine).toEqual(ay);
    expect(paths(issues).filter((path) => path.startsWith("instruments"))).toEqual([]);
  });
});

describe("a song's chords", () => {
  const good = { id: "c1", startRow: 0, lengthRows: 16, root: 0, quality: "major" };

  it("are dropped, with one issue, when they are null, not objects, or of a quality nobody knows", () => {
    const { song, issues } = validateSong(file({ chords: [good, null, "Cmaj", { ...good, id: "c2", quality: "power" }, { ...good, id: "c3", root: "C" }] }));

    expect(song!.chords).toEqual([good]);
    expect(issues.find((issue) => issue.path === "chords")?.message).toBe("Dropped 4 malformed chords.");
  });

  it("have their rows and root brought into range", () => {
    const { song } = validateSong(file({ chords: [{ ...good, startRow: -8.4, lengthRows: 0, root: 14 }] }));

    expect(song!.chords).toEqual([{ ...good, startRow: 0, lengthRows: 1, root: 11 }]);
  });

  it("are kept as they are, without an issue, when nothing is wrong with them", () => {
    const chords = [good, { id: "c2", startRow: 16, lengthRows: 16, root: 7, quality: "dominant7" }];

    const { song, issues } = validateSong(file({ chords }));

    expect(song!.chords).toEqual(chords);
    expect(paths(issues)).not.toContain("chords");
  });
});

describe("a song's sections", () => {
  const good = { id: "s1", startRow: 0, name: "Intro", color: "#ff2a6d" };

  it("are dropped when they are not objects, and repaired when a name or colour is not text", () => {
    const { song, issues } = validateSong(file({ sections: [good, null, 7, { id: "s2", startRow: "32", name: 42, color: null }] }));

    expect(song!.sections).toHaveLength(2);
    expect(song!.sections[0]).toEqual(good);
    expect(song!.sections[1]).toMatchObject({ id: "s2", startRow: 0, name: "Section" });
    expect(typeof song!.sections[1]!.color).toBe("string");
    expect(paths(issues)).toContain("sections");
  });

  it("are kept as they are, without an issue, when nothing is wrong with them", () => {
    const { song, issues } = validateSong(file({ sections: [good] }));

    expect(song!.sections).toEqual([good]);
    expect(paths(issues)).not.toContain("sections");
  });
});

describe("a note's voice lock and slide", () => {
  const withNote = (extra: Record<string, unknown>) => {
    const base = audibleSong();
    const pattern = Object.values(base.patterns)[0]!;
    return file({ patterns: { [pattern.id]: { ...pattern, notes: [{ ...pattern.notes[0], ...extra }] } } }, base);
  };
  const firstNote = (input: Record<string, unknown>) => Object.values(validateSong(input).song!.patterns)[0]!.notes[0]!;

  it("survive being read: they were stripped from every note that had them", () => {
    expect(firstNote(withNote({ voiceLock: 2, slideToNextSemitones: -5 }))).toMatchObject({ voiceLock: 2, slideToNextSemitones: -5 });
  });

  it("are left off a note that has neither, and dropped when they make no sense", () => {
    expect(firstNote(withNote({}))).not.toHaveProperty("voiceLock");
    expect(firstNote(withNote({}))).not.toHaveProperty("slideToNextSemitones");
    expect(firstNote(withNote({ voiceLock: 7, slideToNextSemitones: "up" }))).not.toHaveProperty("voiceLock");
    expect(firstNote(withNote({ voiceLock: 7, slideToNextSemitones: "up" }))).not.toHaveProperty("slideToNextSemitones");
  });

  it("puts a locked note on the voice it names when the song plays", () => {
    const song = validateSong(withNote({ voiceLock: 2 })).song!;
    const track = song.tracks[0]!;

    const sequenced = sequenceTrack(song, track, 64);

    expect(sequenced.notes.length).toBeGreaterThan(0);
    expect(new Set(sequenced.notes.map((note) => note.voice))).toEqual(new Set([2]));
  });
});

describe("ids that are also the names of things every object has", () => {
  it("do not stand in for a pattern or an instrument that is not there", () => {
    const base = audibleSong();
    const track = base.tracks[0]!;
    const input = file(
      {
        tracks: [{ ...track, clips: [{ ...track.clips[0], patternId: "constructor" }, { ...track.clips[0], id: "c2", startRow: 64, patternId: "toString" }] }],
      },
      base,
    );

    const { song, issues } = validateSong(input);

    expect(song!.tracks[0]!.clips).toEqual([]);
    expect(issues.find((issue) => issue.path === "tracks[0].clips")?.message).toBe("Dropped 2 clip(s) whose pattern is missing.");
  });

  it("are not taken as ids when a file uses __proto__ for one", () => {
    const input = file({});
    // As JSON.parse makes it: an own property, not the prototype.
    const patterns = JSON.parse('{"__proto__": {"lengthRows": 16, "notes": []}}') as Record<string, unknown>;
    const instruments = JSON.parse(`{"__proto__": ${JSON.stringify(defaultInstrumentFor("ay"))}}`) as Record<string, unknown>;

    const { song, issues } = validateSong({ ...input, patterns, instruments, tracks: [] });

    expect(Object.keys(song!.patterns)).toEqual([]);
    expect(Object.getPrototypeOf(song!.patterns)).toBe(Object.prototype);
    expect(Object.keys(song!.instruments)).toEqual([]);
    expect(Object.getPrototypeOf(song!.instruments)).toBe(Object.prototype);
    expect(paths(issues)).toEqual(expect.arrayContaining(["patterns.__proto__", "instruments.__proto__"]));
  });
});

describe("songs the studio itself makes", () => {
  it("read back exactly as written, with nothing to report: the bundled songs and every template", () => {
    const songs = [...builtinSongs(), ...SONG_TEMPLATES.map((template) => template.build("Template"))];
    expect(songs.length).toBeGreaterThan(3);

    for (const song of songs) {
      const result = decodeSongFile(encodeSongFile(song));
      const written = JSON.parse(JSON.stringify(song)) as typeof song;
      expect([song.metadata.name, result.issues]).toEqual([song.metadata.name, []]);
      // What this validator now reads instead of trusting, and the notes it rebuilds.
      expect(result.song.instruments).toEqual(written.instruments);
      expect(result.song.chords).toEqual(written.chords);
      expect(result.song.sections).toEqual(written.sections);
      for (const pattern of Object.values(written.patterns)) {
        expect(result.song.patterns[pattern.id]!.notes).toEqual(pattern.notes);
      }
    }
  });
});
