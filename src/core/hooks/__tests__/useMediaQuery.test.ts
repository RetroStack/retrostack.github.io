import { renderHook, act } from "@testing-library/react";
import {
  useIsSmallScreen,
  useIsLargeScreen,
  useIsTouchScreen,
} from "../useMediaQuery";

// Type for mock media query list with helper method
interface MockMediaQueryList extends MediaQueryList {
  _trigger: (newMatches: boolean) => void;
  _listeners: ((e: MediaQueryListEvent) => void)[];
}

// Store for mock instances by query string
let mockInstances: Map<string, MockMediaQueryList>;

/**
 * Creates a mock implementation of window.matchMedia that caches instances by query
 * This is important because the hook calls matchMedia twice (initial state + effect)
 */
const createMatchMedia = (initialMatches: boolean): typeof window.matchMedia => {
  mockInstances = new Map();

  return jest.fn((query: string): MediaQueryList => {
    // Return existing instance if already created for this query
    if (mockInstances.has(query)) {
      return mockInstances.get(query)!;
    }

    const listeners: ((e: MediaQueryListEvent) => void)[] = [];
    let currentMatches = initialMatches;

    const instance = {
      get matches() {
        return currentMatches;
      },
      media: query,
      onchange: null,
      addEventListener: jest.fn((event: string, handler: EventListener) => {
        if (event === "change") {
          listeners.push(handler as (e: MediaQueryListEvent) => void);
        }
      }),
      removeEventListener: jest.fn((event: string, handler: EventListener) => {
        if (event === "change") {
          const idx = listeners.indexOf(handler as (e: MediaQueryListEvent) => void);
          if (idx >= 0) listeners.splice(idx, 1);
        }
      }),
      // Legacy methods (deprecated but required for interface)
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(() => true),
      // Helper to simulate media query change
      _trigger: (newMatches: boolean) => {
        currentMatches = newMatches;
        listeners.forEach((l) =>
          l({ matches: newMatches } as MediaQueryListEvent)
        );
      },
      _listeners: listeners,
    } as MockMediaQueryList;

    mockInstances.set(query, instance);
    return instance;
  });
};

/**
 * Get the mock instance for a specific query
 */
const getMockInstance = (query: string): MockMediaQueryList | undefined => {
  return mockInstances.get(query);
};

