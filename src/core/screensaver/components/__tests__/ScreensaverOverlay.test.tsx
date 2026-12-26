import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScreensaverOverlay } from "../ScreensaverOverlay";

// The engine owns the canvas and the synth, neither of which jsdom provides.
// What this suite is about is the overlay's containment behaviour.
const engine = jest.fn<{ percent: number; phase: string }, [{ muted: boolean }]>(() => ({ percent: 37, phase: "scanning" }));
jest.mock("@/core/screensaver/hooks/useDefragEngine", () => ({
  useDefragEngine: (options: { muted: boolean }) => engine(options),
}));

/** The sound and the automatic start as a visitor finds them, for the renders that are about something else. */
const preferences = { muted: false, autoStart: true, onMuteToggle: () => {}, onAutoStartToggle: () => {} };

function renderOverlay(overrides: Partial<Parameters<typeof ScreensaverOverlay>[0]> = {}) {
  const onClose = jest.fn();
  const onMuteToggle = jest.fn();
  const onAutoStartToggle = jest.fn();
  render(
    <ScreensaverOverlay
      driveLetter="C"
      reducedMotion={false}
      seed={1}
      muted={false}
      autoStart
      onMuteToggle={onMuteToggle}
      onAutoStartToggle={onAutoStartToggle}
      onClose={onClose}
      {...overrides}
    />,
  );
  return { onClose, onMuteToggle, onAutoStartToggle };
}

describe("mounting", () => {
  it("portals to the body so no transformed ancestor can clip it", () => {
    // Tool pages sit inside viewport-locked containers, and Monaco and
    // flexlayout both introduce transformed ancestors - any of which becomes
    // the containing block for `position: fixed`.
    renderOverlay();
    const overlay = screen.getByTestId("screensaver-overlay");
    expect(overlay.parentElement).toBe(document.body);
  });

  it("stacks above everything using the shared token", () => {
    renderOverlay();
    expect(screen.getByTestId("screensaver-overlay")).toHaveStyle({ zIndex: "var(--z-screensaver)" });
  });

  it("is announced as a modal dialog with a name", () => {
    renderOverlay();
    expect(screen.getByRole("dialog", { name: "Screensaver - Disk Defragmenter" })).toBeInTheDocument();
  });

  it("shows the defragmenter for the configured drive", () => {
    renderOverlay({ driveLetter: "D" });
    expect(screen.getByText("Defragmenting Drive D")).toBeInTheDocument();
  });
});

describe("dismissal", () => {
  it("closes on Escape", async () => {
    const { onClose } = renderOverlay();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes from the title-bar button", async () => {
    const { onClose } = renderOverlay();
    await userEvent.click(screen.getByRole("button", { name: "Close screensaver" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes from Stop", async () => {
    const { onClose } = renderOverlay();
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not close on an ordinary keystroke", async () => {
    // Dismissal is explicit only, which is what makes the close button
    // reachable: moving toward it cannot dismiss the thing first.
    const { onClose } = renderOverlay();
    await userEvent.keyboard("a");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not close on a click inside the window", async () => {
    const { onClose } = renderOverlay();
    await userEvent.click(screen.getByRole("button", { name: "Legend" }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not close when the pointer merely moves", async () => {
    const { onClose } = renderOverlay();
    await userEvent.pointer({ target: screen.getByTestId("screensaver-overlay"), coords: { x: 10, y: 10 } });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("input containment", () => {
  it("stops keystrokes reaching the page behind it", () => {
    // Without this the dismissing key lands in a Monaco buffer, or in the
    // IDE's emulated keyboard matrix, which forwards window keydowns straight
    // into the running machine. That is a data-integrity bug, not a nicety.
    const behind = jest.fn();
    window.addEventListener("keydown", behind);
    renderOverlay();

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }));
    expect(behind).not.toHaveBeenCalled();

    window.removeEventListener("keydown", behind);
  });

  it("releases the page once it unmounts", () => {
    const behind = jest.fn();
    const { unmount } = render(
      <ScreensaverOverlay driveLetter="C" reducedMotion={false} seed={1} onClose={jest.fn()} {...preferences} />,
    );
    unmount();

    window.addEventListener("keydown", behind);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(behind).toHaveBeenCalledTimes(1);
    window.removeEventListener("keydown", behind);
  });
});

describe("the app behind the overlay", () => {
  let appRoot: HTMLElement;

  beforeEach(() => {
    appRoot = document.createElement("div");
    appRoot.id = "app-root";
    document.body.appendChild(appRoot);
  });

  afterEach(() => appRoot.remove());

  it("is made inert while the overlay is up", () => {
    const { unmount } = render(
      <ScreensaverOverlay driveLetter="C" reducedMotion={false} seed={1} onClose={jest.fn()} {...preferences} />,
    );
    expect(appRoot.hasAttribute("inert")).toBe(true);

    unmount();
    expect(appRoot.hasAttribute("inert")).toBe(false);
  });

  it("does not lock body scroll", () => {
    // BottomSheet and MobileMenu both reset body.style.overflow
    // unconditionally, and tool pages set position:fixed through a :has()
    // rule, so a third writer would corrupt all of them.
    document.body.style.overflow = "";
    renderOverlay();
    expect(document.body.style.overflow).toBe("");
  });
});

describe("legend", () => {
  it("opens and closes without dismissing the screensaver", async () => {
    const { onClose } = renderOverlay();
    await userEvent.click(screen.getByRole("button", { name: "Legend" }));
    expect(screen.getByRole("dialog", { name: "Legend" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("dialog", { name: "Legend" })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("sound and starting by itself", () => {
  // The engine took a mute it was never given: the overlay passed a literal false.
  it("gives the engine the mute it was given", () => {
    renderOverlay({ muted: true });
    expect(engine).toHaveBeenLastCalledWith(expect.objectContaining({ muted: true }));
    expect(screen.getByRole("button", { name: "Unmute" })).toBeInTheDocument();
  });

  it("passes both buttons on, and neither closes the screensaver", async () => {
    const { onClose, onMuteToggle, onAutoStartToggle } = renderOverlay();

    await userEvent.click(screen.getByRole("button", { name: "Mute" }));
    await userEvent.click(screen.getByRole("button", { name: "Do Not Start Automatically" }));

    expect(onMuteToggle).toHaveBeenCalledTimes(1);
    expect(onAutoStartToggle).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("pause", () => {
  it("toggles between Pause and Resume", async () => {
    renderOverlay();
    await userEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("pauses itself when the tab is hidden", () => {
    // Nothing should whine at a tab nobody is looking at.
    renderOverlay();
    act(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
  });
});
