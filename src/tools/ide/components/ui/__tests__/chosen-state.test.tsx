/**
 * The IDE's toggles and choices: what is on, said as well as shown.
 *
 * The toolbar's panel buttons, the phosphor color, the stack's bytes or
 * words, the instruction that is open, the memory inspector and Track PC all
 * showed their state by a color. The two toolbar menus did not say they were
 * open.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen, within } from "@testing-library/react";
import DebugControlButtons from "@/tools/ide/components/ui/DebugControlButtons";
import InstructionExplorer from "@/tools/ide/components/ui/InstructionExplorer";
import SettingsModal from "@/tools/ide/components/ui/SettingsModal";
import Toolbar from "@/tools/ide/components/ui/Toolbar";
import ToolbarToolsMenu from "@/tools/ide/components/ui/ToolbarToolsMenu";
import ToolbarViewMenu from "@/tools/ide/components/ui/ToolbarViewMenu";
import StackPanel from "@/tools/ide/components/debugger/StackPanel";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

registerAllCpus();

describe.each([
  ["Tools", () => render(<ToolbarToolsMenu />)],
  ["View", () => render(<ToolbarViewMenu />)],
] as const)("the %s menu's button", (name, mount) => {
  it("says whether its menu is open", () => {
    mount();
    const button = screen.getByRole("button", { name });
    expect(button).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

describe("the toolbar's panel buttons", () => {
  it("say which editor is open and which panels are shown, and follow a panel group that is hidden", () => {
    useEditorStore.setState({ editorMode: "assembly" });
    render(<Toolbar />);

    // The layout the IDE starts with shows every group.
    for (const name of ["Assembly", "Emulator", "Debug"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    }

    fireEvent.click(screen.getByRole("button", { name: "Emulator" }));

    expect(screen.getByRole("button", { name: "Emulator" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Debug" })).toHaveAttribute("aria-pressed", "true");

    // And back, as the next test finds it.
    fireEvent.click(screen.getByRole("button", { name: "Emulator" }));
    expect(screen.getByRole("button", { name: "Emulator" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Settings", () => {
  it("says which phosphor color is chosen, in a group named for it", () => {
    useDisplayStore.setState({ phosphorType: "green" });
    render(<SettingsModal onClose={jest.fn()} />);
    const colors = within(screen.getByRole("group", { name: "Phosphor Color" }));
    const chosen = () => colors.getAllByRole("button").filter((color) => color.getAttribute("aria-pressed") === "true").map((color) => color.textContent);

    expect(chosen()).toEqual(["green"]);

    fireEvent.click(colors.getByRole("button", { name: "amber" }));
    expect(chosen()).toEqual(["amber"]);
  });
});

describe("the instruction explorer", () => {
  it("says which instruction is the one open", () => {
    useEditorStore.setState({ cpu: "i8085" as never });
    render(<InstructionExplorer />);
    const instructions = screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed"));
    expect(instructions.length).toBeGreaterThan(20);
    expect(instructions.filter((instruction) => instruction.getAttribute("aria-pressed") === "true").length).toBeLessThanOrEqual(1);

    fireEvent.click(instructions[3]);

    expect(instructions.filter((instruction) => instruction.getAttribute("aria-pressed") === "true")).toEqual([instructions[3]]);
  });
});

describe("the stack", () => {
  it("says whether it is shown as bytes or as words", () => {
    useDebuggerStore.getState().setStackData([
      { address: 0xff00, value: 0x34 },
      { address: 0xff01, value: 0x12 },
    ]);
    render(<StackPanel />);
    const bytes = screen.getByRole("button", { name: "Bytes" });
    const words = screen.getByRole("button", { name: "Words" });
    const before = [bytes.getAttribute("aria-pressed"), words.getAttribute("aria-pressed")];
    expect(before.sort()).toEqual(["false", "true"]);

    fireEvent.click(bytes);
    expect([bytes.getAttribute("aria-pressed"), words.getAttribute("aria-pressed")]).toEqual(["true", "false"]);

    fireEvent.click(words);
    expect([bytes.getAttribute("aria-pressed"), words.getAttribute("aria-pressed")]).toEqual(["false", "true"]);
  });
});

describe("Track PC", () => {
  it("is one button with one name, and says whether it is on", () => {
    useDebuggerStore.setState({ trackPC: false });
    render(<DebugControlButtons />);
    const track = screen.getByRole("button", { name: "Track PC" });
    expect(track).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(track);

    expect(screen.getByRole("button", { name: "Track PC" })).toHaveAttribute("aria-pressed", "true");
  });
});
