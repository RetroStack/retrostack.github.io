/** @jest-environment jsdom */

/**
 * Every way a song leaves the tool.
 *
 * `renderJob`, `midi`, `vgm` and `sidDump` are each well covered on their own;
 * what was not covered anywhere is the hook that chooses between them — which
 * is where the stems option lives, where a SID-only song's registers end up,
 * and where a cancelled render has to leave the UI in a usable state rather
 * than showing a progress bar that can only be abandoned.
 */
import { act, renderHook, waitFor } from "@testing-library/react";

// `import.meta.url` in the real factory cannot be parsed by Jest — which is
// the whole reason the worker is constructed behind a factory module. Every
// test here injects its own worker, so the real factory is never called.
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => ({
  createRenderWorker: () => {
    throw new Error("The render worker factory must not be reached from tests");
  },
}));

import { useSongExport } from "@/tools/chiptune/hooks/useSongExport";
import { EXPORT_SAMPLE_RATE } from "@/tools/chiptune/lib/export/build";
import { FakeWorker } from "@/tools/chiptune/lib/playback/__tests__/fakes";
import { makeSong, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { audibleSong, ayTrack, twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import type { EngineWorker } from "@/tools/chiptune/lib/playback/types";
import type { Song } from "@/tools/chiptune/lib/types";

const downloads: { blob: Blob; filename: string }[] = [];
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, filename: string) => downloads.push({ blob, filename }),
}));

beforeEach(() => {
  downloads.length = 0;
  resetTestIds();
});

/**
 * Rendering is real, and real time.
 *
 * Every WAV assertion renders the fixture at 44.1 kHz through the actual
 * renderer — that is the point, since a stubbed render would prove nothing
 * about the file — and export forces the `maximum` quality tier. A single WAV
 * test is around six seconds of oversampled DSP on an idle machine and a stems
 * export pays that once per track.
 *
 * Whole-repo runs multiply it: the two stems tests exceeded a 60 s ceiling
 * under contention while passing in seconds on their own. The cost is
 * dominated by fixed per-export work rather than by the length of the audio —
 * cutting the fixture to a quarter of its rows moved the suite by under 10 % —
 * so a shorter song is not the lever, and a ceiling generous enough to survive
 * a loaded machine is.
 */
const RENDER_TIMEOUT_MS = 180_000;

/** Answers the worker's messages on a microtask, the way a real one would. */
function autoFlushingWorker(): FakeWorker {
  const worker = new FakeWorker();
  const post = worker.postMessage.bind(worker);
  worker.postMessage = (message: unknown) => {
    post(message);
    queueMicrotask(() => worker.flush());
  };
  return worker;
}

function mount(createWorker?: () => EngineWorker) {
  return renderHook(() => useSongExport({ createWorker }));
}

/**
 * Two AY tracks over the same tiny pattern.
 *
 * Stems render one file per track at 44.1 kHz, so the fixture has to be short:
 * `twoChipSong` includes a SID track, whose renderer is far slower, and two of
 * those take longer than a test should.
 */
function twoTrackSong(): Song {
  const base = audibleSong();
  const [track] = base.tracks;
  return {
    ...base,
    tracks: [
      { ...track, id: "lead" as typeof track.id, name: "Lead" },
      { ...ayTrack({ id: "pad" as typeof track.id, name: "Pad", clips: track.clips }) },
    ],
  };
}

