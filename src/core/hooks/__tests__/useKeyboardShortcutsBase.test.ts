import { renderHook, act } from "@testing-library/react";
import {
  useKeyboardShortcutsBase,
  useKeyboardShortcutsWithActions,
  type ShortcutWithAction,
} from "@/core/hooks/useKeyboardShortcutsBase";
import {
  isInputField,
  hasAllowingModifier,
  matchesShortcut,
  type KeyboardShortcutBase,
} from "@/core/hooks/useKeyboardShortcuts";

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

describe("useKeyboardShortcutsBase", () => {
  describe("basic shortcut handling", () => {
    it("triggers action when shortcut matches", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("does NOT trigger action when key does not match", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("a"));
      });

      expect(action).not.toHaveBeenCalled();
    });

    it("handles multiple shortcuts", () => {
      const undoAction = jest.fn();
      const redoAction = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "z", ctrl: true },
        { key: "y", ctrl: true },
      ];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: (shortcut) => {
            if (shortcut.key === "z") return undoAction;
            if (shortcut.key === "y") return redoAction;
            return undefined;
          },
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z", { ctrlKey: true }));
      });

      expect(undoAction).toHaveBeenCalledTimes(1);
      expect(redoAction).not.toHaveBeenCalled();

      act(() => {
        window.dispatchEvent(createKeyboardEvent("y", { ctrlKey: true }));
      });

      expect(undoAction).toHaveBeenCalledTimes(1);
      expect(redoAction).toHaveBeenCalledTimes(1);
    });

    it("stops processing after first matching shortcut", () => {
      const firstAction = jest.fn();
      const secondAction = jest.fn();
      // Both shortcuts match the same key
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }, { key: "z" }];
      let callIndex = 0;

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => {
            callIndex++;
            return callIndex === 1 ? firstAction : secondAction;
          },
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });

      expect(firstAction).toHaveBeenCalledTimes(1);
      expect(secondAction).not.toHaveBeenCalled();
    });
  });

  describe("modifier keys", () => {
    it("handles Ctrl modifier", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "s", ctrl: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      // Without Ctrl - should NOT trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("s"));
      });
      expect(action).not.toHaveBeenCalled();

      // With Ctrl - should trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("s", { ctrlKey: true }));
      });
      expect(action).toHaveBeenCalledTimes(1);
    });

    it("handles Meta key as equivalent to Ctrl", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "s", ctrl: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      // Meta key should also trigger Ctrl shortcuts (for Mac compatibility)
      act(() => {
        window.dispatchEvent(createKeyboardEvent("s", { metaKey: true }));
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("handles Shift modifier", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z", ctrl: true, shift: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      // Without Shift - should NOT trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z", { ctrlKey: true }));
      });
      expect(action).not.toHaveBeenCalled();

      // With Shift - should trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z", { ctrlKey: true, shiftKey: true }));
      });
      expect(action).toHaveBeenCalledTimes(1);
    });

    it("handles Alt modifier", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "d", alt: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      // Without Alt - should NOT trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("d"));
      });
      expect(action).not.toHaveBeenCalled();

      // With Alt - should trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("d", { altKey: true }));
      });
      expect(action).toHaveBeenCalledTimes(1);
    });

    it("handles multiple modifiers", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "z", ctrl: true, shift: true, alt: true },
      ];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      // Missing one modifier - should NOT trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z", { ctrlKey: true, shiftKey: true }));
      });
      expect(action).not.toHaveBeenCalled();

      // All modifiers - should trigger
      act(() => {
        window.dispatchEvent(
          createKeyboardEvent("z", { ctrlKey: true, shiftKey: true, altKey: true })
        );
      });
      expect(action).toHaveBeenCalledTimes(1);
    });

    it("rejects extra modifiers when not required", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      // Extra Ctrl modifier - should NOT trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z", { ctrlKey: true }));
      });
      expect(action).not.toHaveBeenCalled();

      // No modifiers - should trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });
      expect(action).toHaveBeenCalledTimes(1);
    });
  });

  describe("input field blocking", () => {
    let inputElement: HTMLInputElement;
    let textareaElement: HTMLTextAreaElement;
    let selectElement: HTMLSelectElement;
    let contentEditableElement: HTMLDivElement;
    let regularElement: HTMLDivElement;

    beforeEach(() => {
      inputElement = document.createElement("input");
      textareaElement = document.createElement("textarea");
      selectElement = document.createElement("select");
      contentEditableElement = createContentEditableElement();
      regularElement = document.createElement("div");

      document.body.appendChild(inputElement);
      document.body.appendChild(textareaElement);
      document.body.appendChild(selectElement);
      document.body.appendChild(contentEditableElement);
      document.body.appendChild(regularElement);
    });

    afterEach(() => {
      document.body.removeChild(inputElement);
      document.body.removeChild(textareaElement);
      document.body.removeChild(selectElement);
      document.body.removeChild(contentEditableElement);
      document.body.removeChild(regularElement);
    });

    it("blocks shortcuts when focused on input element", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "a" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      // Dispatch event from input element
      act(() => {
        const event = createKeyboardEvent("a");
        Object.defineProperty(event, "target", { value: inputElement });
        window.dispatchEvent(event);
      });

      expect(action).not.toHaveBeenCalled();
    });

    it("blocks shortcuts when focused on textarea element", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "a" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        const event = createKeyboardEvent("a");
        Object.defineProperty(event, "target", { value: textareaElement });
        window.dispatchEvent(event);
      });

      expect(action).not.toHaveBeenCalled();
    });

    it("blocks shortcuts when focused on select element", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "a" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        const event = createKeyboardEvent("a");
        Object.defineProperty(event, "target", { value: selectElement });
        window.dispatchEvent(event);
      });

      expect(action).not.toHaveBeenCalled();
    });

    it("blocks shortcuts when focused on contentEditable element", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "a" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        const event = createKeyboardEvent("a");
        Object.defineProperty(event, "target", { value: contentEditableElement });
        window.dispatchEvent(event);
      });

      expect(action).not.toHaveBeenCalled();
    });

    it("allows shortcuts on regular elements", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "a" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        const event = createKeyboardEvent("a");
        Object.defineProperty(event, "target", { value: regularElement });
        window.dispatchEvent(event);
      });

      expect(action).toHaveBeenCalledTimes(1);
    });
  });

  describe("input field with modifier", () => {
    let inputElement: HTMLInputElement;

    beforeEach(() => {
      inputElement = document.createElement("input");
      document.body.appendChild(inputElement);
    });

    afterEach(() => {
      document.body.removeChild(inputElement);
    });

    it("allows Ctrl shortcuts in input fields by default", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "s", ctrl: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        const event = createKeyboardEvent("s", { ctrlKey: true });
        Object.defineProperty(event, "target", { value: inputElement });
        window.dispatchEvent(event);
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("allows Meta shortcuts in input fields by default", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "s", ctrl: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        const event = createKeyboardEvent("s", { metaKey: true });
        Object.defineProperty(event, "target", { value: inputElement });
        window.dispatchEvent(event);
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("blocks non-modifier shortcuts in input fields", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        const event = createKeyboardEvent("z");
        Object.defineProperty(event, "target", { value: inputElement });
        window.dispatchEvent(event);
      });

      expect(action).not.toHaveBeenCalled();
    });
  });

  describe("custom isAllowedInInput", () => {
    let inputElement: HTMLInputElement;

    beforeEach(() => {
      inputElement = document.createElement("input");
      document.body.appendChild(inputElement);
    });

    afterEach(() => {
      document.body.removeChild(inputElement);
    });

    it("uses custom function for input field logic", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "Escape" }];
      const customIsAllowed = jest.fn().mockReturnValue(true);

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
          isAllowedInInput: customIsAllowed,
        })
      );

      act(() => {
        const event = createKeyboardEvent("Escape");
        Object.defineProperty(event, "target", { value: inputElement });
        window.dispatchEvent(event);
      });

      expect(customIsAllowed).toHaveBeenCalled();
      expect(action).toHaveBeenCalledTimes(1);
    });

    it("blocks shortcut when custom function returns false", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z", ctrl: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
          isAllowedInInput: () => false,
        })
      );

      act(() => {
        const event = createKeyboardEvent("z", { ctrlKey: true });
        Object.defineProperty(event, "target", { value: inputElement });
        window.dispatchEvent(event);
      });

      expect(action).not.toHaveBeenCalled();
    });

    it("receives shortcut and event in custom function", () => {
      const customIsAllowed = jest.fn().mockReturnValue(true);
      const shortcuts: KeyboardShortcutBase[] = [{ key: "x", ctrl: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => () => {},
          isAllowedInInput: customIsAllowed,
        })
      );

      act(() => {
        const event = createKeyboardEvent("x", { ctrlKey: true });
        Object.defineProperty(event, "target", { value: inputElement });
        window.dispatchEvent(event);
      });

      expect(customIsAllowed).toHaveBeenCalledWith(
        expect.objectContaining({ key: "x", ctrl: true }),
        expect.any(KeyboardEvent)
      );
    });
  });

  describe("transformForMatching", () => {
    it("transforms shortcut before matching", () => {
      const action = jest.fn();
      const shortcuts = [{ id: "delete", code: "Delete" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
          // Transform to use code instead of key for matching
          transformForMatching: (s) => ({ code: s.code }),
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("Delete", { code: "Delete" }));
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("passes original shortcut to getAction", () => {
      const getAction = jest.fn().mockReturnValue(() => {});
      const shortcuts = [{ id: "myAction", key: "a" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction,
          transformForMatching: (s) => ({ key: s.key }),
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("a"));
      });

      expect(getAction).toHaveBeenCalledWith(
        expect.objectContaining({ id: "myAction", key: "a" })
      );
    });
  });

  describe("getAction returns undefined", () => {
    it("skips shortcut when no action is returned", () => {
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }, { key: "a" }];
      const actionForA = jest.fn();

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: (shortcut) => {
            if (shortcut.key === "a") return actionForA;
            return undefined; // No action for 'z'
          },
        })
      );

      // 'z' has no action - should be skipped
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });

      expect(actionForA).not.toHaveBeenCalled();

      // 'a' has action - should trigger
      act(() => {
        window.dispatchEvent(createKeyboardEvent("a"));
      });

      expect(actionForA).toHaveBeenCalledTimes(1);
    });

    it("continues to next shortcut when getAction returns undefined", () => {
      const shortcuts: KeyboardShortcutBase[] = [
        { key: "z", ctrl: true },
        { key: "z" }, // Same key but no ctrl
      ];
      const actionWithoutCtrl = jest.fn();

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: (shortcut) => {
            // Only return action for the shortcut without ctrl
            if (!shortcut.ctrl) return actionWithoutCtrl;
            return undefined;
          },
        })
      );

      // Press 'z' without ctrl - first shortcut doesn't match due to modifiers
      // Second shortcut matches
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });

      expect(actionWithoutCtrl).toHaveBeenCalledTimes(1);
    });
  });

  describe("enabled parameter", () => {
    it("defaults to enabled when not specified", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("does NOT set up listeners when enabled is false", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];
      const addEventListenerSpy = jest.spyOn(window, "addEventListener");

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
          enabled: false,
        })
      );

      // Check that keydown listener was NOT added
      const keydownCalls = addEventListenerSpy.mock.calls.filter(
        (call) => call[0] === "keydown"
      );
      expect(keydownCalls).toHaveLength(0);

      // Shortcut should NOT work
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });

      expect(action).not.toHaveBeenCalled();

      addEventListenerSpy.mockRestore();
    });

    it("respects enabled parameter changes from false to true", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      const { rerender } = renderHook(
        ({ enabled }) =>
          useKeyboardShortcutsBase({
            shortcuts,
            getAction: () => action,
            enabled,
          }),
        { initialProps: { enabled: false } }
      );

      // Shortcut should NOT work while disabled
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });
      expect(action).not.toHaveBeenCalled();

      // Enable the hook
      rerender({ enabled: true });

      // Shortcut should work now
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });
      expect(action).toHaveBeenCalledTimes(1);
    });

    it("respects enabled parameter changes from true to false", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      const { rerender } = renderHook(
        ({ enabled }) =>
          useKeyboardShortcutsBase({
            shortcuts,
            getAction: () => action,
            enabled,
          }),
        { initialProps: { enabled: true } }
      );

      // Shortcut should work while enabled
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });
      expect(action).toHaveBeenCalledTimes(1);

      // Disable the hook
      rerender({ enabled: false });

      // Shortcut should NOT work now
      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });
      expect(action).toHaveBeenCalledTimes(1); // Still 1
    });
  });

  describe("event prevention", () => {
    it("calls preventDefault when shortcut matches and action exists", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "s", ctrl: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      const event = createKeyboardEvent("s", { ctrlKey: true });
      const preventDefaultSpy = jest.spyOn(event, "preventDefault");

      act(() => {
        window.dispatchEvent(event);
      });

      expect(preventDefaultSpy).toHaveBeenCalledTimes(1);
    });

    it("does NOT call preventDefault when shortcut does not match", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "s", ctrl: true }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      const event = createKeyboardEvent("a", { ctrlKey: true });
      const preventDefaultSpy = jest.spyOn(event, "preventDefault");

      act(() => {
        window.dispatchEvent(event);
      });

      expect(preventDefaultSpy).not.toHaveBeenCalled();
    });

    it("does NOT call preventDefault when getAction returns undefined", () => {
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => undefined,
        })
      );

      const event = createKeyboardEvent("z");
      const preventDefaultSpy = jest.spyOn(event, "preventDefault");

      act(() => {
        window.dispatchEvent(event);
      });

      expect(preventDefaultSpy).not.toHaveBeenCalled();
    });
  });

  describe("cleanup", () => {
    it("removes event listeners on unmount", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];
      const removeEventListenerSpy = jest.spyOn(window, "removeEventListener");

      const { unmount } = renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "keydown",
        expect.any(Function)
      );

      removeEventListenerSpy.mockRestore();
    });

    it("does not respond to events after unmount", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      const { unmount } = renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      unmount();

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });

      expect(action).not.toHaveBeenCalled();
    });

    it("removes event listeners when enabled changes to false", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];
      const removeEventListenerSpy = jest.spyOn(window, "removeEventListener");

      const { rerender } = renderHook(
        ({ enabled }) =>
          useKeyboardShortcutsBase({
            shortcuts,
            getAction: () => action,
            enabled,
          }),
        { initialProps: { enabled: true } }
      );

      removeEventListenerSpy.mockClear();

      rerender({ enabled: false });

      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "keydown",
        expect.any(Function)
      );

      removeEventListenerSpy.mockRestore();
    });
  });

  describe("custom target element", () => {
    let targetElement: HTMLDivElement;

    beforeEach(() => {
      targetElement = document.createElement("div");
      document.body.appendChild(targetElement);
    });

    afterEach(() => {
      document.body.removeChild(targetElement);
    });

    it("attaches listeners to custom target element", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];
      const addEventListenerSpy = jest.spyOn(targetElement, "addEventListener");

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
          target: targetElement,
        })
      );

      expect(addEventListenerSpy).toHaveBeenCalledWith(
        "keydown",
        expect.any(Function)
      );

      addEventListenerSpy.mockRestore();
    });

    it("responds to events on custom target element", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
          target: targetElement,
        })
      );

      act(() => {
        targetElement.dispatchEvent(createKeyboardEvent("z"));
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("does NOT respond to events on window when using custom target", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
          target: targetElement,
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });

      // Event on window should not trigger action when target is custom element
      // unless it bubbles - depends on implementation
      // In this case, window dispatched events don't reach target element
      expect(action).not.toHaveBeenCalled();
    });

    it("removes listeners from custom target on unmount", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];
      const removeEventListenerSpy = jest.spyOn(targetElement, "removeEventListener");

      const { unmount } = renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
          target: targetElement,
        })
      );

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "keydown",
        expect.any(Function)
      );

      removeEventListenerSpy.mockRestore();
    });
  });

  describe("ref updates", () => {
    it("uses updated shortcuts after re-render", () => {
      const actionA = jest.fn();
      const actionB = jest.fn();

      const { rerender } = renderHook(
        ({ shortcuts }) =>
          useKeyboardShortcutsBase({
            shortcuts,
            getAction: (s) => (s.key === "a" ? actionA : actionB),
          }),
        { initialProps: { shortcuts: [{ key: "a" }] as KeyboardShortcutBase[] } }
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("a"));
      });
      expect(actionA).toHaveBeenCalledTimes(1);

      // Update shortcuts
      rerender({ shortcuts: [{ key: "b" }] });

      act(() => {
        window.dispatchEvent(createKeyboardEvent("a"));
      });
      expect(actionA).toHaveBeenCalledTimes(1); // Should not increase

      act(() => {
        window.dispatchEvent(createKeyboardEvent("b"));
      });
      expect(actionB).toHaveBeenCalledTimes(1);
    });

    it("uses updated getAction after re-render", () => {
      const action1 = jest.fn();
      const action2 = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ key: "z" }];

      const { rerender } = renderHook(
        ({ getAction }) =>
          useKeyboardShortcutsBase({
            shortcuts,
            getAction,
          }),
        { initialProps: { getAction: () => action1 } }
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });
      expect(action1).toHaveBeenCalledTimes(1);
      expect(action2).not.toHaveBeenCalled();

      // Update getAction
      rerender({ getAction: () => action2 });

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z"));
      });
      expect(action1).toHaveBeenCalledTimes(1); // Should not increase
      expect(action2).toHaveBeenCalledTimes(1);
    });
  });

  describe("code-based matching", () => {
    it("matches shortcuts using code property", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ code: "KeyZ" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("z", { code: "KeyZ" }));
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("matches special keys using code property", () => {
      const action = jest.fn();
      const shortcuts: KeyboardShortcutBase[] = [{ code: "Delete" }];

      renderHook(() =>
        useKeyboardShortcutsBase({
          shortcuts,
          getAction: () => action,
        })
      );

      act(() => {
        window.dispatchEvent(createKeyboardEvent("Delete", { code: "Delete" }));
      });

      expect(action).toHaveBeenCalledTimes(1);
    });
  });
});

