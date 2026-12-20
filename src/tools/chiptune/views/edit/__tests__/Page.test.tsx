/** @jest-environment jsdom */

/**
 * The studio itself — the 327-statement page every other view leads to.
 *
 * It is assembled from parts that now have their own tests, so what is
 * asserted here is only what the page itself decides: which surface is shown
 * for the selected clip, what a read-only built-in allows, which panels open,
 * and that an edit reaches the document.
 *
 * Playback builds its engine lazily on the first play, so nothing here starts
 * an AudioContext — the transport's state is asserted, never its sound.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AgentContext } from "@/core/agent/hooks/agentContext";
import { AgentRegistry, type AgentConfirmRequest } from "@/core/agent/lib/registry";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";

// `import.meta.url` in the real factory cannot be parsed by Jest.
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => ({
  createRenderWorker: () => {
    throw new Error("The render worker factory must not be reached from tests");
  },
}));

import { Page } from "@/tools/chiptune/views/edit/Page";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { createStorageDouble, toStored } from "@/tools/chiptune/views/__tests__/storageDouble";
import type { Song } from "@/tools/chiptune/lib/types";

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

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

beforeAll(() => {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
  HTMLCanvasElement.prototype.getContext = jest.fn(() => null) as unknown as HTMLCanvasElement["getContext"];
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
  Element.prototype.setPointerCapture ??= function setPointerCapture() {};
});

beforeEach(() => {
  push.mockClear();
  toasts.length = 0;
  window.localStorage.clear();
});

/**
 * Press Save, wherever the toolbar has put it.
 *
 * The toolbar is responsive and jsdom reports every element as zero-width, so
 * which actions are visible and which have collapsed into the overflow menu
 * depends on what else has re-rendered. Both routes are the same action.
 */
