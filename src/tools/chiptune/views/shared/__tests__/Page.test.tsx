/**
 * Hearing a shared song before keeping it.
 *
 * The page says "have a look before you keep it" and showed a picture of the
 * song: the only way to hear it was to save it first.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { encodeShareUrl } from "@/tools/chiptune/lib/export/songFile";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { FakeAudioContext } from "@/tools/chiptune/lib/playback/__tests__/fakes";
import type { Song } from "@/tools/chiptune/lib/types";
import { Page } from "@/tools/chiptune/views/shared/Page";
import { toasts } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/chiptune-studio/shared/"));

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
      const post = worker.postMessage.bind(worker);
      worker.postMessage = (message: unknown) => {
        post(message);
        queueMicrotask(() => worker.flush());
      };
      return worker;
    },
  };
});

const audio = globalThis as { AudioContext?: unknown };

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = jest.fn(() => null) as unknown as HTMLCanvasElement["getContext"];
});

beforeEach(() => {
  toasts.length = 0;
  audio.AudioContext = FakeAudioContext;
});

afterEach(() => {
  delete audio.AudioContext;
});

async function open(song: Song = audibleSong()) {
  const { payload } = encodeShareUrl(song, "https://example.test", "/tools/chiptune-studio/shared/");
  window.history.replaceState(null, "", `/tools/chiptune-studio/shared/#${payload}`);
  const view = render(<Page />);
  await screen.findByText(song.metadata.name);
  return view;
}

// The renderer runs for real; on a busy machine a song takes seconds to start.
jest.setTimeout(30_000);

describe("the shared song's Play", () => {
  it("plays the song the link carries, and stops it", async () => {
    await open();

    fireEvent.click(screen.getByRole("button", { name: "Play" }));

    // Playing: the button is now the way to stop it.
    const stop = await screen.findByRole("button", { name: "Stop" }, { timeout: 20_000 });
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();

    fireEvent.click(stop);

    expect(await screen.findByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("is beside Save to Library, which it does not press: nothing is kept by listening", async () => {
    await open();

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    await screen.findByRole("button", { name: "Stop" }, { timeout: 20_000 });

    expect(screen.getByRole("button", { name: "Save to Library" })).toBeEnabled();
    expect(toasts.some((toast) => toast.kind === "success")).toBe(false);
  });

  it("says why when this browser cannot start audio, and offers to try again", async () => {
    delete audio.AudioContext;
    await open();

    fireEvent.click(screen.getByRole("button", { name: "Play" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This browser could not start audio.");
    // Still Play: nothing started.
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
  });

  it("offers nothing to play for a song with no tracks", async () => {
    await open({ ...audibleSong(), tracks: [] });

    expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
  });

  it("has no Play where the link holds no song", async () => {
    window.history.replaceState(null, "", "/tools/chiptune-studio/shared/#not-a-song");
    render(<Page />);

    await waitFor(() => expect(screen.getAllByRole("link", { name: /Back to songs/i }).length).toBeGreaterThan(0));
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  });
});
