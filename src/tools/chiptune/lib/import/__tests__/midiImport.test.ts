/**
 * Reading a Standard MIDI File into a song.
 *
 * MIDI went out and could not come back: a melody written elsewhere, or one
 * of these songs taken into a DAW and changed there, had no way in.
 */
import { sequenceSong } from "@/tools/chiptune/lib/audio/sequencer";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { encodeMidi, writeVarLength } from "@/tools/chiptune/lib/export/midi";
import { decodeMidiFile, isMidiFile, MAX_IMPORTED_NOTES, MAX_IMPORTED_TRACKS } from "@/tools/chiptune/lib/import/midiImport";
import { validateSong } from "@/tools/chiptune/lib/model/validate";
import type { Song } from "@/tools/chiptune/lib/types";

/* ---- a file, written by hand ---- */

const ascii = (text: string) => Array.from(text, (character) => character.charCodeAt(0));
const u32 = (value: number) => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
const chunk = (id: string, body: number[]) => [...ascii(id), ...u32(body.length), ...body];
/** An event: how long after the one before it, then its bytes. */
const at = (delta: number, ...bytes: number[]) => [...writeVarLength(delta), ...bytes];
const END = at(0, 0xff, 0x2f, 0x00);
const on = (delta: number, pitch: number, channel = 0, velocity = 100) => at(delta, 0x90 | channel, pitch, velocity);
const off = (delta: number, pitch: number, channel = 0) => at(delta, 0x80 | channel, pitch, 0x40);
const tempo = (delta: number, bpm: number) => {
  const micros = Math.round(60_000_000 / bpm);
  return at(delta, 0xff, 0x51, 0x03, (micros >> 16) & 0xff, (micros >> 8) & 0xff, micros & 0xff);
};
const signature = (numerator: number, power: number) => at(0, 0xff, 0x58, 0x04, numerator, power, 24, 8);
const named = (name: string) => at(0, 0xff, 0x03, name.length, ...ascii(name));

/** A file of these tracks, each a list of events without its end. Ninety-six ticks to the beat unless said. */
function smf(tracks: number[][][], { format = 1, division = 96 }: { format?: number; division?: number } = {}): Uint8Array {
  const header = chunk("MThd", [0, format, 0, tracks.length, (division >> 8) & 0xff, division & 0xff]);
  return Uint8Array.from([...header, ...tracks.flatMap((events) => chunk("MTrk", [...events.flat(), ...END]))]);
}

/** A note of a length, then nothing until the next beat: quarter notes, by default. */
const beat = (pitch: number, ticks = 96, channel = 0) => [on(0, pitch, channel), off(ticks, pitch, channel)];
const notesOf = (song: Song, trackIndex = 0) => {
  const track = song.tracks[trackIndex];
  return song.patterns[track.clips[0].patternId].notes.map((note) => [note.startRow, note.lengthRows, note.pitch]);
};
const messages = (issues: { message: string }[]) => issues.map((issue) => issue.message);

describe("isMidiFile", () => {
  it("knows a MIDI file by the four bytes it begins with", () => {
    expect(isMidiFile(smf([[...beat(60)]]))).toBe(true);
    expect(isMidiFile(new TextEncoder().encode('{"kind":"retrostack-song"}'))).toBe(false);
    expect(isMidiFile(new Uint8Array())).toBe(false);
  });
});

