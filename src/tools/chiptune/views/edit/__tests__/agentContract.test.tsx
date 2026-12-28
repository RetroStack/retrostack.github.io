/**
 * The editor's agent tools, run against the real editor over an in-memory
 * library: what a call returns, what the song became, and what the editor
 * shows afterwards.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { mountAgentSurface, resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { triggerDownload } from "@/core/lib/download";
import { EDITOR_SPECS } from "@/tools/chiptune/lib/agent/editor/specs";
import { decodeShareUrl } from "@/tools/chiptune/lib/export/songFile";
import { FakeAudioContext } from "@/tools/chiptune/lib/playback/__tests__/fakes";
import { CHIPTUNE_STORAGE_KEY_AUTOSAVE, CHIPTUNE_STORAGE_KEY_QUALITY } from "@/tools/chiptune/lib/storage/keys";
import { ZOOM_LEVELS, DEFAULT_ZOOM_INDEX } from "@/tools/chiptune/lib/arrangementGeometry";
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import { makeClip, makeNote, makePattern, makeSong, makeTrack } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { Instrument, Song } from "@/tools/chiptune/lib/types";
import type { ISongSnapshotStorage } from "@/tools/chiptune/lib/storage/interfaces";
import { Page } from "@/tools/chiptune/views/edit/Page";
import { createStorageDouble, toStored } from "@/tools/chiptune/views/__tests__/storageDouble";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

/** Every render worker the page made, in order: one for each engine it built. */
const mockWorkers: { terminated: boolean }[] = [];

/**
 * Playback runs for real over the playback suite's fakes: a render worker
 * that runs the real renderer in-process, answering on a microtask as a real
 * one would, and an audio context whose clock only moves when told to.
 */
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => {
  const { FakeWorker } = jest.requireActual("@/tools/chiptune/lib/playback/__tests__/fakes");
  return {
    createRenderWorker: () => {
      const worker = new FakeWorker();
      mockWorkers.push(worker);
      const post = worker.postMessage.bind(worker);
      worker.postMessage = (message: unknown) => {
        post(message);
        queueMicrotask(() => worker.flush());
      };
      return worker;
    },
  };
});

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/chiptune-studio/edit/"));

const storageRef = { current: createStorageDouble() };
jest.mock("@/tools/chiptune/lib/storage/storage", () => ({
  __esModule: true,
  get chiptuneStorage() {
    return storageRef.current;
  },
}));

/**
 * What auditions were asked to play. The note itself is rendered by the real
 * renderer, which takes seconds a note in Jest and has its own suite; what
 * these cases check is which notes, sound and chip a tool chose.
 */
const mockAuditioned: { pitch: number | number[]; instrumentId: string; chip: string | undefined }[] = [];
/** The chip settings each of them was played through. */
const mockAuditionedThrough: unknown[] = [];
jest.mock("@/tools/chiptune/lib/playback/audition", () => ({
  ...jest.requireActual("@/tools/chiptune/lib/playback/audition"),
  AuditionPlayer: class {
    play(pitch: number | number[], instrument: { id: string }, chipConfig?: { kind: string }) {
      mockAuditioned.push({ pitch, instrumentId: instrument.id, chip: chipConfig?.kind });
      mockAuditionedThrough.push(chipConfig);
    }
    stop() {}
  },
}));

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

/** The songs' snapshots, in memory: a new store for each test. */
const snapshotStoreRef: { current: ISongSnapshotStorage | null } = { current: null };
jest.mock("@/tools/chiptune/lib/storage/snapshots", () => {
  const actual = jest.requireActual("@/tools/chiptune/lib/storage/snapshots");
  return {
    ...actual,
    get songSnapshotStorage() {
      return (snapshotStoreRef.current ??= actual.createMemorySnapshotStorage());
    },
  };
});
jest.mock("@/core/lib/download", () => ({ triggerDownload: jest.fn() }));

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = jest.fn(() => null) as unknown as HTMLCanvasElement["getContext"];
  (globalThis as { AudioContext?: unknown }).AudioContext ??= FakeAudioContext;
});

afterEach(() => {
  Reflect.deleteProperty(navigator, "userActivation");
});

/**
 * An AY lead over a SID drum part, in C major with one chord: what every case
 * below reads and changes. Nothing is open when the editor starts.
 */
function duet(overrides: Partial<Song["metadata"]> = {}): Song {
  const lead = { ...(findPreset("ay-square-lead") as Instrument), id: "lead" };
  const bass = { ...(findPreset("sid-sub-bass") as Instrument), id: "bass" };
  const melody = makePattern({
    id: "p1",
    name: "Melody",
    lengthRows: 16,
    notes: [makeNote({ id: "n1", startRow: 0, pitch: 60, instrumentId: "lead" }), makeNote({ id: "n2", startRow: 4, pitch: 64, instrumentId: "lead" })],
  });
  const beat = makePattern({ id: "p2", name: "Beat", lengthRows: 16, editorMode: "drums" });
  return makeSong({
    metadata: { id: "duet", name: "Duet", createdAt: 0, updatedAt: 0, ...overrides },
    key: { root: 0, scale: "major" },
    chords: [{ id: "ch1", startRow: 0, lengthRows: 16, root: 0, quality: "major" }],
    sections: [{ id: "sec-intro", startRow: 0, name: "Intro", color: "#00f5ff" }],
    tracks: [
      makeTrack({ id: "t-ay", name: "Lead", chip: "ay", clips: [makeClip("p1", { id: "c1", startRow: 0, loopMode: "untilNext" })] }),
      makeTrack({
        id: "t-sid",
        name: "Drums",
        chip: "sid",
        chipConfig: {
          kind: "sid",
          model: "6581",
          clockHz: 985248,
          filterCharacter: "6581-average",
          filter: { cutoff: 1024, resonance: 0, lowpass: true, bandpass: false, highpass: false },
          volume: 15,
        },
        clips: [makeClip("p2", { id: "c2", startRow: 0, loopMode: "untilNext" })],
      }),
    ],
    patterns: { p1: melody, p2: beat },
    instruments: { lead, bass },
  });
}

const stored = () => storageRef.current.songs;
const navigatedTo = async (href: string) => waitFor(() => expect(push).toHaveBeenCalledWith(href));

type Described = { notes: { id: string; pitch: string; startRow: number; lengthRows: number; instrumentId: string }[] };

// Playback renders for real; under a loaded machine a case can take seconds.
jest.setTimeout(30_000);

beforeEach(() => {
  snapshotStoreRef.current = null;
  push.mockClear();
  jest.mocked(triggerDownload).mockClear();
  mockAuditioned.length = 0;
  mockAuditionedThrough.length = 0;
  mockWorkers.length = 0;
  window.localStorage.clear();
});

const tempo = () => screen.getByLabelText("BPM, tempo in beats per minute");
/** Where the history slider stands and how far it reaches; it is only shown once there is history. */
const historySlider = () => {
  const slider = screen.queryByRole("slider", { name: "History timeline", hidden: true });
  return slider ? [slider.getAttribute("aria-valuenow"), slider.getAttribute("aria-valuemax")] : null;
};

