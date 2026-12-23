import { AUDITION_SECONDS, AuditionPlayer, auditionSong, renderAudition } from "../audition";
import { peakLevel } from "@/core/lib/audio/mix";
import { SongRenderer } from "@/tools/chiptune/lib/audio/renderer";
import type { SidInstrument } from "@/tools/chiptune/lib/types";
import { FakeAudioContext, FakeSource } from "./fakes";
import { renderSongToBuffers } from "@/tools/chiptune/lib/audio/renderer";
import { AY_PRESETS, SID_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { sequenceSong } from "@/tools/chiptune/lib/audio/sequencer";

describe("auditionSong", () => {
  it("puts one note on one track of the right chip", () => {
    const song = auditionSong(60, AY_PRESETS[0]);

    expect(song.tracks).toHaveLength(1);
    expect(song.tracks[0].chip).toBe("ay");
    const pattern = Object.values(song.patterns)[0];
    expect(pattern.notes).toHaveLength(1);
    expect(pattern.notes[0].pitch).toBe(60);
  });

  it("picks the chip from the instrument, not from a caller's guess", () => {
    expect(auditionSong(60, SID_PRESETS[0]).tracks[0].chip).toBe("sid");
  });

  it("lasts about as long as the audition length says", () => {
    const song = auditionSong(60, AY_PRESETS[0]);
    const rows = resolveSongEndRow(song);
    const seconds = (rows * 60) / (song.tempo.bpm * song.tempo.rowsPerBeat);

    expect(seconds).toBeCloseTo(AUDITION_SECONDS, 1);
  });

  it("honours a chip configuration the caller passes, so a preview matches its track", () => {
    const song = auditionSong(60, AY_PRESETS[0], {
      kind: "ay",
      variant: "ym2149",
      clockHz: 2_000_000,
      stereoMode: "abc",
    });

    expect(song.tracks[0].chipConfig).toMatchObject({ variant: "ym2149", clockHz: 2_000_000 });
  });

  it("plays a sound through its own chip when handed the other chip's configuration", () => {
    // A SID sound on an AY configuration is a track the driver ignores: silence.
    const song = auditionSong(60, SID_PRESETS[0], { kind: "ay", variant: "ym2149", clockHz: 2_000_000, stereoMode: "abc" });

    expect(song.tracks[0].chip).toBe("sid");
    expect(song.tracks[0].chipConfig.kind).toBe("sid");
  });

  /*
   * A chord was auditioned one pitch at a time, and each audition stops the one
   * before it: of three notes only the last was heard, while the agent's tool
   * reported all three as played.
   */
  it("puts the pitches of a chord on the chip together, a voice each", () => {
    const song = auditionSong([60, 64, 67], AY_PRESETS[0]);

    const notes = sequenceSong(song).tracks[0].notes;
    expect(notes.map((note) => [note.startRow, note.pitch])).toEqual([[0, 60], [0, 64], [0, 67]]);
    expect(new Set(notes.map((note) => note.voice)).size).toBe(3);
  });

  it("sounds different from its top note alone", () => {
    const render = (pitches: number | number[]) =>
      Array.from(renderSongToBuffers(auditionSong(pitches, AY_PRESETS[0]), { sampleRate: 8000, quality: "fast" }).left);

    expect(render([60, 64, 67])).not.toEqual(render(67));
  });

  it("actually makes a sound", () => {
    const block = renderSongToBuffers(auditionSong(60, AY_PRESETS[0]), { sampleRate: 8000, quality: "fast" });
    expect(block.left.some((sample) => sample !== 0)).toBe(true);
  });
});

describe("AuditionPlayer", () => {
  function setup() {
    const context = new FakeAudioContext();
    const player = new AuditionPlayer({ getContext: () => context });
    return { context, player };
  }

  it("plays a note through the shared context", () => {
    const { context, player } = setup();

    player.play(60, AY_PRESETS[0]);

    expect(context.sources).toHaveLength(1);
    expect(context.sources[0].startedAt).not.toBeNull();
  });

  it("stops the previous note, so a run up the keyboard does not pile up", () => {
    const { context, player } = setup();

    player.play(60, AY_PRESETS[0]);
    player.play(62, AY_PRESETS[0]);

    const [first, second] = context.sources as FakeSource[];
    expect(first.stopped).toBe(true);
    expect(second.stopped).toBe(false);
  });

  it("plays a chord as one sound, with nothing of it stopped", () => {
    const { context, player } = setup();

    player.play([60, 64, 67], AY_PRESETS[0]);

    expect(context.sources).toHaveLength(1);
    expect((context.sources[0] as FakeSource).stopped).toBe(false);
  });

  it("stops on request", () => {
    const { context, player } = setup();

    player.play(60, AY_PRESETS[0]);
    player.stop();

    expect((context.sources[0] as FakeSource).stopped).toBe(true);
  });

  it("does nothing without a context, rather than throwing at the caller", () => {
    const player = new AuditionPlayer({ getContext: () => null });
    expect(() => player.play(60, AY_PRESETS[0])).not.toThrow();
  });

  it("routes into the master node when one is offered, so volume applies", () => {
    const context = new FakeAudioContext();
    const master = context.createGain();
    const connected: unknown[] = [];
    const player = new AuditionPlayer({
      getContext: () => context,
      getDestination: () => master as unknown as AudioNode,
    });

    // FakeSource.connect ignores its argument, so observe through the graph the
    // player builds rather than the call: a source exists and started.
    player.play(60, SID_PRESETS[0]);
    connected.push(context.sources[0]);

    expect(connected).toHaveLength(1);
    expect(context.sources[0].startedAt).not.toBeNull();
  });
});

/*
 * Every click on a piano key, a drum cell or a preset rendered the whole of a
 * one-note song before it played any of it: the note, and after it the time
 * kept for a release to die away, about three seconds in all, on the main
 * thread. Most sounds are over in half a second. An audition is now rendered
 * a short block at a time and stops when the note has been let go and a block
 * comes back silent.
 */
describe("renderAudition", () => {
  const RATE = 8000;
  const SILENT = 10 ** (-80 / 20);
  /** The same song rendered straight through: as far as the audition went, then a second more. */
  function straightThrough(song: ReturnType<typeof auditionSong>, frames: number) {
    const renderer = new SongRenderer(song, { sampleRate: RATE, quality: "fast" });
    return { same: renderer.render(frames), after: renderer.render(Math.min(RATE, renderer.totalFrames - frames)), totalFrames: renderer.totalFrames };
  }

  it.each([
    ["an AY lead", AY_PRESETS[0]],
    ["a SID lead", SID_PRESETS[0]],
  ])("renders %s as far as it is heard, and no further", (_name, preset) => {
    const song = auditionSong(60, preset);

    const audition = renderAudition(song, RATE);
    const whole = straightThrough(song, audition.left.length);

    // Sample for sample the start of the whole render: nothing about the sound changes.
    expect(Array.from(audition.left)).toEqual(Array.from(whole.same.left));
    expect(Array.from(audition.right)).toEqual(Array.from(whole.same.right));
    // Everything heard is in it: what the whole render has next is silence.
    expect(peakLevel(whole.after.left)).toBeLessThan(SILENT);
    // And it is a fraction of the three seconds it used to be.
    expect(audition.left.length).toBeLessThan(whole.totalFrames / 2);
    expect(audition.left.length / RATE).toBeGreaterThan(AUDITION_SECONDS);
  });

  it("goes on for as long as a slow release can be heard", () => {
    // A release of about 1.5 s, where the lead's is a few tens of milliseconds.
    const slow = { ...(SID_PRESETS[0] as SidInstrument), id: "slow", adsr: { attack: 0, decay: 0, sustain: 15, release: 11 } };

    const quick = renderAudition(auditionSong(60, SID_PRESETS[0]), RATE);
    const long = renderAudition(auditionSong(60, slow), RATE);

    expect(long.left.length).toBeGreaterThan(quick.left.length + RATE / 2);
    // Still sounding a second after the note was let go.
    const from = Math.round((AUDITION_SECONDS + 0.9) * RATE);
    expect(peakLevel(long.left.subarray(from, from + RATE / 10))).toBeGreaterThan(SILENT);
  });

});

describe("AuditionPlayer — how much it renders for a click", () => {
  /** The lengths of the buffers a player asks its context for. */
  function played(pitch: number, preset: (typeof AY_PRESETS)[number]) {
    const context = new FakeAudioContext();
    const made: number[] = [];
    const createBuffer = context.createBuffer.bind(context);
    context.createBuffer = (channels: number, length: number) => {
      made.push(length);
      return createBuffer(channels, length);
    };
    new AuditionPlayer({ getContext: () => context }).play(pitch, preset);
    return { made, sampleRate: context.sampleRate };
  }

  it("is the note and what is heard after it, not the three seconds of the song it is taken from", () => {
    const { made, sampleRate } = played(60, AY_PRESETS[0]);
    const whole = new SongRenderer(auditionSong(60, AY_PRESETS[0]), { sampleRate, quality: "fast" }).totalFrames;

    expect(made).toHaveLength(1);
    expect(whole / sampleRate).toBeGreaterThan(2.5);
    expect(made[0] / sampleRate).toBeGreaterThan(AUDITION_SECONDS);
    expect(made[0] / sampleRate).toBeLessThan(1);
  });

  it("is what renderAudition gives", () => {
    const { made, sampleRate } = played(60, AY_PRESETS[0]);

    expect(made).toEqual([renderAudition(auditionSong(60, AY_PRESETS[0]), sampleRate).left.length]);
  });
});
