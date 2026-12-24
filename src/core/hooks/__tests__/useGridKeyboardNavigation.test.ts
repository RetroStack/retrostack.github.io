import { renderHook, act } from "@testing-library/react";
import { useGridKeyboardNavigation } from "@/core/hooks/useGridKeyboardNavigation";
import { createRef, type KeyboardEvent as ReactKeyboardEvent } from "react";

/**
 * Helper to create a mock React KeyboardEvent
 */
const createKeyboardEvent = (
  key: string,
  options: Partial<{
    shiftKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    metaKey: boolean;
    target: HTMLElement;
  }> = {}
): ReactKeyboardEvent<HTMLDivElement> => {
  const preventDefault = jest.fn();
  const event = {
    key,
    shiftKey: options.shiftKey ?? false,
    ctrlKey: options.ctrlKey ?? false,
    altKey: options.altKey ?? false,
    metaKey: options.metaKey ?? false,
    target: options.target ?? document.createElement("div"),
    preventDefault,
    stopPropagation: jest.fn(),
    nativeEvent: new KeyboardEvent("keydown", { key }),
  } as unknown as ReactKeyboardEvent<HTMLDivElement>;

  return event;
};

/**
 * Helper to create a container with grid items
 */
const createGridContainer = (itemCount: number, itemSelector = '[role="option"]'): HTMLDivElement => {
  const container = document.createElement("div");
  for (let i = 0; i < itemCount; i++) {
    const item = document.createElement("div");
    item.setAttribute("role", "option");
    item.tabIndex = 0;
    item.textContent = `Item ${i}`;
    container.appendChild(item);
  }
  return container;
};

