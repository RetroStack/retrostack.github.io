/**
 * The agent tools on Chiptune Studio's pages around the editor, run against
 * the real pages over an in-memory library: what a call returns, what it
 * stored, and what the page shows afterwards.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { triggerDownload } from "@/core/lib/download";
import { EXPORT_SPECS, IMPORT_SPECS, LIBRARY_SPECS, NEW_SONG_SPECS, SHARED_SPECS } from "@/tools/chiptune/lib/agent/library/specs";
import { SONG_TEMPLATES } from "@/tools/chiptune/lib/content/templates";
import { encodeShareUrl, encodeSongFile } from "@/tools/chiptune/lib/export/songFile";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { audibleSong, ayTrack, sidTrack, twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import type { SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import type { EngineWorker } from "@/tools/chiptune/lib/playback/types";
import { FakeAudioContext } from "@/tools/chiptune/lib/playback/__tests__/fakes";
import type { Song } from "@/tools/chiptune/lib/types";
import { Page as LibraryPage } from "@/tools/chiptune/views/Page";
import { Page as ExportPage } from "@/tools/chiptune/views/export/Page";
import { Page as ImportPage } from "@/tools/chiptune/views/import/Page";
import { Page as NewPage } from "@/tools/chiptune/views/new/Page";
import { Page as SharedPage } from "@/tools/chiptune/views/shared/Page";
import { createStorageDouble, toStored } from "./storageDouble";
import { beat, chordOfFour, named, smf, tempo } from "@/tools/chiptune/lib/import/__tests__/smf";
import { bytesToBase64 } from "@/core/lib/encoding/base64";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/chiptune-studio/"));

const storageRef = { current: createStorageDouble() };
jest.mock("@/tools/chiptune/lib/storage/storage", () => ({
  __esModule: true,
  get chiptuneStorage() {
    return storageRef.current;
  },
}));

jest.mock("@/core/lib/download", () => ({ triggerDownload: jest.fn() }));

// No seeding, so the songs each test stores are the whole library. A real
// library always holds the built-ins; the seeding rules have their own suite.
jest.mock("@/tools/chiptune/lib/content/seed", () => ({
  seedBuiltinSongs: async () => ({ written: 0, skipped: true }),
}));

/**
 * A render worker that answers at once with a tenth of a second of silence.
 *
 * The renderer's own suites prove the audio; these tests are about the
 * export's path through the page, which a real render would only slow down.
 */
const worker = { fails: false };
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => ({
  createRenderWorker: (): EngineWorker => {
    const instance: EngineWorker = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      terminate: () => {},
      postMessage: (message: unknown) => {
        const { type, generation, chunkId, frames } = message as { type: string; generation: number; chunkId: number; frames: number };
        const reply = (data: unknown) => queueMicrotask(() => instance.onmessage?.({ data } as MessageEvent));
        if (worker.fails) reply({ type: "error", generation, message: "The render worker ran out of memory" });
        else if (type === "load") reply({ type: "loaded", generation, totalFrames: 4410, songEndFrame: 4410, sampleRate: 44100, frameRate: 50, ticksPerRow: 6, swing: 0, trackIds: [] });
        else if (type === "render") {
          const silence = () => new Float32Array(frames);
          reply({ type: "chunk", generation, chunkId, startFrame: 0, left: silence(), right: silence(), trackPeaks: [], finished: true, renderMs: 0 });
        }
      },
    };
    return instance;
  },
}));

const stored = (id: string, name: string, overrides: Partial<Song> = {}, metadata: Partial<Song["metadata"]> = {}): SerializedSong =>
  toStored(makeSong({ metadata: { id, name, createdAt: 1, updatedAt: 1, ...metadata }, tracks: [ayTrack()], ...overrides }));

/**
 * Three songs to act on, newest first, and 22 older ones to fill a second
 * page: the page size starts at 20.
 */
function library(): SerializedSong[] {
  const fillers = Array.from({ length: 22 }, (_, index) => stored(`filler-${index}`, `Filler ${index}`, {}, { updatedAt: 100 - index }));
  return [
    stored("neon-drive", "Neon Drive", {}, { updatedAt: 1000 }),
    stored("slow-lullaby", "Slow Lullaby", { tracks: [sidTrack()] }, { updatedAt: 900 }),
    stored("factory-tune", "Factory Tune", {}, { updatedAt: 800, isBuiltIn: true }),
    ...fillers,
  ];
}

const songs = () => storageRef.current.songs;
let libraryReads: jest.SpyInstance;
const navigatedTo = async (href: string) => waitFor(() => expect(push).toHaveBeenCalledWith(href));