runAgentContracts({
  surface: "/tools/chiptune-studio/edit",
  specs: EDITOR_SPECS,
  render: () => {
    storageRef.current = createStorageDouble([toStored(duet())]);
    navigation.searchParams = new URLSearchParams("id=duet");
    // The cheapest render tier, read once as the page mounts.
    window.localStorage.setItem(CHIPTUNE_STORAGE_KEY_QUALITY, "fast");
    // A previous session left this song unsaved at 99 BPM, for the recovery cases.
    if (expect.getState().currentTestName?.includes("chiptune_recover")) {
      const left = { ...duet(), tempo: { ...duet().tempo, bpm: 99 } };
      window.localStorage.setItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE, JSON.stringify({ entityId: "duet", song: left, timestamp: 1, isDirty: true }));
    }
    return <Page />;
  },
  snapshot: () => ({
    stored: [...stored().values()],
    history: historySlider(),
    tempo: (tempo() as HTMLInputElement).value,
    crashCopy: window.localStorage.getItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE),
  }),
  callTimeoutMs: 30_000,
  cases: {
    chiptune_get_song: [
      {
        name: "reads the tracks, clips, patterns and chords, and what fits the key",
        input: {},
        assert: (result) => {
          const song = resultOf<{
            tracks: { id: string; chip: string; clips: { id: string; endRow: number }[] }[];
            open: { clipId: string | null };
            chordsThatFit: { label: string }[];
            chords: { label: string }[];
          }>(result);
          expect(song.tracks.map((track) => [track.id, track.chip, track.clips.map((clip) => clip.id)])).toEqual([
            ["t-ay", "ay", ["c1"]],
            ["t-sid", "sid", ["c2"]],
          ]);
          expect(result).toMatchObject({ ok: true, result: { name: "Duet", readOnly: false, dirty: false, open: { clipId: null } } });
          expect(song.chordsThatFit.map((chord) => chord.label)).toEqual(["C", "F", "G", "Am"]);
          expect(song.chords).toEqual([expect.objectContaining({ label: "C", at: "001:1:00" })]);
        },
      },
    ],
    chiptune_get_pattern: [
      {
        name: "reads a pattern's notes by name, with their voices",
        input: { patternId: "p1" },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "Melody", lengthRows: 16, dropped: [] } });
          expect(resultOf<Described>(result).notes.map((note) => [note.id, note.pitch])).toEqual([
            ["n1", "C-4"],
            ["n2", "E-4"],
          ]);
        },
      },
      {
        name: "needs a pattern when no clip is open",
        input: {},
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    chiptune_write_notes: [
      {
        name: "writes a melody over a pattern's notes, and the song is then unsaved",
        input: { patternId: "p1", voices: [{ text: "C-4 . E-4 . G-4 . - ." }] },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { change: "Wrote 3 notes", notes: 3 } });
          const pattern = resultOf<Described>(await call("chiptune_get_pattern", { patternId: "p1" }));
          expect(pattern.notes.map((note) => [note.startRow, note.pitch, note.lengthRows, note.instrumentId])).toEqual([
            [0, "C-4", 2, "lead"],
            [2, "E-4", 2, "lead"],
            [4, "G-4", 2, "lead"],
          ]);
          expect(await call("chiptune_get_song")).toMatchObject({ result: { dirty: true } });
        },
      },
      {
        name: "writes into the clip open in the editor, with the instrument its track plays",
        input: { voices: [{ text: "A-4 B-4" }] },
        arrange: async ({ call }) => {
          await call("chiptune_edit_clip", { op: "add", trackId: "t-ay", startRow: 32 });
        },
        assert: async (result, { call }) => {
          const { patternId } = resultOf<{ patternId: string }>(result);
          expect(patternId).not.toBe("p1");
          const pattern = resultOf<Described>(await call("chiptune_get_pattern", { patternId }));
          expect(pattern.notes.map((note) => [note.pitch, note.instrumentId])).toEqual([
            ["A-4", "lead"],
            ["B-4", "lead"],
          ]);
        },
      },
    ],
    chiptune_edit_notes: [
      {
        name: "adds, moves and deletes notes in one undo step",
        input: { patternId: "p1", add: [{ startRow: 8, pitch: "G-4" }], update: [{ id: "n2", pitch: "F-4" }], remove: ["n1"] },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { change: "Edited 3 notes" } });
          const pattern = resultOf<Described>(await call("chiptune_get_pattern", { patternId: "p1" }));
          // A new note takes the toolbar's note length, as drawing one does.
          expect(pattern.notes.map((note) => [note.startRow, note.pitch, note.lengthRows])).toEqual([
            [4, "F-4", 1],
            [8, "G-4", 4],
          ]);
        },
      },
      {
        // A note's velocity scales its level on the chip, and nothing an agent wrote could be other than full.
        name: "adds a note at half velocity, which reads back as that",
        input: { patternId: "p1", add: [{ startRow: 8, pitch: "G-4", velocity: 0.5 }] },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true });
          const pattern = resultOf<{ notes: { id: string; startRow: number; velocity: number }[] }>(await call("chiptune_get_pattern", { patternId: "p1" }));
          expect(pattern.notes.map((note) => [note.startRow === 8, note.velocity])).toEqual([
            [false, 1],
            [false, 1],
            [true, 0.5],
          ]);
        },
      },
      {
        name: "sets a note's velocity alone, where it is, and names the step for the history",
        input: { patternId: "p1", update: [{ id: "n1", velocity: 0.25 }] },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { change: "Set velocity to 25%" } });
          const before = { n1: [0, "C-4"], n2: [4, "E-4"] };
          const pattern = resultOf<{ notes: { id: string; startRow: number; pitch: string; velocity: number }[] }>(await call("chiptune_get_pattern", { patternId: "p1" }));
          expect(Object.fromEntries(pattern.notes.map((note) => [note.id, [note.startRow, note.pitch]]))).toEqual(before);
          expect(pattern.notes.map((note) => note.velocity)).toEqual([0.25, 1]);
        },
      },
      {
        // A slide came from a file or not at all.
        name: "slides a note into the one that follows, as the toolbar's Slide does, and takes the slide away",
        input: { patternId: "p1", update: [{ id: "n1", slide: true }] },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { change: "Added slide" } });
          const slides = async () =>
            resultOf<{ notes: { id: string; slideToNextSemitones?: number }[] }>(await call("chiptune_get_pattern", { patternId: "p1" })).notes.map((note) => [note.id, note.slideToNextSemitones]);
          // n1 is C-4 and n2 E-4.
          expect(await slides()).toEqual([
            ["n1", 4],
            ["n2", undefined],
          ]);
          expect(await call("chiptune_edit_notes", { patternId: "p1", update: [{ id: "n1", slide: false }] })).toMatchObject({ ok: true, result: { change: "Removed slide" } });
          expect((await slides())[0]).toEqual(["n1", undefined]);
        },
      },
      {
        name: "slides a note it adds into a note added with it",
        input: { patternId: "p1", add: [{ startRow: 8, pitch: "G-4", slide: true }, { startRow: 12, pitch: "C-5" }], remove: ["n1", "n2"] },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true });
          const notes = resultOf<{ notes: { startRow: number; slideToNextSemitones?: number }[] }>(await call("chiptune_get_pattern", { patternId: "p1" })).notes;
          expect(notes.map((note) => [note.startRow, note.slideToNextSemitones])).toEqual([
            [8, 5],
            [12, undefined],
          ]);
        },
      },
      {
        name: "says so where a note has nothing to slide into, and changes nothing of the call",
        input: { patternId: "p1", update: [{ id: "n1", slide: true, velocity: 0.5 }], remove: ["n2"] },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: 'Note "n1" has no other note on its voice to slide into.' } });
          const pattern = resultOf<{ notes: { id: string; velocity: number }[] }>(await call("chiptune_get_pattern", { patternId: "p1" }));
          expect(pattern.notes.map((note) => [note.id, note.velocity])).toEqual([
            ["n1", 1],
            ["n2", 1],
          ]);
        },
      },
      {
        name: "says which note it cannot find, and changes nothing",
        input: { patternId: "p1", add: [{ startRow: 2, pitch: "D-4" }], remove: ["gone"] },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(resultOf<Described>(await call("chiptune_get_pattern", { patternId: "p1" })).notes).toHaveLength(2);
        },
      },
    ],
    chiptune_set_drums: [
      {
        name: "sets drum lanes as the grid does, with the SID track's drum sounds",
        input: { patternId: "p2", lanes: { kick: "x...x...x...x...", snare: "....x.......x" } },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { drums: { kick: "x...x...x...x...", snare: "....x.......x...", hat: "................" } } });
          const song = resultOf<{ instruments: { id: string }[] }>(await call("chiptune_get_song"));
          expect(song.instruments.map((instrument) => instrument.id)).toEqual(expect.arrayContaining(["sid-kick", "sid-snare"]));
        },
      },
    ],
    chiptune_edit_pattern: [
      {
        name: "lengthens a pattern and shows it as a drum grid",
        input: { patternId: "p1", lengthRows: 32, editorMode: "drums" },
        assert: (result) => expect(result).toEqual({ ok: true, result: { patternId: "p1", name: "Melody", lengthRows: 32, editorMode: "drums", notes: 2 } }),
      },
      {
        // A pattern kept the name it was made with, could not be copied, and could not be deleted once its clip was.
        name: "names a pattern, without the space around the name",
        input: { patternId: "p1", name: "  Hook " },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { patternId: "p1", name: "Hook" } });
          expect(resultOf<{ patterns: { id: string; name: string }[] }>(await call("chiptune_get_song")).patterns.find((pattern) => pattern.id === "p1")?.name).toBe("Hook");
        },
      },
      {
        name: "refuses a name with nothing in it",
        input: { patternId: "p1", name: "  " },
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "Give a name with something in it." } }),
      },
      {
        name: "duplicates a pattern, which no clip plays until one is pointed at it",
        input: { op: "duplicate", patternId: "p1" },
        assert: async (result, { call }) => {
          const made = resultOf<{ patternId: string; name: string; notes: number; clipId: string | null }>(result);
          expect(made).toMatchObject({ name: "Melody Copy", notes: 2, clipId: null });
          expect(made.patternId).not.toBe("p1");
          const song = resultOf<{ tracks: { clips: { id: string; patternId: string }[] }[] }>(await call("chiptune_get_song"));
          expect(song.tracks[0].clips.map((clip) => clip.patternId)).toEqual(["p1"]);
        },
      },
      {
        name: "duplicates a clip's pattern for that clip, as the Clip tab's Duplicate does",
        input: { op: "duplicate", clipId: "c1" },
        assert: async (result, { call }) => {
          const made = resultOf<{ patternId: string; clipId: string | null }>(result);
          expect(made.clipId).toBe("c1");
          const song = resultOf<{ tracks: { clips: { id: string; patternId: string }[] }[] }>(await call("chiptune_get_song"));
          expect(song.tracks[0].clips).toMatchObject([{ id: "c1", patternId: made.patternId }]);
        },
      },
      {
        name: "deletes a pattern no clip plays, and undo brings it back",
        input: { op: "remove", patternId: "p1" },
        arrange: async ({ call }) => {
          await call("chiptune_edit_clip", { op: "remove", clipId: "c1" });
        },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { patternId: "p1", name: "Melody", change: "Deleted pattern Melody" } });
          expect(resultOf<{ patterns: { id: string }[] }>(await call("chiptune_get_song")).patterns.map((pattern) => pattern.id)).toEqual(["p2"]);
          await call("chiptune_history", { action: "undo" });
          expect(resultOf<{ patterns: { id: string }[] }>(await call("chiptune_get_song")).patterns.map((pattern) => pattern.id)).toEqual(["p1", "p2"]);
        },
      },
      {
        name: "does not delete a pattern a clip plays: the clip would go with it",
        input: { op: "remove", patternId: "p1" },
        assert: async (result, { call }) => {
          expect(result).toEqual({
            ok: false,
            error: { code: "conflict", message: '"Melody" is played by 1 clip. Remove the clip or point it at another pattern first (chiptune_edit_clip).' },
          });
          expect(resultOf<{ patterns: { id: string }[] }>(await call("chiptune_get_song")).patterns.map((pattern) => pattern.id)).toEqual(["p1", "p2"]);
        },
      },
      {
        name: "offers only the toolbar's lengths",
        input: { patternId: "p1", lengthRows: 20 },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/4, 8, 16/) } }),
      },
    ],
    chiptune_edit_clip: [
      {
        name: "adds a clip on a pattern of its own and opens it",
        input: { op: "add", trackId: "t-ay", startRow: 16 },
        assert: async (result, { call }) => {
          const added = resultOf<{ clipId: string; patternId: string }>(result);
          expect(added.patternId).not.toBe("p1");
          expect(await call("chiptune_get_song")).toMatchObject({ result: { open: { trackId: "t-ay", clipId: added.clipId, patternId: added.patternId } } });
        },
      },
      {
        name: "places another clip of a pattern, playing it twice",
        input: { op: "add", trackId: "t-ay", startRow: 16, patternId: "p1", loopMode: "once", repeats: 2 },
        assert: async (result, { call }) => {
          const { clipId } = resultOf<{ clipId: string }>(result);
          const song = resultOf<{ tracks: { clips: { id: string; patternId: string; repeats: number; endRow: number }[] }[] }>(await call("chiptune_get_song"));
          expect(song.tracks[0].clips.find((clip) => clip.id === clipId)).toMatchObject({ patternId: "p1", repeats: 2, endRow: 48 });
        },
      },
      {
        name: "refuses a row another clip already starts on",
        input: { op: "add", trackId: "t-ay", startRow: 0 },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
      {
        name: "moves and transposes a clip in one step",
        input: { op: "update", clipId: "c1", startRow: 8, transposeSemitones: 12 },
        assert: (result) =>
          expect(result).toMatchObject({
            ok: true,
            result: { change: "Moved clip to bar 1; Transposed clip", clip: { startRow: 8, transposeSemitones: 12 } },
          }),
      },
      {
        name: "deletes a clip",
        input: { op: "remove", clipId: "c2" },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { removed: "c2" } });
          const song = resultOf<{ tracks: { clips: unknown[] }[] }>(await call("chiptune_get_song"));
          expect(song.tracks[1].clips).toEqual([]);
        },
      },
    ],
    chiptune_edit_track: [
      {
        name: "adds a SID track and selects it",
        input: { op: "add", chip: "sid" },
        assert: async (result, { call }) => {
          const { trackId } = resultOf<{ trackId: string }>(result);
          expect(await call("chiptune_get_song")).toMatchObject({ result: { open: { trackId } } });
          expect(screen.getAllByRole("button", { name: /^M$|mute/i }).length).toBeGreaterThanOrEqual(3);
        },
      },
      {
        // A track kept the chip settings it was made with: nothing edited them.
        name: "sets a SID track's model and filter, as its Chip Settings do, and undo takes it back",
        input: { op: "update", trackId: "t-sid", chipConfig: { model: "8580", filter: { cutoff: 800, highpass: true } } },
        assert: async (result, { call }) => {
          const chip = { kind: "sid", model: "8580", clockHz: 985248, filterCharacter: "6581-average", filter: { cutoff: 800, resonance: 0, lowpass: true, bandpass: false, highpass: true }, volume: 15 };
          expect(result).toMatchObject({ ok: true, result: { trackId: "t-sid", change: "Changed chip settings", chipConfig: chip } });
          const tracks = async () => resultOf<{ tracks: { id: string; chipConfig: { model: string; filter: { cutoff: number } } }[] }>(await call("chiptune_get_song")).tracks;
          expect((await tracks()).find((track) => track.id === "t-sid")?.chipConfig).toEqual(chip);
          await call("chiptune_history", { action: "undo" });
          expect((await tracks()).find((track) => track.id === "t-sid")?.chipConfig).toMatchObject({ model: "6581", filter: { cutoff: 1024 } });
        },
      },
      {
        name: "sets an AY track's variant, stereo and clock",
        input: { op: "update", trackId: "t-ay", chipConfig: { variant: "ym2149", stereoMode: "acb", clockHz: 2000000 } },
        assert: (result) =>
          expect(result).toMatchObject({ ok: true, result: { chipConfig: { kind: "ay", variant: "ym2149", stereoMode: "acb", clockHz: 2000000 } } }),
      },
      {
        name: "refuses a SID setting on an AY track, and changes nothing of it",
        input: { op: "update", trackId: "t-ay", muted: true, chipConfig: { model: "8580", clockHz: 1000000 } },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: '"Lead" is an AY track, which has no model. An AY takes variant, stereoMode and clockHz.' } });
          const song = resultOf<{ tracks: { id: string; muted: boolean; chipConfig: { clockHz: number } }[] }>(await call("chiptune_get_song"));
          expect(song.tracks.find((track) => track.id === "t-ay")).toMatchObject({ muted: false, chipConfig: { clockHz: 1773400 } });
        },
      },
      {
        name: "refuses chip settings with nothing in them",
        input: { op: "update", trackId: "t-sid", chipConfig: { filter: {} } },
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "Nothing to change: give at least one setting." } }),
      },
      {
        name: "mutes, levels and pans a track, as the rail and the mixer do",
        input: { op: "update", trackId: "t-ay", muted: true, volume: 0.5, pan: -0.5 },
        assert: (result) =>
          expect(result).toEqual({
            ok: true,
            result: {
              trackId: "t-ay",
              name: "Lead",
              change: "Muted track; Changed track level; Changed track pan",
              volume: 0.5,
              pan: -0.5,
              muted: true,
              soloed: false,
              // The chip's settings, which this call left as they were.
              chipConfig: { kind: "ay", variant: "ay-3-8910", clockHz: 1773400, stereoMode: "abc" },
            },
          }),
      },
      {
        // The model could delete, move and name a track, and no control or tool reached any of it.
        name: "deletes a track, as the rail's menu does, and Undo brings it back",
        input: { op: "remove", trackId: "t-sid" },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { trackId: "t-sid", name: "Drums", change: "Deleted track Drums", tracks: 1 } });
          expect(within(screen.getByTestId("track-rail")).getAllByTestId("track-name").map((entry) => entry.textContent)).toEqual(["Lead"]);

          await call("chiptune_history", { action: "undo" });
          expect(resultOf<{ tracks: { id: string }[] }>(await call("chiptune_get_song")).tracks.map((track) => track.id)).toEqual(["t-ay", "t-sid"]);
        },
      },
      {
        name: "lets go of the open clip and the selected track when their track is deleted",
        input: { op: "remove", trackId: "t-ay" },
        arrange: async ({ call }) => {
          await call("chiptune_set_view", { clipId: "c1" });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { open: { trackId: "t-ay", clipId: "c1" } } });
        },
        assert: async (_result, { call }) => {
          expect(await call("chiptune_get_song")).toMatchObject({ result: { open: { trackId: null, clipId: null } } });
        },
      },
      {
        name: "moves a track to a place in the rail, counted from 0",
        input: { op: "move", trackId: "t-sid", toIndex: 0 },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { trackId: "t-sid", name: "Drums", change: "Moved track Drums", index: 0 } });
          expect(resultOf<{ tracks: { id: string }[] }>(await call("chiptune_get_song")).tracks.map((track) => track.id)).toEqual(["t-sid", "t-ay"]);
        },
      },
      {
        name: "says so when a track is already where it is asked to go, and makes no step of it",
        input: { op: "move", trackId: "t-ay", toIndex: 0 },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: '"Lead" is already at 0; this song\'s tracks are at 0 to 1.' } });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { history: { canUndo: false } } });
        },
      },
      {
        name: "refuses a place the rail does not have",
        input: { op: "move", trackId: "t-ay", toIndex: 2 },
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: 'toIndex 2 is past the last track; this song\'s tracks are at 0 to 1.' } }),
      },
      {
        name: "names a track, without the space around the name",
        input: { op: "update", trackId: "t-ay", name: "  Melody  " },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { trackId: "t-ay", name: "Melody", change: "Renamed track" } });
          expect(within(screen.getByTestId("track-rail")).getAllByTestId("track-name").map((entry) => entry.textContent)).toEqual(["Melody", "Drums"]);
        },
      },
      {
        name: "refuses a name with nothing in it",
        input: { op: "update", trackId: "t-ay", name: "   " },
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "Give a name with something in it." } }),
      },
      {
        name: "says which tracks there are when asked to delete one that is not there",
        input: { op: "remove", trackId: "t-none" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    chiptune_edit_chords: [
      {
        name: "adds a chord after the last one, a bar long, as the lane's + does",
        input: { op: "add", root: "F", quality: "major" },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { startRow: 16, lengthRows: 16, change: expect.stringMatching(/^Added F at bar 2/) } }),
      },
      {
        name: "changes a chord to minor",
        input: { op: "update", chordId: "ch1", quality: "minor" },
        assert: (result) => expect(result).toEqual({ ok: true, result: { chordId: "ch1", change: "Changed chord to Cm" } }),
      },
      {
        name: "clears the chord lane, as the rail's Clear All Chords does, and undo brings the chords back",
        input: { op: "clear" },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { change: "Cleared the chord track", cleared: 1 } });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { chords: [] } });
          await call("chiptune_history", { action: "undo" });
          expect(resultOf<{ chords: unknown[] }>(await call("chiptune_get_song")).chords).toHaveLength(1);
        },
      },
      {
        name: "makes no step of clearing a lane with no chords on it",
        input: { op: "clear" },
        arrange: async ({ call }) => {
          await call("chiptune_edit_chords", { op: "clear" });
        },
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "conflict", message: "The chord lane has no chords to clear." } }),
      },
      {
        name: "removes a chord",
        input: { op: "remove", chordId: "ch1" },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { change: "Removed C" } });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { chords: [] } });
        },
      },
    ],
    /*
     * Templates and built-in songs came with section markers and the ruler
     * drew them; nothing added, renamed, moved or removed one, and
     * chiptune_get_song left them out.
     */
    chiptune_edit_sections: [
      {
        name: "adds a marker on a bar, named, and the song lists it",
        input: { op: "add", bar: 5, name: "  Chorus " },
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { lengthBars: 8 });
        },
        assert: async (result, { call }) => {
          const added = resultOf<{ sectionId: string; name: string; bar: number; startRow: number; change: string }>(result);
          expect(added).toMatchObject({ name: "Chorus", bar: 5, startRow: 64, change: 'Added section "Chorus" at bar 5' });
          expect(await call("chiptune_get_song")).toMatchObject({
            result: {
              sections: [
                { id: "sec-intro", name: "Intro", bar: 1, startRow: 0 },
                { id: added.sectionId, name: "Chorus", bar: 5, startRow: 64 },
              ],
            },
          });
          // And where a person reads it: over its bar on the ruler.
          expect(screen.getByText("Chorus")).toBeInTheDocument();
        },
      },
      {
        name: "renames and moves a marker in one step, which Undo takes back",
        input: { op: "update", sectionId: "sec-intro", name: "Opening", bar: 3 },
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { lengthBars: 8 });
        },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { sectionId: "sec-intro", name: "Opening", bar: 3, startRow: 32, change: 'Changed section "Opening", now at bar 3' } });
          await call("chiptune_history", { action: "undo" });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { sections: [{ id: "sec-intro", name: "Intro", bar: 1 }] } });
        },
      },
      {
        name: "removes a marker",
        input: { op: "remove", sectionId: "sec-intro" },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { change: 'Removed section "Intro"' } });
          expect(resultOf<{ sections: unknown[] }>(await call("chiptune_get_song")).sections).toEqual([]);
          expect(screen.queryByText("Intro")).toBeNull();
        },
      },
      {
        name: "puts one marker on a bar: a second is refused, and told which is there",
        input: { op: "add", bar: 1, name: "Verse" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringMatching(/Bar 1 already has the section "Intro"/) } }),
      },
      {
        name: "takes no bar past the song's end",
        input: { op: "add", bar: 40, name: "Coda" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/The song has 1 bar\b/) } }),
      },
      {
        name: "takes no name of spaces, and no marker the song does not have",
        input: { op: "update", sectionId: "sec-intro", name: "   " },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("chiptune_edit_sections", { op: "remove", sectionId: "nope" })).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(await call("chiptune_edit_sections", { op: "update", sectionId: "sec-intro" })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
        },
      },
    ],
    chiptune_set_song: [
      {
        name: "sets the tempo the transport shows, and the master level",
        input: { bpm: 150, masterVolume: 0.5 },
        assert: (result) => {
          expect(result).toEqual({
            ok: true,
            result: {
              name: "Duet",
              key: { root: "C", scale: "major" },
              lengthBars: expect.any(Number),
              limiter: expect.any(Boolean),
              bpm: 150,
              swing: 0,
              masterVolume: 0.5,
              change: "Set tempo to 150 BPM; Changed master volume",
            },
          });
          expect(screen.getByLabelText("BPM, tempo in beats per minute")).toHaveValue(150);
        },
      },
      {
        // Swing had a reducer and a place in every file, and no control and no tool.
        name: "sets the swing the transport shows, as a share of half a row",
        input: { swing: 0.5 },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { bpm: 120, swing: 0.5, change: "Set swing to 50%" } });
          expect(screen.getByLabelText("Swing in percent")).toHaveValue(50);
          expect(await call("chiptune_get_song")).toMatchObject({ result: { tempo: { swing: 0.5 } } });
        },
      },
      {
        // The key, length, limiter and name had reducers and nothing that reached them.
        name: "puts the song in another key, and the chords it is offered follow",
        input: { keyRoot: "A", scale: "naturalMinor" },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { key: { root: "A", scale: "naturalMinor" }, change: "Changed key" } });
          const song = resultOf<{ key: { label: string }; chordsThatFit: { label: string }[] }>(await call("chiptune_get_song"));
          expect(song.key.label).toBe("A Minor (sad)");
          expect(song.chordsThatFit[0]!.label).toMatch(/^Am/);
        },
      },
      {
        name: "changes the scale alone, and keeps the key's root",
        input: { scale: "dorian" },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { key: { root: "C", scale: "dorian" } } }),
      },
      {
        name: "turns the key off, after which no chords are offered for it",
        input: { keyRoot: "none" },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { key: null, change: "Turned scale lock off" } });
          expect(resultOf<{ chordsThatFit?: unknown }>(await call("chiptune_get_song")).chordsThatFit).toBeUndefined();
        },
      },
      {
        name: "wants a root before a scale where the song has no key",
        input: { scale: "blues" },
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { keyRoot: "none" });
        },
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "The song has no key; give keyRoot with the scale." } }),
      },
      {
        name: "names the song, sets its length and turns its limiter off, each a step of its own",
        input: { name: "  Night Drive ", lengthBars: 8, limiter: false },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({
            ok: true,
            result: { name: "Night Drive", lengthBars: 8, limiter: false, change: "Renamed to Night Drive; Set song length to 8 bars; Turned the limiter off" },
          });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { name: "Night Drive", lengthBars: 8 } });
        },
      },
      {
        name: "refuses a name with nothing in it",
        input: { name: "   " },
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "Give a name with something in it." } }),
      },
    ],
    chiptune_get_instrument: [
      {
        name: "reads an instrument's settings and the patterns that play it",
        input: { instrumentId: "lead" },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { id: "lead", chip: "ay", usedBy: ["p1"], toneEnabled: true } }),
      },
      {
        name: "needs an instrument when nothing is open",
        input: {},
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    chiptune_list_presets: [
      {
        name: "lists a chip's presets with their categories",
        input: { chip: "sid" },
        assert: (result) => {
          const presets = resultOf<{ id: string; chip: string; category: string }[]>(result);
          expect(presets.every((preset) => preset.chip === "sid")).toBe(true);
          expect(presets).toEqual(expect.arrayContaining([{ id: "sid-kick", name: "Kick", chip: "sid", category: "drum" }]));
        },
      },
    ],
    chiptune_set_instrument: [
      {
        name: "changes an AY instrument with the Sound tab's controls",
        input: { instrumentId: "lead", changes: { noiseEnabled: true, volume: { steps: [15, 10, 5], loop: true } } },
        assert: (result) =>
          expect(result).toMatchObject({ ok: true, result: { id: "lead", noiseEnabled: true, volume: { steps: [15, 10, 5], loopStart: 0 } } }),
      },
      {
        // The driver applied a pitch macro and a vibrato delay at every tick, and no control or tool set either.
        name: "changes the pitch macro and the vibrato's delay, and renames and files the instrument",
        input: { instrumentId: "lead", changes: { pitch: { steps: [1200, 600, 0] }, vibrato: { delayTicks: 12 }, name: " Falling Lead ", category: "fx" } },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({
            ok: true,
            result: { id: "lead", name: "Falling Lead", category: "fx", pitch: { steps: [1200, 600, 0], loopStart: null, releaseStart: null }, vibrato: { delayTicks: 12 } },
          });
          // One step in the history, and the song's list of instruments has the new name.
          expect(historySlider()).toEqual(["1", "1"]);
          expect(await call("chiptune_get_song")).toMatchObject({ result: { instruments: expect.arrayContaining([{ id: "lead", name: "Falling Lead", chip: "ay", category: "fx" }]) } });
        },
      },
      {
        // The macro editor puts a marker on any step; the tool could say only the first and the last.
        name: "starts a macro's loop and release on the steps given",
        input: { instrumentId: "lead", changes: { volume: { steps: [15, 12, 8, 4, 0], loopStep: 1, releaseStep: 3 } } },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { volume: { steps: [15, 12, 8, 4, 0], loopStart: 1, releaseStart: 3 } } });
          // A step the macro does not have is refused, and the macro is as it was.
          expect(await call("chiptune_set_instrument", { instrumentId: "lead", changes: { volume: { loopStep: 9 } } })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("chiptune_get_instrument", { instrumentId: "lead" })).toMatchObject({ result: { volume: { loopStart: 1 } } });
        },
      },
      {
        name: "refuses a name with nothing in it",
        input: { instrumentId: "lead", changes: { name: "   " } },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/name/) } }),
      },
      {
        name: "refuses a SID setting on an AY instrument",
        input: { instrumentId: "lead", changes: { waveform: { pulse: true } } },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    chiptune_choose_preset: [
      {
        name: "gives a pattern its own copy of a preset, which its notes then play",
        input: { presetId: "ay-bell", patternId: "p1" },
        assert: async (result, { call }) => {
          const { instrumentId } = resultOf<{ instrumentId: string }>(result);
          expect(instrumentId).not.toBe("ay-bell");
          const pattern = resultOf<Described>(await call("chiptune_get_pattern", { patternId: "p1" }));
          expect(pattern.notes.map((note) => note.instrumentId)).toEqual([instrumentId, instrumentId]);
        },
      },
      {
        name: "refuses a preset for the other chip",
        input: { presetId: "sid-pulse-lead", patternId: "p1" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    chiptune_list_snapshots: [
      {
        name: "lists the song's snapshots with what each holds, and how many are kept",
        input: {},
        arrange: async ({ call }) => {
          await call("chiptune_create_snapshot", { name: "First take" });
        },
        assert: (result) =>
          expect(result).toEqual({
            ok: true,
            result: { max: 10, snapshots: [{ id: expect.any(String), name: "First take", tracks: 2, notes: 2, created: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) }] },
          }),
      },
      {
        name: "lists none for a song that has none",
        input: {},
        assert: (result) => expect(result).toEqual({ ok: true, result: { max: 10, snapshots: [] } }),
      },
    ],
    chiptune_create_snapshot: [
      {
        name: "saves the song as it is under a name, as the Snapshots dialog does",
        input: { name: "Before the bridge" },
        assert: async (result, { call }) => {
          const { id } = resultOf<{ id: string; name: string }>(result);
          expect(result).toEqual({ ok: true, result: { id, name: "Before the bridge" } });
          expect((await snapshotStoreRef.current!.getForSong("duet")).map((snapshot) => [snapshot.id, snapshot.name, snapshot.song.tempo.bpm])).toEqual([[id, "Before the bridge", 120]]);
          expect(await call("chiptune_list_snapshots")).toMatchObject({ result: { snapshots: [{ id, name: "Before the bridge" }] } });
        },
      },
      {
        name: "says so when the song already has all the snapshots it may keep",
        input: { name: "One too many" },
        arrange: async ({ call }) => {
          for (let take = 1; take <= 10; take++) expect(await call("chiptune_create_snapshot", { name: `Take ${take}` })).toMatchObject({ ok: true });
        },
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "conflict", message: "The song has its 10 snapshots; delete one first." } }),
      },
    ],
    chiptune_restore_snapshot: [
      {
        name: "takes the song back to a snapshot, by its name, as one step that undo takes back",
        input: { id: "At 120" },
        arrange: async ({ call }) => {
          await call("chiptune_create_snapshot", { name: "At 120" });
          await call("chiptune_set_song", { bpm: 150 });
          expect(tempo()).toHaveValue(150);
        },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { restored: "At 120", unsavedChanges: true } });
          expect(tempo()).toHaveValue(120);
          expect(await call("chiptune_get_song")).toMatchObject({ result: { history: { entries: expect.arrayContaining(["Restored snapshot At 120"]) } } });

          await call("chiptune_history", { action: "undo" });
          expect(tempo()).toHaveValue(150);
        },
      },
      {
        name: "says which snapshots there are when asked for one that is not there",
        input: { id: "Nothing" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    chiptune_rename_snapshot: [
      {
        name: "renames a snapshot",
        input: { id: "Draft", name: "Verse one" },
        arrange: async ({ call }) => {
          await call("chiptune_create_snapshot", { name: "Draft" });
        },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { name: "Verse one" } });
          expect(await call("chiptune_list_snapshots")).toMatchObject({ result: { snapshots: [{ name: "Verse one" }] } });
        },
      },
    ],
    chiptune_delete_snapshot: [
      {
        name: "deletes a snapshot once the user confirms",
        input: { id: "Draft" },
        arrange: async ({ call }) => {
          await call("chiptune_create_snapshot", { name: "Draft" });
          await call("chiptune_create_snapshot", { name: "Kept" });
        },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { deleted: expect.any(String) } });
          expect(await call("chiptune_list_snapshots")).toMatchObject({ result: { snapshots: [{ name: "Kept" }] } });
        },
      },
      {
        /*
         * The question was put by an exact match on the name, and the
         * snapshot deleted was the one the lookup finds, which takes a name
         * whatever its case and the spaces around it: written another way,
         * the name deleted its snapshot with no question.
         */
        name: "asks before deleting a snapshot named in another case",
        input: { id: "draft" },
        confirm: false,
        arrange: async ({ call }) => {
          await call("chiptune_create_snapshot", { name: "Draft" });
        },
        assert: async (result, { call, asked }) => {
          // And the question names the snapshot as it is called, so what is being agreed to can be read.
          expect(asked.map((request) => [request.confirmation.title, request.confirmation.message])).toEqual([
            ['Delete "Draft"?', '"Draft" is deleted, and undo cannot bring it back.'],
          ]);
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(await call("chiptune_list_snapshots")).toMatchObject({ result: { snapshots: [{ name: "Draft" }] } });
        },
      },
      {
        /*
         * The question was put by an exact match on the name, and the
         * snapshot deleted was the one the lookup finds, which takes a name
         * whatever its case and the spaces around it: written another way,
         * the name deleted its snapshot with no question.
         */
        name: "asks before deleting a snapshot named with spaces around it",
        input: { id: "  Draft  " },
        confirm: false,
        arrange: async ({ call }) => {
          await call("chiptune_create_snapshot", { name: "Draft" });
        },
        assert: async (result, { call, asked }) => {
          // And the question names the snapshot as it is called, so what is being agreed to can be read.
          expect(asked.map((request) => [request.confirmation.title, request.confirmation.message])).toEqual([
            ['Delete "Draft"?', '"Draft" is deleted, and undo cannot bring it back.'],
          ]);
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(await call("chiptune_list_snapshots")).toMatchObject({ result: { snapshots: [{ name: "Draft" }] } });
        },
      },
      {
        name: "deletes all of the song's snapshots, and says how many",
        input: { all: true },
        arrange: async ({ call }) => {
          await call("chiptune_create_snapshot", { name: "One" });
          await call("chiptune_create_snapshot", { name: "Two" });
        },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { deletedCount: 2 } });
          expect(await call("chiptune_list_snapshots")).toMatchObject({ result: { snapshots: [] } });
        },
      },
      {
        name: "asks nothing where there is nothing to delete",
        input: { all: true },
        confirm: false,
        assert: (result) => expect(result).toEqual({ ok: true, result: { deletedCount: 0 } }),
      },
      {
        name: "names every snapshot it is asked to delete all of",
        input: { all: true },
        confirm: false,
        arrange: async ({ call }) => {
          await call("chiptune_create_snapshot", { name: "One" });
          await call("chiptune_create_snapshot", { name: "Two" });
        },
        assert: (result, { asked }) => {
          expect(asked.map((request) => request.confirmation.title)).toEqual(["Delete 2 Snapshots?"]);
          expect(asked[0]!.confirmation.message).toMatch(/"One"/);
          expect(asked[0]!.confirmation.message).toMatch(/"Two"/);
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
        },
      },
      {
        name: "asks nothing about a snapshot that is not there: the call fails, and says which there are",
        input: { id: "Nothing" },
        confirm: false,
        assert: (result, { asked }) => {
          expect(asked).toEqual([]);
          expect(result).toMatchObject({ ok: false, error: { code: "not-found" } });
        },
      },
      {
        name: "wants one snapshot or all of them",
        input: {},
        confirm: false,
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input", message: "Give id or all." } }),
      },
    ],
    chiptune_history: [
      {
        name: "undoes a change and redoes it, as the toolbar does",
        input: { action: "undo" },
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { bpm: 150 });
        },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { index: 0, label: expect.anything(), entries: 2 } });
          expect(tempo()).toHaveValue(120);
          await call("chiptune_history", { action: "redo" });
          expect(tempo()).toHaveValue(150);
        },
      },
      {
        name: "jumps to any point, as the history slider does",
        input: { action: "jump", index: 1 },
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { bpm: 130 });
          await call("chiptune_set_song", { bpm: 140 });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { index: 1, label: "Set tempo to 130 BPM" } });
          expect(tempo()).toHaveValue(130);
        },
      },
      {
        name: "says when there is nothing to undo",
        input: { action: "undo" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    chiptune_clear_history: [
      {
        name: "clears the history once the user confirms, and keeps the song",
        input: {},
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { bpm: 150 });
        },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { cleared: true } });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { history: { canUndo: false, entries: [expect.anything()] }, tempo: { bpm: 150 } } });
        },
      },
    ],
    chiptune_save: [
      {
        name: "saves the song to the library, and it is no longer unsaved",
        input: {},
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { bpm: 150 });
        },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { saved: "Duet" } });
          expect(stored().get("duet")?.tempo.bpm).toBe(150);
          expect(await screen.findByText("Song saved")).toBeInTheDocument();
          expect(await call("chiptune_get_song")).toMatchObject({ result: { dirty: false } });
        },
      },
    ],
    chiptune_duplicate_song: [
      {
        name: "copies the open song with its unsaved changes, and opens the copy",
        input: { id: "duet" },
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { bpm: 150 });
        },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { id: "duet-copy", navigatingTo: "/tools/chiptune-studio/edit/?id=duet-copy" } });
          expect(stored().get("duet-copy")).toMatchObject({ metadata: { name: "Duet (Copy)", isBuiltIn: false }, tempo: { bpm: 150 } });
          // Duplicate is not Save: the song it was made from is as it was stored.
          expect(stored().get("duet")?.tempo.bpm).toBe(duet().tempo.bpm);
          expect(await screen.findByText('Duplicated "Duet"')).toBeInTheDocument();
          await navigatedTo("/tools/chiptune-studio/edit/?id=duet-copy");
        },
      },
      {
        name: "names the copy, by the open song's name too, and stays on the song when asked",
        input: { id: "Duet", name: "Duet for Two", open: false },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { id: "duet-copy" } });
          expect(stored().get("duet-copy")?.metadata.name).toBe("Duet for Two");
          expect(push).not.toHaveBeenCalled();
        },
      },
      {
        name: "copies only the open song: another is the library's to copy",
        input: { id: "another-song" },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringMatching(/not the open song/) } });
          expect([...stored().keys()]).toEqual(["duet"]);
        },
      },
    ],
    chiptune_save_file: [
      {
        name: "hands back the song file's text",
        input: {},
        assert: (result) => {
          const file = resultOf<{ name: string; text: string; downloaded: boolean }>(result);
          expect(file).toMatchObject({ name: "Duet.rsong.json", downloaded: false });
          expect(JSON.parse(file.text)).toMatchObject({ song: { metadata: { name: "Duet" } } });
        },
      },
      {
        name: "downloads it when asked, as Save as file does",
        input: { download: true },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: true, result: { downloaded: true } });
          expect(jest.mocked(triggerDownload).mock.calls.map(([, name]) => name)).toEqual(["Duet.rsong.json"]);
          expect(await screen.findByText("Song file saved")).toBeInTheDocument();
        },
      },
    ],
    chiptune_share_link: [
      {
        name: "gives the link Share shows, which opens this song",
        input: {},
        assert: (result) => {
          const link = resultOf<{ url: string; tooBig: boolean; status: string }>(result);
          expect(link).toMatchObject({ tooBig: false, status: "ok" });
          expect(link.url).toMatch(/\/tools\/chiptune-studio\/shared\/#/);
          expect(decodeShareUrl(link.url).song.metadata.name).toBe("Duet");
        },
      },
    ],
    chiptune_transport: [
      {
        name: "plays the song, and stops it",
        input: { action: "play" },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { action: "play" } });
          expect(await call("chiptune_get_playback")).toMatchObject({ result: { playing: true, started: true } });
          await call("chiptune_transport", { action: "stop" });
          await waitFor(async () => expect(await call("chiptune_get_playback")).toMatchObject({ result: { playing: false } }));
        },
      },
      {
        /*
         * The rail's voices meter and the roll's keys were never told
         * anything: every track read "0 of 3 voices" through a whole song.
         */
        name: "shows what is sounding while it plays: the voices each track holds, and the open clip's keys",
        input: { action: "play" },
        arrange: async ({ call }) => {
          await call("chiptune_set_view", { clipId: "c1" });
          expect(screen.getAllByLabelText("0 of 3 voices")).toHaveLength(2);
        },
        assert: async (_result, { call }) => {
          // The lead's first note, at the row the song starts on. The drums' pattern is empty.
          expect(await call("chiptune_get_playback")).toMatchObject({
            result: {
              playing: true,
              voices: [
                { trackId: "t-ay", inUse: 1 },
                { trackId: "t-sid", inUse: 0 },
              ],
              keys: ["C-4"],
            },
          });
          await waitFor(() => expect(screen.getByLabelText("1 of 3 voices")).toBeInTheDocument());
          expect(screen.getByRole("button", { name: "Play C-4" })).toHaveAttribute("data-sounding", "true");
          expect(screen.getByRole("button", { name: "Play E-4" })).not.toHaveAttribute("data-sounding");

          await call("chiptune_transport", { action: "stop" });
          await waitFor(() => expect(screen.getAllByLabelText("0 of 3 voices")).toHaveLength(2));
          expect(screen.getByRole("button", { name: "Play C-4" })).not.toHaveAttribute("data-sounding");
          expect(await call("chiptune_get_playback")).toMatchObject({
            result: {
              playing: false,
              voices: [
                { trackId: "t-ay", inUse: 0 },
                { trackId: "t-sid", inUse: 0 },
              ],
              keys: [],
            },
          });
        },
      },
      {
        // The call used to wait out its time for a song that was never going to start.
        name: "says the browser gave no audio, in the words the page shows",
        input: { action: "play" },
        arrange: () => {
          jest.spyOn(console, "error").mockImplementation(() => {});
          (globalThis as { AudioContext?: unknown }).AudioContext = class {
            constructor() {
              throw new DOMException("No audio device.", "NotSupportedError");
            }
          };
        },
        assert: async (result, { call }) => {
          (globalThis as { AudioContext?: unknown }).AudioContext = FakeAudioContext;
          jest.restoreAllMocks();
          expect(result).toEqual({ ok: false, error: { code: "unavailable", message: "This browser could not start audio." } });
          expect(await call("chiptune_get_playback")).toMatchObject({
            result: { playing: false, lastError: "This browser could not start audio." },
          });
        },
      },
      {
        name: "asks for a click first, as a browser needs one to start audio",
        input: { action: "play" },
        arrange: () => {
          Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false }, configurable: true });
        },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: false, error: { code: "needs-user-gesture" } });
          expect(await screen.findByText(/wants to play the song/)).toBeInTheDocument();
          expect(await call("chiptune_get_playback")).toMatchObject({ result: { playing: false, started: false } });
        },
      },
      {
        name: "turns looping on, as the transport's loop button does",
        input: { action: "loop", loop: true },
        assert: async (_result, { call }) => {
          expect(await call("chiptune_get_playback")).toMatchObject({ result: { loop: true } });
        },
      },
      {
        name: "moves the playhead only once the audio has started, as the ruler does",
        input: { action: "seek", row: 8 },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    chiptune_audition: [
      {
        name: "plays a chord with the open clip's sound",
        input: { pitches: ["C-4", "E-4", "G-4"] },
        arrange: async ({ call }) => {
          await call("chiptune_set_view", { clipId: "c1" });
        },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { played: ["C-4", "E-4", "G-4"], instrumentId: "lead" } });
          // Through the open clip's AY, as the roll's keys play - and as one
          // sound. Played a pitch at a time, each audition stopped the one
          // before it, and "played" named three notes of which one was heard.
          await waitFor(() => expect(mockAuditioned).toEqual([{ pitch: [60, 64, 67], instrumentId: "lead", chip: "ay" }]));

          // The chord lane's own audition, on hovering a chord, the same way.
          mockAuditioned.length = 0;
          fireEvent.mouseEnter(within(screen.getByTestId("chord-lane")).getByRole("button", { name: "C" }));
          await waitFor(() => expect(mockAuditioned).toHaveLength(1));
          expect(mockAuditioned[0]).toMatchObject({ instrumentId: "lead", chip: "ay" });
          expect(mockAuditioned[0].pitch).toHaveLength(3);
        },
      },
      {
        // A note that is tried out is heard through the chip as the track has it set, not as it was made.
        name: "plays through the track's chip as its Chip Settings now have it",
        input: { pitches: ["C-4"] },
        arrange: async ({ call }) => {
          await call("chiptune_set_view", { clipId: "c1" });
          await call("chiptune_edit_track", { op: "update", trackId: "t-ay", chipConfig: { variant: "ym2149", clockHz: 2000000 } });
          mockAuditionedThrough.length = 0;
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: true });
          await waitFor(() => expect(mockAuditionedThrough).toEqual([{ kind: "ay", variant: "ym2149", clockHz: 2000000, stereoMode: "abc" }]));
        },
      },
      {
        name: "plays a drum lane's preset",
        input: { pitches: ["36"], instrumentId: "sid-kick" },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { played: ["C-2"], instrumentId: "sid-kick" } });
          // A SID preset is heard through the song's SID track.
          // The tool hands over the pitches it plays together; here, the one.
          await waitFor(() => expect(mockAuditioned).toEqual([{ pitch: [36], instrumentId: "sid-kick", chip: "sid" }]));
        },
      },
      {
        name: "needs a sound when nothing is open",
        input: {},
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    chiptune_get_playback: [
      {
        name: "reads a stopped transport at the start, and the quality it plays at",
        input: {},
        assert: (result) =>
          expect(result).toEqual({
            ok: true,
            result: {
              playing: false,
              loop: false,
              started: false,
              lastError: null,
              position: { row: 0, at: "001:1:00" },
              levels: [
                { trackId: "t-ay", level: 0 },
                { trackId: "t-sid", level: 0 },
              ],
              // Nothing is held while the song is not playing, though its first row has a note.
              voices: [
                { trackId: "t-ay", inUse: 0 },
                { trackId: "t-sid", inUse: 0 },
              ],
              keys: [],
              scope: null,
              quality: "Fast",
              stats: expect.objectContaining({ underruns: 0 }),
            },
          }),
      },
    ],
    chiptune_get_issues: [
      {
        name: "lists what is wrong with fixes, and says why a muted track is silent",
        input: { trackId: "t-ay" },
        arrange: async ({ call }) => {
          await call("chiptune_edit_track", { op: "update", trackId: "t-ay", muted: true });
        },
        assert: (result) => {
          const issues = resultOf<{ issues: { kind: string; fix: string }[]; whySilent: { answer: string } }>(result);
          expect(issues.issues.map((issue) => issue.kind)).toEqual(expect.arrayContaining(["muted-track", "empty-pattern"]));
          expect(issues.issues.every((issue) => issue.fix.length > 0)).toBe(true);
          expect(issues.whySilent.answer).toBe('"Lead" is muted. Unmute it on the track rail.');
        },
      },
      {
        name: "explains a clip on its own track, whichever track is selected",
        input: { clipId: "c2" },
        arrange: async ({ call }) => {
          await call("chiptune_set_view", { trackId: "t-ay" });
        },
        assert: (result) =>
          expect(result).toMatchObject({ ok: true, result: { whySilent: { trackId: "t-sid", clipId: "c2", answer: '"Beat" has no notes in it yet.' } } }),
      },
      {
        name: "refuses a clip that is not on the track asked about",
        input: { trackId: "t-ay", clipId: "c2" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    chiptune_set_view: [
      {
        // The tier was read once as the page opened, and nothing could change it.
        name: "sets the playback quality, as the status bar does: remembered, and the engine built for the old tier ends",
        input: { quality: "accurate" },
        arrange: async ({ call }) => {
          await call("chiptune_transport", { action: "play" });
        },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { quality: "Accurate" } });
          expect(window.localStorage.getItem(CHIPTUNE_STORAGE_KEY_QUALITY)).toBe("accurate");
          expect(screen.getByLabelText("Playback quality")).toHaveTextContent("Accurate");
          // An engine is built for one tier. The one that was playing is gone, and nothing is built until the next Play.
          expect(mockWorkers.map((worker) => worker.terminated)).toEqual([true]);
          expect(await call("chiptune_get_playback")).toMatchObject({ result: { playing: false, started: false, quality: "Accurate" } });
        },
      },
      {
        name: "leaves a playing song alone where the quality asked for is the one it has",
        input: { quality: "fast" },
        arrange: async ({ call }) => {
          await call("chiptune_transport", { action: "play" });
        },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { quality: "Fast" } });
          expect(mockWorkers.map((worker) => worker.terminated)).toEqual([false]);
          expect(await call("chiptune_get_playback")).toMatchObject({ result: { playing: true } });
        },
      },
      {
        name: "opens a clip and sets the roll's tool, note length and zoom",
        input: { clipId: "c1", tool: "erase", noteLength: 8, zoom: "in" },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true, result: { tool: "erase", noteLength: 8, zoom: ZOOM_LEVELS[DEFAULT_ZOOM_INDEX + 1] } });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { open: { trackId: "t-ay", clipId: "c1", patternId: "p1" } } });
          expect(screen.getByRole("button", { name: /^Erase/ })).toHaveAttribute("aria-pressed", "true");
        },
      },
      {
        // Nothing closed the pattern pane once a clip was open: not the page, and not this tool.
        name: "closes the pattern pane, as its Close button does, and keeps the track selected",
        input: { closePattern: true },
        arrange: async ({ call }) => {
          await call("chiptune_set_view", { clipId: "c1" });
          expect(screen.getByRole("button", { name: "Close Pattern Editor" })).toBeInTheDocument();
        },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { open: { trackId: "t-ay", clipId: null, patternId: null } } });
          expect(screen.queryByRole("button", { name: "Close Pattern Editor" })).toBeNull();
        },
      },
      {
        name: "refuses to open a clip and close the pane in one call",
        input: { clipId: "c1", closePattern: true },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "opens the first clip that plays a pattern, on the Scope tab",
        input: { patternId: "p2", inspector: "scope" },
        assert: async (_result, { call }) => {
          expect(await call("chiptune_get_song")).toMatchObject({ result: { open: { trackId: "t-sid", clipId: "c2" } } });
          expect(screen.getByRole("tab", { name: "Scope" })).toHaveAttribute("aria-selected", "true");
        },
      },
      {
        // A clip stays open when another track is selected. Its drum grid took
        // the selected track's chip: the hit was the other chip's drum, written
        // into this pattern and auditioned through a chip that ignores it.
        name: "selects another track and leaves the open clip's drum grid on the clip's chip",
        arrange: async ({ call }) => {
          await call("chiptune_set_view", { clipId: "c2" });
        },
        input: { trackId: "t-ay" },
        assert: async (result, { call }) => {
          expect(result).toMatchObject({ ok: true });
          expect(await call("chiptune_get_song")).toMatchObject({ result: { open: { trackId: "t-ay", clipId: "c2" } } });

          fireEvent.click(screen.getByRole("button", { name: "Kick, step 1" }));

          await waitFor(() => expect(mockAuditioned).toEqual([{ pitch: 36, instrumentId: "sid-kick", chip: "sid" }]));
          const pattern = resultOf<Described>(await call("chiptune_get_pattern", { patternId: "p2" }));
          expect(pattern.notes.map((note) => note.instrumentId)).toEqual(["sid-kick"]);
        },
      },
      {
        // "fit" was the zoom a song opens at, whatever its length.
        name: "fits the whole song into the arrangement on zoom fit",
        arrange: () => {
          // The duet is 16 rows; in 256 pixels that is sixteen pixels a row.
          Object.defineProperty(screen.getByTestId("arrangement-grid"), "clientWidth", { configurable: true, value: 256 });
        },
        input: { zoom: "fit" },
        assert: (result) => {
          // The tool answers in pixels a row, as it takes them; the status bar says how many times the opening size.
          expect(result).toMatchObject({ ok: true, result: { zoom: 16 } });
          expect(screen.getByTestId("zoom-controls")).toHaveTextContent("×5.33");
        },
      },
      {
        name: "offers only the snaps the status bar offers",
        input: { snap: 3 },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    chiptune_recover: [
      {
        name: "takes the changes a previous session left, once the user confirms",
        input: { action: "recover" },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { action: "recover" } });
          expect(tempo()).toHaveValue(99);
          expect(await screen.findByText("Changes recovered")).toBeInTheDocument();
          expect(await call("chiptune_get_song")).toMatchObject({ result: { dirty: true } });
          // Taken once, there is nothing waiting: the page is not in a state
          // for it, which is conflict. It named nothing that could be "not found".
          expect(await call("chiptune_recover", { action: "recover" })).toMatchObject({ ok: false, error: { code: "conflict" } });
        },
      },
      {
        name: "throws them away instead",
        input: { action: "discard" },
        assert: () => {
          expect(tempo()).toHaveValue(120);
          expect(window.localStorage.getItem(CHIPTUNE_STORAGE_KEY_AUTOSAVE)).toBeNull();
        },
      },
    ],
    chiptune_go_to: [
      {
        name: "opens the song's export page",
        input: { page: "export", id: "duet" },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { navigatingTo: "/tools/chiptune-studio/export/?id=duet" } });
          await navigatedTo("/tools/chiptune-studio/export/?id=duet");
        },
      },
      {
        name: "stays when the user will not leave unsaved changes",
        input: { page: "library" },
        confirm: false,
        arrange: async ({ call }) => {
          await call("chiptune_set_song", { bpm: 99 });
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          await new Promise((resolve) => setTimeout(resolve, 20));
          expect(push).not.toHaveBeenCalled();
        },
      },
    ],
  },
});