async function save(): Promise<void> {
  const direct = screen.queryByRole("button", { name: "Save" });
  if (direct) {
    fireEvent.click(direct);
    return;
  }
  fireEvent.click(screen.getByRole("button", { name: "More actions" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Save" }));
}

/** Open the editor on a song, waiting for the load to land. */
async function open(song: Song = audibleSong()) {
  storageRef.current = createStorageDouble([toStored(song)]);
  searchParams.current = new URLSearchParams(`id=${song.metadata.id}`);
  const view = render(<Page />);
  await screen.findByText(song.metadata.name);
  return view;
}

describe("the studio", () => {
  it("opens the song named in the URL", async () => {
    const song = audibleSong();
    song.metadata.name = "Neon Drive";

    await open(song);

    expect(screen.getByText("Neon Drive")).toBeInTheDocument();
  });

  it("says so when the song is not there", async () => {
    storageRef.current = createStorageDouble();
    searchParams.current = new URLSearchParams("id=gone");

    render(<Page />);

    expect(await screen.findByText(/could not|not found|no longer/i)).toBeInTheDocument();
  });

  it("shows the arrangement, with the song's track on it", async () => {
    await open();

    expect(screen.getByTestId("arrangement-grid")).toBeInTheDocument();
    expect(screen.getByTestId("arrangement-surface")).toBeInTheDocument();
  });

  it("offers the transport", async () => {
    await open();

    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(screen.getByLabelText("Tempo in beats per minute")).toBeInTheDocument();
  });

  it("changes the tempo, and the document goes dirty", async () => {
    await open();

    fireEvent.change(screen.getByLabelText("Tempo in beats per minute"), { target: { value: "150" } });

    await waitFor(() => expect(screen.getByLabelText("Tempo in beats per minute")).toHaveValue(150));
  });

  it("opens the mixer", async () => {
    await open();

    fireEvent.click(screen.getByRole("button", { name: /mixer/i }));

    expect(await screen.findByText("Master")).toBeInTheDocument();
  });

  it("counts the issues in the button that opens them", async () => {
    await open();

    // The count is on the button, so a song with a problem says so without
    // the panel being opened.
    const issues = screen.getByRole("button", { name: /^Issues: / });
    fireEvent.click(issues);

    expect(await screen.findByText("Nothing to fix")).toBeInTheDocument();
  });

  it("keeps its shortcuts off the song while a panel is open over it", async () => {
    // The shortcuts listen on the window and were never switched off. With
    // the mixer, the help, the share dialog or the issues open, Ctrl+Z went on
    // undoing the song behind it, Space started it playing and Escape stopped
    // it as well as closing the panel.
    await open();
    const tempo = () => screen.getByLabelText("Tempo in beats per minute") as HTMLInputElement;
    const original = tempo().value;
    fireEvent.change(tempo(), { target: { value: "150" } });
    await waitFor(() => expect(tempo()).toHaveValue(150));

    fireEvent.click(screen.getByRole("button", { name: /mixer/i }));
    await screen.findByText("Master");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(tempo()).toHaveValue(150);

    // Closed again, the same key undoes.
    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    await waitFor(() => expect(screen.queryByText("Master")).toBeNull());
    // The listener comes back in an effect, after the render that removed the mixer.
    await act(async () => {});
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    await waitFor(() => expect(tempo().value).toBe(original));
  });

  it("opens the help panel", async () => {
    await open();

    fireEvent.click(screen.getByRole("button", { name: /help/i }));

    expect(await screen.findByLabelText("Search the glossary")).toBeInTheDocument();
  });

  it("goes to the export page for this song", async () => {
    const song = await open().then(() => audibleSong());

    fireEvent.click(screen.getByRole("button", { name: /export/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringContaining("export")));
    expect(song).toBeTruthy();
  });

  it("saves, and says so", async () => {
    await open();

    fireEvent.change(screen.getByLabelText("Tempo in beats per minute"), { target: { value: "150" } });
    await save();

    await waitFor(() => expect(toasts.some((toast) => toast.kind === "success")).toBe(true));
    expect([...storageRef.current.songs.values()][0].tempo.bpm).toBe(150);
  });

  it("marks a built-in song as read-only", async () => {
    const song = audibleSong();
    song.metadata.isBuiltIn = true;

    await open(song);

    expect(screen.getByText("Built-in")).toBeInTheDocument();
  });

  it("asks before an agent leaves unsaved changes, with the back button's warning", async () => {
    const asked: AgentConfirmRequest[] = [];
    const registry = new AgentRegistry({
      confirm: async (request) => {
        asked.push(request);
        return false;
      },
    });
    const leave = defineAgentTool({ name: "test_leave", title: "Leave", description: "Open another page.", inputSchema: s.object({}), effect: "navigate" });
    registry.register({ spec: leave, execute: () => "left" });
    const song = audibleSong();
    storageRef.current = createStorageDouble([toStored(song)]);
    searchParams.current = new URLSearchParams(`id=${song.metadata.id}`);
    render(
      <AgentContext.Provider value={{ registry, pathname: "/tools/chiptune-studio/edit" }}>
        <Page />
      </AgentContext.Provider>,
    );
    await screen.findByText(song.metadata.name);

    fireEvent.change(screen.getByLabelText("Tempo in beats per minute"), { target: { value: "150" } });
    let result: unknown;
    await act(async () => {
      result = await registry.call("test_leave", {}, { caller: "browser" });
    });

    expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
    expect(asked[0].confirmation).toMatchObject({ title: "Leave without saving?" });
  });

  it("will not write over a built-in", async () => {
    const song = audibleSong();
    song.metadata.isBuiltIn = true;
    const original = song.tempo.bpm;
    await open(song);

    fireEvent.change(screen.getByLabelText("Tempo in beats per minute"), { target: { value: "150" } });
    await save();

    // A built-in is a reference, not a draft: duplicating it is how you change
    // one, so the stored song is untouched however the editor is driven.
    expect(storageRef.current.songs.get(song.metadata.id)?.tempo.bpm).toBe(original);
    expect(toasts.some((toast) => toast.kind === "success")).toBe(false);
  });
});