/*
 * The page's shortcuts listen on the window, after whatever has focus. A grid
 * that moves by a row on ArrowDown, a button that takes Space, say so by
 * preventing the key's default; the page ran its own shortcut for the same key
 * on top, so one press did two things.
 */
describe("a key that a focused control has already taken", () => {
  it("is not also a page shortcut", () => {
    const action = jest.fn();
    renderHook(() => useKeyboardShortcutsBase({ shortcuts: [{ key: "ArrowDown" }], getAction: () => action }));
    const grid = document.createElement("div");
    document.body.appendChild(grid);
    grid.addEventListener("keydown", (event) => event.preventDefault());

    act(() => {
      grid.dispatchEvent(createKeyboardEvent("ArrowDown"));
    });

    expect(action).not.toHaveBeenCalled();
    grid.remove();
  });

  it("is a page shortcut when the control it came from leaves it alone", () => {
    const action = jest.fn();
    renderHook(() => useKeyboardShortcutsBase({ shortcuts: [{ key: "ArrowDown" }], getAction: () => action }));
    const panel = document.createElement("div");
    document.body.appendChild(panel);

    act(() => {
      panel.dispatchEvent(createKeyboardEvent("ArrowDown"));
    });

    expect(action).toHaveBeenCalledTimes(1);
    panel.remove();
  });
});

