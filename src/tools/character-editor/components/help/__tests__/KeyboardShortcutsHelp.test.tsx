/**
 * The shortcuts sheet and the key it says closes it.
 *
 * Its footer reads "Press Esc or ? to close". The page switches its own
 * shortcuts off while a dialog is open, the "?" that opens the sheet among
 * them, so "?" did nothing once the sheet was up.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { KeyboardShortcutsHelp } from "../KeyboardShortcutsHelp";

const shortcuts = [{ key: "z", ctrl: true, action: jest.fn(), description: "Undo", context: "Editor" }];

describe("the character editor's shortcuts sheet", () => {
  it("says Esc or ? closes it", () => {
    render(<KeyboardShortcutsHelp isOpen onClose={jest.fn()} shortcuts={shortcuts} />);

    expect(screen.getByText(/to close/).textContent).toMatch(/Press Esc or \? to close/);
  });

  it("closes on ?, as it says", () => {
    const onClose = jest.fn();
    render(<KeyboardShortcutsHelp isOpen onClose={onClose} shortcuts={shortcuts} />);

    fireEvent.keyDown(window, { key: "?", shiftKey: true });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("leaves other keys alone", () => {
    const onClose = jest.fn();
    render(<KeyboardShortcutsHelp isOpen onClose={onClose} shortcuts={shortcuts} />);

    fireEvent.keyDown(window, { key: "z" });
    fireEvent.keyDown(window, { key: "/" });

    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not listen while it is closed", () => {
    const onClose = jest.fn();
    render(<KeyboardShortcutsHelp isOpen={false} onClose={onClose} shortcuts={shortcuts} />);

    fireEvent.keyDown(window, { key: "?", shiftKey: true });

    expect(onClose).not.toHaveBeenCalled();
  });
});
