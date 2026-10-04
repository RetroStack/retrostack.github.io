/** @jest-environment jsdom */

/**
 * The agent tools on Chiptune Studio's song library, run against the real
 * page over an in-memory library: what a call returns, what it stored, and
 * what the page shows afterwards.
 */
import { screen, waitFor } from "@testing-library/react";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { LIBRARY_SPECS } from "@/tools/chiptune/lib/agent/library/specs";
import { BUILTIN_SONGS_VERSION } from "@/tools/chiptune/lib/content/builtinSongs";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack, sidTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION } from "@/tools/chiptune/lib/storage/keys";
import type { SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import type { Song } from "@/tools/chiptune/lib/types";
import { Page as LibraryPage } from "@/tools/chiptune/views/Page";
import { createStorageDouble, toStored } from "./storageDouble";

const push = jest.fn();
const searchParams = { current: new URLSearchParams() };
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => searchParams.current,
}));

const storageRef = { current: createStorageDouble() };
jest.mock("@/tools/chiptune/lib/storage/storage", () => ({
  __esModule: true,
  get chiptuneStorage() {
    return storageRef.current;
  },
  StorageInitError: class StorageInitError extends Error {},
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
const navigatedTo = async (href: string) => waitFor(() => expect(push).toHaveBeenCalledWith(href));
const resultOf = <T,>(result: { ok: boolean; result?: unknown }) => (result.ok ? result.result : {}) as T;

beforeEach(() => {
  push.mockClear();
  searchParams.current = new URLSearchParams();
  storageRef.current = createStorageDouble(library());
  // The built-ins count as seeded, so the songs above are the whole library.
  window.localStorage.clear();
  window.localStorage.setItem(CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION, String(BUILTIN_SONGS_VERSION));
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
        name: "reads the library again after it failed, as Retry does",
        input: {},
        arrange: async ({ call }) => {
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
          expect(await screen.findByText("Song duplicated")).toBeInTheDocument();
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
          expect(await screen.findByText("Song renamed")).toBeInTheDocument();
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
    ],
    chiptune_delete_songs: [
      {
        name: "deletes the songs once the user confirms",
        input: { ids: ["neon-drive", "slow-lullaby"] },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { deleted: ["neon-drive", "slow-lullaby"] } });
          expect(songs().has("neon-drive") || songs().has("slow-lullaby")).toBe(false);
          expect(await screen.findByText("2 songs deleted")).toBeInTheDocument();
          await waitFor(() => expect(screen.queryByText("Neon Drive")).toBeNull());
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
        name: "opens the New Song page after returning",
        input: { page: "new" },
        assert: async (result) => {
          expect(result).toEqual({ ok: true, result: { navigatingTo: "/tools/chiptune-studio/new/" } });
          await navigatedTo("/tools/chiptune-studio/new/");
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