describe("useKeyboardShortcutsWithActions", () => {
  it("triggers action from shortcut with inline action", () => {
    const action = jest.fn();
    const shortcuts: ShortcutWithAction[] = [{ key: "z", ctrl: true, action }];

    renderHook(() => useKeyboardShortcutsWithActions(shortcuts));

    act(() => {
      window.dispatchEvent(createKeyboardEvent("z", { ctrlKey: true }));
    });

    expect(action).toHaveBeenCalledTimes(1);
  });

  it("handles multiple shortcuts with different actions", () => {
    const undoAction = jest.fn();
    const redoAction = jest.fn();
    const shortcuts: ShortcutWithAction[] = [
      { key: "z", ctrl: true, action: undoAction },
      { key: "y", ctrl: true, action: redoAction },
    ];

    renderHook(() => useKeyboardShortcutsWithActions(shortcuts));

    act(() => {
      window.dispatchEvent(createKeyboardEvent("z", { ctrlKey: true }));
    });
    expect(undoAction).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(createKeyboardEvent("y", { ctrlKey: true }));
    });
    expect(redoAction).toHaveBeenCalledTimes(1);
  });

  it("respects enabled option", () => {
    const action = jest.fn();
    const shortcuts: ShortcutWithAction[] = [{ key: "z", action }];

    renderHook(() => useKeyboardShortcutsWithActions(shortcuts, { enabled: false }));

    act(() => {
      window.dispatchEvent(createKeyboardEvent("z"));
    });

    expect(action).not.toHaveBeenCalled();
  });

  it("uses custom target element", () => {
    const targetElement = document.createElement("div");
    document.body.appendChild(targetElement);

    const action = jest.fn();
    const shortcuts: ShortcutWithAction[] = [{ key: "z", action }];

    renderHook(() =>
      useKeyboardShortcutsWithActions(shortcuts, { target: targetElement })
    );

    act(() => {
      targetElement.dispatchEvent(createKeyboardEvent("z"));
    });

    expect(action).toHaveBeenCalledTimes(1);

    document.body.removeChild(targetElement);
  });

  it("defaults enabled to true when not specified", () => {
    const action = jest.fn();
    const shortcuts: ShortcutWithAction[] = [{ key: "z", action }];

    renderHook(() => useKeyboardShortcutsWithActions(shortcuts));

    act(() => {
      window.dispatchEvent(createKeyboardEvent("z"));
    });

    expect(action).toHaveBeenCalledTimes(1);
  });
});

