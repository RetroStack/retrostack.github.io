import { render, screen, fireEvent } from "@testing-library/react";
import { KeyboardShortcutsHelp } from "../KeyboardShortcutsHelp";
import type { KeyboardShortcut } from "@/tools/binary-editor/hooks/useKeyboardShortcuts";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

const SHORTCUTS: KeyboardShortcut[] = [
  { id: "save", label: "Save", key: "KeyS", ctrl: true, category: "file", description: "Save document" },
  { id: "undo", label: "Undo", key: "KeyZ", ctrl: true, category: "edit", description: "Undo last action" },
];

function formatShortcut(shortcut: KeyboardShortcut): string {
  return `${shortcut.ctrl ? "Ctrl+" : ""}${shortcut.key.replace("Key", "")}`;
}

describe("KeyboardShortcutsHelp", () => {
  it("renders the passed shortcuts grouped under their category labels", () => {
    render(<KeyboardShortcutsHelp isOpen onClose={jest.fn()} shortcuts={SHORTCUTS} formatShortcut={formatShortcut} />);

    expect(screen.getByText("File")).toBeInTheDocument();
    expect(screen.getByText("Edit")).toBeInTheDocument();
    expect(screen.getByText("Save document")).toBeInTheDocument();
    expect(screen.getByText("Ctrl+S")).toBeInTheDocument();
    expect(screen.getByText("Undo last action")).toBeInTheDocument();
    expect(screen.getByText("Ctrl+Z")).toBeInTheDocument();
  });

  it("shows only what it is given - the caller's binding gate is the source of truth", () => {
    render(
      <KeyboardShortcutsHelp isOpen onClose={jest.fn()} shortcuts={[SHORTCUTS[0]]} formatShortcut={formatShortcut} />,
    );

    expect(screen.getByText("Save document")).toBeInTheDocument();
    expect(screen.queryByText("Undo last action")).not.toBeInTheDocument();
    expect(screen.queryByText("Edit")).not.toBeInTheDocument();
  });

  it("closes from the footer button and renders nothing when closed", () => {
    const onClose = jest.fn();
    const { rerender } = render(
      <KeyboardShortcutsHelp isOpen onClose={onClose} shortcuts={SHORTCUTS} formatShortcut={formatShortcut} />,
    );

    const footerButton = screen.getAllByRole("button", { name: "Close" }).at(-1)!;
    fireEvent.click(footerButton);
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <KeyboardShortcutsHelp isOpen={false} onClose={onClose} shortcuts={SHORTCUTS} formatShortcut={formatShortcut} />,
    );
    expect(screen.queryByText("Save document")).not.toBeInTheDocument();
  });
});