describe("a song exported to MIDI and read back", () => {
  it.each(builtinSongs().map((song) => [song.metadata.name, song] as const))("%s: the notes and the tempo are the ones that went out", (_, song) => {
    const { song: back, issues } = decodeMidiFile(encodeMidi(song), `${song.metadata.name}.mid`);

    expect(issues).toEqual([]);
    expect(back.metadata.name).toBe(song.metadata.name);
    expect(back.tempo).toMatchObject({ bpm: song.tempo.bpm, rowsPerBeat: song.tempo.rowsPerBeat, beatsPerBar: song.tempo.beatsPerBar });
    expect(back.tracks.map((track) => track.name)).toEqual(song.tracks.map((track) => track.name));

    // What each track plays, clip repeats laid out, against the one clip each track comes back as.
    const played = sequenceSong(song).tracks.map((track) =>
      track.notes.map((note) => [note.startRow, note.endRow - note.startRow, Math.round(note.pitch)]).sort((a, b) => a[0] - b[0] || a[2] - b[2]),
    );
    const read = back.tracks.map((_, index) => notesOf(back, index).sort((a, b) => a[0] - b[0] || a[2] - b[2]));
    expect(read).toEqual(played);
  });

  it("is a song the validator has nothing to repair in", () => {
    const { song } = decodeMidiFile(encodeMidi(builtinSongs()[0]));

    expect(validateSong(JSON.parse(JSON.stringify(song))).issues).toEqual([]);
  });

  it("gives each track the chip its name says, and an instrument of that chip", () => {
    const mixed = builtinSongs().find((song) => new Set(song.tracks.map((track) => track.chip)).size === 2)!;
    const { song: back } = decodeMidiFile(encodeMidi(mixed));

    for (const track of back.tracks) {
      const [note] = back.patterns[track.clips[0].patternId].notes;
      if (/\bsid\b/i.test(track.name)) expect(track.chip).toBe("sid");
      if (note) expect(back.instruments[note.instrumentId].chip).toBe(track.chip);
    }
  });
});

describe("what a MIDI file gives a song", () => {
  it("takes one track of quarter notes as notes four rows long, a bar at a time", () => {
    const { song, issues } = decodeMidiFile(smf([[tempo(0, 90), signature(4, 2)], [named("Melody"), ...beat(60), ...beat(64), ...beat(67), ...beat(72)]]), "tune.mid");

    expect(issues).toEqual([]);
    expect(song.tempo).toEqual({ bpm: 90, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 });
    expect(song.tracks).toHaveLength(1);
    expect(song.tracks[0]).toMatchObject({ name: "Melody", chip: "ay" });
    expect(notesOf(song)).toEqual([
      [0, 4, 60],
      [4, 4, 64],
      [8, 4, 67],
      [12, 4, 72],
    ]);
    // One clip, played once, on a pattern of whole bars; the song is as long as it.
    expect(song.tracks[0].clips).toMatchObject([{ startRow: 0, loopMode: "once" }]);
    expect(song.patterns[song.tracks[0].clips[0].patternId].lengthRows).toBe(16);
    expect(song.lengthBars).toBe(1);
  });

  it("is named for its file where the file does not name it", () => {
    expect(decodeMidiFile(smf([[...beat(60)]]), "My Tune.MID").song.metadata.name).toBe("My Tune");
    expect(decodeMidiFile(smf([[...beat(60)]])).song.metadata.name).toBe("Imported MIDI");
    expect(decodeMidiFile(smf([[named("Theme"), tempo(0, 120)], [...beat(60)]]), "x.mid").song.metadata.name).toBe("Theme");
  });

  it("reads how hard each note was played", () => {
    const { song } = decodeMidiFile(smf([[on(0, 60, 0, 127), off(96, 60), on(0, 62, 0, 64), off(96, 62)]]));
    const [loud, soft] = song.patterns[song.tracks[0].clips[0].patternId].notes;

    expect(loud.velocity).toBe(1);
    expect(soft.velocity).toBeCloseTo(64 / 127, 5);
  });

  it("takes a note-on of no velocity for the note's end, and a status left out for the one before", () => {
    // Running status: the second and third events carry no status byte of their own.
    const events = [at(0, 0x90, 60, 100), at(96, 60, 0), at(0, 64, 100), at(96, 64, 0)];

    expect(notesOf(decodeMidiFile(smf([events])).song)).toEqual([
      [0, 4, 60],
      [4, 4, 64],
    ]);
  });

  it("makes a track of each channel of a file that has one track for all of them", () => {
    const { song } = decodeMidiFile(smf([[...beat(60, 96, 0), ...beat(36, 96, 1)]], { format: 0 }));

    expect(song.tracks).toHaveLength(2);
    expect(notesOf(song, 0)).toEqual([[0, 4, 60]]);
    expect(notesOf(song, 1)).toEqual([[4, 4, 36]]);
  });

  it("reads any number of ticks to the beat", () => {
    expect(notesOf(decodeMidiFile(smf([[...beat(60, 480), ...beat(62, 240)]], { division: 480 })).song)).toEqual([
      [0, 4, 60],
      [4, 2, 62],
    ]);
  });

  it("uses finer rows where the notes need them: twelve to the beat for triplets", () => {
    const triplet = [on(0, 60), off(32, 60), on(0, 62), off(32, 62), on(0, 64), off(32, 64)];
    const { song, issues } = decodeMidiFile(smf([triplet]));

    expect(issues).toEqual([]);
    expect(song.tempo.rowsPerBeat).toBe(12);
    expect(notesOf(song)).toEqual([
      [0, 4, 60],
      [4, 4, 62],
      [8, 4, 64],
    ]);
  });

  it("passes over what is not a note: system exclusive, controllers, chunks it does not know", () => {
    const events = [at(0, 0xf0, 3, 0x7e, 0x7f, 0xf7), at(0, 0xb0, 7, 100), at(0, 0xc0, 5), at(0, 0xe0, 0, 64), ...beat(60)];
    const bytes = smf([events]);
    const withStranger = Uint8Array.from([...bytes.slice(0, 14), ...chunk("XFIH", [1, 2, 3]), ...bytes.slice(14)]);

    expect(notesOf(decodeMidiFile(withStranger).song)).toEqual([[0, 4, 60]]);
  });
});