describe("helper functions", () => {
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
      // Use mock because JSDOM doesn't fully support isContentEditable
      const div = createContentEditableElement();
      expect(isInputField(div)).toBe(true);
    });

    it("returns falsy for regular div element", () => {
      const div = document.createElement("div");
      // In JSDOM, isContentEditable is undefined for regular divs
      // The function returns the falsy result of the OR expression
      expect(isInputField(div)).toBeFalsy();
    });

    it("returns false for null", () => {
      expect(isInputField(null)).toBe(false);
    });
  });

  describe("behind a modal dialog", () => {
    // An editor's shortcuts listen on the window. A key pressed in a dialog
    // that is open over the editor bubbles up to them: with a confirmation on
    // screen, "i" inverted the character behind it and Ctrl+Z undid bytes
    // behind "Reset?".
    function modalWithButton(attributes: Record<string, string>) {
      const dialog = document.createElement("div");
      for (const [name, value] of Object.entries(attributes)) dialog.setAttribute(name, value);
      const button = document.createElement("button");
      dialog.appendChild(button);
      document.body.appendChild(dialog);
      return { dialog, button };
    }

    it("ignores a key pressed inside a modal dialog", () => {
      const action = jest.fn();
      renderHook(() => useKeyboardShortcutsBase({ shortcuts: [{ key: "i" }, { key: "z", ctrl: true }], getAction: () => action }));
      const { dialog, button } = modalWithButton({ role: "alertdialog", "aria-modal": "true" });

      act(() => {
        button.dispatchEvent(createKeyboardEvent("i"));
        button.dispatchEvent(createKeyboardEvent("z", { ctrlKey: true }));
      });

      expect(action).not.toHaveBeenCalled();
      dialog.remove();
    });

    it("leaves such a key to the dialog: it is not swallowed", () => {
      renderHook(() => useKeyboardShortcutsBase({ shortcuts: [{ key: "Escape" }], getAction: () => jest.fn() }));
      const { dialog, button } = modalWithButton({ role: "dialog", "aria-modal": "true" });
      const event = createKeyboardEvent("Escape");

      act(() => {
        button.dispatchEvent(event);
      });

      expect(event.defaultPrevented).toBe(false);
      dialog.remove();
    });

    it("still handles a key pressed in a panel that is not modal", () => {
      const action = jest.fn();
      renderHook(() => useKeyboardShortcutsBase({ shortcuts: [{ key: "i" }], getAction: () => action }));
      const { dialog, button } = modalWithButton({ role: "dialog" });

      act(() => {
        button.dispatchEvent(createKeyboardEvent("i"));
      });

      expect(action).toHaveBeenCalledTimes(1);
      dialog.remove();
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

    it("returns false when no modifier is pressed", () => {
      const event = createKeyboardEvent("z");
      expect(hasAllowingModifier(event)).toBe(false);
    });

    it("returns false when only shift is pressed", () => {
      const event = createKeyboardEvent("z", { shiftKey: true });
      expect(hasAllowingModifier(event)).toBe(false);
    });

    it("returns false when only alt is pressed", () => {
      const event = createKeyboardEvent("z", { altKey: true });
      expect(hasAllowingModifier(event)).toBe(false);
    });
  });

  describe("matchesShortcut", () => {
    it("matches by key (case-insensitive)", () => {
      const shortcut: KeyboardShortcutBase = { key: "z" };

      expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(true);
      expect(matchesShortcut(shortcut, createKeyboardEvent("Z"))).toBe(true);
    });

    it("matches by code", () => {
      const shortcut: KeyboardShortcutBase = { code: "KeyZ" };

      expect(
        matchesShortcut(shortcut, createKeyboardEvent("z", { code: "KeyZ" }))
      ).toBe(true);
    });

    it("requires ctrl modifier when specified", () => {
      const shortcut: KeyboardShortcutBase = { key: "z", ctrl: true };

      expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(false);
      expect(
        matchesShortcut(shortcut, createKeyboardEvent("z", { ctrlKey: true }))
      ).toBe(true);
    });

    it("requires shift modifier when specified", () => {
      const shortcut: KeyboardShortcutBase = { key: "z", shift: true };

      expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(false);
      expect(
        matchesShortcut(shortcut, createKeyboardEvent("z", { shiftKey: true }))
      ).toBe(true);
    });

    it("requires alt modifier when specified", () => {
      const shortcut: KeyboardShortcutBase = { key: "z", alt: true };

      expect(matchesShortcut(shortcut, createKeyboardEvent("z"))).toBe(false);
      expect(
        matchesShortcut(shortcut, createKeyboardEvent("z", { altKey: true }))
      ).toBe(true);
    });

    it("rejects when extra modifiers are present", () => {
      const shortcut: KeyboardShortcutBase = { key: "z" };

      expect(
        matchesShortcut(shortcut, createKeyboardEvent("z", { ctrlKey: true }))
      ).toBe(false);
    });

    it("returns false when key does not match", () => {
      const shortcut: KeyboardShortcutBase = { key: "z" };

      expect(matchesShortcut(shortcut, createKeyboardEvent("a"))).toBe(false);
    });
  });
});
