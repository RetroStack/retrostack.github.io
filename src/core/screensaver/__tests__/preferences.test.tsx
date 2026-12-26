/**
 * Mute and the automatic start, from the window's buttons to the next idle
 * spell.
 *
 * The drive's noise could not be turned off: the engine took a mute, and the
 * overlay gave it a literal `false`. And nothing a visitor could reach stopped
 * the screensaver coming back; the settings had a writer that nothing called.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import { Screensaver } from "../Screensaver";
import { resetSettingsSnapshotsForTests } from "../lib/settings";
import { getScreensaverSnapshot, resetScreensaverStoreForTests, startScreensaver, stopScreensaver } from "../lib/store";

jest.mock("@/core/hooks/useMediaQuery", () => ({
  usePrefersReducedMotion: () => false,
  useMediaQuery: () => false,
}));

// The engine owns the canvas and the synth, neither of which jsdom provides. What it is told is what is tested.
const engine = jest.fn<{ percent: number; phase: string }, [{ muted: boolean }]>(() => ({ percent: 0, phase: "scanning" }));
jest.mock("@/core/screensaver/hooks/useDefragEngine", () => ({
  useDefragEngine: (options: { muted: boolean }) => engine(options),
}));

jest.mock("@/core/screensaver/lib/audioUnlock", () => ({
  installAudioUnlock: jest.fn(),
  suspendUnlockedContext: jest.fn(),
}));

/** Long enough for the idle poll to have come round with the two seconds stored below long gone. */
const A_LONG_IDLE_MS = 60_000;

const stored = () => JSON.parse(localStorage.getItem(CORE_STORAGE_KEY_SCREENSAVER) ?? "null");
const store = (settings: object) => localStorage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify(settings));
const idle = () => act(() => void jest.advanceTimersByTime(A_LONG_IDLE_MS));

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  resetSettingsSnapshotsForTests();
  resetScreensaverStoreForTests();
  engine.mockClear();
});

afterEach(() => {
  act(() => stopScreensaver());
  jest.useRealTimers();
});

describe("Mute", () => {
  it("silences the drive, and the next run starts silent, and the next visit too", async () => {
    const first = render(<Screensaver />);
    act(() => startScreensaver("manual"));
    fireEvent.click(await screen.findByRole("button", { name: "Mute" }));

    expect(engine).toHaveBeenLastCalledWith(expect.objectContaining({ muted: true }));
    expect(screen.getByRole("button", { name: "Unmute" })).toBeInTheDocument();
    expect(stored()).toEqual({ muted: true });

    act(() => stopScreensaver());
    engine.mockClear();
    act(() => startScreensaver("manual"));
    await screen.findByRole("button", { name: "Unmute" });
    expect(engine.mock.calls.every(([options]) => options.muted)).toBe(true);

    // A page loaded later reads what was stored.
    act(() => stopScreensaver());
    first.unmount();
    resetSettingsSnapshotsForTests();
    engine.mockClear();
    render(<Screensaver />);
    act(() => startScreensaver("manual"));
    await screen.findByRole("button", { name: "Unmute" });
    expect(engine.mock.calls.every(([options]) => options.muted)).toBe(true);
  });

  it("gives the noise back", async () => {
    store({ muted: true });
    render(<Screensaver />);
    act(() => startScreensaver("manual"));

    fireEvent.click(await screen.findByRole("button", { name: "Unmute" }));

    expect(engine).toHaveBeenLastCalledWith(expect.objectContaining({ muted: false }));
    expect(stored()).toEqual({ muted: false });
  });
});

describe("the automatic start", () => {
  it("starts on an idle page, and does not once it was turned off", () => {
    store({ timeoutMs: 2000 });
    const on = render(<Screensaver />);
    idle();
    expect(getScreensaverSnapshot()).toMatchObject({ status: "running", source: "auto" });
    act(() => stopScreensaver());
    on.unmount();

    store({ timeoutMs: 2000, enabled: false });
    resetSettingsSnapshotsForTests();
    render(<Screensaver />);
    idle();
    expect(getScreensaverSnapshot().status).toBe("idle");
  });

  it("is turned off from the window, for the idle spells after the run it was clicked in", async () => {
    store({ timeoutMs: 2000 });
    render(<Screensaver />);
    idle();

    fireEvent.click(await screen.findByRole("button", { name: "Do Not Start Automatically" }));

    expect(screen.getByRole("button", { name: "Start Automatically" })).toBeInTheDocument();
    expect(stored()).toEqual({ timeoutMs: 2000, enabled: false });
    // Turning it off does not end the run that is on screen.
    expect(getScreensaverSnapshot().status).toBe("running");

    act(() => stopScreensaver());
    idle();
    expect(getScreensaverSnapshot().status).toBe("idle");
  });

  it("is turned on again from the window while it is still open", async () => {
    store({ timeoutMs: 2000 });
    render(<Screensaver />);
    idle();
    fireEvent.click(await screen.findByRole("button", { name: "Do Not Start Automatically" }));

    fireEvent.click(screen.getByRole("button", { name: "Start Automatically" }));

    expect(stored()).toEqual({ timeoutMs: 2000, enabled: true });
    act(() => stopScreensaver());
    idle();
    expect(getScreensaverSnapshot().status).toBe("running");
  });
});