beforeEach(() => {
  push.mockClear();
  jest.mocked(triggerDownload).mockClear();
  worker.fails = false;
  // An audio context whose clock only moves when told to, for the one page that plays.
  (globalThis as { AudioContext?: unknown }).AudioContext = FakeAudioContext;
  Reflect.deleteProperty(navigator, "userActivation");
  navigation.searchParams = new URLSearchParams();
  storageRef.current = createStorageDouble(library());
  window.localStorage.clear();
});

type Listed = { id: string; name: string; builtIn: boolean; pinned: boolean }[];

runAgentContracts({
  surface: "/tools/chiptune-studio",
  specs: LIBRARY_SPECS,
  render: () => <LibraryPage />,
  snapshot: () => [...songs().values()].map((song) => song.metadata.name).sort(),
  cases: {
    chiptune_list_songs: [
      {
        name: "lists every song with its id, ordered as the page orders them",
        input: { limit: 3 },
        assert: (result) => {
          const listed = resultOf<{ total: number; matched: number; storage: string; songs: Listed }>(result);
          expect(listed).toMatchObject({ total: 25, matched: 25, storage: "indexeddb" });
          expect(listed.songs.map((song) => song.id)).toEqual(["neon-drive", "slow-lullaby", "factory-tune"]);
          expect(listed.songs[2]).toMatchObject({ builtIn: true, chips: "AY", tracks: 1 });
        },
      },
      {
        name: "filters without changing what the page shows",
        input: { chips: ["sid"] },
        assert: (result) => {
          expect(resultOf<{ songs: Listed }>(result).songs.map((song) => song.name)).toEqual(["Slow Lullaby"]);
          expect(screen.getByText("Neon Drive")).toBeInTheDocument();
        },
      },
      {
        // The binding read clearFilters and the schema refused it: an agent could not list past the page's filters.
        name: "lists past the filters the page has set, and leaves them set",
        input: { clearFilters: true, limit: 100 },
        arrange: async ({ call }) => {
          await call("chiptune_set_library_view", { chips: ["sid"] });
          expect(screen.queryByText("Neon Drive")).toBeNull();
        },
        assert: async (result, { call }) => {
          expect(resultOf<{ matched: number; songs: Listed }>(result)).toMatchObject({ matched: 25 });
          expect(resultOf<{ songs: Listed }>(result).songs.map((song) => song.name)).toContain("Neon Drive");
          // The page is as the user left it, and a list without the flag still reads through its filters.
          expect(screen.queryByText("Neon Drive")).toBeNull();
          expect(resultOf<{ matched: number }>(await call("chiptune_list_songs"))).toMatchObject({ matched: 1 });
        },
      },
      {
        name: "applies the filters given with clearFilters over none",
        input: { clearFilters: true, chips: ["ay"], limit: 100 },
        arrange: async ({ call }) => {
          await call("chiptune_set_library_view", { chips: ["sid"] });
        },
        assert: (result) => {
          const names = resultOf<{ songs: Listed }>(result).songs.map((song) => song.name);
          expect(names).toContain("Factory Tune");
          expect(names).not.toContain("Slow Lullaby");
        },
      },
      {
        name: "pages through the library by nextOffset, to the end",
        input: { limit: 10 },
        assert: async (result, { call }) => {
          type Page = { matched: number; offset: number; nextOffset: number | null; songs: Listed };
          const first = resultOf<Page>(result);
          expect(first).toMatchObject({ matched: 25, offset: 0, nextOffset: 10 });
          const second = resultOf<Page>(await call("chiptune_list_songs", { limit: 10, offset: first.nextOffset }));
          expect(second).toMatchObject({ offset: 10, nextOffset: 20 });
          const last = resultOf<Page>(await call("chiptune_list_songs", { limit: 10, offset: second.nextOffset }));
          expect(last).toMatchObject({ offset: 20, nextOffset: null });
          // Twenty-five songs, each once.
          expect(new Set([...first.songs, ...second.songs, ...last.songs].map((song) => song.id)).size).toBe(25);
        },
      },
      {
        name: "says what each filter can be set to, when asked",
        input: { filterValues: true, limit: 1 },
        arrange: async ({ call }) => {
          await call("chiptune_update_song", { id: "neon-drive", author: "Ada", tags: ["night", "synthwave"] });
        },
        assert: async (result, { call }) => {
          const { filterValues } = resultOf<{ filterValues: { chips: string[]; tags: string[]; authors: string[] } }>(result);
          expect(filterValues.tags).toEqual(["night", "synthwave"]);
          expect(filterValues.authors).toEqual(["Ada"]);
          // The chip combinations the library holds, as the chips filter takes them.
          expect(filterValues.chips).toEqual(expect.arrayContaining(["ay", "sid"]));
          // Not unless asked: the list stays short.
          expect(resultOf<object>(await call("chiptune_list_songs", { limit: 1 }))).not.toHaveProperty("filterValues");
        },
      },
      {
        name: "reads the library again after it failed, as Retry does",
        input: {},
        arrange: async ({ call }) => {
          // The library hook logs the read that fails here.
          quiet = jest.spyOn(console, "error").mockImplementation(() => {});
          const read = storageRef.current.getAll;
          storageRef.current.getAll = async () => {
            storageRef.current.getAll = read;
            throw new Error("The database is closed");
          };
          // Pinning re-reads the library, and this read fails.
          await call("chiptune_pin_song", { id: "neon-drive", pinned: true });
          await screen.findByText("The database is closed");
        },
        assert: (result) => {
          expect(resultOf<{ total: number }>(result).total).toBe(25);
          expect(screen.queryByText("The database is closed")).toBeNull();
        },
      },
    ],
    chiptune_set_library_view: [
      {
        name: "filters the page and returns the songs now on screen",
        input: { chips: ["ay"], search: "o" },
        assert: (result) => {
          const view = resultOf<{ matched: number; onScreen: Listed }>(result);
          expect(view.onScreen.map((song) => song.name)).toEqual(["Neon Drive", "Factory Tune"]);
          expect(screen.getByText("Factory Tune")).toBeInTheDocument();
          expect(screen.queryByText("Slow Lullaby")).toBeNull();
        },
      },
      {
        name: "applies a page after the filters that send the page back to the first",
        input: { chips: ["ay"], page: 2 },
        assert: (result) => {
          // 24 AY songs: 20 on the first page, 4 on the second.
          const view = resultOf<{ matched: number; onScreen: Listed }>(result);
          expect(view.matched).toBe(24);
          expect(view.onScreen.map((song) => song.name)).toEqual(["Filler 18", "Filler 19", "Filler 20", "Filler 21"]);
          expect(screen.getByText("Filler 21")).toBeInTheDocument();
        },
      },
      {
        name: "keeps the page when only the view changes",
        input: { view: "list" },
        arrange: async ({ call }) => {
          await call("chiptune_set_library_view", { page: 2 });
        },
        assert: (result) => {
          expect(resultOf<{ onScreen: Listed }>(result).onScreen).toHaveLength(5);
          expect(screen.getByText("Filler 21")).toBeInTheDocument();
        },
      },
      {
        name: "clears the filters, as Clear does",
        input: { clearFilters: true },
        arrange: async ({ call }) => {
          await call("chiptune_set_library_view", { chips: ["sid"] });
        },
        assert: (result) => expect(resultOf<{ matched: number }>(result).matched).toBe(25),
      },
    ],
    chiptune_duplicate_song: [
      {
        name: "copies a built-in song into one of the user's own and opens it",
        input: { id: "factory-tune" },
        assert: async (result) => {
          expect(result).toEqual({
            ok: true,
            result: { id: "factory-tune-copy", navigatingTo: "/tools/chiptune-studio/edit/?id=factory-tune-copy" },
          });
          expect(songs().get("factory-tune-copy")?.metadata.name).toBe("Factory Tune (Copy)");
          expect(await screen.findByText('Duplicated "Factory Tune"')).toBeInTheDocument();
          await navigatedTo("/tools/chiptune-studio/edit/?id=factory-tune-copy");
        },
      },
      {
        name: "names the copy and stays on the library when asked",
        input: { id: "neon-drive", name: "Neon Remix", open: false },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { id: "neon-drive-copy" } });
          expect(await screen.findByText("Neon Remix")).toBeInTheDocument();
          expect(push).not.toHaveBeenCalled();
        },
      },
      {
        name: "says so for a song the library does not hold",
        input: { id: "missing" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    chiptune_rename_song: [
      {
        name: "renames the song in storage and on its card",
        input: { id: "neon-drive", name: "Neon Night" },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { id: "neon-drive", name: "Neon Night" } });
          expect(songs().get("neon-drive")?.metadata.name).toBe("Neon Night");
          expect(await screen.findByText("Neon Night")).toBeInTheDocument();
          expect(await screen.findByText('Renamed to "Neon Night"')).toBeInTheDocument();
        },
      },
      {
        name: "refuses a built-in song, whose card offers no Rename",
        input: { id: "factory-tune", name: "Mine Now" },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(songs().get("factory-tune")?.metadata.name).toBe("Factory Tune");
        },
      },
    ],
    chiptune_update_song: [
      {
        // The library searches and filters by these, and nothing could set them.
        name: "gives a song a description, an author and tags, as Edit Metadata does, and a search finds it by them",
        input: { id: "neon-drive", description: " A fast one. ", author: "Ada", tags: ["synthwave", "Synthwave", "night"] },
        assert: async (result, { call }) => {
          const details = { name: "Neon Drive", description: "A fast one.", author: "Ada", tags: ["synthwave", "night"] };
          expect(result).toMatchObject({ ok: true, result: { id: "neon-drive", ...details } });
          expect(songs().get("neon-drive")?.metadata).toMatchObject(details);
          expect(await screen.findByText("Song updated")).toBeInTheDocument();
          const found = resultOf<{ songs: Listed }>(await call("chiptune_list_songs", { search: "synthwave" }));
          expect(found.songs.map((song) => song.id)).toEqual(["neon-drive"]);
        },
      },
      {
        name: "takes a description away with an empty one, and leaves the rest",
        input: { id: "neon-drive", description: "" },
        arrange: async ({ call }) => {
          await call("chiptune_update_song", { id: "neon-drive", description: "A fast one.", author: "Ada" });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { description: null, author: "Ada" } });
          expect(songs().get("neon-drive")?.metadata.description).toBeUndefined();
          expect(songs().get("neon-drive")?.metadata.author).toBe("Ada");
        },
      },
      {
        name: "renames with the rest, the song found by its name",
        input: { id: "Neon Drive", name: "  Neon Night ", tags: ["night"] },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: true, result: { id: "neon-drive", name: "Neon Night", tags: ["night"] } });
          expect(songs().get("neon-drive")?.metadata.name).toBe("Neon Night");
          expect(await screen.findByText("Neon Night")).toBeInTheDocument();
        },
      },
      {
        name: "refuses a built-in song, whose card offers no Edit Metadata",
        input: { id: "factory-tune", tags: ["mine"] },
        assert: (result) => {
          expect(result).toEqual({ ok: false, error: { code: "conflict", message: '"Factory Tune" is a built-in song; duplicate it to change the copy.' } });
          expect(songs().get("factory-tune")?.metadata.tags).toBeUndefined();
        },
      },
      {
        name: "refuses a name with nothing in it, and changes nothing of the call",
        input: { id: "neon-drive", name: "   ", author: "Ada" },
        assert: (result) => {
          expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "A song needs a name." } });
          expect(songs().get("neon-drive")?.metadata.author).toBeUndefined();
        },
      },
      {
        name: "wants something to change",
        input: { id: "neon-drive" },
        assert: (result) =>
          expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "Nothing to change: give a name, description, author or tags." } }),
      },
    ],
    chiptune_pin_song: [
      {
        name: "pins a song, and pinning it again leaves it pinned",
        input: { id: "slow-lullaby", pinned: true },
        arrange: async ({ call }) => {
          await call("chiptune_pin_song", { id: "slow-lullaby", pinned: true });
        },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { id: "slow-lullaby", pinned: true } });
          expect(songs().get("slow-lullaby")?.metadata.isPinned).toBe(true);
        },
      },
      {
        name: "takes a song's exact name for its id, as a reader would name it",
        input: { id: "slow lullaby", pinned: true },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { id: "slow-lullaby", pinned: true } });
          expect(songs().get("slow-lullaby")?.metadata.isPinned).toBe(true);
        },
      },
      {
        name: "says so for a song nobody has called that",
        input: { id: "Slow Lullabies", pinned: true },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found", message: expect.stringContaining("id or name") } }),
      },
    ],
    chiptune_delete_songs: [
      {
        name: "deletes the songs once the user confirms",
        input: { ids: ["neon-drive", "slow-lullaby"] },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { deleted: ["neon-drive", "slow-lullaby"] } });
          expect(songs().has("neon-drive") || songs().has("slow-lullaby")).toBe(false);
          expect(await screen.findByText("Deleted 2 songs")).toBeInTheDocument();
          await waitFor(() => expect(screen.queryByText("Neon Drive")).toBeNull());
        },
      },
      {
        // Each song was deleted by itself, and the whole library read again after each one.
        name: "reads the library once after deleting several, not once for each",
        arrange: () => {
          libraryReads = jest.spyOn(storageRef.current, "getAll");
        },
        input: { ids: ["neon-drive", "slow-lullaby", "filler-0"] },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { deleted: ["neon-drive", "slow-lullaby", "filler-0"] } });
          expect(libraryReads).toHaveBeenCalledTimes(1);
        },
      },
      {
        name: "refuses a built-in song and deletes nothing",
        input: { ids: ["neon-drive", "factory-tune"] },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(songs().size).toBe(25);
        },
      },
      {
        name: "refuses an id the library does not hold",
        input: { ids: ["missing"] },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    chiptune_go_to: [
      {
        name: "opens the export page for several songs at once, as Export does for a selection",
        input: { page: "export", ids: ["neon-drive", "Slow Lullaby"] },
        assert: async () => navigatedTo("/tools/chiptune-studio/export/?id=neon-drive,slow-lullaby"),
      },
      {
        name: "opens the New Song page after returning",
        input: { page: "new" },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { navigatingTo: "/tools/chiptune-studio/new/" } });
          await navigatedTo("/tools/chiptune-studio/new/");
        },
      },
      {
        name: "opens a song's editor by the song's name",
        input: { page: "edit", id: "Neon Drive" },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { navigatingTo: "/tools/chiptune-studio/edit/?id=neon-drive" } });
          await navigatedTo("/tools/chiptune-studio/edit/?id=neon-drive");
        },
      },
      {
        name: "needs a song to open the editor",
        input: { page: "edit" },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(push).not.toHaveBeenCalled();
        },
      },
    ],
  },
});

