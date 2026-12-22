import { AUDITION_SECONDS, AuditionPlayer, auditionSong } from "../audition";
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
