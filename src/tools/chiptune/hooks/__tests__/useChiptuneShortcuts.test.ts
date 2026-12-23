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

  /*
   * Space and Escape are heard on the whole page. A control that has its own
   * use for the key lost it: Space on a focused drum cell or switch started
   * playback and never reached the control, and Escape in an open list
   * stopped the song as well as closing the list.
   */
  describe("with a control in focus", () => {
    function focused(html: string, selector: string): HTMLElement {
      document.body.innerHTML = html;
      const element = document.querySelector<HTMLElement>(selector)!;
      element.focus();
      expect(document.activeElement).toBe(element);
      return element;
    }
    const pressOn = (element: HTMLElement, key: string) => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      element.dispatchEvent(event);
      return event;
    };
    afterEach(() => {
      document.body.innerHTML = "";
    });

    it.each([
      ["a button", "<button>Kick, step 1</button>", "button"],
      ["a switch", '<div role="switch" tabindex="0" aria-checked="false"></div>', "[role=switch]"],
      ["an option of an open list", '<ul role="listbox"><li role="option" tabindex="0">WAV</li></ul>', "[role=option]"],
    ])("leaves Space to %s", (_what, html, selector) => {
      const keys = handlers();
      renderHook(() => useChiptuneShortcuts({ handlers: keys }));

      const event = pressOn(focused(html, selector), " ");

      expect(keys.playPause).not.toHaveBeenCalled();
      // Not taken from the control either: the browser still makes its click of it.
      expect(event.defaultPrevented).toBe(false);
    });

    it("plays on Space from anywhere that has no use for it", () => {
      const keys = handlers();
      renderHook(() => useChiptuneShortcuts({ handlers: keys }));

      pressOn(focused('<div tabindex="0">the arrangement</div>', "div"), " ");
      // A link is opened by Enter; Space is not its key.
      pressOn(focused('<a href="/tools">Tools</a>', "a"), " ");

      expect(keys.playPause).toHaveBeenCalledTimes(2);
    });

    it("leaves Escape to an open list or menu, which it closes", () => {
      const keys = handlers();
      renderHook(() => useChiptuneShortcuts({ handlers: keys }));

      pressOn(focused('<ul role="listbox"><li role="option" tabindex="0">WAV</li></ul>', "[role=option]"), "Escape");
      pressOn(focused('<button aria-haspopup="listbox" aria-expanded="true">Format</button>', "button"), "Escape");

      expect(keys.stop).not.toHaveBeenCalled();
    });

    it("still stops on Escape from a button, which has no use for it", () => {
      const keys = handlers();
      renderHook(() => useChiptuneShortcuts({ handlers: keys }));

      // Where focus is after a click on Play.
      pressOn(focused("<button>Play</button>", "button"), "Escape");

      expect(keys.stop).toHaveBeenCalledTimes(1);
    });
  });
});