runAgentContracts({
  surface: "/tools/chiptune-studio/new",
  specs: NEW_SONG_SPECS,
  render: () => <NewPage />,
  snapshot: () => songs().size,
  cases: {
    chiptune_list_templates: [
      {
        name: "lists every template the page offers",
        input: {},
        assert: (result) =>
          expect(resultOf<{ id: string }[]>(result).map((template) => template.id)).toEqual(SONG_TEMPLATES.map((template) => template.id)),
      },
    ],
    chiptune_create_song: [
      {
        name: "creates a named song at the tempo asked for, and opens it",
        input: { template: SONG_TEMPLATES[1].id, name: "Harbour Lights", bpm: 150 },
        assert: async (result) => {
          const created = [...songs().values()].find((song) => song.metadata.name === "Harbour Lights");
          expect(created?.tempo.bpm).toBe(150);
          expect(result).toEqual({
            ok: true,
            result: { id: created?.metadata.id, navigatingTo: `/tools/chiptune-studio/edit/?id=${created?.metadata.id}` },
          });
          await navigatedTo(`/tools/chiptune-studio/edit/?id=${created?.metadata.id}`);
        },
      },
    ],
    chiptune_go_to: [
      {
        name: "goes back to the library",
        input: { page: "library" },
        assert: async () => navigatedTo("/tools/chiptune-studio/"),
      },
    ],
  },
});

