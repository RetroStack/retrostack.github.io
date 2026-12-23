import { renderHook, act } from "@testing-library/react";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";

describe("useFocusTrap", () => {
  let container: HTMLDivElement;
  let previouslyFocused: HTMLButtonElement;

  // Helper to make an element appear "visible" by mocking offsetParent
  // In jsdom, offsetParent is always null, but the hook checks it to filter visible elements
  const makeVisible = (element: HTMLElement) => {
    Object.defineProperty(element, "offsetParent", {
      get: () => document.body,
      configurable: true,
    });
  };

  // Helper to create focusable elements
  const createFocusableElements = () => {
    const button1 = document.createElement("button");
    button1.textContent = "First Button";
    button1.setAttribute("data-testid", "first-button");
    makeVisible(button1);

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Text Input";
    input.setAttribute("data-testid", "input");
    makeVisible(input);

    const button2 = document.createElement("button");
    button2.textContent = "Last Button";
    button2.setAttribute("data-testid", "last-button");
    makeVisible(button2);

    return { button1, input, button2 };
  };

  beforeEach(() => {
    // Mock requestAnimationFrame
    jest.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 0;
    });

    // Create container
    container = document.createElement("div");
    container.setAttribute("data-testid", "focus-trap-container");
    document.body.appendChild(container);

    // Create previously focused element (outside trap)
    previouslyFocused = document.createElement("button");
    previouslyFocused.textContent = "Outside Button";
    previouslyFocused.setAttribute("data-testid", "outside-button");
    makeVisible(previouslyFocused);
    document.body.appendChild(previouslyFocused);
    previouslyFocused.focus();
  });

  afterEach(() => {
    document.body.removeChild(container);
    document.body.removeChild(previouslyFocused);
    jest.restoreAllMocks();
  });

  describe("returns ref", () => {
    it("returns a valid ref object", () => {
      const { result } = renderHook(() => useFocusTrap({ isActive: false }));

      expect(result.current).toHaveProperty("current");
      expect(result.current.current).toBeNull();
    });

    it("ref can be assigned to an element", () => {
      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: false }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      expect(result.current.current).toBe(container);
    });
  });

  describe("Tab cycling", () => {
    it("cycles focus from last element to first on Tab", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus the last element
      button2.focus();
      expect(document.activeElement).toBe(button2);

      // Press Tab on last element
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(document.activeElement).toBe(button1);
    });

    it("does NOT cycle focus when Tab is pressed on non-last element", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus the first element
      button1.focus();
      expect(document.activeElement).toBe(button1);

      // Press Tab on first element (should NOT cycle since not at end)
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should still be on first button (browser handles normal tab navigation)
      expect(document.activeElement).toBe(button1);
    });
  });

  describe("Shift+Tab cycling", () => {
    it("cycles focus from first element to last on Shift+Tab", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus the first element
      button1.focus();
      expect(document.activeElement).toBe(button1);

      // Press Shift+Tab on first element
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(document.activeElement).toBe(button2);
    });

    it("goes to the last element on Shift+Tab from the container itself", () => {
      // A modal's panel takes the focus when its text is clicked. The element
      // before it is on the page behind, which is where Shift+Tab went.
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);
      container.tabIndex = -1;

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      container.focus();
      expect(document.activeElement).toBe(container);

      const event = new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(document.activeElement).toBe(button2);
      expect(event.defaultPrevented).toBe(true);
    });

    it("does NOT cycle focus when Shift+Tab is pressed on non-first element", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus the last element
      button2.focus();
      expect(document.activeElement).toBe(button2);

      // Press Shift+Tab on last element (should NOT cycle since not at start)
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should still be on last button
      expect(document.activeElement).toBe(button2);
    });
  });

  describe("auto-focus", () => {
    it("focuses first focusable element when activated with autoFocus=true (default)", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(button1);
    });

    it("respects autoFocus=false option", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      previouslyFocused.focus();
      expect(document.activeElement).toBe(previouslyFocused);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive, autoFocus: false });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      // Focus should remain on previously focused element
      expect(document.activeElement).toBe(previouslyFocused);
    });
  });

  describe("restore focus", () => {
    it("restores focus to previously focused element when deactivated", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      previouslyFocused.focus();
      expect(document.activeElement).toBe(previouslyFocused);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive, restoreFocus: true });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      // Activate - focus moves to first element
      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(button1);

      // Deactivate - focus should restore
      act(() => {
        rerender({ isActive: false });
      });

      expect(document.activeElement).toBe(previouslyFocused);
    });

    it("respects restoreFocus=false option", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      previouslyFocused.focus();
      expect(document.activeElement).toBe(previouslyFocused);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive, restoreFocus: false });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      // Activate - focus moves to first element
      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(button1);

      // Manually focus input
      input.focus();

      // Deactivate - focus should NOT restore to previouslyFocused
      act(() => {
        rerender({ isActive: false });
      });

      // Focus should remain where it was (input), not restore to previouslyFocused
      expect(document.activeElement).toBe(input);
    });
  });

  describe("not active state", () => {
    it("does nothing when isActive=false", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: false }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus element outside container
      previouslyFocused.focus();
      expect(document.activeElement).toBe(previouslyFocused);

      // Press Tab - should NOT cycle since trap is inactive
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should remain outside
      expect(document.activeElement).toBe(previouslyFocused);
    });

    it("does not auto-focus when isActive=false", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      previouslyFocused.focus();
      expect(document.activeElement).toBe(previouslyFocused);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: false }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus should remain on previously focused element
      expect(document.activeElement).toBe(previouslyFocused);
    });
  });

  describe("empty container", () => {
    it("focuses container if no focusable elements and autoFocus is true", () => {
      // Container has no focusable children
      const nonFocusable = document.createElement("span");
      nonFocusable.textContent = "Non-focusable text";
      container.appendChild(nonFocusable);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(container);
      expect(container.getAttribute("tabindex")).toBe("-1");
    });

    it("does NOT focus container if autoFocus=false", () => {
      // Container has no focusable children
      const nonFocusable = document.createElement("span");
      nonFocusable.textContent = "Non-focusable text";
      container.appendChild(nonFocusable);

      previouslyFocused.focus();

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive, autoFocus: false });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(previouslyFocused);
    });

    it("does nothing on Tab when container has no focusable elements", () => {
      // Container has no focusable children
      const nonFocusable = document.createElement("span");
      nonFocusable.textContent = "Non-focusable text";
      container.appendChild(nonFocusable);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      previouslyFocused.focus();

      // Press Tab
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Nothing should happen since there are no focusable elements
      expect(document.activeElement).toBe(previouslyFocused);
    });
  });

  describe("outside focus handling", () => {
    it("brings focus back to first element if focus escapes container", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus something inside first
      button1.focus();

      // Manually move focus outside the container
      previouslyFocused.focus();
      expect(document.activeElement).toBe(previouslyFocused);

      // Press Tab while focused outside - should bring focus back
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(document.activeElement).toBe(button1);
    });
  });

  describe("cleanup", () => {
    it("removes event listeners on unmount", () => {
      const addEventListenerSpy = jest.spyOn(document, "addEventListener");
      const removeEventListenerSpy = jest.spyOn(document, "removeEventListener");

      const { unmount } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      // Verify keydown listener was added
      expect(addEventListenerSpy).toHaveBeenCalledWith("keydown", expect.any(Function));

      // Unmount
      unmount();

      // Verify keydown listener was removed
      expect(removeEventListenerSpy).toHaveBeenCalledWith("keydown", expect.any(Function));

      addEventListenerSpy.mockRestore();
      removeEventListenerSpy.mockRestore();
    });

    it("does not respond to Tab events after unmount", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      // Use restoreFocus: false to prevent focus restoration on unmount
      // This way we can verify that Tab events are not processed after unmount
      const { result, unmount } = renderHook(() =>
        useFocusTrap<HTMLDivElement>({ isActive: true, restoreFocus: false, autoFocus: false })
      );

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus last element
      button2.focus();
      expect(document.activeElement).toBe(button2);

      // Unmount
      unmount();

      // Try to trigger Tab after unmount
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should remain on last button (no cycling occurred because listeners were removed)
      expect(document.activeElement).toBe(button2);
    });

    it("removes event listeners when isActive changes to false", () => {
      const removeEventListenerSpy = jest.spyOn(document, "removeEventListener");

      const { rerender } = renderHook(
        ({ isActive }) => useFocusTrap<HTMLDivElement>({ isActive }),
        { initialProps: { isActive: true } }
      );

      // Clear spy calls from initial setup
      removeEventListenerSpy.mockClear();

      // Deactivate
      act(() => {
        rerender({ isActive: false });
      });

      // Verify keydown listener was removed
      expect(removeEventListenerSpy).toHaveBeenCalledWith("keydown", expect.any(Function));

      removeEventListenerSpy.mockRestore();
    });
  });

  describe("focusable element filtering", () => {
    it("includes buttons that are not disabled", () => {
      const button = document.createElement("button");
      button.textContent = "Enabled Button";
      makeVisible(button);
      container.appendChild(button);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(button);
    });

    it("excludes disabled buttons", () => {
      const disabledButton = document.createElement("button");
      disabledButton.textContent = "Disabled Button";
      disabledButton.disabled = true;
      makeVisible(disabledButton);

      const enabledButton = document.createElement("button");
      enabledButton.textContent = "Enabled Button";
      makeVisible(enabledButton);

      container.appendChild(disabledButton);
      container.appendChild(enabledButton);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      // Should focus the enabled button, not the disabled one
      expect(document.activeElement).toBe(enabledButton);
    });

    it("includes inputs that are not disabled", () => {
      const input = document.createElement("input");
      input.type = "text";
      makeVisible(input);
      container.appendChild(input);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(input);
    });

    it("excludes disabled inputs", () => {
      const disabledInput = document.createElement("input");
      disabledInput.disabled = true;
      makeVisible(disabledInput);

      const enabledInput = document.createElement("input");
      makeVisible(enabledInput);

      container.appendChild(disabledInput);
      container.appendChild(enabledInput);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(enabledInput);
    });

    it("includes select elements that are not disabled", () => {
      const select = document.createElement("select");
      const option = document.createElement("option");
      option.textContent = "Option 1";
      select.appendChild(option);
      makeVisible(select);
      container.appendChild(select);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(select);
    });

    it("includes textarea elements that are not disabled", () => {
      const textarea = document.createElement("textarea");
      makeVisible(textarea);
      container.appendChild(textarea);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(textarea);
    });

    it("includes anchor elements with href", () => {
      const link = document.createElement("a");
      link.href = "https://example.com";
      link.textContent = "Example Link";
      makeVisible(link);
      container.appendChild(link);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(link);
    });

    it("includes elements with positive tabindex", () => {
      const div = document.createElement("div");
      div.setAttribute("tabindex", "0");
      div.textContent = "Focusable Div";
      makeVisible(div);
      container.appendChild(div);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(div);
    });

    it("excludes elements with tabindex=-1", () => {
      const nonFocusable = document.createElement("div");
      nonFocusable.setAttribute("tabindex", "-1");
      nonFocusable.textContent = "Non-focusable Div";
      makeVisible(nonFocusable);

      const focusable = document.createElement("button");
      focusable.textContent = "Focusable Button";
      makeVisible(focusable);

      container.appendChild(nonFocusable);
      container.appendChild(focusable);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(focusable);
    });

    it("excludes elements with inert attribute", () => {
      const inertButton = document.createElement("button");
      inertButton.setAttribute("inert", "");
      inertButton.textContent = "Inert Button";
      makeVisible(inertButton);

      const normalButton = document.createElement("button");
      normalButton.textContent = "Normal Button";
      makeVisible(normalButton);

      container.appendChild(inertButton);
      container.appendChild(normalButton);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      expect(document.activeElement).toBe(normalButton);
    });

    it("excludes elements with null offsetParent (hidden elements)", () => {
      const hiddenButton = document.createElement("button");
      hiddenButton.textContent = "Hidden Button";
      // Do NOT call makeVisible - offsetParent will be null (jsdom default)

      const visibleButton = document.createElement("button");
      visibleButton.textContent = "Visible Button";
      makeVisible(visibleButton);

      container.appendChild(hiddenButton);
      container.appendChild(visibleButton);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      act(() => {
        rerender({ isActive: true });
      });

      // Should focus the visible button, not the hidden one
      expect(document.activeElement).toBe(visibleButton);
    });
  });

  describe("ignores non-Tab keys", () => {
    it("does nothing for Enter key", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      button2.focus();
      expect(document.activeElement).toBe(button2);

      // Press Enter
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should not change
      expect(document.activeElement).toBe(button2);
    });

    it("does nothing for Escape key", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      button1.focus();
      expect(document.activeElement).toBe(button1);

      // Press Escape
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should not change
      expect(document.activeElement).toBe(button1);
    });

    it("does nothing for arrow keys", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      button1.focus();
      expect(document.activeElement).toBe(button1);

      // Press ArrowDown
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should not change
      expect(document.activeElement).toBe(button1);
    });
  });

  describe("TypeScript generic support", () => {
    it("works with HTMLDivElement", () => {
      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: false }));
      expect(result.current.current).toBeNull();
    });

    it("works with HTMLFormElement", () => {
      const { result } = renderHook(() => useFocusTrap<HTMLFormElement>({ isActive: false }));
      expect(result.current.current).toBeNull();
    });

    it("works with HTMLDialogElement", () => {
      const { result } = renderHook(() => useFocusTrap<HTMLDialogElement>({ isActive: false }));
      expect(result.current.current).toBeNull();
    });

    it("defaults to HTMLDivElement when no generic specified", () => {
      const { result } = renderHook(() => useFocusTrap({ isActive: false }));
      expect(result.current.current).toBeNull();
    });
  });

  describe("edge cases", () => {
    it("handles null ref gracefully", () => {
      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      // Do not assign ref
      expect(result.current.current).toBeNull();

      // Press Tab - should not throw
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // No error should occur
    });

    it("handles rapid activation/deactivation", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { rerender } = renderHook(
        ({ isActive }) => {
          const ref = useFocusTrap<HTMLDivElement>({ isActive });
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = container;
          return ref;
        },
        { initialProps: { isActive: false } }
      );

      // Rapid toggle
      for (let i = 0; i < 10; i++) {
        act(() => {
          rerender({ isActive: true });
        });
        act(() => {
          rerender({ isActive: false });
        });
      }

      // Final activation
      act(() => {
        rerender({ isActive: true });
      });

      // Should still work
      button2.focus();

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(document.activeElement).toBe(button1);
    });

    it("handles single focusable element correctly", () => {
      const button = document.createElement("button");
      button.textContent = "Only Button";
      makeVisible(button);
      container.appendChild(button);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      button.focus();
      expect(document.activeElement).toBe(button);

      // Press Tab - should cycle to same element
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(document.activeElement).toBe(button);

      // Press Shift+Tab - should also cycle to same element
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(document.activeElement).toBe(button);
    });

    it("handles dynamically added focusable elements", () => {
      const button1 = document.createElement("button");
      button1.textContent = "First Button";
      makeVisible(button1);
      container.appendChild(button1);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      button1.focus();

      // Add a new button dynamically
      const button2 = document.createElement("button");
      button2.textContent = "Second Button";
      makeVisible(button2);
      container.appendChild(button2);

      // Tab should now cycle to the new last element
      button2.focus();

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(document.activeElement).toBe(button1);
    });

    it("handles focus cycling with middle element focused", () => {
      const { button1, input, button2 } = createFocusableElements();
      container.appendChild(button1);
      container.appendChild(input);
      container.appendChild(button2);

      const { result } = renderHook(() => useFocusTrap<HTMLDivElement>({ isActive: true }));

      act(() => {
        (result.current as React.MutableRefObject<HTMLDivElement | null>).current = container;
      });

      // Focus the middle element
      input.focus();
      expect(document.activeElement).toBe(input);

      // Press Tab - should NOT cycle since not at end
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should still be on input (browser handles normal navigation)
      expect(document.activeElement).toBe(input);

      // Press Shift+Tab - should NOT cycle since not at start
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Focus should still be on input
      expect(document.activeElement).toBe(input);
    });
  });
});