describe("what a MIDI file has that a chip song cannot hold, and says so", () => {
  it("uses the first tempo of a file that changes it", () => {
    const { song, issues } = decodeMidiFile(smf([[tempo(0, 100), tempo(384, 140)], [...beat(60)]]));

    expect(song.tempo.bpm).toBe(100);
    expect(messages(issues)).toEqual(["The tempo changes 1 time in the file. A song has one tempo: the first, 100 BPM, is used."]);
    expect(issues[0]).toMatchObject({ path: "tempo.bpm", repaired: true });
  });

  it("holds a tempo to what a song can play", () => {
    const { song, issues } = decodeMidiFile(smf([[tempo(0, 20)], [...beat(60)]]));

    expect(song.tempo.bpm).toBe(40);
    expect(messages(issues)).toEqual(["The file's tempo is 20 BPM. A song's is 40 to 300, so 40 is used."]);
  });

  it("counts a bar of six eighths as three beats, and says when a bar is not whole beats", () => {
    expect(decodeMidiFile(smf([[signature(6, 3)], [...beat(60)]])).song.tempo.beatsPerBar).toBe(3);

    const odd = decodeMidiFile(smf([[signature(7, 3)], [...beat(60)]]));
    expect(odd.song.tempo.beatsPerBar).toBe(4);
    expect(messages(odd.issues)).toEqual(["The file is in 7/8. A song's bar is whole quarter-note beats, so four are used."]);
  });

  it("moves notes that start between rows to the nearest, and counts them", () => {
    // Ten ticks late, on a grid no row count fits.
    const { song, issues } = decodeMidiFile(smf([[on(10, 60), off(86, 60), on(0, 62), off(96, 62)]]));

    expect(song.tempo.rowsPerBeat).toBe(4);
    expect(notesOf(song)).toEqual([
      [0, 4, 60],
      [4, 4, 62],
    ]);
    expect(messages(issues)).toEqual(["1 of 2 notes did not start on a row and was moved to the nearest. Rows are sixteenth notes."]);
  });

  it("drops the notes a chip has no voice for, a track at a time", () => {
    // A four-note chord: a chip plays three at once.
    const chord = [on(0, 60), on(0, 64), on(0, 67), on(0, 72), off(96, 60), off(0, 64), off(0, 67), off(0, 72)];
    const { song, issues } = decodeMidiFile(smf([[named("Piano"), ...chord], [named("Bass"), ...beat(36)]]));

    expect(notesOf(song, 0)).toHaveLength(3);
    expect(notesOf(song, 1)).toHaveLength(1);
    expect(issues).toEqual([{ path: "tracks.0", message: '"Piano": 1 note dropped. A chip plays three notes at once.', repaired: true }]);
  });

  it("says that percussion comes in as pitches", () => {
    const { song, issues } = decodeMidiFile(smf([[...beat(36, 96, 9)]]));

    expect(song.tracks[0].name).toBe("Drums");
    expect(messages(issues)).toEqual(['"Drums" is General MIDI percussion. Its notes come in as pitches, not as drum sounds.']);
  });

  it("imports what came before the place a file breaks off", () => {
    const whole = smf([[...beat(60), ...beat(62)]]);
    // Cut inside the second note's start: the end of the track, its end and three bytes of its start are gone.
    const { song, issues } = decodeMidiFile(whole.slice(0, whole.length - 11));

    expect(notesOf(song)).toEqual([[0, 4, 60]]);
    expect(messages(issues)).toContain("The file ends in the middle of a track. What came before it is imported.");
  });

  it("lets a note the file never ends last to where the file stops", () => {
    const whole = smf([[...beat(60), ...beat(62)]]);
    // Cut inside the second note's end: it started, and the time to its end was read.
    const { song } = decodeMidiFile(whole.slice(0, whole.length - 7));

    expect(notesOf(song)).toEqual([
      [0, 4, 60],
      [4, 4, 62],
    ]);
  });

  it("stops at the notes a song can hold", () => {
    const many: number[][] = [];
    for (let index = 0; index < MAX_IMPORTED_NOTES + 5; index++) many.push(on(0, 60 + (index % 3)), off(24, 60 + (index % 3)));
    const { song, issues } = decodeMidiFile(smf([many]));

    expect(notesOf(song).length).toBeLessThanOrEqual(MAX_IMPORTED_NOTES);
    expect(messages(issues).some((message) => message.startsWith(`The file has ${(MAX_IMPORTED_NOTES + 5).toLocaleString("en-US")} notes.`))).toBe(true);
  });

  it("stops at the tracks a song is given, and cuts a name to what a name may be", () => {
    const tracks = Array.from({ length: MAX_IMPORTED_TRACKS + 3 }, (_, index) => [named(index === 0 ? "x".repeat(120) : `Part ${index + 1}`), ...beat(60)]);
    // A conductor first, so every track that follows is a part with a name of its own.
    const { song, issues } = decodeMidiFile(smf([[tempo(0, 120)], ...tracks]));

    expect(song.tracks).toHaveLength(MAX_IMPORTED_TRACKS);
    expect(song.tracks[0].name).toBe("x".repeat(80));
    expect(messages(issues)).toEqual([`The file has ${MAX_IMPORTED_TRACKS + 3} parts with notes. The first ${MAX_IMPORTED_TRACKS} are imported.`]);
  });

  it("counts a time signature that changes, and uses the first", () => {
    const { song, issues } = decodeMidiFile(smf([[signature(3, 2), at(288, 0xff, 0x58, 0x04, 4, 2, 24, 8)], [...beat(60)]]));

    expect(song.tempo.beatsPerBar).toBe(3);
    expect(messages(issues)).toEqual(["The time signature changes 1 time in the file. The first is used."]);
  });
});

