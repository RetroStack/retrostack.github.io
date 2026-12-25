/**
 * The render worker's behaviour, without a worker.
 *
 * The two things most likely to break here are generation handling — an edit
 * mid-playback must silently drop the chunks already in flight — and the frame
 * cursor, which is what the playhead is drawn from.
 */

import { RenderSession } from "../renderSession";
import { transferablesOf, type WorkerCommand, type WorkerEvent } from "../protocol";
import { renderSongToBuffers } from "@/tools/chiptune/lib/audio/renderer";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { makeSong, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";

const SAMPLE_RATE = 8000;

beforeEach(resetTestIds);

function loadCommand(overrides: Partial<Extract<WorkerCommand, { type: "load" }>> = {}) {
  return {
    type: "load" as const,
    generation: 1,
    song: audibleSong(),
    sampleRate: SAMPLE_RATE,
    quality: "fast" as const,
    ...overrides,
  };
}

function chunksOf(events: WorkerEvent[]) {
  return events.filter((event): event is Extract<WorkerEvent, { type: "chunk" }> => event.type === "chunk");
}

describe("load", () => {
  it("reports what the engine needs to schedule against", () => {
    const session = new RenderSession();
    const [event] = session.handle(loadCommand());

    expect(event).toMatchObject({ type: "loaded", generation: 1, sampleRate: SAMPLE_RATE, frameRate: 50 });
    if (event.type !== "loaded") throw new Error("expected a loaded event");
    expect(event.totalFrames).toBeGreaterThan(0);
    expect(event.ticksPerRow).toBeGreaterThan(0);
  });

  it("lists tracks in order, so meter values map back to them", () => {
    const song = audibleSong();
    const session = new RenderSession();
    const [event] = session.handle(loadCommand({ song }));

    if (event.type !== "loaded") throw new Error("expected a loaded event");
    expect(event.trackIds).toEqual(song.tracks.map((track) => track.id));
  });

  it("replaces the previous song rather than layering on it", () => {
    const session = new RenderSession();
    session.handle(loadCommand({ generation: 1 }));
    const [event] = session.handle(loadCommand({ generation: 2, song: makeSong() }));

    if (event.type !== "loaded") throw new Error("expected a loaded event");
    expect(event.generation).toBe(2);
    expect(event.trackIds).toEqual([]);
  });
});

describe("render", () => {
  it("hands back audio and where in the song it belongs", () => {
    const session = new RenderSession();
    session.handle(loadCommand());

    const [chunk] = chunksOf(session.handle({ type: "render", generation: 1, chunkId: 0, frames: 256 }));

    expect(chunk.startFrame).toBe(0);
    expect(chunk.left).toHaveLength(256);
    expect(chunk.right).toHaveLength(256);
    expect(chunk.left.some((sample) => sample !== 0)).toBe(true);
  });

  it("advances the frame cursor so the playhead keeps moving", () => {
    const session = new RenderSession();
    session.handle(loadCommand());

    const first = chunksOf(session.handle({ type: "render", generation: 1, chunkId: 0, frames: 128 }))[0];
    const second = chunksOf(session.handle({ type: "render", generation: 1, chunkId: 1, frames: 128 }))[0];

    expect(first.startFrame).toBe(0);
    expect(second.startFrame).toBe(128);
  });

  it("matches a single-pass render, so chunking cannot change the sound", () => {
    const song = audibleSong();
    const session = new RenderSession();
    session.handle(loadCommand({ song }));

    const chunked = new Float32Array(1024);
    for (let index = 0; index < 8; index++) {
      const chunk = chunksOf(session.handle({ type: "render", generation: 1, chunkId: index, frames: 128 }))[0];
      chunked.set(chunk.left, index * 128);
    }

    const whole = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE, quality: "fast" }).left;
    expect(Array.from(chunked)).toEqual(Array.from(whole.subarray(0, 1024)));
  });

  it("says when the song and its release tail are done", () => {
    const session = new RenderSession();
    const [loaded] = session.handle(loadCommand());
    if (loaded.type !== "loaded") throw new Error("expected a loaded event");

    const early = chunksOf(session.handle({ type: "render", generation: 1, chunkId: 0, frames: 64 }))[0];
    expect(early.finished).toBe(false);

    const rest = chunksOf(
      session.handle({ type: "render", generation: 1, chunkId: 1, frames: loaded.totalFrames }),
    )[0];
    expect(rest.finished).toBe(true);
  });

  it("times each chunk from the injected clock, for the debug HUD", () => {
    let clock = 0;
    const session = new RenderSession({ now: () => (clock += 4) });
    session.handle(loadCommand());

    const [chunk] = chunksOf(session.handle({ type: "render", generation: 1, chunkId: 0, frames: 64 }));
    expect(chunk.renderMs).toBe(4);
  });
});

