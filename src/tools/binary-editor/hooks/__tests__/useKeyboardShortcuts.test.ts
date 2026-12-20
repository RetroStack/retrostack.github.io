/**
 * The binary editor's keyboard map.
 *
 * The event plumbing is `@/core/hooks/useKeyboardShortcutsBase`, which has its
 * own suite. What is here is what this hook adds: the catalogue, the filter to
 * bindings that actually have a handler, the category grouping, and the gate
 * that decides which shortcuts survive while focus is in a text field.
 *
 * Every dispatch sends `code`, not `key`. `transformForMatching` rewrites each
 * entry as `{ code: shortcut.key, key: undefined }` before matching, so a test
 * firing `{ key: "s" }` would silently match nothing.
 */
import { renderHook } from "@testing-library/react";
import { DEFAULT_SHORTCUTS, useKeyboardShortcuts } from "../useKeyboardShortcuts";

type Handlers = Record<string, () => void>;

function mount(handlers: Handlers, options: { enabled?: boolean } = {}) {
  return renderHook(() => useKeyboardShortcuts({ handlers, ...options }));
}

function press(init: KeyboardEventInit, target: EventTarget = window) {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe("the catalogue", () => {
  it("carries twenty-seven bindings", () => {
    // Read from the catalogue, not from the hook's return: the hook filters to
    // bindings that have a handler, so asserting on that would be measuring
    // the handler map instead.
    expect(DEFAULT_SHORTCUTS).toHaveLength(27);
  });

  it("gives every binding an id, a key, a category and a description", () => {
    // `description` is optional in the type; the help modal renders it, so an
    // entry without one would show a blank row.
    for (const shortcut of DEFAULT_SHORTCUTS) {
      expect(shortcut.id.length).toBeGreaterThan(0);
      expect(shortcut.key.length).toBeGreaterThan(0);
      expect(shortcut.category.length).toBeGreaterThan(0);
      expect((shortcut.description ?? "").length).toBeGreaterThan(0);
    }
  });

  it("uses code names rather than characters", () => {
    // "KeyS", "F3", "Slash" - never "s". This is what makes the map
    // layout-independent, and what forces tests to dispatch `code`.
    for (const shortcut of DEFAULT_SHORTCUTS) {
      expect(shortcut.key).not.toMatch(/^[a-z]$/);
    }
  });

  it("has no duplicate ids", () => {
    expect(new Set(DEFAULT_SHORTCUTS.map((s) => s.id)).size).toBe(DEFAULT_SHORTCUTS.length);
  });
});

describe("what the help modal is shown", () => {
  it("lists only the bindings this page handles", () => {
    const { result } = mount({ save: jest.fn(), undo: jest.fn() });
    expect(result.current.shortcuts.map((s) => s.id).sort()).toEqual(["save", "undo"]);
  });

  it("lists nothing when the page handles nothing", () => {
    const { result } = mount({});
    expect(result.current.shortcuts).toEqual([]);
    expect(result.current.shortcutsByCategory).toEqual({});
  });

  it("groups the bindings it does list by category", () => {
    const { result } = mount({ save: jest.fn(), undo: jest.fn() });
    const categories = Object.keys(result.current.shortcutsByCategory);

    expect(categories.length).toBeGreaterThan(0);
    for (const [category, entries] of Object.entries(result.current.shortcutsByCategory)) {
      for (const entry of entries) expect(entry.category).toBe(category);
    }
  });

  it("formats a binding for display", () => {
    const { result } = mount({ save: jest.fn() });
    expect(result.current.formatShortcut(result.current.shortcuts[0])).toMatch(/S/);
  });
});

describe("dispatching", () => {
  it("runs the handler for a bound shortcut", () => {
    const save = jest.fn();
    mount({ save });

    press({ code: "KeyS", ctrlKey: true });

    expect(save).toHaveBeenCalledTimes(1);
  });

  it("consumes the event so the browser does not also act on it", () => {
    mount({ save: jest.fn() });
    const event = press({ code: "KeyS", ctrlKey: true });
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves an unhandled binding to the browser", () => {
    const event = press({ code: "KeyS", ctrlKey: true });
    expect(event.defaultPrevented).toBe(false);
  });

  it("treats Meta as Ctrl, so the map works on a Mac", () => {
    const save = jest.fn();
    mount({ save });

    press({ code: "KeyS", metaKey: true });

    expect(save).toHaveBeenCalledTimes(1);
  });

  it("requires the exact modifiers, so near-neighbours do not collide", () => {
    // `matchesShortcut` compares ctrl/alt/shift for equality rather than
    // presence, which is what keeps Ctrl+S and Ctrl+Shift+S apart.
    const save = jest.fn();
    const saveAs = jest.fn();
    mount({ save, saveAs });

    press({ code: "KeyS", ctrlKey: true, shiftKey: true });

    expect(save).not.toHaveBeenCalled();
    expect(saveAs).toHaveBeenCalledTimes(1);
  });

  it("ignores a bare key that needs a modifier", () => {
    const save = jest.fn();
    mount({ save });
    press({ code: "KeyS" });
    expect(save).not.toHaveBeenCalled();
  });

  it("stops listening when disabled", () => {
    const save = jest.fn();
    mount({ save }, { enabled: false });

    press({ code: "KeyS", ctrlKey: true });

    expect(save).not.toHaveBeenCalled();
  });

  it("stops listening after unmount", () => {
    const save = jest.fn();
    const { unmount } = mount({ save });
    unmount();

    press({ code: "KeyS", ctrlKey: true });

    expect(save).not.toHaveBeenCalled();
  });

  it("calls the current handler rather than the one it mounted with", () => {
    // The hook keeps handlers in a ref for exactly this.
    const first = jest.fn();
    const second = jest.fn();
    const { rerender } = renderHook((props: { handlers: Handlers }) => useKeyboardShortcuts(props), {
      initialProps: { handlers: { save: first } as Handlers },
    });

    rerender({ handlers: { save: second } });
    press({ code: "KeyS", ctrlKey: true });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe("while typing in a field", () => {
  let field: HTMLInputElement;

  beforeEach(() => {
    field = document.createElement("input");
    document.body.appendChild(field);
  });

  afterEach(() => {
    field.remove();
  });

  it("still saves", () => {
    // `save` and `open` are the two in `ALLOWED_IN_INPUT_IDS`: losing an
    // unsaved document because focus was in the name box would be worse than
    // the shortcut firing.
    const save = jest.fn();
    mount({ save });

    press({ code: "KeyS", ctrlKey: true }, field);

    expect(save).toHaveBeenCalledTimes(1);
  });

  it("leaves undo and redo to the field", () => {
    // Ctrl+Z in a bookmark's name or the search box used to undo the last
    // byte edit, and never the last thing typed.
    const undo = jest.fn();
    const redo = jest.fn();
    mount({ undo, redo });

    press({ code: "KeyZ", ctrlKey: true }, field);
    press({ code: "KeyY", ctrlKey: true }, field);
    press({ code: "KeyZ", ctrlKey: true, shiftKey: true }, field);

    expect(undo).not.toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
  });

  it("does not run a shortcut that is not on the allow-list", () => {
    // Ctrl+F in the search box has to reach the field, not re-open search.
    const search = jest.fn();
    mount({ search });

    press({ code: "KeyF", ctrlKey: true }, field);

    expect(search).not.toHaveBeenCalled();
  });
});

describe("matchesEvent", () => {
  it("reports whether an event would trigger a binding", () => {
    const { result } = mount({ save: jest.fn() });
    const save = result.current.shortcuts[0];

    expect(result.current.matchesEvent(save, new KeyboardEvent("keydown", { code: "KeyS", ctrlKey: true }))).toBe(true);
    expect(result.current.matchesEvent(save, new KeyboardEvent("keydown", { code: "KeyD", ctrlKey: true }))).toBe(false);
  });
});