describe("a file that is not one to import", () => {
  it.each([
    ["no MIDI file", new TextEncoder().encode("RIFF....WAVE"), "That is not a MIDI file."],
    ["a header cut short", Uint8Array.from([...ascii("MThd"), 0, 0, 0, 6, 0, 1]), "That MIDI file is damaged: its header is incomplete."],
    ["separate patterns (format 2)", smf([[...beat(60)]], { format: 2 }), "That MIDI file holds separate patterns (format 2), which cannot be imported."],
    ["time counted in frames", smf([[...beat(60)]], { division: 0xe728 }), "That MIDI file counts time in frames (SMPTE), which cannot be imported."],
    ["no notes", smf([[tempo(0, 120)], [named("Empty")]]), "That MIDI file has no notes."],
  ])("refuses %s, and says why", (_, bytes, message) => {
    expect(() => decodeMidiFile(bytes)).toThrow(message);
  });

  it("allocates nothing for a track that claims to be longer than the file", () => {
    const lying = Uint8Array.from([...smf([]), ...ascii("MTrk"), 0x7f, 0xff, 0xff, 0xff, ...on(0, 60).flat(), ...off(96, 60).flat()]);
    // The header says no tracks; say one, as the chunk that follows is one.
    lying[11] = 1;

    const { song, issues } = decodeMidiFile(lying);

    expect(notesOf(song)).toEqual([[0, 4, 60]]);
    expect(messages(issues)).toContain("The file ends in the middle of a track. What came before it is imported.");
  });
});