const fileOf = (song: Song) => ({ name: "song.rsong.json", text: encodeSongFile(song) });
/** A song file without a tempo, which the validator repairs with the default one. */
const needsRepair = () => {
  const file = JSON.parse(encodeSongFile(audibleSong())) as { song: Partial<Song> };
  delete file.song.tempo;
  return { name: "old.rsong.json", text: JSON.stringify(file) };
};

runAgentContracts({
  surface: "/tools/chiptune-studio/import",
  specs: IMPORT_SPECS,
  render: () => <ImportPage />,
  snapshot: () => songs().size,
  cases: {
    chiptune_import_song: [
      {
        name: "saves a song file as a new song and opens it",
        input: { file: fileOf(audibleSong()) },
        assert: async (result) => {
          const { id } = resultOf<{ id: string }>(result);
          expect(result).toMatchObject({ ok: true, result: { imported: true, navigatingTo: `/tools/chiptune-studio/edit/?id=${id}` } });
          expect(songs().has(id)).toBe(true);
          expect(await screen.findByText("Song imported")).toBeInTheDocument();
          await navigatedTo(`/tools/chiptune-studio/edit/?id=${id}`);
        },
      },
      {
        name: "takes a share link",
        input: { link: encodeShareUrl(twoChipSong(), "https://example.test", "/tools/chiptune-studio/shared/").url },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { imported: true } });
          expect(songs().get(resultOf<{ id: string }>(result).id)?.tracks).toHaveLength(2);
        },
      },
      {
        name: "holds a song that needed repairs, and shows them as the page does",
        input: { file: needsRepair() },
        assert: async (result) => {
          expect(result).toEqual({
            ok: true,
            result: { imported: false, repairs: [{ path: "tempo", message: "Missing tempo; used the default." }] },
          });
          expect(songs().size).toBe(25);
          expect(await screen.findByText(/needed repairing/)).toBeInTheDocument();
          expect(screen.getByRole("button", { name: "Open it anyway" })).toBeInTheDocument();
        },
      },
      {
        name: "imports the repaired song when told to",
        input: { file: needsRepair(), repair: true },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { imported: true } });
          expect(songs().size).toBe(26);
        },
      },
      {
        // The tool decoded every file's bytes as text: a MIDI file was "not valid JSON".
        name: "reads a MIDI file as a new song, named for its file",
        input: { file: { name: "Riff.mid", base64: bytesToBase64(smf([[tempo(0, 90)], [named("Melody"), ...beat(60), ...beat(64)]])) } },
        assert: (result) => {
          const { id } = resultOf<{ id: string }>(result);
          expect(result).toMatchObject({ ok: true, result: { imported: true, navigatingTo: `/tools/chiptune-studio/edit/?id=${id}` } });
          expect(songs().get(id)).toMatchObject({ metadata: { name: "Riff" }, tempo: { bpm: 90 }, tracks: [{ name: "Melody", chip: "ay" }] });
        },
      },
      {
        name: "holds a MIDI file that does not fit as it is, with what was left out, as the page does",
        input: { file: { name: "chords.mid", base64: bytesToBase64(smf([[named("Piano"), ...chordOfFour()]])) } },
        assert: async (result, { call }) => {
          expect(result).toEqual({
            ok: true,
            result: { imported: false, repairs: [{ path: "tracks.0", message: '"Piano": 1 note dropped. A chip plays three notes at once.' }] },
          });
          expect(songs().size).toBe(25);
          expect(await screen.findByText("Not everything in this MIDI file fits a chip song:")).toBeInTheDocument();
          // And takes it when told to.
          expect(await call("chiptune_import_song", { file: { name: "chords.mid", base64: bytesToBase64(smf([[named("Piano"), ...chordOfFour()]])) }, repair: true })).toMatchObject({
            ok: true,
            result: { imported: true },
          });
          expect(songs().size).toBe(26);
        },
      },
      {
        name: "says a file called .mid that is not MIDI is not one",
        input: { file: { name: "tune.mid", text: "{ not json" } },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input", message: "That is not a MIDI file." } });
          expect(await screen.findByRole("alert")).toHaveTextContent("That is not a MIDI file.");
        },
      },
      {
        name: "says what is wrong with a file it cannot read, on the page too",
        input: { file: { name: "broken.json", text: "{ not json" } },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input", message: "That file is not valid JSON." } });
          expect(await screen.findByRole("alert")).toHaveTextContent("That file is not valid JSON.");
        },
      },
      {
        name: "takes a file or a link, not both",
        input: { file: fileOf(audibleSong()), link: "https://example.test/#x" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    chiptune_go_to: [
      {
        name: "goes back to the library",
        input: { page: "library" },
        assert: async () => navigatedTo("/tools/chiptune-studio/"),
      },
    ],
  },
});