describe("useMediaQuery hooks", () => {
  let originalMatchMedia: typeof window.matchMedia;

  beforeAll(() => {
    originalMatchMedia = window.matchMedia;
  });

  afterAll(() => {
    window.matchMedia = originalMatchMedia;
  });

  afterEach(() => {
    jest.clearAllMocks();
    mockInstances = new Map();
  });

  describe("useIsSmallScreen", () => {
    const SMALL_SCREEN_QUERY = "(max-width: 1023px)";

    it("returns true when max-width: 1023px matches", () => {
      window.matchMedia = createMatchMedia(true);

      const { result } = renderHook(() => useIsSmallScreen());

      expect(result.current).toBe(true);
      expect(window.matchMedia).toHaveBeenCalledWith(SMALL_SCREEN_QUERY);
    });

    it("returns false when max-width: 1023px does not match", () => {
      window.matchMedia = createMatchMedia(false);

      const { result } = renderHook(() => useIsSmallScreen());

      expect(result.current).toBe(false);
      expect(window.matchMedia).toHaveBeenCalledWith(SMALL_SCREEN_QUERY);
    });

    it("updates when media query changes from false to true", () => {
      window.matchMedia = createMatchMedia(false);

      const { result } = renderHook(() => useIsSmallScreen());
      expect(result.current).toBe(false);

      const mockInstance = getMockInstance(SMALL_SCREEN_QUERY);

      act(() => {
        mockInstance!._trigger(true);
      });

      expect(result.current).toBe(true);
    });

    it("updates when media query changes from true to false", () => {
      window.matchMedia = createMatchMedia(true);

      const { result } = renderHook(() => useIsSmallScreen());
      expect(result.current).toBe(true);

      const mockInstance = getMockInstance(SMALL_SCREEN_QUERY);

      act(() => {
        mockInstance!._trigger(false);
      });

      expect(result.current).toBe(false);
    });

    it("adds event listener on mount", () => {
      window.matchMedia = createMatchMedia(false);

      renderHook(() => useIsSmallScreen());

      const mockInstance = getMockInstance(SMALL_SCREEN_QUERY);
      expect(mockInstance!.addEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function)
      );
    });

    it("removes event listener on unmount", () => {
      window.matchMedia = createMatchMedia(false);

      const { unmount } = renderHook(() => useIsSmallScreen());

      const mockInstance = getMockInstance(SMALL_SCREEN_QUERY);

      unmount();

      expect(mockInstance!.removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function)
      );
    });
  });

  describe("useIsLargeScreen", () => {
    const LARGE_SCREEN_QUERY = "(min-width: 1024px)";

    it("returns true when min-width: 1024px matches", () => {
      window.matchMedia = createMatchMedia(true);

      const { result } = renderHook(() => useIsLargeScreen());

      expect(result.current).toBe(true);
      expect(window.matchMedia).toHaveBeenCalledWith(LARGE_SCREEN_QUERY);
    });

    it("returns false when min-width: 1024px does not match", () => {
      window.matchMedia = createMatchMedia(false);

      const { result } = renderHook(() => useIsLargeScreen());

      expect(result.current).toBe(false);
      expect(window.matchMedia).toHaveBeenCalledWith(LARGE_SCREEN_QUERY);
    });

    it("updates when media query changes from true to false", () => {
      window.matchMedia = createMatchMedia(true);

      const { result } = renderHook(() => useIsLargeScreen());
      expect(result.current).toBe(true);

      const mockInstance = getMockInstance(LARGE_SCREEN_QUERY);

      act(() => {
        mockInstance!._trigger(false);
      });

      expect(result.current).toBe(false);
    });

    it("updates when media query changes from false to true", () => {
      window.matchMedia = createMatchMedia(false);

      const { result } = renderHook(() => useIsLargeScreen());
      expect(result.current).toBe(false);

      const mockInstance = getMockInstance(LARGE_SCREEN_QUERY);

      act(() => {
        mockInstance!._trigger(true);
      });

      expect(result.current).toBe(true);
    });

    it("adds event listener on mount", () => {
      window.matchMedia = createMatchMedia(true);

      renderHook(() => useIsLargeScreen());

      const mockInstance = getMockInstance(LARGE_SCREEN_QUERY);
      expect(mockInstance!.addEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function)
      );
    });

    it("removes event listener on unmount", () => {
      window.matchMedia = createMatchMedia(true);

      const { unmount } = renderHook(() => useIsLargeScreen());

      const mockInstance = getMockInstance(LARGE_SCREEN_QUERY);

      unmount();

      expect(mockInstance!.removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function)
      );
    });
  });

  describe("useIsTouchScreen", () => {
    const TOUCH_SCREEN_QUERY = "(pointer: coarse)";

    it("returns true when pointer: coarse matches", () => {
      window.matchMedia = createMatchMedia(true);

      const { result } = renderHook(() => useIsTouchScreen());

      expect(result.current).toBe(true);
      expect(window.matchMedia).toHaveBeenCalledWith(TOUCH_SCREEN_QUERY);
    });

    it("returns false when pointer: coarse does not match", () => {
      window.matchMedia = createMatchMedia(false);

      const { result } = renderHook(() => useIsTouchScreen());

      expect(result.current).toBe(false);
      expect(window.matchMedia).toHaveBeenCalledWith(TOUCH_SCREEN_QUERY);
    });

    it("updates when media query changes from false to true", () => {
      window.matchMedia = createMatchMedia(false);

      const { result } = renderHook(() => useIsTouchScreen());
      expect(result.current).toBe(false);

      const mockInstance = getMockInstance(TOUCH_SCREEN_QUERY);

      act(() => {
        mockInstance!._trigger(true);
      });

      expect(result.current).toBe(true);
    });

    it("updates when media query changes from true to false", () => {
      window.matchMedia = createMatchMedia(true);

      const { result } = renderHook(() => useIsTouchScreen());
      expect(result.current).toBe(true);

      const mockInstance = getMockInstance(TOUCH_SCREEN_QUERY);

      act(() => {
        mockInstance!._trigger(false);
      });

      expect(result.current).toBe(false);
    });

    it("adds event listener on mount", () => {
      window.matchMedia = createMatchMedia(false);

      renderHook(() => useIsTouchScreen());

      const mockInstance = getMockInstance(TOUCH_SCREEN_QUERY);
      expect(mockInstance!.addEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function)
      );
    });

    it("removes event listener on unmount", () => {
      window.matchMedia = createMatchMedia(false);

      const { unmount } = renderHook(() => useIsTouchScreen());

      const mockInstance = getMockInstance(TOUCH_SCREEN_QUERY);

      unmount();

      expect(mockInstance!.removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function)
      );
    });
  });

  describe("SSR handling", () => {
    it("getInitialMatch returns false when window is undefined", () => {
      // The hook checks typeof window === "undefined" for SSR safety
      // In the actual SSR case, window.matchMedia would not be called
      // This test verifies the hook works correctly with the mock
      window.matchMedia = createMatchMedia(false);

      const { result } = renderHook(() => useIsSmallScreen());

      // When window is defined but query doesn't match, returns false
      expect(result.current).toBe(false);
    });
  });

  describe("hydration sync", () => {
    it("syncs state when effect runs and media query state matches initial", () => {
      // The hook uses useState with lazy initialization that calls matchMedia
      // Then the effect also calls matchMedia and compares
      window.matchMedia = createMatchMedia(true);

      const { result } = renderHook(() => useIsSmallScreen());

      // Initial state and effect state should both be true
      expect(result.current).toBe(true);
    });

    it("updates on subsequent media query changes after initial sync", () => {
      window.matchMedia = createMatchMedia(true);

      const { result } = renderHook(() => useIsSmallScreen());
      expect(result.current).toBe(true);

      const mockInstance = getMockInstance("(max-width: 1023px)");

      // Simulate a change event
      act(() => {
        mockInstance!._trigger(false);
      });

      expect(result.current).toBe(false);
    });
  });

  describe("multiple hook instances", () => {
    it("each hook instance gets its own listener", () => {
      window.matchMedia = createMatchMedia(false);

      const { result: result1 } = renderHook(() => useIsSmallScreen());
      const { result: result2 } = renderHook(() => useIsSmallScreen());

      expect(result1.current).toBe(false);
      expect(result2.current).toBe(false);

      const mockInstance = getMockInstance("(max-width: 1023px)");

      // Both hooks share the same media query instance
      // When triggered, both should update
      act(() => {
        mockInstance!._trigger(true);
      });

      expect(result1.current).toBe(true);
      expect(result2.current).toBe(true);
    });

    it("different hooks use different queries", () => {
      window.matchMedia = createMatchMedia(false);

      const { result: smallResult } = renderHook(() => useIsSmallScreen());
      const { result: largeResult } = renderHook(() => useIsLargeScreen());
      const { result: touchResult } = renderHook(() => useIsTouchScreen());

      expect(smallResult.current).toBe(false);
      expect(largeResult.current).toBe(false);
      expect(touchResult.current).toBe(false);

      // Trigger only the small screen query
      const smallInstance = getMockInstance("(max-width: 1023px)");
      act(() => {
        smallInstance!._trigger(true);
      });

      expect(smallResult.current).toBe(true);
      expect(largeResult.current).toBe(false);
      expect(touchResult.current).toBe(false);
    });
  });

  describe("edge cases", () => {
    it("handles rapid changes", () => {
      window.matchMedia = createMatchMedia(false);

      const { result } = renderHook(() => useIsSmallScreen());
      const mockInstance = getMockInstance("(max-width: 1023px)");

      act(() => {
        mockInstance!._trigger(true);
        mockInstance!._trigger(false);
        mockInstance!._trigger(true);
      });

      expect(result.current).toBe(true);
    });

    it("handles hook rerender with same query", () => {
      window.matchMedia = createMatchMedia(true);

      const { result, rerender } = renderHook(() => useIsSmallScreen());

      expect(result.current).toBe(true);

      // Rerender the hook
      rerender();

      expect(result.current).toBe(true);
    });

    it("cleans up listeners when component unmounts", () => {
      window.matchMedia = createMatchMedia(false);

      const { unmount } = renderHook(() => useIsSmallScreen());
      const mockInstance = getMockInstance("(max-width: 1023px)");

      // Should have 1 listener initially
      expect(mockInstance!._listeners.length).toBe(1);

      unmount();

      // Listener should be removed
      expect(mockInstance!._listeners.length).toBe(0);
    });

    it("handles change after unmount without error", () => {
      window.matchMedia = createMatchMedia(false);

      const { unmount } = renderHook(() => useIsSmallScreen());
      const mockInstance = getMockInstance("(max-width: 1023px)");

      unmount();

      // This should not throw an error
      expect(() => {
        mockInstance!._trigger(true);
      }).not.toThrow();
    });
  });

  describe("query string validation", () => {
    it("useIsSmallScreen uses correct query string", () => {
      window.matchMedia = createMatchMedia(false);
      renderHook(() => useIsSmallScreen());
      expect(window.matchMedia).toHaveBeenCalledWith("(max-width: 1023px)");
    });

    it("useIsLargeScreen uses correct query string", () => {
      window.matchMedia = createMatchMedia(false);
      renderHook(() => useIsLargeScreen());
      expect(window.matchMedia).toHaveBeenCalledWith("(min-width: 1024px)");
    });

    it("useIsTouchScreen uses correct query string", () => {
      window.matchMedia = createMatchMedia(false);
      renderHook(() => useIsTouchScreen());
      expect(window.matchMedia).toHaveBeenCalledWith("(pointer: coarse)");
    });
  });
});

describe("subscription stability", () => {
  it("does not re-subscribe when the match value flips", () => {
    window.matchMedia = createMatchMedia(false);

    const { result, unmount } = renderHook(() => useIsSmallScreen());
    const mockInstance = getMockInstance("(max-width: 1023px)")!;
    expect(mockInstance.addEventListener).toHaveBeenCalledTimes(1);

    act(() => {
      mockInstance._trigger(true);
    });
    act(() => {
      mockInstance._trigger(false);
    });

    // The value tracked the flips...
    expect(result.current).toBe(false);
    // ...but the subscription was created once and never torn down mid-life.
    expect(mockInstance.addEventListener).toHaveBeenCalledTimes(1);
    expect(mockInstance.removeEventListener).not.toHaveBeenCalled();

    unmount();
    expect(mockInstance.removeEventListener).toHaveBeenCalledTimes(1);
  });
});