/*
 * The drivers note every clash over an AY's one noise generator and one
 * envelope generator, and nothing showed them: the README said they reach the
 * Issues panel.
 */
describe("an AY's shared generators", () => {
  it("are in chiptune_get_issues and in the Issues panel, before the song is played", async () => {
    const snare = findPreset("ay-snare") as Instrument;
    const hat = findPreset("ay-hat-closed") as Instrument;
    const beat = makePattern({
      id: "beat",
      name: "Beat",
      lengthRows: 16,
      // Each on a voice of its own: the generator goes to the lower one.
      notes: [
        makeNote({ id: "snare", startRow: 0, lengthRows: 2, instrumentId: snare.id, voiceLock: 0 }),
        makeNote({ id: "hat", startRow: 0, lengthRows: 2, instrumentId: hat.id, voiceLock: 1 }),
      ],
    });
    const song = makeSong({
      metadata: { id: "kit", name: "Kit", createdAt: 0, updatedAt: 0 },
      tracks: [makeTrack({ id: "drums", name: "Drums", chip: "ay", clips: [makeClip("beat", { id: "c1", startRow: 0 })] })],
      patterns: { beat },
      instruments: { [snare.id]: snare, [hat.id]: hat },
    });
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams("id=kit");
    const { ctx } = await mountAgentSurface(<Page />, { surface: "/tools/chiptune-studio/edit" });

    const issues = resultOf<{ counts: { warnings: number }; issues: { kind: string; message: string; target: object }[] }>(await ctx.call("chiptune_get_issues", {}));

    expect(issues.issues.filter((issue) => issue.kind === "shared-noise")).toEqual([
      {
        kind: "shared-noise",
        severity: "warning",
        message: '"Beat" on "Drums" has a note that sounds over another with a different noise period. An AY has one noise generator, so it plays with the other\'s.',
        fix: "Move them apart, give both sounds the same noise period, or put one on another track.",
        target: { trackId: "drums", patternId: "beat", noteId: "hat" },
      },
    ]);
    expect(issues.counts.warnings).toBe(1);

    // And where a person reads them.
    fireEvent.click(screen.getByRole("button", { name: /issue/i }));
    expect(await screen.findByText(/An AY has one noise generator, so it plays with the other's\./)).toBeInTheDocument();
  });
});

describe("agent tools on a built-in song", () => {
  it("keep no snapshots of it: none is listed, and none is saved", async () => {
    storageRef.current = createStorageDouble([toStored(duet({ isBuiltIn: true }))]);
    navigation.searchParams = new URLSearchParams("id=duet");
    const { ctx } = await mountAgentSurface(<Page />, { surface: "/tools/chiptune-studio/edit" });

    expect(await ctx.call("chiptune_list_snapshots", {})).toEqual({ ok: true, result: { max: 10, snapshots: [] } });
    expect(await ctx.call("chiptune_create_snapshot", { name: "Mine" })).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringMatching(/built-in song/) } });
  });

  it("copy it into a song that can be changed, where they used to send the agent to the library", async () => {
    storageRef.current = createStorageDouble([toStored(duet({ isBuiltIn: true }))]);
    navigation.searchParams = new URLSearchParams("id=duet");
    const { ctx } = await mountAgentSurface(<Page />, { surface: "/tools/chiptune-studio/edit" });

    const refused = await ctx.call("chiptune_set_song", { bpm: 150 });
    // The refusal names the tool that is on this page.
    expect(refused).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringMatching(/chiptune_duplicate_song/) } });
    expect(JSON.stringify(refused)).not.toMatch(/in the library/);

    expect(await ctx.call("chiptune_duplicate_song", { id: "duet", open: false })).toEqual({ ok: true, result: { id: "duet-copy" } });
    expect(stored().get("duet-copy")?.metadata).toMatchObject({ name: "Duet (Copy)", isBuiltIn: false });
  });

  it("refuse every change, as its disabled controls do", async () => {
    storageRef.current = createStorageDouble([toStored(duet({ isBuiltIn: true }))]);
    navigation.searchParams = new URLSearchParams("id=duet");
    const { ctx } = await mountAgentSurface(<Page />, { surface: "/tools/chiptune-studio/edit" });

    const result = await ctx.call("chiptune_write_notes", { patternId: "p1", voices: [{ text: "C-4" }] });

    expect(result).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringMatching(/built-in song/) } });
    expect(stored().get("duet")?.patterns.p1.notes).toHaveLength(2);
  });
});
