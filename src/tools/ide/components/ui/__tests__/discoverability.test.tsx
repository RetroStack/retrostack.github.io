/**
 * Three things the IDE did not say.
 *
 * The sheet of keyboard shortcuts opened on "?" and from nowhere else: a key
 * nobody is told of, and one a touch screen does not have. A machine that was
 * switched off read "Ready" in the status bar, over a black screen with
 * nothing to say why it was black or what would light it.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen } from "@testing-library/react";
import EmulatorPanel from "@/tools/ide/components/emulator/EmulatorPanel";
import StatusBar from "@/tools/ide/components/ui/StatusBar";
import ToolbarViewMenu from "@/tools/ide/components/ui/ToolbarViewMenu";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

afterEach(() => {
  useActionsStore.getState().unregister();
  useEmulatorStore.setState({ runState: "stopped" });
});

describe("the View menu", () => {
  it("opens the sheet of keyboard shortcuts, and names the key that also does", () => {
    const onShowShortcuts = jest.fn();
    useActionsStore.getState().register({ onShowShortcuts });
    render(<ToolbarViewMenu />);
    fireEvent.click(screen.getByRole("button", { name: "View" }));

    const entry = screen.getByRole("button", { name: /^Keyboard Shortcuts/ });
    expect(entry).toHaveTextContent("?");
    fireEvent.click(entry);

    expect(onShowShortcuts).toHaveBeenCalledTimes(1);
    // The menu is out of the sheet's way.
    expect(screen.queryByRole("button", { name: /^Keyboard Shortcuts/ })).toBeNull();
  });
});

describe("the status bar", () => {
  const status = (runState: "stopped" | "running" | "paused" | "stepping") => {
    useEmulatorStore.setState({ runState });
    const { container, unmount } = render(<StatusBar machineConfig={null} />);
    const text = container.textContent ?? "";
    unmount();
    return text;
  };

  it("says a machine that is off is stopped, not that it is ready", () => {
    expect(status("stopped")).toContain("Stopped");
    expect(status("stopped")).not.toContain("Ready");
  });

  it("says what the machine is doing in its other states", () => {
    expect(status("running")).toContain("Running");
    expect(status("paused")).toContain("Paused");
    expect(status("stepping")).toContain("Stepping");
  });
});

describe("the emulator's panel", () => {
  const panel = () => render(<EmulatorPanel machineId="trs80-model1" machineConfig={null} charRomOverride={null} lowercaseMod={false} />);

  it("says under a machine that is off that it is off, and what starts it", () => {
    useEmulatorStore.setState({ runState: "stopped" });
    panel();

    const hint = screen.getByText(/The machine is off/);
    expect(hint).toHaveTextContent("Power On");
    expect(hint).toHaveTextContent("Build & Run");
  });

  it("says nothing of the kind once the machine is on", () => {
    useEmulatorStore.setState({ runState: "paused" });
    panel();

    expect(screen.queryByText(/The machine is off/)).toBeNull();
  });
});