const postcard = makeSong({
  metadata: { id: "s1", name: "Postcard", author: "A Friend", createdAt: 0, updatedAt: 0 },
  tracks: [ayTrack()],
});

runAgentContracts({
  surface: "/tools/chiptune-studio/shared",
  specs: SHARED_SPECS,
  render: () => {
    const { payload } = encodeShareUrl(postcard, "https://example.test", "/tools/chiptune-studio/shared/");
    window.history.replaceState(null, "", `/tools/chiptune-studio/shared/#${payload}`);
    return <SharedPage />;
  },
  snapshot: () => songs().size,
  cases: {
    chiptune_get_shared_song: [
      {
        name: "reads the song the link carries",
        input: {},
        assert: (result) =>
          expect(result).toMatchObject({ ok: true, result: { name: "Postcard", author: "A Friend", chips: "AY", tracks: 1, bpm: 120 } }),
      },
    ],
    /*
     * The page says "have a look before you keep it" and showed a picture:
     * the only way to hear a shared song was to save it.
     */
    chiptune_play_shared_song: [
      {
        name: "plays the song the link carries, and stops it, and keeps nothing",
        input: { action: "play" },
        assert: async (result, { call }) => {
          expect(result).toEqual({ ok: true, result: { playing: true } });
          expect(await screen.findByRole("button", { name: "Stop" })).toBeInTheDocument();
          expect(await call("chiptune_play_shared_song", { action: "stop" })).toEqual({ ok: true, result: { playing: false } });
          expect(await screen.findByRole("button", { name: "Play" })).toBeInTheDocument();
          expect(songs().size).toBe(25);
        },
      },
      {
        name: "asks for a click first, as a browser needs one to start audio",
        input: { action: "play" },
        arrange: () => {
          Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false }, configurable: true });
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "needs-user-gesture" } });
          expect(await screen.findByText(/wants to play the song/)).toBeInTheDocument();
          expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
        },
      },
      {
        name: "says so where this browser has no audio to play it with",
        input: { action: "play" },
        arrange: () => {
          delete (globalThis as { AudioContext?: unknown }).AudioContext;
        },
        assert: async (result) => {
          expect(result).toEqual({ ok: false, error: { code: "unavailable", message: "This browser could not start audio." } });
          expect(await screen.findByRole("alert")).toHaveTextContent("This browser could not start audio.");
        },
      },
    ],
    chiptune_save_shared_song: [
      {
        name: "adds the song to the library and opens it",
        input: {},
        assert: async (result) => {
          const { id } = resultOf<{ id: string }>(result);
          expect(songs().get(id)?.metadata.name).toBe("Postcard");
          expect(await screen.findByText("Song added to your library")).toBeInTheDocument();
          await navigatedTo(`/tools/chiptune-studio/edit/?id=${id}`);
        },
      },
    ],
    chiptune_go_to: [
      {
        name: "declines the song by going back to the library",
        input: { page: "library" },
        assert: async () => {
          await navigatedTo("/tools/chiptune-studio/");
          expect(songs().size).toBe(25);
        },
      },
    ],
  },
});