describe("useGridKeyboardNavigation", () => {
  describe("arrow key navigation", () => {
    it("navigates right with ArrowRight", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight"));
      });

      expect(onNavigate).toHaveBeenCalledWith(6, false);
    });

    it("navigates left with ArrowLeft", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowLeft"));
      });

      expect(onNavigate).toHaveBeenCalledWith(4, false);
    });

    it("navigates down with ArrowDown", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown"));
      });

      expect(onNavigate).toHaveBeenCalledWith(13, false);
    });

    it("navigates up with ArrowUp", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 13,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowUp"));
      });

      expect(onNavigate).toHaveBeenCalledWith(5, false);
    });
  });

  describe("boundary handling", () => {
    it("does NOT navigate beyond right edge", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 23, // Last item
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("does NOT navigate beyond left edge", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 0, // First item
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowLeft"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("does NOT navigate when ArrowUp at top row would stay at same position", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 3, // Top row, column 3
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowUp"));
      });

      // The hook calculates the same position (column 3 in first row), so no navigation
      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("navigates to first column when ArrowUp from second row", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 11, // Second row, column 3
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowUp"));
      });

      // Goes from index 11 to index 3 (same column, previous row)
      expect(onNavigate).toHaveBeenCalledWith(3, false);
    });

    it("handles ArrowDown at bottom row going to last item in column", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 20, // 3 full rows of 8, partial 4th row with 4 items
          columns: 8,
          currentIndex: 16, // First item in last row
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown"));
      });

      // No more items below, should not navigate
      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("handles ArrowDown when next row is partial", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 20, // 3 full rows of 8, partial 4th row with items 16-19
          columns: 8,
          currentIndex: 11, // Second row, index 11 (column 3)
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown"));
      });

      // Should go to index 19 (11 + 8 = 19)
      expect(onNavigate).toHaveBeenCalledWith(19, false);
    });

    it("handles ArrowDown from row above partial last row", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 20, // Items 0-19, columns 8
          columns: 8,
          currentIndex: 13, // Second row, column 5, next would be 21 which doesn't exist
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown"));
      });

      // Index 21 doesn't exist, should go to last item (19)
      expect(onNavigate).toHaveBeenCalledWith(19, false);
    });
  });

  describe("Home and End navigation", () => {
    it("navigates to first item with Home", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 15,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("Home"));
      });

      expect(onNavigate).toHaveBeenCalledWith(0, false);
    });

    it("navigates to last item with End", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("End"));
      });

      expect(onNavigate).toHaveBeenCalledWith(23, false);
    });

    it("does NOT call onNavigate when already at first item and Home pressed", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 0,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("Home"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("does NOT call onNavigate when already at last item and End pressed", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 23,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("End"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });
  });

  describe("PageUp and PageDown navigation", () => {
    it("navigates up by pageSize with PageUp", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8,
          currentIndex: 40,
          onNavigate,
          pageSize: 16,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageUp"));
      });

      expect(onNavigate).toHaveBeenCalledWith(24, false); // 40 - 16
    });

    it("navigates down by pageSize with PageDown", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8,
          currentIndex: 20,
          onNavigate,
          pageSize: 16,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageDown"));
      });

      expect(onNavigate).toHaveBeenCalledWith(36, false); // 20 + 16
    });

    it("clamps PageUp to first item", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8,
          currentIndex: 5,
          onNavigate,
          pageSize: 16,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageUp"));
      });

      expect(onNavigate).toHaveBeenCalledWith(0, false);
    });

    it("clamps PageDown to last item", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8,
          currentIndex: 60,
          onNavigate,
          pageSize: 16,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageDown"));
      });

      expect(onNavigate).toHaveBeenCalledWith(63, false); // Last item
    });
  });

  describe("default pageSize", () => {
    it("uses columns * 3 as default pageSize", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8, // Default pageSize should be 24
          currentIndex: 30,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageDown"));
      });

      expect(onNavigate).toHaveBeenCalledWith(54, false); // 30 + 24
    });

    it("uses columns * 3 for PageUp as default", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 4, // Default pageSize should be 12
          currentIndex: 30,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageUp"));
      });

      expect(onNavigate).toHaveBeenCalledWith(18, false); // 30 - 12
    });
  });

  describe("custom pageSize", () => {
    it("uses custom pageSize for PageDown", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 100,
          columns: 10,
          currentIndex: 25,
          onNavigate,
          pageSize: 50,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageDown"));
      });

      expect(onNavigate).toHaveBeenCalledWith(75, false); // 25 + 50
    });

    it("uses custom pageSize for PageUp", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 100,
          columns: 10,
          currentIndex: 75,
          onNavigate,
          pageSize: 50,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageUp"));
      });

      expect(onNavigate).toHaveBeenCalledWith(25, false); // 75 - 50
    });
  });

  describe("shift key handling", () => {
    it("passes shiftKey=true to onNavigate when shift is held", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight", { shiftKey: true }));
      });

      expect(onNavigate).toHaveBeenCalledWith(6, true);
    });

    it("passes shiftKey=false when shift is not held", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight", { shiftKey: false }));
      });

      expect(onNavigate).toHaveBeenCalledWith(6, false);
    });

    it("passes shiftKey with Home navigation", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 15,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("Home", { shiftKey: true }));
      });

      expect(onNavigate).toHaveBeenCalledWith(0, true);
    });

    it("passes shiftKey with End navigation", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("End", { shiftKey: true }));
      });

      expect(onNavigate).toHaveBeenCalledWith(23, true);
    });

    it("passes shiftKey with PageUp navigation", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8,
          currentIndex: 40,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageUp", { shiftKey: true }));
      });

      expect(onNavigate).toHaveBeenCalledWith(16, true); // 40 - 24 (default pageSize)
    });

    it("passes shiftKey with PageDown navigation", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8,
          currentIndex: 20,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageDown", { shiftKey: true }));
      });

      expect(onNavigate).toHaveBeenCalledWith(44, true); // 20 + 24 (default pageSize)
    });
  });

  describe("input field skipping", () => {
    it("ignores navigation when focused on input element", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const inputElement = document.createElement("input");

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight", { target: inputElement }));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("ignores navigation when focused on textarea element", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const textareaElement = document.createElement("textarea");

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown", { target: textareaElement }));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    // The grid kept its own list of what a field is, which was shorter than the site's:
    // the arrows in a list box or in editable text moved the grid's cursor instead.
    it.each([
      ["a select", () => document.createElement("select")],
      [
        "editable text",
        () => {
          const editable = document.createElement("div");
          // jsdom does not work this out from the attribute.
          Object.defineProperty(editable, "isContentEditable", { value: true });
          return editable;
        },
      ],
    ])("ignores navigation when focused on %s", (_name, make) => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );
      const event = createKeyboardEvent("ArrowDown", { target: make() });

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(onNavigate).not.toHaveBeenCalled();
      // The key is left for the control to act on.
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("processes navigation on regular div elements", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const divElement = document.createElement("div");

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight", { target: divElement }));
      });

      expect(onNavigate).toHaveBeenCalledWith(6, false);
    });

    it("processes navigation on button elements", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const buttonElement = document.createElement("button");

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowLeft", { target: buttonElement }));
      });

      expect(onNavigate).toHaveBeenCalledWith(4, false);
    });
  });

  describe("focusItem function", () => {
    it("focuses item at given index", () => {
      const containerRef = createRef<HTMLDivElement>();
      const container = createGridContainer(8);
      document.body.appendChild(container);
      (containerRef as { current: HTMLDivElement }).current = container;

      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 8,
          columns: 4,
          currentIndex: 0,
          onNavigate,
          containerRef,
        })
      );

      const focusSpy = jest.spyOn(container.children[3] as HTMLElement, "focus");

      act(() => {
        result.current.focusItem(3);
      });

      expect(focusSpy).toHaveBeenCalled();

      document.body.removeChild(container);
    });

    it("does nothing when containerRef is null", () => {
      const containerRef = createRef<HTMLDivElement>();
      // containerRef.current is null by default

      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 8,
          columns: 4,
          currentIndex: 0,
          onNavigate,
          containerRef,
        })
      );

      // Should not throw
      act(() => {
        result.current.focusItem(3);
      });
    });

    it("does nothing when index is out of bounds", () => {
      const containerRef = createRef<HTMLDivElement>();
      const container = createGridContainer(4);
      document.body.appendChild(container);
      (containerRef as { current: HTMLDivElement }).current = container;

      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 4,
          columns: 4,
          currentIndex: 0,
          onNavigate,
          containerRef,
        })
      );

      // Should not throw when index is out of bounds
      act(() => {
        result.current.focusItem(10);
      });

      document.body.removeChild(container);
    });

    it("automatically focuses item after navigation", () => {
      const containerRef = createRef<HTMLDivElement>();
      const container = createGridContainer(8);
      document.body.appendChild(container);
      (containerRef as { current: HTMLDivElement }).current = container;

      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 8,
          columns: 4,
          currentIndex: 0,
          onNavigate,
          containerRef,
        })
      );

      const focusSpy = jest.spyOn(container.children[1] as HTMLElement, "focus");

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight"));
      });

      expect(focusSpy).toHaveBeenCalled();

      document.body.removeChild(container);
    });
  });

  describe("containerRef behavior", () => {
    it("returns provided containerRef when passed", () => {
      const externalRef = createRef<HTMLDivElement>();
      const onNavigate = jest.fn();

      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 8,
          columns: 4,
          currentIndex: 0,
          onNavigate,
          containerRef: externalRef,
        })
      );

      expect(result.current.containerRef).toBe(externalRef);
    });

    it("creates internal ref when containerRef not provided", () => {
      const onNavigate = jest.fn();

      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 8,
          columns: 4,
          currentIndex: 0,
          onNavigate,
        })
      );

      expect(result.current.containerRef).toBeDefined();
      expect(result.current.containerRef.current).toBeNull();
    });

    it("internal ref is stable across re-renders", () => {
      const onNavigate = jest.fn();

      const { result, rerender } = renderHook(
        ({ currentIndex }) =>
          useGridKeyboardNavigation({
            itemCount: 8,
            columns: 4,
            currentIndex,
            onNavigate,
          }),
        { initialProps: { currentIndex: 0 } }
      );

      const initialRef = result.current.containerRef;

      rerender({ currentIndex: 5 });

      expect(result.current.containerRef).toBe(initialRef);
    });
  });

  describe("custom itemSelector", () => {
    it("uses custom itemSelector for focusItem", () => {
      const containerRef = createRef<HTMLDivElement>();
      const container = document.createElement("div");

      for (let i = 0; i < 4; i++) {
        const item = document.createElement("div");
        item.className = "grid-cell";
        item.tabIndex = 0;
        container.appendChild(item);
      }

      document.body.appendChild(container);
      (containerRef as { current: HTMLDivElement }).current = container;

      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 4,
          columns: 2,
          currentIndex: 0,
          onNavigate,
          containerRef,
          itemSelector: ".grid-cell",
        })
      );

      const focusSpy = jest.spyOn(container.children[2] as HTMLElement, "focus");

      act(() => {
        result.current.focusItem(2);
      });

      expect(focusSpy).toHaveBeenCalled();

      document.body.removeChild(container);
    });

    it("uses default itemSelector [role=\"option\"] when not specified", () => {
      const containerRef = createRef<HTMLDivElement>();
      const container = createGridContainer(4);
      document.body.appendChild(container);
      (containerRef as { current: HTMLDivElement }).current = container;

      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 4,
          columns: 2,
          currentIndex: 0,
          onNavigate,
          containerRef,
        })
      );

      const focusSpy = jest.spyOn(container.children[1] as HTMLElement, "focus");

      act(() => {
        result.current.focusItem(1);
      });

      expect(focusSpy).toHaveBeenCalled();

      document.body.removeChild(container);
    });
  });

  describe("empty grid handling", () => {
    it("does not navigate when itemCount is 0", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 0,
          columns: 8,
          currentIndex: 0,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("does not navigate with Home when itemCount is 0", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 0,
          columns: 8,
          currentIndex: 0,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("Home"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("does not navigate with End when itemCount is 0", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 0,
          columns: 8,
          currentIndex: 0,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("End"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("does not navigate with PageDown when itemCount is 0", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 0,
          columns: 8,
          currentIndex: 0,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("PageDown"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });
  });

  describe("preventDefault behavior", () => {
    it("calls preventDefault on navigation keys when navigation occurs", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("ArrowRight");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).toHaveBeenCalled();
    });

    it("calls preventDefault on Home key", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("Home");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).toHaveBeenCalled();
    });

    it("calls preventDefault on End key", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("End");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).toHaveBeenCalled();
    });

    it("calls preventDefault on PageUp key", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8,
          currentIndex: 40,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("PageUp");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).toHaveBeenCalled();
    });

    it("calls preventDefault on PageDown key", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 64,
          columns: 8,
          currentIndex: 20,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("PageDown");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).toHaveBeenCalled();
    });

    it("does NOT call preventDefault when navigation does not occur", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 23, // Last item
          onNavigate,
        })
      );

      const event = createKeyboardEvent("ArrowRight");

      act(() => {
        result.current.handleKeyDown(event);
      });

      // No navigation occurs (at boundary), so preventDefault should not be called
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("does NOT call preventDefault for input elements", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const inputElement = document.createElement("input");
      const event = createKeyboardEvent("ArrowRight", { target: inputElement });

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).not.toHaveBeenCalled();
    });
  });

  describe("non-navigation keys", () => {
    it("ignores letter keys", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("a");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(onNavigate).not.toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("ignores Enter key", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("Enter");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(onNavigate).not.toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("ignores Escape key", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("Escape");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(onNavigate).not.toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("ignores Tab key", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("Tab");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(onNavigate).not.toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("ignores Space key", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent(" ");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(onNavigate).not.toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("ignores number keys", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      const event = createKeyboardEvent("5");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(onNavigate).not.toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });
  });

  describe("single item grid", () => {
    it("does not navigate when grid has only one item", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 1,
          columns: 8,
          currentIndex: 0,
          onNavigate,
        })
      );

      const keys = ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"];

      keys.forEach((key) => {
        act(() => {
          result.current.handleKeyDown(createKeyboardEvent(key));
        });
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("Home and End do not navigate when grid has one item", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 1,
          columns: 8,
          currentIndex: 0,
          onNavigate,
        })
      );

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("Home"));
      });

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("End"));
      });

      expect(onNavigate).not.toHaveBeenCalled();
    });
  });

  describe("handleKeyDown return function", () => {
    it("returns handleKeyDown that can be used as event handler", () => {
      const onNavigate = jest.fn();
      const { result } = renderHook(() =>
        useGridKeyboardNavigation({
          itemCount: 24,
          columns: 8,
          currentIndex: 5,
          onNavigate,
        })
      );

      expect(typeof result.current.handleKeyDown).toBe("function");
    });
  });

  describe("re-render behavior", () => {
    it("uses updated currentIndex after re-render", () => {
      const onNavigate = jest.fn();

      const { result, rerender } = renderHook(
        ({ currentIndex }) =>
          useGridKeyboardNavigation({
            itemCount: 24,
            columns: 8,
            currentIndex,
            onNavigate,
          }),
        { initialProps: { currentIndex: 5 } }
      );

      rerender({ currentIndex: 10 });

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight"));
      });

      expect(onNavigate).toHaveBeenCalledWith(11, false); // 10 + 1
    });

    it("uses updated itemCount after re-render for End navigation", () => {
      const onNavigate = jest.fn();

      const { result, rerender } = renderHook(
        ({ itemCount }) =>
          useGridKeyboardNavigation({
            itemCount,
            columns: 8,
            currentIndex: 10, // Not at the end
            onNavigate,
          }),
        { initialProps: { itemCount: 24 } }
      );

      rerender({ itemCount: 30 });

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("End"));
      });

      // New last item is 29 (itemCount 30 - 1)
      expect(onNavigate).toHaveBeenCalledWith(29, false);
    });

    it("uses updated columns after re-render", () => {
      const onNavigate = jest.fn();

      const { result, rerender } = renderHook(
        ({ columns }) =>
          useGridKeyboardNavigation({
            itemCount: 24,
            columns,
            currentIndex: 5,
            onNavigate,
          }),
        { initialProps: { columns: 8 } }
      );

      rerender({ columns: 4 });

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown"));
      });

      expect(onNavigate).toHaveBeenCalledWith(9, false); // 5 + 4 (new columns)
    });

    it("uses updated onNavigate callback after re-render", () => {
      const onNavigate1 = jest.fn();
      const onNavigate2 = jest.fn();

      const { result, rerender } = renderHook(
        ({ onNavigate }) =>
          useGridKeyboardNavigation({
            itemCount: 24,
            columns: 8,
            currentIndex: 5,
            onNavigate,
          }),
        { initialProps: { onNavigate: onNavigate1 } }
      );

      rerender({ onNavigate: onNavigate2 });

      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowRight"));
      });

      expect(onNavigate1).not.toHaveBeenCalled();
      expect(onNavigate2).toHaveBeenCalledWith(6, false);
    });
  });
});
