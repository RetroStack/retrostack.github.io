import {
  isMacPlatform,
  formatShortcutHint,
  isInputField,
  hasAllowingModifier,
  matchesShortcut,
  formatShortcutDisplay,
  groupShortcutsByContext,
  type KeyboardShortcutBase,
} from "../useKeyboardShortcuts";

/**
 * Helper to create KeyboardEvent with common defaults
 */
const createKeyboardEvent = (
  key: string,
  options: Partial<KeyboardEventInit> = {}
): KeyboardEvent => {
  return new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...options,
  });
};

/**
 * Helper to create a mock contentEditable element that works in JSDOM
 * JSDOM does not fully implement isContentEditable, so we mock it
 */
const createContentEditableElement = (): HTMLDivElement => {
  const div = document.createElement("div");
  div.contentEditable = "true";
  // Mock isContentEditable property for JSDOM
  Object.defineProperty(div, "isContentEditable", {
    value: true,
    writable: false,
  });
  return div;
};

describe("useKeyboardShortcuts utilities", () => {
  describe("formatShortcutHint", () => {
    const originalNavigator = global.navigator;

    afterEach(() => {
      Object.defineProperty(global, "navigator", {
        value: originalNavigator,
        writable: true,
        configurable: true,
      });
    });

    function setPlatform(platform: string) {
      Object.defineProperty(global, "navigator", {
        value: { platform },
        writable: true,
        configurable: true,
      });
    }

    it("swaps Ctrl and Alt for the Mac vocabulary", () => {
      setPlatform("MacIntel");
      expect(formatShortcutHint("Ctrl+S")).toBe("Cmd+S");
      expect(formatShortcutHint("Ctrl+Alt+R")).toBe("Cmd+Option+R");
      expect(formatShortcutHint("Ctrl+Shift+E")).toBe("Cmd+Shift+E");
    });

    it("leaves non-modifier text alone", () => {
      setPlatform("MacIntel");
      expect(formatShortcutHint("?")).toBe("?");
      expect(formatShortcutHint("F2")).toBe("F2");
    });

    it("passes hints through unchanged on Windows", () => {
      setPlatform("Win32");
      expect(formatShortcutHint("Ctrl+Alt+R")).toBe("Ctrl+Alt+R");
    });
  });

  describe("isMacPlatform", () => {
    const originalNavigator = global.navigator;

    afterEach(() => {
      // Restore original navigator
      Object.defineProperty(global, "navigator", {
        value: originalNavigator,
        writable: true,
        configurable: true,
      });
    });

    it("returns true on Mac platform", () => {
      Object.defineProperty(global, "navigator", {
        value: { platform: "MacIntel" },
        writable: true,
        configurable: true,
      });

      expect(isMacPlatform()).toBe(true);
    });

    it("returns true on MacPPC platform", () => {
      Object.defineProperty(global, "navigator", {
        value: { platform: "MacPPC" },
        writable: true,
        configurable: true,
      });

      expect(isMacPlatform()).toBe(true);
    });

    it("returns false on Windows platform", () => {
      Object.defineProperty(global, "navigator", {
        value: { platform: "Win32" },
        writable: true,
        configurable: true,
      });

      expect(isMacPlatform()).toBe(false);
    });

    it("returns false on Linux platform", () => {
      Object.defineProperty(global, "navigator", {
        value: { platform: "Linux x86_64" },
        writable: true,
        configurable: true,
      });

      expect(isMacPlatform()).toBe(false);
    });

    it("reads User-Agent Client Hints, which report the platform as 'macOS'", () => {
      Object.defineProperty(global, "navigator", {
        value: { userAgentData: { platform: "macOS" }, platform: "" },
        writable: true,
        configurable: true,
      });

      expect(isMacPlatform()).toBe(true);
    });

    it("prefers Client Hints over the deprecated navigator.platform", () => {
      Object.defineProperty(global, "navigator", {
        value: { userAgentData: { platform: "Windows" }, platform: "MacIntel" },
        writable: true,
        configurable: true,
      });

      expect(isMacPlatform()).toBe(false);
    });

    it("returns false when navigator is undefined", () => {
      Object.defineProperty(global, "navigator", {
        value: undefined,
        writable: true,
        configurable: true,
      });

      expect(isMacPlatform()).toBe(false);
    });
  });

  describe("isInputField", () => {
    it("returns true for input element", () => {
      const input = document.createElement("input");
      expect(isInputField(input)).toBe(true);
    });

    it("returns true for textarea element", () => {
      const textarea = document.createElement("textarea");
      expect(isInputField(textarea)).toBe(true);
    });

    it("returns true for select element", () => {
      const select = document.createElement("select");
      expect(isInputField(select)).toBe(true);
    });

    it("returns true for contentEditable element", () => {
      const div = createContentEditableElement();
      expect(isInputField(div)).toBe(true);
    });

    it("returns false for div element", () => {
      const div = document.createElement("div");
      expect(isInputField(div)).toBeFalsy();
    });

    it("returns false for span element", () => {
      const span = document.createElement("span");
      expect(isInputField(span)).toBeFalsy();
    });

    it("returns false for button element", () => {
      const button = document.createElement("button");
      expect(isInputField(button)).toBeFalsy();
    });

    it("returns false for null", () => {
      expect(isInputField(null)).toBe(false);
    });

    it("returns false for non-HTMLElement event target", () => {
      // Window is an EventTarget but not an HTMLElement
      expect(isInputField(window)).toBe(false);
    });
  });

  describe("hasAllowingModifier", () => {
    it("returns true when ctrlKey is pressed", () => {
      const event = createKeyboardEvent("z", { ctrlKey: true });
      expect(hasAllowingModifier(event)).toBe(true);
    });

    it("returns true when metaKey is pressed", () => {
      const event = createKeyboardEvent("z", { metaKey: true });
      expect(hasAllowingModifier(event)).toBe(true);
    });

    it("returns true when both ctrlKey and metaKey are pressed", () => {
      const event = createKeyboardEvent("z", { ctrlKey: true, metaKey: true });
      expect(hasAllowingModifier(event)).toBe(true);
    });

    it("returns false when no modifier is pressed", () => {
      const event = createKeyboardEvent("z");
      expect(hasAllowingModifier(event)).toBe(false);
    });

    it("returns false when only shiftKey is pressed", () => {
      const event = createKeyboardEvent("z", { shiftKey: true });
      expect(hasAllowingModifier(event)).toBe(false);
    });

    it("returns false when only altKey is pressed", () => {
      const event = createKeyboardEvent("z", { altKey: true });
      expect(hasAllowingModifier(event)).toBe(false);
    });

    it("returns false when shift and alt are pressed without ctrl/meta", () => {
      const event = createKeyboardEvent("z", { shiftKey: true, altKey: true });
      expect(hasAllowingModifier(event)).toBe(false);
    });
  });

  describe("matchesShortcut", () => {
    /*
     * With Alt held, a layout reports another character for the key: Option+S
     * is "ß" on a Mac, AltGr+S "ś" on a Polish layout. A shortcut given as
     * Ctrl+Alt+S was looked for by that character and never found there.
     */
    describe("a shortcut that needs Alt", () => {
      const event = (init: KeyboardEventInit) => new KeyboardEvent("keydown", init);
      const saveAs = { key: "s", ctrl: true, alt: true };

      it("is found by the key's place on the keyboard when the layout reports another character", () => {
        expect(matchesShortcut(saveAs, event({ key: "ß", code: "KeyS", ctrlKey: true, altKey: true }))).toBe(true);
        expect(matchesShortcut(saveAs, event({ key: "ś", code: "KeyS", ctrlKey: true, altKey: true }))).toBe(true);
        expect(matchesShortcut(saveAs, event({ key: "ß", code: "KeyS", metaKey: true, altKey: true }))).toBe(true);
      });

      it("is found by its letter as before, where the layout reports it", () => {
        expect(matchesShortcut(saveAs, event({ key: "s", code: "KeyS", ctrlKey: true, altKey: true }))).toBe(true);
      });

      it("is found by a digit's place as well", () => {
        expect(matchesShortcut({ key: "2", ctrl: true, alt: true }, event({ key: "™", code: "Digit2", ctrlKey: true, altKey: true }))).toBe(true);
      });

      it("is not found on another key, nor without Alt", () => {
        expect(matchesShortcut(saveAs, event({ key: "∂", code: "KeyD", ctrlKey: true, altKey: true }))).toBe(false);
        expect(matchesShortcut(saveAs, event({ key: "ß", code: "KeyS", ctrlKey: true }))).toBe(false);
      });

      it("leaves a shortcut without Alt to its character alone", () => {
        // Ctrl+S on a layout whose S key types another letter is that other letter's shortcut.
        expect(matchesShortcut({ key: "s", ctrl: true }, event({ key: "o", code: "KeyS", ctrlKey: true }))).toBe(false);
      });
    });

    /*
     * A character such as "?" is typed with Shift on most layouts and without
     * it on some. A shortcut that names the character says nothing about Shift,
     * and was matched as if it had said "without": the key every tool advertises
     * for its help never fired from a real keyboard, on which typing "?" holds
     * Shift down. The browser tests pressed the character with no Shift, which
     * no keyboard does, and passed.
     */
    describe("a shortcut on a character that a layout may put behind Shift", () => {
      const event = (init: KeyboardEventInit) => new KeyboardEvent("keydown", init);
      const help: KeyboardShortcutBase = { key: "?" };

      it("is found however the layout produces the character", () => {
        expect(matchesShortcut(help, event({ key: "?", code: "Slash", shiftKey: true }))).toBe(true);
        expect(matchesShortcut(help, event({ key: "?", code: "Minus" }))).toBe(true);
      });

      it("is found for a digit typed with Shift, as on a French keyboard", () => {
        expect(matchesShortcut({ key: "0" }, event({ key: "0", code: "Digit0", shiftKey: true }))).toBe(true);
        expect(matchesShortcut({ key: "0" }, event({ key: "0", code: "Digit0" }))).toBe(true);
      });

      it("still goes by Shift when the shortcut says which it wants", () => {
        expect(matchesShortcut({ key: "?", shift: true }, event({ key: "?", shiftKey: true }))).toBe(true);
        expect(matchesShortcut({ key: "?", shift: true }, event({ key: "?" }))).toBe(false);
        expect(matchesShortcut({ key: "?", shift: false }, event({ key: "?", shiftKey: true }))).toBe(false);
      });

      it("still goes by the other modifiers", () => {
        expect(matchesShortcut(help, event({ key: "?", shiftKey: true, ctrlKey: true }))).toBe(false);
        expect(matchesShortcut(help, event({ key: "?", shiftKey: true, altKey: true }))).toBe(false);
        expect(matchesShortcut(help, event({ key: "/", code: "Slash" }))).toBe(false);
      });

      it("leaves a letter, a named key, Space and a key given by its place to Shift as before", () => {
        expect(matchesShortcut({ key: "s" }, event({ key: "S", code: "KeyS", shiftKey: true }))).toBe(false);
        expect(matchesShortcut({ key: "Enter" }, event({ key: "Enter", shiftKey: true }))).toBe(false);
        expect(matchesShortcut({ key: "ArrowLeft" }, event({ key: "ArrowLeft", shiftKey: true }))).toBe(false);
        expect(matchesShortcut({ key: " " }, event({ key: " ", code: "Space", shiftKey: true }))).toBe(false);
        expect(matchesShortcut({ code: "Slash" }, event({ key: "?", code: "Slash", shiftKey: true }))).toBe(false);
      });
    });

    describe("key matching", () => {
      it("matches by key (case-insensitive lowercase)", () => {
        const shortcut: KeyboardShortcutBase = { key: "z" };
        expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(true);
      });

      it("matches by key (case-insensitive uppercase event)", () => {
        const shortcut: KeyboardShortcutBase = { key: "z" };
        expect(matchesShortcut(shortcut, createKeyboardEvent("Z"))).toBe(true);
      });

      it("matches by key (case-insensitive uppercase shortcut)", () => {
        const shortcut: KeyboardShortcutBase = { key: "Z" };
        expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(true);
      });

      it("does not match different keys", () => {
        const shortcut: KeyboardShortcutBase = { key: "z" };
        expect(matchesShortcut(shortcut, createKeyboardEvent("a"))).toBe(false);
      });
    });

    describe("code matching", () => {
      it("matches by code", () => {
        const shortcut: KeyboardShortcutBase = { code: "KeyZ" };
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { code: "KeyZ" }))
        ).toBe(true);
      });

      it("does not match different codes", () => {
        const shortcut: KeyboardShortcutBase = { code: "KeyZ" };
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("a", { code: "KeyA" }))
        ).toBe(false);
      });

      it("falls back to event.key for special codes like F3", () => {
        const shortcut: KeyboardShortcutBase = { code: "F3" };
        // When code is "F3" and event.key is also "F3"
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("F3", { code: "F3" }))
        ).toBe(true);
      });

      it("falls back to event.key for special codes like Delete", () => {
        const shortcut: KeyboardShortcutBase = { code: "Delete" };
        // Some browsers may not set code correctly, so fallback to key
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("Delete", { code: "Delete" }))
        ).toBe(true);
      });

      it("matches special key via fallback when code does not match", () => {
        const shortcut: KeyboardShortcutBase = { code: "Delete" };
        // Event key matches shortcut code as fallback
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("Delete", { code: "" }))
        ).toBe(true);
      });
    });

    describe("modifier requirements", () => {
      it("requires ctrl when specified", () => {
        const shortcut: KeyboardShortcutBase = { key: "z", ctrl: true };

        expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(false);
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { ctrlKey: true }))
        ).toBe(true);
      });

      it("requires shift when specified", () => {
        const shortcut: KeyboardShortcutBase = { key: "z", shift: true };

        expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(false);
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { shiftKey: true }))
        ).toBe(true);
      });

      it("requires alt when specified", () => {
        const shortcut: KeyboardShortcutBase = { key: "z", alt: true };

        expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(false);
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { altKey: true }))
        ).toBe(true);
      });

      it("treats ctrl and meta as equivalent (meta triggers ctrl shortcut)", () => {
        const shortcut: KeyboardShortcutBase = { key: "z", ctrl: true };

        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { metaKey: true }))
        ).toBe(true);
      });

      it("treats ctrl and meta as equivalent (ctrl triggers ctrl shortcut)", () => {
        const shortcut: KeyboardShortcutBase = { key: "z", ctrl: true };

        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { ctrlKey: true }))
        ).toBe(true);
      });

      it("requires all modifiers when multiple are specified", () => {
        const shortcut: KeyboardShortcutBase = {
          key: "z",
          ctrl: true,
          shift: true,
          alt: true,
        };

        // Missing alt
        expect(
          matchesShortcut(
            shortcut,
            createKeyboardEvent("z", { ctrlKey: true, shiftKey: true })
          )
        ).toBe(false);

        // All modifiers present
        expect(
          matchesShortcut(
            shortcut,
            createKeyboardEvent("z", { ctrlKey: true, shiftKey: true, altKey: true })
          )
        ).toBe(true);
      });
    });

    describe("extra modifier rejection", () => {
      it("rejects extra ctrl modifier when not required", () => {
        const shortcut: KeyboardShortcutBase = { key: "z" };

        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { ctrlKey: true }))
        ).toBe(false);
      });

      it("rejects extra shift modifier when not required", () => {
        const shortcut: KeyboardShortcutBase = { key: "z" };

        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { shiftKey: true }))
        ).toBe(false);
      });

      it("rejects extra alt modifier when not required", () => {
        const shortcut: KeyboardShortcutBase = { key: "z" };

        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { altKey: true }))
        ).toBe(false);
      });

      it("rejects extra meta modifier when not required", () => {
        const shortcut: KeyboardShortcutBase = { key: "z" };

        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { metaKey: true }))
        ).toBe(false);
      });
    });

    describe("no key or code", () => {
      it("returns false when shortcut has neither key nor code", () => {
        const shortcut: KeyboardShortcutBase = { ctrl: true };
        expect(
          matchesShortcut(shortcut, createKeyboardEvent("z", { ctrlKey: true }))
        ).toBe(false);
      });
    });
  });

  describe("formatShortcutDisplay", () => {
    const originalNavigator = global.navigator;

    afterEach(() => {
      Object.defineProperty(global, "navigator", {
        value: originalNavigator,
        writable: true,
        configurable: true,
      });
    });

    describe("Mac platform with symbols", () => {
      beforeEach(() => {
        Object.defineProperty(global, "navigator", {
          value: { platform: "MacIntel" },
          writable: true,
          configurable: true,
        });
      });

      it("formats ctrl as command symbol on Mac", () => {
        const shortcut: KeyboardShortcutBase = { key: "s", ctrl: true };
        expect(formatShortcutDisplay(shortcut)).toBe("⌘S");
      });

      it("formats alt as option symbol on Mac", () => {
        const shortcut: KeyboardShortcutBase = { key: "d", alt: true };
        expect(formatShortcutDisplay(shortcut)).toBe("⌥D");
      });

      it("formats shift as shift symbol on Mac", () => {
        const shortcut: KeyboardShortcutBase = { key: "z", shift: true };
        expect(formatShortcutDisplay(shortcut)).toBe("⇧Z");
      });

      it("formats multiple modifiers in order on Mac", () => {
        const shortcut: KeyboardShortcutBase = {
          key: "z",
          ctrl: true,
          alt: true,
          shift: true,
        };
        expect(formatShortcutDisplay(shortcut)).toBe("⌘⌥⇧Z");
      });

      it("uses empty separator by default on Mac", () => {
        const shortcut: KeyboardShortcutBase = { key: "c", ctrl: true };
        expect(formatShortcutDisplay(shortcut)).toBe("⌘C");
      });
    });

    describe("Windows/Linux platform with text", () => {
      beforeEach(() => {
        Object.defineProperty(global, "navigator", {
          value: { platform: "Win32" },
          writable: true,
          configurable: true,
        });
      });

      it("formats ctrl as Ctrl+ on Windows", () => {
        const shortcut: KeyboardShortcutBase = { key: "s", ctrl: true };
        expect(formatShortcutDisplay(shortcut)).toBe("Ctrl+S");
      });

      it("formats alt as Alt+ on Windows", () => {
        const shortcut: KeyboardShortcutBase = { key: "d", alt: true };
        expect(formatShortcutDisplay(shortcut)).toBe("Alt+D");
      });

      it("formats shift as Shift+ on Windows", () => {
        const shortcut: KeyboardShortcutBase = { key: "z", shift: true };
        expect(formatShortcutDisplay(shortcut)).toBe("Shift+Z");
      });

      it("formats multiple modifiers with + separator on Windows", () => {
        const shortcut: KeyboardShortcutBase = {
          key: "z",
          ctrl: true,
          alt: true,
          shift: true,
        };
        expect(formatShortcutDisplay(shortcut)).toBe("Ctrl+Alt+Shift+Z");
      });
    });

    describe("custom options", () => {
      beforeEach(() => {
        Object.defineProperty(global, "navigator", {
          value: { platform: "Win32" },
          writable: true,
          configurable: true,
        });
      });

      it("uses custom separator", () => {
        const shortcut: KeyboardShortcutBase = { key: "s", ctrl: true };
        expect(formatShortcutDisplay(shortcut, { separator: "-" })).toBe("Ctrl-S");
      });

      it("forces symbols when useSymbols is true", () => {
        const shortcut: KeyboardShortcutBase = { key: "s", ctrl: true };
        expect(formatShortcutDisplay(shortcut, { useSymbols: true })).toBe("⌘S");
      });

      it("forces text when useSymbols is false on Mac", () => {
        Object.defineProperty(global, "navigator", {
          value: { platform: "MacIntel" },
          writable: true,
          configurable: true,
        });

        const shortcut: KeyboardShortcutBase = { key: "s", ctrl: true };
        // On Mac with useSymbols: false, it uses Cmd (not Ctrl)
        expect(formatShortcutDisplay(shortcut, { useSymbols: false })).toBe("Cmd+S");
      });

      it("combines custom separator with symbols", () => {
        const shortcut: KeyboardShortcutBase = {
          key: "z",
          ctrl: true,
          shift: true,
        };
        expect(
          formatShortcutDisplay(shortcut, { useSymbols: true, separator: " " })
        ).toBe("⌘ ⇧ Z");
      });
    });

    describe("special key formatting", () => {
      beforeEach(() => {
        Object.defineProperty(global, "navigator", {
          value: { platform: "Win32" },
          writable: true,
          configurable: true,
        });
      });

      it("formats space key", () => {
        const shortcut: KeyboardShortcutBase = { key: " " };
        expect(formatShortcutDisplay(shortcut)).toBe("Space");
      });

      it("formats arrow up key", () => {
        const shortcut: KeyboardShortcutBase = { key: "ArrowUp" };
        expect(formatShortcutDisplay(shortcut)).toBe("↑");
      });

      it("formats arrow down key", () => {
        const shortcut: KeyboardShortcutBase = { key: "ArrowDown" };
        expect(formatShortcutDisplay(shortcut)).toBe("↓");
      });

      it("formats arrow left key", () => {
        const shortcut: KeyboardShortcutBase = { key: "ArrowLeft" };
        expect(formatShortcutDisplay(shortcut)).toBe("←");
      });

      it("formats arrow right key", () => {
        const shortcut: KeyboardShortcutBase = { key: "ArrowRight" };
        expect(formatShortcutDisplay(shortcut)).toBe("→");
      });

      it("formats Escape key", () => {
        const shortcut: KeyboardShortcutBase = { key: "Escape" };
        expect(formatShortcutDisplay(shortcut)).toBe("Esc");
      });

      it("formats Delete key", () => {
        const shortcut: KeyboardShortcutBase = { key: "Delete" };
        expect(formatShortcutDisplay(shortcut)).toBe("Del");
      });

      it("formats Backspace key", () => {
        const shortcut: KeyboardShortcutBase = { key: "Backspace" };
        expect(formatShortcutDisplay(shortcut)).toBe("⌫");
      });

      it("formats Enter key", () => {
        const shortcut: KeyboardShortcutBase = { key: "Enter" };
        expect(formatShortcutDisplay(shortcut)).toBe("Enter");
      });

      it("formats Home key", () => {
        const shortcut: KeyboardShortcutBase = { key: "Home" };
        expect(formatShortcutDisplay(shortcut)).toBe("Home");
      });

      it("formats End key", () => {
        const shortcut: KeyboardShortcutBase = { key: "End" };
        expect(formatShortcutDisplay(shortcut)).toBe("End");
      });

      it("formats PageUp key", () => {
        const shortcut: KeyboardShortcutBase = { key: "PageUp" };
        expect(formatShortcutDisplay(shortcut)).toBe("PgUp");
      });

      it("formats PageDown key", () => {
        const shortcut: KeyboardShortcutBase = { key: "PageDown" };
        expect(formatShortcutDisplay(shortcut)).toBe("PgDn");
      });
    });

    describe("code-based formatting", () => {
      beforeEach(() => {
        Object.defineProperty(global, "navigator", {
          value: { platform: "Win32" },
          writable: true,
          configurable: true,
        });
      });

      it("strips Key prefix from codes", () => {
        const shortcut: KeyboardShortcutBase = { code: "KeyZ" };
        expect(formatShortcutDisplay(shortcut)).toBe("Z");
      });

      it("strips Digit prefix from codes", () => {
        const shortcut: KeyboardShortcutBase = { code: "Digit5" };
        expect(formatShortcutDisplay(shortcut)).toBe("5");
      });

      it("applies special key mapping to codes", () => {
        const shortcut: KeyboardShortcutBase = { code: "ArrowUp" };
        expect(formatShortcutDisplay(shortcut)).toBe("↑");
      });

      it("uses code as-is when no mapping applies", () => {
        const shortcut: KeyboardShortcutBase = { code: "F3" };
        expect(formatShortcutDisplay(shortcut)).toBe("F3");
      });

      it("prefers key over code when both are present", () => {
        const shortcut: KeyboardShortcutBase = { key: "a", code: "KeyA" };
        expect(formatShortcutDisplay(shortcut)).toBe("A");
      });
    });

    describe("edge cases", () => {
      beforeEach(() => {
        Object.defineProperty(global, "navigator", {
          value: { platform: "Win32" },
          writable: true,
          configurable: true,
        });
      });

      it("returns ? when neither key nor code is specified", () => {
        const shortcut: KeyboardShortcutBase = { ctrl: true };
        expect(formatShortcutDisplay(shortcut)).toBe("Ctrl+?");
      });

      it("uppercases regular letter keys", () => {
        const shortcut: KeyboardShortcutBase = { key: "a" };
        expect(formatShortcutDisplay(shortcut)).toBe("A");
      });

      it("handles shortcut with only modifiers and no key", () => {
        const shortcut: KeyboardShortcutBase = { ctrl: true, shift: true };
        expect(formatShortcutDisplay(shortcut)).toBe("Ctrl+Shift+?");
      });
    });
  });

  describe("groupShortcutsByContext", () => {
    it("groups shortcuts by context property", () => {
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "z", ctrl: true, context: "Edit" },
        { key: "y", ctrl: true, context: "Edit" },
        { key: "s", ctrl: true, context: "File" },
      ];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(grouped).toEqual({
        Edit: [
          { key: "z", ctrl: true, context: "Edit" },
          { key: "y", ctrl: true, context: "Edit" },
        ],
        File: [{ key: "s", ctrl: true, context: "File" }],
      });
    });

    it('uses "Other" for shortcuts without context', () => {
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "z", ctrl: true },
        { key: "a" },
      ];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(grouped).toEqual({
        Other: [{ key: "z", ctrl: true }, { key: "a" }],
      });
    });

    it("handles mix of shortcuts with and without context", () => {
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "z", ctrl: true, context: "Edit" },
        { key: "a" },
        { key: "s", ctrl: true, context: "File" },
        { key: "b" },
      ];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(grouped).toEqual({
        Edit: [{ key: "z", ctrl: true, context: "Edit" }],
        Other: [{ key: "a" }, { key: "b" }],
        File: [{ key: "s", ctrl: true, context: "File" }],
      });
    });

    it("preserves order within groups", () => {
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "a", context: "Group1" },
        { key: "b", context: "Group1" },
        { key: "c", context: "Group1" },
      ];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(grouped.Group1).toEqual([
        { key: "a", context: "Group1" },
        { key: "b", context: "Group1" },
        { key: "c", context: "Group1" },
      ]);
    });

    it("returns empty object for empty array", () => {
      const grouped = groupShortcutsByContext([]);
      expect(grouped).toEqual({});
    });

    it("handles single shortcut with context", () => {
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "z", context: "Undo" },
      ];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(grouped).toEqual({
        Undo: [{ key: "z", context: "Undo" }],
      });
    });

    it("handles single shortcut without context", () => {
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(grouped).toEqual({
        Other: [{ key: "z" }],
      });
    });

    it("preserves all shortcut properties in grouped output", () => {
      const shortcuts: KeyboardShortcutBase[] = [
        {
          key: "z",
          code: "KeyZ",
          ctrl: true,
          shift: true,
          alt: false,
          description: "Undo action",
          context: "Edit",
        },
      ];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(grouped.Edit[0]).toEqual({
        key: "z",
        code: "KeyZ",
        ctrl: true,
        shift: true,
        alt: false,
        description: "Undo action",
        context: "Edit",
      });
    });

    it("handles many unique contexts", () => {
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "a", context: "Context1" },
        { key: "b", context: "Context2" },
        { key: "c", context: "Context3" },
        { key: "d", context: "Context4" },
        { key: "e", context: "Context5" },
      ];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(Object.keys(grouped)).toHaveLength(5);
      expect(grouped.Context1).toHaveLength(1);
      expect(grouped.Context2).toHaveLength(1);
      expect(grouped.Context3).toHaveLength(1);
      expect(grouped.Context4).toHaveLength(1);
      expect(grouped.Context5).toHaveLength(1);
    });

    it("works with extended shortcut types", () => {
      interface ExtendedShortcut extends KeyboardShortcutBase {
        id: string;
        action?: () => void;
      }

      const shortcuts: ExtendedShortcut[] = [
        { id: "undo", key: "z", ctrl: true, context: "Edit" },
        { id: "redo", key: "y", ctrl: true, context: "Edit" },
      ];

      const grouped = groupShortcutsByContext(shortcuts);

      expect(grouped.Edit).toHaveLength(2);
      expect(grouped.Edit[0]).toHaveProperty("id", "undo");
      expect(grouped.Edit[1]).toHaveProperty("id", "redo");
    });
  });
});
