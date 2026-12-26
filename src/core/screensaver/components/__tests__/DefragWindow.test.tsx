import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefragWindow } from "../DefragWindow";
import type { DefragPhase } from "@/core/screensaver/lib/types";

/** The sound and the automatic start as a visitor finds them, for the renders that are about something else. */
const preferences = { muted: false, autoStart: true, onMuteToggle: () => {}, onAutoStartToggle: () => {} };

function renderWindow(overrides: Partial<Parameters<typeof DefragWindow>[0]> = {}) {
  const props = {
    driveLetter: "C",
    percent: 42,
    phase: "scanning" as DefragPhase,
    paused: false,
    muted: false,
    autoStart: true,
    onMuteToggle: jest.fn(),
    onAutoStartToggle: jest.fn(),
    onPauseToggle: jest.fn(),
    onLegend: jest.fn(),
    onClose: jest.fn(),
    children: <div data-testid="map" />,
    ...overrides,
  };
  render(<DefragWindow {...props} />);
  return props;
}

describe("DefragWindow", () => {
  it("names the drive in the title bar", () => {
    renderWindow({ driveLetter: "D" });
    expect(screen.getByText("Defragmenting Drive D")).toBeInTheDocument();
  });

  it("renders the cluster map it is given", () => {
    renderWindow();
    expect(screen.getByTestId("map")).toBeInTheDocument();
  });

  it("reports progress as a progressbar a screen reader can read", () => {
    renderWindow({ percent: 42 });
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "42");
    expect(screen.getByText("42% Complete")).toBeInTheDocument();
  });

  it("clamps a percent outside the valid range", () => {
    renderWindow({ percent: 140 });
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });

  it.each([
    ["scanning" as DefragPhase, "Reading drive C ..."],
    ["writing" as DefragPhase, "Writing drive C ..."],
    ["seeking" as DefragPhase, "Moving data C ..."],
  ])("describes the %s phase in the status line", (phase, expected) => {
    renderWindow({ phase });
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it("announces completion rather than an activity when the pass ends", () => {
    renderWindow({ phase: "done" });
    expect(screen.getByText("Defragmentation of drive C is complete.")).toBeInTheDocument();
  });

  it("closes from the title bar button", async () => {
    const props = renderWindow();
    await userEvent.click(screen.getByRole("button", { name: "Close screensaver" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("closes from Stop", async () => {
    const props = renderWindow();
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("toggles pause and reflects the state in the label", async () => {
    const props = renderWindow({ paused: false });
    await userEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(props.onPauseToggle).toHaveBeenCalledTimes(1);
  });

  it("offers Resume while paused", () => {
    renderWindow({ paused: true });
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pause" })).not.toBeInTheDocument();
  });

  // The drive could not be silenced, and nothing in the window could stop it coming back.
  it("offers to mute the drive, and to unmute it once it is", async () => {
    const { onMuteToggle } = renderWindow();
    await userEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(onMuteToggle).toHaveBeenCalledTimes(1);
  });

  it("offers Unmute while muted", () => {
    renderWindow({ muted: true });
    expect(screen.getByRole("button", { name: "Unmute" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mute" })).toBeNull();
  });

  it("offers to stop starting by itself, and says where it is turned on again", async () => {
    const { onAutoStartToggle } = renderWindow();
    const button = screen.getByRole("button", { name: "Do Not Start Automatically" });
    // Nobody but the owner can start it by hand, so the way back has to be named.
    expect(button).toHaveAttribute("title", "Stops the screensaver starting when the page is idle. The page footer turns it on again.");

    await userEvent.click(button);

    expect(onAutoStartToggle).toHaveBeenCalledTimes(1);
  });

  it("offers to start by itself again once that is off", () => {
    renderWindow({ autoStart: false });
    expect(screen.getByRole("button", { name: "Start Automatically" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Do Not Start Automatically" })).toBeNull();
  });

  it("opens the legend", async () => {
    const props = renderWindow();
    await userEvent.click(screen.getByRole("button", { name: "Legend" }));
    expect(props.onLegend).toHaveBeenCalledTimes(1);
  });

  it("greys out minimise and maximise but leaves close live", () => {
    const { container } = render(
      <DefragWindow
        driveLetter="C"
        percent={0}
        phase="scanning"
        paused={false}
        {...preferences}
        onPauseToggle={jest.fn()}
        onLegend={jest.fn()}
        onClose={jest.fn()}
      >
        <div />
      </DefragWindow>,
    );
    const caption = container.querySelectorAll("button");
    const [minimise, maximise, close] = Array.from(caption).slice(0, 3);

    expect(minimise).toBeDisabled();
    expect(maximise).toBeDisabled();
    expect(close).toBeEnabled();

    // Disabled caption glyphs draw in the shadow grey, not black - otherwise
    // they look live while doing nothing.
    expect(minimise.style.color).toBe("rgb(128, 128, 128)");
    expect(maximise.style.color).toBe("rgb(128, 128, 128)");
    expect(close.style.color).toBe("rgb(0, 0, 0)");
  });

  it("keeps the decorative minimise and maximise buttons out of the tab order", () => {
    // They exist because their absence is the first thing that reads as wrong,
    // but a screensaver has nothing to minimise to. Asserted by accessible
    // name rather than text: the glyphs are SVG, so they carry no text at all.
    renderWindow();
    const reachable = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent);
    expect(reachable).toEqual(["Close screensaver", "Stop", "Pause", "Legend", "Mute", "Do Not Start Automatically"]);
  });
});

describe("DefragProgress segments", () => {
  /** The lit blocks in the trough, identified by their caption-blue fill. */
  function litSegments(container: HTMLElement): number {
    const trough = container.querySelector('[role="progressbar"]');
    return Array.from(trough?.children ?? []).filter((child) => {
      const background = (child as HTMLElement).style.backgroundColor;
      return background !== "" && background !== "transparent";
    }).length;
  }

  it("lights no segments at zero", () => {
    const { container } = render(
      <DefragWindow
        driveLetter="C"
        percent={0}
        phase="scanning"
        paused={false}
        {...preferences}
        onPauseToggle={jest.fn()}
        onLegend={jest.fn()}
        onClose={jest.fn()}
      >
        <div />
      </DefragWindow>,
    );
    expect(litSegments(container)).toBe(0);
  });

  it("lights every segment at one hundred", () => {
    const { container } = render(
      <DefragWindow
        driveLetter="C"
        percent={100}
        phase="done"
        paused={false}
        {...preferences}
        onPauseToggle={jest.fn()}
        onLegend={jest.fn()}
        onClose={jest.fn()}
      >
        <div />
      </DefragWindow>,
    );
    const trough = container.querySelector('[role="progressbar"]');
    expect(litSegments(container)).toBe(trough?.children.length);
  });

  it("lights more segments as progress rises", () => {
    const at = (percent: number) => {
      const { container, unmount } = render(
        <DefragWindow
          driveLetter="C"
          percent={percent}
          phase="scanning"
          paused={false}
          {...preferences}
          onPauseToggle={jest.fn()}
          onLegend={jest.fn()}
          onClose={jest.fn()}
        >
          <div />
        </DefragWindow>,
      );
      const count = litSegments(container);
      unmount();
      return count;
    };
    expect(at(50)).toBeGreaterThan(at(25));
    expect(at(90)).toBeGreaterThan(at(50));
  });
});
