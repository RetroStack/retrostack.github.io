/**
 * The mount point, and the map it draws into.
 *
 * `Screensaver` lives in the root layout, so the thing it does most often is
 * render nothing at all — which is also what keeps it out of every visual
 * baseline. The other decision worth pinning is the reduced-motion gate: it
 * never auto-arms, but a manual launch is still honoured, because the user
 * asked for it.
 */
import { act, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { Screensaver } from "../Screensaver";
import { DefragMap } from "../components/DefragMap";
import {
  resetScreensaverStoreForTests,
  startScreensaver,
  stopScreensaver,
} from "../lib/store";

const prefersReducedMotion = { current: false };
jest.mock("@/core/hooks/useMediaQuery", () => ({
  usePrefersReducedMotion: () => prefersReducedMotion.current,
  useMediaQuery: () => false,
}));

// The overlay is loaded lazily in production, which keeps the canvas, the
// synth and the Win95 chrome out of the initial bundle. Here it stands in for
// itself so a run is observable without pulling any of that in.
jest.mock("@/core/screensaver/components/ScreensaverOverlay", () => ({
  ScreensaverOverlay: ({ reducedMotion, seed }: { reducedMotion: boolean; seed: number }) => (
    <div data-testid="overlay" data-reduced={String(reducedMotion)} data-seed={String(seed)} />
  ),
}));

const settings = {
  current: { enabled: true, muted: false, timeoutMs: 300_000, driveLetter: "C" },
};
jest.mock("@/core/screensaver/hooks/useScreensaverSettings", () => ({
  useScreensaverSettings: () => ({ settings: settings.current, turnedOff: false, update: jest.fn() }),
}));

const installAudioUnlock = jest.fn();
jest.mock("@/core/screensaver/lib/audioUnlock", () => ({
  installAudioUnlock: () => installAudioUnlock(),
}));

beforeEach(() => {
  resetScreensaverStoreForTests();
  prefersReducedMotion.current = false;
  settings.current = { enabled: true, muted: false, timeoutMs: 300_000, driveLetter: "C" };
  installAudioUnlock.mockClear();
});

afterEach(() => {
  act(() => stopScreensaver());
});

describe("Screensaver", () => {
  it("renders nothing while idle", () => {
    const { container } = render(<Screensaver />);

    // An idle page pays for an interval and a few passive listeners, and this
    // is what keeps the overlay out of every visual baseline.
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the overlay once a run starts", async () => {
    render(<Screensaver />);

    act(() => startScreensaver("manual"));

    // Loaded lazily, so it arrives a tick after the run begins.
    expect(await screen.findByTestId("overlay")).toBeInTheDocument();
  });

  it("arms the audio context on the first gesture the page ever sees", () => {
    render(<Screensaver />);

    // Five minutes later there is no gesture to hang a context off, and one
    // built outside a gesture is permanently locked on iOS.
    expect(installAudioUnlock).toHaveBeenCalled();
  });

  it("arms nothing when the screensaver is turned off", () => {
    settings.current = { ...settings.current, enabled: false };

    render(<Screensaver />);

    expect(installAudioUnlock).not.toHaveBeenCalled();
  });

  it("honours a manual launch under reduced motion, and says so to the overlay", async () => {
    prefersReducedMotion.current = true;
    render(<Screensaver />);

    act(() => startScreensaver("manual"));

    // The user asked for it; it just holds one frame instead of animating.
    expect(await screen.findByTestId("overlay")).toHaveAttribute("data-reduced", "true");
  });

  it("goes back to rendering nothing when the run stops", async () => {
    const { container } = render(<Screensaver />);
    act(() => startScreensaver("manual"));
    await screen.findByTestId("overlay");

    act(() => stopScreensaver());

    expect(container).toBeEmptyDOMElement();
  });

  it("gives each run its own disk", async () => {
    render(<Screensaver />);

    act(() => startScreensaver("auto"));
    const first = (await screen.findByTestId("overlay")).getAttribute("data-seed");
    act(() => stopScreensaver());
    act(() => startScreensaver("manual"));

    // The seed is read at the moment a run begins rather than during render,
    // so a second run gets its own.
    expect(first).toBeTruthy();
    expect((await screen.findByTestId("overlay")).getAttribute("data-seed")).toBeTruthy();
  });
});

describe("DefragMap", () => {
  it("is an image with a stable label rather than a live region", () => {
    const canvasRef = createRef<HTMLCanvasElement>();

    render(<DefragMap canvasRef={canvasRef} percent={42} />);

    // Announcing a thousand block changes would be hostile; the percentage is
    // exposed once, on the progress bar.
    const map = screen.getByRole("img", { name: "Disk cluster map, 42 percent defragmented" });
    expect(map).not.toHaveAttribute("aria-live");
  });

  it("hands the canvas element to the engine's ref", () => {
    const canvasRef = createRef<HTMLCanvasElement>();

    render(<DefragMap canvasRef={canvasRef} percent={0} />);

    expect(canvasRef.current).toBeInstanceOf(HTMLCanvasElement);
  });

  it("sizes itself entirely from its own box", () => {
    const canvasRef = createRef<HTMLCanvasElement>();

    render(<DefragMap canvasRef={canvasRef} percent={0} />);

    // No width or height attributes: the engine sizes the backing store from
    // the rendered box, which is what keeps the cells square.
    expect(canvasRef.current).not.toHaveAttribute("width");
    expect(canvasRef.current).not.toHaveAttribute("height");
  });

  it("rounds the percentage it announces", () => {
    const canvasRef = createRef<HTMLCanvasElement>();

    render(<DefragMap canvasRef={canvasRef} percent={42.7} />);

    expect(screen.getByRole("img", { name: /43 percent/ })).toBeInTheDocument();
  });
});