describe("exporting WAV", () => {
  it("downloads one file named after the song", async () => {
    const { result } = mount(() => autoFlushingWorker());

    await act(async () => {
      await result.current.exportWav(audibleSong());
    });

    expect(downloads).toHaveLength(1);
    expect(downloads[0].filename).toMatch(/\.wav$/);
    expect(downloads[0].blob.type).toBe("audio/wav");
  }, RENDER_TIMEOUT_MS);

  it("renders at 44.1 kHz whatever the device runs at", async () => {
    const workers: FakeWorker[] = [];
    const { result } = mount(() => {
      const worker = autoFlushingWorker();
      workers.push(worker);
      return worker;
    });

    await act(async () => {
      await result.current.exportWav(audibleSong());
    });

    // The rate every consumer of a WAV expects, and it keeps the file the same
    // length whichever machine produced it.
    expect(workers[0].commands.find((command) => command.type === "load")).toMatchObject({
      sampleRate: EXPORT_SAMPLE_RATE,
    });
  }, RENDER_TIMEOUT_MS);

  it("writes one file per track for stems, each soloed", async () => {
    const workers: FakeWorker[] = [];
    const song = twoTrackSong();
    const { result } = mount(() => {
      const worker = autoFlushingWorker();
      workers.push(worker);
      return worker;
    });

    await act(async () => {
      await result.current.exportWav(song, { stems: true });
    });

    expect(downloads).toHaveLength(song.tracks.length);
    // Each file is that track alone, which is the whole point of stems.
    const solos = workers[0].commands.filter((command) => command.type === "load").map((command) => command.soloTrackId);
    expect(solos.filter(Boolean).length).toBeGreaterThan(0);
  }, RENDER_TIMEOUT_MS);

  it("names each stem after the song and the track", async () => {
    const song = twoTrackSong();
    const { result } = mount(() => autoFlushingWorker());

    await act(async () => {
      await result.current.exportWav(song, { stems: true });
    });

    for (const track of song.tracks) {
      expect(downloads.some((file) => file.filename.includes(track.name))).toBe(true);
    }
  }, RENDER_TIMEOUT_MS);

  it("reports progress across the whole job, stems included", async () => {
    const { result } = mount(() => autoFlushingWorker());

    await act(async () => {
      await result.current.exportWav(twoTrackSong(), { stems: true });
    });

    await waitFor(() => expect(result.current.progress).toMatchObject({ label: "Done", fraction: 1 }));
  }, RENDER_TIMEOUT_MS);

  it("takes the bit depth it is given", async () => {
    const { result } = mount(() => autoFlushingWorker());

    await act(async () => {
      await result.current.exportWav(audibleSong(), { bitDepth: 8 });
    });
    const eightBit = downloads[0].blob.size;

    downloads.length = 0;
    await act(async () => {
      await result.current.exportWav(audibleSong(), { bitDepth: 24 });
    });

    expect(downloads[0].blob.size).toBeGreaterThan(eightBit);
  }, RENDER_TIMEOUT_MS);

  it("clears the exporting flag when it is done", async () => {
    const { result } = mount(() => autoFlushingWorker());

    await act(async () => {
      await result.current.exportWav(audibleSong());
    });

    expect(result.current.isExporting).toBe(false);
  }, RENDER_TIMEOUT_MS);

  it("leaves no progress bar behind when the render is cancelled", async () => {
    // A worker that never answers, so the render is still in flight.
    const { result } = mount(() => new FakeWorker());

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.exportWav(audibleSong());
    });
    act(() => result.current.cancel());
    await act(async () => {
      await pending;
    });

    // A cancel that left `progress` set would show a bar that can only be
    // abandoned.
    expect(result.current.progress).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.isExporting).toBe(false);
  });

  it("reports a worker that fails rather than hanging", async () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const worker = new FakeWorker();
    const { result } = mount(() => worker);

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.exportWav(audibleSong());
    });
    act(() => worker.onerror?.(new ErrorEvent("error", { message: "worker died" }) as never));
    await act(async () => {
      await pending;
    });

    expect(result.current.error).toBeTruthy();
    expect(downloads).toHaveLength(0);
    errors.mockRestore();
  });
});

/*
 * The worker was made before the part that catches failures. One that could
 * not be made - a browser that refuses workers, a script that fails to load -
 * threw past it: the page stayed on "Rendering…" for good, with nothing said.
 */
describe("a render worker that cannot be made", () => {
  const noWorker = () => {
    throw new Error("Workers are not available here");
  };

  it("ends the export and says why", async () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const { result } = mount(noWorker);

    await act(async () => {
      await result.current.exportWav(audibleSong());
    });

    expect(result.current.isExporting).toBe(false);
    expect(result.current.error).toBe("Workers are not available here");
    expect(downloads).toHaveLength(0);
    errors.mockRestore();
  });

  it("is named for each song of a run, which then ends too", async () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const { result } = mount(noWorker);
    const second = { ...audibleSong(), metadata: { ...audibleSong().metadata, id: "second", name: "Second" } };

    let run!: Awaited<ReturnType<typeof result.current.exportSongs>>;
    await act(async () => {
      run = await result.current.exportSongs([audibleSong(), second], { format: "wav" });
    });

    expect(run.failures.map((failure) => failure.error)).toEqual(["Workers are not available here", "Workers are not available here"]);
    expect(result.current.isExporting).toBe(false);
    errors.mockRestore();
  });
});

describe("exporting MIDI", () => {
  it("writes the notes rather than the sound", () => {
    const { result } = mount();

    act(() => result.current.exportMidi(audibleSong()));

    expect(downloads).toHaveLength(1);
    expect(downloads[0].filename).toMatch(/\.mid$/);
  });

  it("reports a song it cannot write", () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const { result } = mount();

    act(() => result.current.exportMidi({ ...makeSong(), tempo: null as never }));

    expect(result.current.error).toBeTruthy();
    errors.mockRestore();
  });
});