describe("seek", () => {
  it("moves the cursor so the next chunk reports the new position", () => {
    const session = new RenderSession();
    session.handle(loadCommand());
    session.handle({ type: "seek", generation: 1, frame: 512 });

    const [chunk] = chunksOf(session.handle({ type: "render", generation: 1, chunkId: 0, frames: 64 }));
    expect(chunk.startFrame).toBe(512);
  });
});

/*
 * An edit made while a song plays. The session keeps its renderer, and with
 * it the chips, where the edit leaves the chips as they were; where it does
 * not, it builds a new one and seeks, as a load and a seek would.
 */
describe("patch", () => {
  const edited = () => {
    const song = audibleSong();
    return { ...song, tempo: { ...song.tempo, bpm: song.tempo.bpm / 2 } };
  };
  const patchCommand = (overrides: Partial<Extract<WorkerCommand, { type: "patch" }>> = {}) => ({
    type: "patch" as const,
    generation: 2,
    song: edited(),
    sampleRate: SAMPLE_RATE,
    quality: "fast" as const,
    frame: 800,
    ...overrides,
  });

  it("answers as a load does, with the edited song's length", () => {
    const session = new RenderSession();
    const [loaded] = session.handle(loadCommand());

    const [patched] = session.handle(patchCommand());

    expect(patched).toMatchObject({ type: "loaded", generation: 2 });
    // Half the tempo: twice as long, less the tail, which is the same.
    expect((patched as { songEndFrame: number }).songEndFrame).toBe(2 * (loaded as { songEndFrame: number }).songEndFrame);
  });

  it("goes on from the frame it names, under the new generation", () => {
    const session = new RenderSession();
    session.handle(loadCommand());
    session.handle({ type: "render", generation: 1, chunkId: 0, frames: 2000 });

    session.handle(patchCommand());

    expect(chunksOf(session.handle({ type: "render", generation: 2, chunkId: 1, frames: 64 }))[0]).toMatchObject({ startFrame: 800, generation: 2 });
    expect(session.handle({ type: "render", generation: 1, chunkId: 2, frames: 64 })).toEqual([]);
  });

  it("keeps the renderer, so the sound goes on in the same wave", () => {
    const session = new RenderSession();
    const song = audibleSong();
    session.handle(loadCommand({ song }));
    session.handle({ type: "render", generation: 1, chunkId: 0, frames: 800 });

    // The same song again: what plays next is what would have played anyway.
    session.handle(patchCommand({ song }));
    const [after] = chunksOf(session.handle({ type: "render", generation: 2, chunkId: 1, frames: 400 }));

    const straight = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE, quality: "fast" }).left.subarray(800, 1200);
    const furthest = straight.reduce((most, sample, index) => Math.max(most, Math.abs(sample - after.left[index])), 0);
    expect(furthest).toBeLessThan(0.02);
  });

  it("builds a new renderer where the edit changes a chip, and still goes on from the frame", () => {
    const session = new RenderSession();
    session.handle(loadCommand());
    const song = audibleSong();
    const rechipped = { ...song, tracks: song.tracks.map((track) => ({ ...track, chipConfig: { ...track.chipConfig, clockHz: 2_000_000 } })) };

    const [patched] = session.handle(patchCommand({ song: rechipped as typeof song }));

    expect(patched).toMatchObject({ type: "loaded", generation: 2 });
    expect(chunksOf(session.handle({ type: "render", generation: 2, chunkId: 0, frames: 64 }))[0]).toMatchObject({ startFrame: 800 });
  });

  it("loads the song where nothing was loaded", () => {
    const session = new RenderSession();

    expect(session.handle(patchCommand())[0]).toMatchObject({ type: "loaded", generation: 2 });
    expect(chunksOf(session.handle({ type: "render", generation: 2, chunkId: 0, frames: 64 }))).toHaveLength(1);
  });

  it("leaves nothing loaded when the edited song cannot be taken", () => {
    const session = new RenderSession();
    session.handle(loadCommand());

    const events = session.handle(patchCommand({ song: { ...audibleSong(), tracks: null } as never }));

    expect(events[0]).toMatchObject({ type: "error", generation: 2 });
    // The stack comes too: by the time the page logs the failure, the message alone says nothing of where.
    expect((events[0] as { stack?: string }).stack).toMatch(/\n\s+at /);
    expect(session.handle({ type: "render", generation: 2, chunkId: 0, frames: 64 })).toEqual([
      { type: "error", generation: 2, message: "No song is loaded" },
    ]);
  });
});

