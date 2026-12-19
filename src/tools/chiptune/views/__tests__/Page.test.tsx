/** @jest-environment jsdom */

/**
 * The song library — the tool's landing page.
 *
 * Driven over a storage double rather than a mocked `useChiptuneLibrary`, so
 * the hook, the seeding, the filters, the sorting, the pagination and the cards
 * all run for real. Mocking the hook would assert that the page calls the
 * functions it was handed; this asserts what someone opening the tool sees.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Page } from "../Page";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack, sidTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { BUILTIN_SONGS_VERSION, builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION } from "@/tools/chiptune/lib/storage/keys";
import { createStorageDouble, toStored } from "./storageDouble";
import type { SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";

const toasts: { kind: string; message: string }[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    success: (message: string) => toasts.push({ kind: "success", message }),
    error: (message: string) => toasts.push({ kind: "error", message }),
    warning: (message: string) => toasts.push({ kind: "warning", message }),
    info: (message: string) => toasts.push({ kind: "info", message }),
    showToast: (message: string, kind = "info") => toasts.push({ kind, message }),
  }),
}));

const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// Seeding runs for real only where a test is about it. Everywhere else the
// two fixtures are the whole library, which a real library never is: nothing
// in the tool can delete a built-in, and a missing one is written back.
const mockSeeding = { real: false };
jest.mock("@/tools/chiptune/lib/content/seed", () => {
  const actual = jest.requireActual<typeof import("@/tools/chiptune/lib/content/seed")>(
    "@/tools/chiptune/lib/content/seed",
  );
  return {
    seedBuiltinSongs: (...args: Parameters<typeof actual.seedBuiltinSongs>) =>
      mockSeeding.real ? actual.seedBuiltinSongs(...args) : Promise.resolve({ written: 0, skipped: true }),
  };
});

const storage = createStorageDouble();
jest.mock("@/tools/chiptune/lib/storage/storage", () => ({
  __esModule: true,
  get chiptuneStorage() {
    return storageRef.current;
  },
  StorageInitError: class StorageInitError extends Error {
    constructor(
      message: string,
      readonly reason: string,
    ) {
      super(message);
    }
  },
}));

const storageRef = { current: storage };

function song(name: string, overrides: Partial<Parameters<typeof makeSong>[0]> = {}): SerializedSong {
  return toStored(
    makeSong({
      metadata: {
        id: name.toLowerCase().replace(/\s+/g, "-"),
        name,
        createdAt: 1,
        updatedAt: 1,
      },
      tracks: [ayTrack()],
      ...overrides,
    }),
  );
}

beforeEach(() => {
  push.mockClear();
  toasts.length = 0;
  storageRef.current = createStorageDouble([song("Neon Drive"), song("Slow Lullaby", { tracks: [sidTrack()] })]);
  mockSeeding.real = false;
  window.localStorage.clear();
});

/** Render and wait for the library's first read to land. */
async function open() {
  const view = render(<Page />);
  await waitFor(() => expect(screen.queryByText(/Loading/i)).toBeNull());
  return view;
}

describe("the library", () => {
  it("lists the songs it has", async () => {
    await open();

    expect(await screen.findByText("Neon Drive")).toBeInTheDocument();
    expect(screen.getByText("Slow Lullaby")).toBeInTheDocument();
  });

  it("seeds the built-in songs on a first visit", async () => {
    mockSeeding.real = true;
    storageRef.current = createStorageDouble();

    await open();

    await waitFor(() => expect(storageRef.current.songs.size).toBe(builtinSongs().length));
    expect([...storageRef.current.songs.values()].every((song) => song.metadata.isBuiltIn)).toBe(true);
    expect(window.localStorage.getItem(CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION)).toBe(String(BUILTIN_SONGS_VERSION));
  });

  it("does not write the built-ins again once they are there", async () => {
    mockSeeding.real = true;
    storageRef.current = createStorageDouble();
    await open().then((view) => view.unmount());
    await waitFor(() => expect(storageRef.current.songs.size).toBe(builtinSongs().length));
    const save = jest.spyOn(storageRef.current, "save");

    await open();

    expect(await screen.findByText(builtinSongs()[0].metadata.name)).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it("brings the built-ins back to a library that lost them", async () => {
    // A reset, or a browser that cleared the database and kept localStorage:
    // the marker says the examples are there, and the library is empty.
    mockSeeding.real = true;
    storageRef.current = createStorageDouble();
    window.localStorage.setItem(CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION, String(BUILTIN_SONGS_VERSION));

    await open();

    for (const builtin of builtinSongs()) {
      expect(await screen.findByText(builtin.metadata.name)).toBeInTheDocument();
    }
  });

  it("opens a song for editing from its actions menu", async () => {
    await open();
    await screen.findByText("Neon Drive");

    fireEvent.click(screen.getAllByLabelText("Song actions")[0]);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Open" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringContaining("neon-drive")));
  });

  it("renames a song, and says so", async () => {
    await open();
    await screen.findByText("Neon Drive");

    fireEvent.click(screen.getAllByLabelText("Song actions")[0]);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Rename" }));
    const field = await screen.findByPlaceholderText("Enter new name...");
    fireEvent.change(field, { target: { value: "Neon Drive II" } });
    fireEvent.click(screen.getByRole("button", { name: /^Rename$/ }));

    await waitFor(() => expect(screen.getByText("Neon Drive II")).toBeInTheDocument());
    // A confirmed action reports back; a cancelled one does not.
    expect(toasts.some((toast) => toast.kind === "success")).toBe(true);
  });

  it("deletes a song only after the confirmation", async () => {
    await open();
    await screen.findByText("Neon Drive");

    fireEvent.click(screen.getAllByLabelText("Song actions")[0]);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));

    // Still there until the dialog is confirmed — a library that deletes on
    // one click loses work.
    expect(screen.getByText("Neon Drive")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Delete$/ }));

    await waitFor(() => expect(screen.queryByText("Neon Drive")).toBeNull());
  });

  it("filters by name", async () => {
    await open();
    await screen.findByText("Neon Drive");

    const search = screen.getByLabelText("Search songs...");
    fireEvent.change(search, { target: { value: "lullaby" } });

    await waitFor(() => expect(screen.queryByText("Neon Drive")).toBeNull());
    expect(screen.getByText("Slow Lullaby")).toBeInTheDocument();
  });

  it("says so when a filter matches nothing", async () => {
    await open();
    await screen.findByText("Neon Drive");

    fireEvent.change(screen.getByLabelText("Search songs..."), { target: { value: "zzzz" } });

    expect(await screen.findByText(/No songs match|no results/i)).toBeInTheDocument();
  });

  it("offers each song an actions menu", async () => {
    await open();
    await screen.findByText("Neon Drive");

    // Destructive actions live behind the overflow menu and a confirmation;
    // a library that deletes on one click loses work.
    expect(screen.getAllByLabelText("Song actions")).toHaveLength(2);
  });

  it("counts what it is showing", async () => {
    await open();
    await screen.findByText("Neon Drive");

    expect(document.body.textContent).toMatch(/2\b/);
  });
});