describe("exporting VGM", () => {
  it("writes a VGM for a song with AY tracks", () => {
    const { result } = mount();

    act(() => result.current.exportVgm(audibleSong()));

    expect(downloads.some((file) => file.filename.endsWith(".vgm"))).toBe(true);
  });

  it("writes register dumps alongside it for the SID tracks a VGM cannot hold", () => {
    const { result } = mount();

    act(() => result.current.exportVgm(twoChipSong()));

    // Silently missing from the export is how a bassline disappears.
    expect(downloads.some((file) => file.filename.endsWith(".vgm"))).toBe(true);
    expect(downloads.some((file) => file.filename.includes("sid"))).toBe(true);
  });

  it("writes no VGM at all for a SID-only song", () => {
    const song: Song = { ...twoChipSong() };
    const sidOnly: Song = { ...song, tracks: song.tracks.filter((track) => track.chip === "sid") };
    const { result } = mount();

    act(() => result.current.exportVgm(sidOnly));

    // A SID-only song used to produce 1,679 bytes of pure silence with an
    // AY clock of zero, while the page said no track could go into a VGM.
    expect(downloads.every((file) => !file.filename.endsWith(".vgm"))).toBe(true);
    expect(downloads.length).toBeGreaterThan(0);
  });

  it("says so when there is nothing to export at all", () => {
    const { result } = mount();

    act(() => result.current.exportVgm(makeSong({ tracks: [] })));

    expect(result.current.error).toMatch(/no tracks/i);
    expect(downloads).toHaveLength(0);
  });
});

/*
 * The library's "Export (N)" sends every selected song to the export page.
 * The page knew one song: it looked the whole list of ids up as one id, found
 * nothing, and said the song was no longer in the library.
 */
describe("exporting several songs", () => {
  const named = (name: string, song: Song = audibleSong()): Song => ({ ...song, metadata: { ...song.metadata, id: name.toLowerCase(), name } });

  it("writes a file for each, in the order given", async () => {
    const { result } = mount();

    let run!: Awaited<ReturnType<typeof result.current.exportSongs>>;
    await act(async () => {
      run = await result.current.exportSongs([named("First"), named("Second")], { format: "midi" });
    });

    expect(downloads.map((file) => file.filename)).toEqual(["First.mid", "Second.mid"]);
    expect(run).toEqual({ cancelled: false, failures: [] });
    expect(result.current.isExporting).toBe(false);
    expect(result.current.run).toBeNull();
  });

  it("goes on past a song it cannot export, and names that song", async () => {
    const { result } = mount();
    const empty = named("Empty", makeSong({ tracks: [] }));

    await act(async () => {
      await result.current.exportSongs([empty, named("Full")], { format: "vgm" });
    });

    expect(downloads.map((file) => file.filename)).toEqual(["Full.vgm"]);
    expect(result.current.failures).toEqual([{ name: "Empty", error: expect.stringMatching(/no tracks/i) }]);
    // The one error line is for a single song; here each failure carries its song's name.
    expect(result.current.error).toBeNull();
  });

  it("keeps a single song's error where it has always been", async () => {
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const { result } = mount();

    await act(async () => {
      await result.current.exportSongs([{ ...makeSong(), tempo: null as never }], { format: "midi" });
    });

    expect(result.current.error).toBeTruthy();
    expect(result.current.failures).toHaveLength(1);
    errors.mockRestore();
  });

  it("says which song it is on, and stops the whole run when cancelled", async () => {
    // A worker that never answers: the first song's render stays in flight.
    const { result } = mount(() => new FakeWorker());

    let pending!: ReturnType<typeof result.current.exportSongs>;
    act(() => {
      pending = result.current.exportSongs([named("First"), named("Second")], { format: "wav" });
    });
    await waitFor(() => expect(result.current.run).toEqual({ index: 0, total: 2, name: "First" }));
    expect(result.current.isExporting).toBe(true);

    act(() => result.current.cancel());
    let run!: Awaited<typeof pending>;
    await act(async () => {
      run = await pending;
    });

    // Not on to the second song: a cancel is of the export, not of one file.
    expect(run).toEqual({ cancelled: true, failures: [] });
    expect(downloads).toEqual([]);
    expect(result.current.run).toBeNull();
    expect(result.current.isExporting).toBe(false);
    expect(result.current.progress).toBeNull();
  });
});