describe("generations", () => {
  it("drops commands from a superseded generation instead of erroring", () => {
    const session = new RenderSession();
    session.handle(loadCommand({ generation: 1 }));
    session.handle(loadCommand({ generation: 2 }));

    // The chunk the engine asked for before the edit landed.
    expect(session.handle({ type: "render", generation: 1, chunkId: 7, frames: 64 })).toEqual([]);
    expect(session.handle({ type: "seek", generation: 1, frame: 0 })).toEqual([]);
  });

  it("still serves the current generation", () => {
    const session = new RenderSession();
    session.handle(loadCommand({ generation: 1 }));
    session.handle(loadCommand({ generation: 2 }));

    expect(chunksOf(session.handle({ type: "render", generation: 2, chunkId: 0, frames: 64 }))).toHaveLength(1);
  });

  it("echoes the generation on every event it sends", () => {
    const session = new RenderSession();
    const loaded = session.handle(loadCommand({ generation: 9 }));
    const rendered = session.handle({ type: "render", generation: 9, chunkId: 0, frames: 64 });

    for (const event of [...loaded, ...rendered]) {
      expect(event).toHaveProperty("generation", 9);
    }
  });
});

describe("failure and lifecycle", () => {
  it("reports rendering before loading rather than throwing at the port", () => {
    const session = new RenderSession();
    // Generation -1 is the unloaded state, so this command is not stale.
    expect(session.handle({ type: "render", generation: -1, chunkId: 0, frames: 64 })).toEqual([
      { type: "error", generation: -1, message: "No song is loaded" },
    ]);
  });

  /**
   * The engine's first generation is 0 and an unloaded session sits at -1, so
   * "render without loading" and "stale command" used to be the same case to
   * the generation check — and stale wins by returning nothing. An engine that
   * skipped its `load` therefore rendered into total silence: no chunk, no
   * error, no log, and a transport stuck on Pause. Only a session with nothing
   * loaded is a fault; the generation is not what decides it.
   */
  it("reports rendering before loading whatever generation the command carries", () => {
    const session = new RenderSession();

    expect(session.handle({ type: "render", generation: 0, chunkId: 0, frames: 64 })).toEqual([
      { type: "error", generation: 0, message: "No song is loaded" },
    ]);
    expect(session.handle({ type: "seek", generation: 4, frame: 0 })).toEqual([
      { type: "error", generation: 4, message: "No song is loaded" },
    ]);
  });

  it("still drops a stale command once a song is loaded", () => {
    const session = new RenderSession();
    session.handle(loadCommand({ generation: 2 }));

    // A renderer exists, so this really is the after-an-edit case and silence
    // is the right answer.
    expect(session.handle({ type: "render", generation: 1, chunkId: 0, frames: 64 })).toEqual([]);
  });

  it("turns a render failure into an error event, not an unhandled throw", () => {
    const session = new RenderSession();
    session.handle(loadCommand());

    const events = session.handle({ type: "render", generation: 1, chunkId: 0, frames: -1 });
    expect(events[0].type).toBe("error");
  });

  /*
   * A song the renderer cannot be built for. The session answered with the
   * error and kept the song it had been told to replace, under that song's
   * generation: what was asked of the new one was then taken for something
   * left over from before an edit and dropped without a word.
   */
  describe("a load that fails", () => {
    const unloadable = () => loadCommand({ generation: 2, sampleRate: Number.NaN });

    it("is answered with the reason", () => {
      const session = new RenderSession();
      session.handle(loadCommand({ generation: 1 }));

      const events = session.handle(unloadable());

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ type: "error", generation: 2 });
    });

    it("leaves nothing loaded, and says so to whatever is asked next", () => {
      const session = new RenderSession();
      session.handle(loadCommand({ generation: 1 }));
      session.handle(unloadable());

      expect(session.handle({ type: "render", generation: 2, chunkId: 0, frames: 64 })).toEqual([
        { type: "error", generation: 2, message: "No song is loaded" },
      ]);
      // Nor does it go on playing the song before, for a command that still carries its generation.
      expect(chunksOf(session.handle({ type: "render", generation: 1, chunkId: 1, frames: 64 }))).toEqual([]);
    });

    it("takes the next song that does load", () => {
      const session = new RenderSession();
      session.handle(unloadable());

      session.handle(loadCommand({ generation: 3 }));

      expect(chunksOf(session.handle({ type: "render", generation: 3, chunkId: 0, frames: 64 }))).toHaveLength(1);
    });
  });

  it("releases the renderer on dispose", () => {
    const session = new RenderSession();
    session.handle(loadCommand());
    expect(session.handle({ type: "dispose" })).toEqual([]);

    expect(session.handle({ type: "render", generation: -1, chunkId: 0, frames: 64 })).toEqual([
      { type: "error", generation: -1, message: "No song is loaded" },
    ]);
  });
});

describe("transferablesOf", () => {
  it("moves a chunk's buffers instead of copying them", () => {
    const session = new RenderSession();
    session.handle(loadCommand());
    const [chunk] = chunksOf(session.handle({ type: "render", generation: 1, chunkId: 0, frames: 64 }));

    expect(transferablesOf(chunk)).toEqual([chunk.left.buffer, chunk.right.buffer]);
  });

  it("has nothing to move for the other events", () => {
    expect(transferablesOf({ type: "ready" })).toEqual([]);
    expect(transferablesOf({ type: "error", generation: 1, message: "x" })).toEqual([]);
  });
});
