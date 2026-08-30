import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefragWindow } from "../DefragWindow";
import type { DefragPhase } from "../../lib/types";

function renderWindow(overrides: Partial<Parameters<typeof DefragWindow>[0]> = {}) {
  const props = {
    driveLetter: "C",
    percent: 42,
    phase: "scanning" as DefragPhase,
    paused: false,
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

  it("opens the legend", async () => {
    const props = renderWindow();
    await userEvent.click(screen.getByRole("button", { name: "Legend" }));
    expect(props.onLegend).toHaveBeenCalledTimes(1);
  });

  it("keeps the decorative minimise and maximise buttons out of the tab order", () => {
    // They exist because their absence is the first thing that reads as wrong,
    // but a screensaver has nothing to minimise to.
    renderWindow();
    const reachable = screen.getAllByRole("button");
    expect(reachable.map((b) => b.textContent)).toEqual(["✕", "Stop", "Pause", "Legend"]);
  });
});
