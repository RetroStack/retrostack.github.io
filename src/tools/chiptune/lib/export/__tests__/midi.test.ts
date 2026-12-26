import { channelForTrack, encodeMidi, MIDI_PPQ, writeVarLength } from "../midi";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { addTrack, setTempo, updateTrack } from "@/tools/chiptune/lib/model/reducers";
import { makeClip, makeNote, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";

const neon = builtinSongs().find((song) => song.metadata.name === "Neon Arcade")!;
const blip = builtinSongs().find((song) => song.metadata.name === "Blip Test")!;

// ---------------------------------------------------------------------------
// A reader, so the tests assert on a parsed file rather than on byte offsets.
// ---------------------------------------------------------------------------

interface ParsedEvent {
  tick: number;
  status: number;
  data: number[];
  /** Present for meta events. */
  meta?: number;
  text?: string;
}

interface ParsedFile {
  format: number;
  trackCount: number;
  division: number;
  tracks: ParsedEvent[][];
}

function parseMidi(bytes: Uint8Array): ParsedFile {
  let at = 0;

  const string = (length: number) => {
    const value = String.fromCharCode(...bytes.slice(at, at + length));
    at += length;
    return value;
  };
  const u16 = () => ((bytes[at++] << 8) | bytes[at++]) >>> 0;
  const u32 = () => ((bytes[at++] << 24) | (bytes[at++] << 16) | (bytes[at++] << 8) | bytes[at++]) >>> 0;
  const varLength = () => {
    let value = 0;
    for (;;) {
      const byte = bytes[at++];
      value = (value << 7) | (byte & 0x7f);
      if ((byte & 0x80) === 0) return value;
    }
  };

  expect(string(4)).toBe("MThd");
  expect(u32()).toBe(6);
  const format = u16();
  const trackCount = u16();
  const division = u16();

  const tracks: ParsedEvent[][] = [];
  while (at < bytes.length) {
    expect(string(4)).toBe("MTrk");
    const length = u32();
    const end = at + length;

    const events: ParsedEvent[] = [];
    let tick = 0;
    let runningStatus = 0;

    while (at < end) {
      tick += varLength();
      let status = bytes[at];
      if (status & 0x80) at++;
      else status = runningStatus;

      if (status === 0xff) {
        const meta = bytes[at++];
        const size = varLength();
        const data = Array.from(bytes.slice(at, at + size));
        at += size;
        events.push({ tick, status, meta, data, text: String.fromCharCode(...data) });
        continue;
      }

      runningStatus = status;
      const size = (status & 0xf0) === 0xc0 || (status & 0xf0) === 0xd0 ? 1 : 2;
      const data = Array.from(bytes.slice(at, at + size));
      at += size;
      events.push({ tick, status, data });
    }

    at = end;
    tracks.push(events);
  }

  return { format, trackCount, division, tracks };
}

const notesOn = (events: ParsedEvent[]) => events.filter((event) => (event.status & 0xf0) === 0x90);
const notesOff = (events: ParsedEvent[]) => events.filter((event) => (event.status & 0xf0) === 0x80);

// ---------------------------------------------------------------------------

describe("writeVarLength", () => {
  it.each([
    [0, [0x00]],
    [0x40, [0x40]],
    [0x7f, [0x7f]],
    [0x80, [0x81, 0x00]],
    [0x2000, [0xc0, 0x00]],
    [0x100000, [0xc0, 0x80, 0x00]],
    [0x0fffffff, [0xff, 0xff, 0xff, 0x7f]],
  ])("encodes %i the way the spec's own table does", (value, expected) => {
    expect(writeVarLength(value)).toEqual(expected);
  });
});

describe("channelForTrack", () => {
  it("never puts a melodic part on the drum channel", () => {
    for (let index = 0; index < 40; index += 1) {
      expect(channelForTrack(index)).not.toBe(9);
      expect(channelForTrack(index)).toBeLessThan(16);
    }
  });

  it("gives each of the first fifteen tracks its own channel", () => {
    const channels = Array.from({ length: 15 }, (_, index) => channelForTrack(index));
    expect(new Set(channels).size).toBe(15);
  });
});

describe("encodeMidi", () => {
  it("writes a format 1 file with a conductor track plus one track per part", () => {
    const file = parseMidi(encodeMidi(neon));

    expect(file.format).toBe(1);
    expect(file.division).toBe(MIDI_PPQ);
    expect(file.trackCount).toBe(1 + neon.tracks.length);
    expect(file.tracks).toHaveLength(1 + neon.tracks.length);
  });

  it("states the song's tempo, so the file plays at the right speed", () => {
    const file = parseMidi(encodeMidi(neon));
    const tempo = file.tracks[0].find((event) => event.meta === 0x51)!;

    const microseconds = (tempo.data[0] << 16) | (tempo.data[1] << 8) | tempo.data[2];
    expect(Math.round(60_000_000 / microseconds)).toBe(neon.tempo.bpm);
  });

  it("names the song and each part", () => {
    const file = parseMidi(encodeMidi(neon));

    expect(file.tracks[0].find((event) => event.meta === 0x03)?.text).toBe("Neon Arcade");
    neon.tracks.forEach((track, index) => {
      expect(file.tracks[index + 1].find((event) => event.meta === 0x03)?.text).toBe(track.name);
    });
  });

  it("ends every track chunk, or the file will not open", () => {
    const file = parseMidi(encodeMidi(neon));

    for (const events of file.tracks) {
      expect(events[events.length - 1].meta).toBe(0x2f);
    }
  });

  it("pairs every note on with a note off", () => {
    const file = parseMidi(encodeMidi(neon));

    for (const events of file.tracks.slice(1)) {
      expect(notesOn(events)).toHaveLength(notesOff(events).length);
    }
  });

  it("expands clip repeats, since that is the part worth exporting", () => {
    // The arrangement's repeats are resolved onto one timeline, so the file has
    // far more notes than the patterns contain.
    const patternNotes = Object.values(neon.patterns).reduce((total, pattern) => total + pattern.notes.length, 0);
    const file = parseMidi(encodeMidi(neon));
    const exported = file.tracks.slice(1).reduce((total, events) => total + notesOn(events).length, 0);

    expect(exported).toBeGreaterThan(patternNotes);
  });

  it("places a note where the song places it", () => {
    const file = parseMidi(encodeMidi(blip));
    const events = file.tracks[1];
    const first = notesOn(events)[0];

    const pattern = Object.values(blip.patterns)[0];
    const earliest = Math.min(...pattern.notes.map((note) => note.startRow));
    const ticksPerRow = MIDI_PPQ / blip.tempo.rowsPerBeat;

    expect(first.tick).toBe(Math.round(earliest * ticksPerRow));
    expect(first.data[0]).toBe(pattern.notes.find((note) => note.startRow === earliest)!.pitch);
  });

  /*
   * The file left swing out on purpose while the preview played straight: a
   * file that swung when the song did not would have been the worse of the
   * two. The song swings now, and the file with it.
   */
  it("places the notes of every second row late, as the song plays them with swing", () => {
    const base = loopedSong(8, "ay-square-lead");
    const starts = (swing: number) => notesOn(parseMidi(encodeMidi({ ...base, tempo: { ...base.tempo, swing } })).tracks[1]).map((event) => event.tick);
    const ticksPerRow = MIDI_PPQ / base.tempo.rowsPerBeat;

    const straight = starts(0);
    const swung = starts(0.5);

    expect(straight.slice(0, 4)).toEqual([0, ticksPerRow, 2 * ticksPerRow, 3 * ticksPerRow]);
    // A quarter of a row late on rows 1 and 3, and on time on rows 0 and 2.
    expect(swung.slice(0, 4)).toEqual([0, ticksPerRow * 1.25, 2 * ticksPerRow, ticksPerRow * 3.25]);
    expect(swung).toHaveLength(straight.length);
  });

  /*
   * A song may have from one to sixteen rows to the beat, and 96 ticks do not
   * divide by all of them: by five, seven, nine, ten, eleven, thirteen,
   * fourteen or fifteen a row is not a whole number of ticks. Each note is
   * placed from the start of the song, not from the note before, so what is
   * lost is the rounding of one position: half a tick at most, wherever in the
   * song the note is, and nothing at all on a beat.
   */
  it.each([5, 7, 9, 10, 11, 13, 14, 15])("keeps a song of %i rows to the beat in time to its end", (rowsPerBeat) => {
    // A hundred bars of four beats, with a note on every row.
    const beats = 400;
    const base = loopedSong(16, "ay-square-lead");
    const song = { ...base, lengthBars: beats / 4, tempo: { ...base.tempo, rowsPerBeat } };
    const starts = notesOn(parseMidi(encodeMidi(song)).tracks[1]).map((event) => event.tick);

    expect(starts).toHaveLength(beats * rowsPerBeat);
    const furthestOff = Math.max(...starts.map((tick, row) => Math.abs(tick - (row * MIDI_PPQ) / rowsPerBeat)));
    expect(furthestOff).toBeLessThanOrEqual(0.5);
    // The four hundredth beat is where it belongs, to the tick.
    expect(starts[(beats - 1) * rowsPerBeat]).toBe((beats - 1) * MIDI_PPQ);
  });

  it("never writes a zero-length note, which players drop", () => {
    const file = parseMidi(encodeMidi(neon));

    for (const events of file.tracks.slice(1)) {
      const open = new Map<number, number>();
      for (const event of events) {
        if ((event.status & 0xf0) === 0x90) open.set(event.data[0], event.tick);
        else if ((event.status & 0xf0) === 0x80) {
          const started = open.get(event.data[0]);
          if (started !== undefined) expect(event.tick).toBeGreaterThan(started);
          open.delete(event.data[0]);
        }
      }
    }
  });

  it("releases a note before retriggering it at the same tick", () => {
    const file = parseMidi(encodeMidi(neon));

    for (const events of file.tracks.slice(1)) {
      const sameTick = events.filter((event) => event.tick === events[events.length - 2]?.tick);
      const offIndex = sameTick.findIndex((event) => (event.status & 0xf0) === 0x80);
      const onIndex = sameTick.findIndex((event) => (event.status & 0xf0) === 0x90);
      if (offIndex >= 0 && onIndex >= 0) expect(offIndex).toBeLessThan(onIndex);
    }
  });

  it("carries level and pan as controllers rather than baking them into velocity", () => {
    let song = createSong("Mix");
    song = addTrack(song, "ay").song;
    const trackId = song.tracks[0].id;
    song = updateTrack(song, trackId, { volume: 0.5, pan: -1 }).song;

    const events = parseMidi(encodeMidi(song)).tracks[1];
    const volume = events.find((event) => (event.status & 0xf0) === 0xb0 && event.data[0] === 7);
    const pan = events.find((event) => (event.status & 0xf0) === 0xb0 && event.data[0] === 10);

    expect(volume?.data[1]).toBe(64);
    expect(pan?.data[1]).toBe(0);
  });

  /** One AY track playing a one-row pattern, with one note of `instrumentId`, over `rows` rows. */
  function loopedSong(rows: number, instrumentId: string) {
    const pattern = makePattern({ lengthRows: 1, notes: [makeNote({ startRow: 0, lengthRows: 1, pitch: 60, instrumentId })] });
    const track = ayTrack({ clips: [makeClip(pattern.id, { startRow: 0, loopMode: "untilNext" })] });
    return makeSong({ lengthBars: rows / 16, tracks: [track], patterns: { [pattern.id]: pattern } });
  }
  const programOf = (events: ParsedEvent[]) => events.find((event) => (event.status & 0xf0) === 0xc0)?.data[0];

  it("gives a part of pads the warm pad it is meant to have", () => {
    // Program bytes count from zero: 89 is Pad 2 (warm). It wrote 90, which is Pad 3 (polysynth).
    expect(programOf(parseMidi(encodeMidi(loopedSong(16, "ay-string-pad"))).tracks[1])).toBe(89);
    // And a lead keeps its square lead.
    expect(programOf(parseMidi(encodeMidi(loopedSong(16, "ay-square-lead"))).tracks[1])).toBe(80);
  });

  it("writes a part of thirty thousand notes, where it ran out of stack", () => {
    // A long loop of a short pattern: nothing unusual, and well inside what a song may play.
    const file = parseMidi(encodeMidi(loopedSong(30_000, "ay-square-lead")));

    expect(notesOn(file.tracks[1])).toHaveLength(30_000);
    expect(notesOff(file.tracks[1])).toHaveLength(30_000);
  });

  it("keeps parts on separate channels", () => {
    const file = parseMidi(encodeMidi(neon));
    const channels = file.tracks.slice(1).map((events) => notesOn(events)[0]?.status & 0x0f);

    expect(new Set(channels).size).toBe(channels.length);
  });

  it("tracks the tempo when it changes", () => {
    const file = parseMidi(encodeMidi(setTempo(neon, 90).song));
    const tempo = file.tracks[0].find((event) => event.meta === 0x51)!;
    const microseconds = (tempo.data[0] << 16) | (tempo.data[1] << 8) | tempo.data[2];

    expect(Math.round(60_000_000 / microseconds)).toBe(90);
  });

  it("writes a valid file for a song with no tracks at all", () => {
    const file = parseMidi(encodeMidi(createSong("Empty")));

    expect(file.trackCount).toBe(1);
    expect(file.tracks).toHaveLength(1);
  });
});