const duet = { ...twoChipSong(), metadata: { id: "duet", name: "Duet", createdAt: 0, updatedAt: 0 } };
/** The duet with its bass's release at the SID's slowest: twenty-four seconds. */
const slowDuet = {
  ...duet,
  instruments: Object.fromEntries(
    Object.entries(duet.instruments).map(([id, instrument]) => [
      id,
      instrument.chip === "sid" ? { ...instrument, adsr: { ...instrument.adsr, release: 15 } } : instrument,
    ]),
  ),
};
/** A second song, of one AY track, for the export page opened for several. */
const solo = makeSong({ metadata: { id: "solo", name: "Solo", createdAt: 0, updatedAt: 0 }, tracks: [ayTrack()] });
const downloads = () => jest.mocked(triggerDownload).mock.calls.map(([, name]) => name);

/** The hooks log a failed render and a failed read; a case that causes one keeps it out of the output. */
let quiet: jest.SpyInstance | undefined;
afterEach(() => {
  quiet?.mockRestore();
  quiet = undefined;
});

runAgentContracts({
  surface: "/tools/chiptune-studio/export",
  specs: EXPORT_SPECS,
  render: () => {
    // The library's Export sends every selected song here; those cases say "several songs".
    const several = expect.getState().currentTestName?.includes("several songs") ?? false;
    const slow = expect.getState().currentTestName?.includes("slow release") ?? false;
    storageRef.current = createStorageDouble(several ? [toStored(duet), toStored(solo)] : [toStored(slow ? slowDuet : duet)]);
    navigation.searchParams = new URLSearchParams(several ? "id=duet,solo" : "id=duet");
    return <ExportPage />;
  },
  snapshot: () => downloads(),
  cases: {
    chiptune_get_export_options: [
      {
        name: "says how long the file runs, how big each WAV is and what a VGM leaves out",
        input: {},
        assert: (result) => {
          const options = resultOf<{
            seconds: number;
            wavBytes: Record<string, number>;
            stemFiles: number;
            vgm: { includedTracks: string[]; excludedTracks: { name: string; reason: string }[] };
          }>(result);
          expect(options.seconds).toBeGreaterThan(2.56);
          // The data doubles from 8 to 16 bits; only the 44-byte header does not.
          expect(options.wavBytes[16] - 44).toBe(2 * (options.wavBytes[8] - 44));
          expect(options.stemFiles).toBe(2);
          expect(options.vgm.includedTracks).toEqual([duet.tracks[0].name]);
          expect(options.vgm.excludedTracks).toEqual([{ name: duet.tracks[1].name, reason: expect.stringMatching(/SID/) }]);
        },
      },
      {
        // The file runs until the slowest release in the song is over, and the tool says how long that is.
        name: "counts a slow release in how long the file runs",
        input: {},
        assert: (result) => {
          expect(resultOf<{ seconds: number }>(result).seconds).toBeGreaterThanOrEqual(24);
        },
      },
      {
        name: "describes each of several songs, under its id",
        input: {},
        assert: (result) => {
          const options = resultOf<{ sampleRate: number; songs: { id: string; seconds: number; stemFiles: number; song: { name: string } }[] }>(result);
          expect(options.sampleRate).toBe(44100);
          expect(options.songs.map((entry) => [entry.id, entry.song.name, entry.stemFiles])).toEqual([
            ["duet", "Duet", 2],
            ["solo", "Solo", 1],
          ]);
          expect(screen.getByRole("heading", { name: "2 songs" })).toBeInTheDocument();
        },
      },
    ],
    chiptune_export_song: [
      {
        name: "downloads a MIDI file for each of several songs, as the Export button does",
        input: { format: "midi", download: true },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { format: "midi", downloaded: true, songs: ["Duet", "Solo"] } });
          expect(downloads()).toEqual(["Duet.mid", "Solo.mid"]);

          // The button itself, with the format the call left chosen.
          jest.mocked(triggerDownload).mockClear();
          fireEvent.click(screen.getByRole("button", { name: "Export MIDI" }));
          await waitFor(() => expect(downloads()).toEqual(["Duet.mid", "Solo.mid"]));
        },
      },
      {
        name: "renders a WAV for each of several songs, one after another",
        input: { format: "wav", download: true },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { format: "wav", bitDepth: 16, files: 2, downloaded: true, songs: ["Duet", "Solo"] } });
          expect(downloads()).toEqual(["Duet.wav", "Solo.wav"]);
        },
      },
      {
        name: "exports only the one named, of several songs",
        input: { format: "midi", ids: ["solo"] },
        assert: (result) => {
          const { files } = resultOf<{ files: { name: string }[] }>(result);
          expect(files.map((file) => file.name)).toEqual(["Solo.mid"]);
          expect(downloads()).toEqual([]);
        },
      },
      {
        name: "names each of several songs that could not be exported",
        input: { format: "wav", download: true },
        arrange: () => {
          worker.fails = true;
          quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
        },
        assert: async (result) => {
          expect(result).toMatchObject({
            ok: false,
            error: { code: "failed", message: "Duet: The render worker ran out of memory; Solo: The render worker ran out of memory" },
          });
          const alert = await screen.findByRole("alert");
          expect(alert).toHaveTextContent("2 of the 2 songs could not be exported");
          expect(alert).toHaveTextContent("Duet");
          expect(alert).toHaveTextContent("Solo");
        },
      },
      {
        name: "knows only the page's own songs, of several songs",
        input: { format: "midi", ids: ["neon-drive"] },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
      {
        name: "hands back the MIDI file instead of downloading it, and shows MIDI chosen",
        input: { format: "midi" },
        assert: (result) => {
          const { files } = resultOf<{ files: { name: string; base64: string }[] }>(result);
          expect(files).toEqual([expect.objectContaining({ name: "Duet.mid", downloaded: false })]);
          expect(atob(files[0].base64).slice(0, 4)).toBe("MThd");
          expect(downloads()).toEqual([]);
          expect(screen.getByText(/Notes and timing only/)).toBeInTheDocument();
        },
      },
      {
        name: "downloads the VGM and a register dump per SID track, as the button does",
        input: { format: "vgm", download: true },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { format: "vgm", downloaded: true } });
          expect(downloads()).toEqual(["Duet.vgm", `Duet-${duet.tracks[1].name}-sid.csv`]);
        },
      },
      {
        name: "renders a WAV at the bit depth asked for and downloads it",
        input: { format: "wav", bitDepth: "8", download: true },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { format: "wav", bitDepth: 8, files: 1, downloaded: true } });
          expect(downloads()).toEqual(["Duet.wav"]);
          const [[blob]] = jest.mocked(triggerDownload).mock.calls;
          // 4,410 stereo frames at one byte a sample, after the header.
          expect(blob.size).toBe(44 + 4410 * 2);
        },
      },
      {
        name: "renders one WAV per track for stems",
        input: { format: "stems", download: true },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { files: 2 } });
          // Both of the duet's tracks are called "Track". Each still gets a file of its own:
          // this used to expect one name twice, which is one file saved over the other.
          expect(duet.tracks.map((track) => track.name)).toEqual(["Track", "Track"]);
          expect(downloads()).toEqual(["Duet-Track.wav", "Duet-Track-2.wav"]);
        },
      },
      {
        name: "reports a render that fails, as the page does",
        input: { format: "wav", download: true },
        arrange: () => {
          worker.fails = true;
          quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "failed", message: "The render worker ran out of memory" } });
          expect(await screen.findByRole("alert")).toHaveTextContent("ran out of memory");
        },
      },
      {
        name: "will not return a WAV, which is too big",
        input: { format: "wav" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    chiptune_go_to: [
      {
        name: "goes back to the song's editor",
        input: { page: "edit", id: "duet" },
        assert: async () => navigatedTo("/tools/chiptune-studio/edit/?id=duet"),
      },
    ],
  },
});
