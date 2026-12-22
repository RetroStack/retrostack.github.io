/** @jest-environment jsdom */

/**
 * The studio's keys.
 *
 * The toolbar's tooltips come from a catalogue shared by every editor, which
 * names Ctrl+Y for Redo. The studio bound Ctrl+Shift+Z only, so the key its
 * own tooltip named did nothing.
 */
import { renderHook } from "@testing-library/react";
import { useChiptuneShortcuts, type ChiptuneShortcutHandlers } from "../useChiptuneShortcuts";

function handlers(): jest.Mocked<ChiptuneShortcutHandlers> {
  return { playPause: jest.fn(), stop: jest.fn(), save: jest.fn(), undo: jest.fn(), redo: jest.fn(), help: jest.fn(), setTool: jest.fn() };
}

const press = (init: KeyboardEventInit) => document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));

describe("useChiptuneShortcuts", () => {
  it("redoes on Ctrl+Y, the key the toolbar names, and on Ctrl+Shift+Z", () => {
    const keys = handlers();
    renderHook(() => useChiptuneShortcuts({ handlers: keys }));

    press({ key: "y", ctrlKey: true });
    expect(keys.redo).toHaveBeenCalledTimes(1);

    press({ key: "z", ctrlKey: true, shiftKey: true });
    expect(keys.redo).toHaveBeenCalledTimes(2);
    expect(keys.undo).not.toHaveBeenCalled();
  });

  it("redoes nothing in a read-only song, by either key", () => {
    const keys = handlers();
    renderHook(() => useChiptuneShortcuts({ handlers: keys, readOnly: true }));

    press({ key: "y", ctrlKey: true });
    press({ key: "z", ctrlKey: true, shiftKey: true });

    expect(keys.redo).not.toHaveBeenCalled();
  });

  it("opens help on ? as it is typed, with Shift held", () => {
    const keys = handlers();
    renderHook(() => useChiptuneShortcuts({ handlers: keys }));

    press({ key: "?", shiftKey: true });

    expect(keys.help).toHaveBeenCalledTimes(1);
  });

  it("leaves a bare Y alone", () => {
    const keys = handlers();
    renderHook(() => useChiptuneShortcuts({ handlers: keys }));

    press({ key: "y" });

    expect(keys.redo).not.toHaveBeenCalled();
  });
});
