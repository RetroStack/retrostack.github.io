import { renderHook, act, waitFor } from "@testing-library/react";
import { useTipsOverlay, type UseTipsOverlayOptions } from "@/core/hooks/useTipsOverlay";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { DEFAULT_TIPS_PREFERENCES, type TipsOverlayPreferences } from "@/core/lib/tips/types";

/**
 * Mock storage type with jest mocks for method tracking
 */
interface MockStorage extends IKeyValueStorage {
  _store: Map<string, string>;
  getItem: jest.Mock<string | null, [string]>;
  setItem: jest.Mock<void, [string, string]>;
  removeItem: jest.Mock<void, [string]>;
}

/**
 * Creates a mock storage implementation with jest spies
 */
const createMockStorage = (): MockStorage => {
  const store = new Map<string, string>();
  return {
    _store: store,
    getItem: jest.fn((key: string) => store.get(key) ?? null),
    setItem: jest.fn((key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: jest.fn((key: string) => {
      store.delete(key);
    }),
  };
};

describe("useTipsOverlay", () => {
  const TEST_STORAGE_KEY = "retrostack-test-tips-overlay";

  let mockStorage: ReturnType<typeof createMockStorage>;

  beforeEach(() => {
    jest.useFakeTimers();
    mockStorage = createMockStorage();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  /**
   * Helper to create default options for the hook
   */
  function createDefaultOptions(
    overrides?: Partial<UseTipsOverlayOptions>,
  ): UseTipsOverlayOptions {
    return {
      storageKey: TEST_STORAGE_KEY,
      enabled: true,
      storage: mockStorage,
      ...overrides,
    };
  }

  /**
   * Helper to create valid preferences data
   */
  function createPreferences(
    overrides?: Partial<TipsOverlayPreferences>,
  ): TipsOverlayPreferences {
    return {
      ...DEFAULT_TIPS_PREFERENCES,
      ...overrides,
    };
  }

  describe("initialization", () => {
    it("initializes with default values when no stored preferences exist", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      expect(result.current.isOpen).toBe(false);
      // The switch is off; a first visit shows the tips all the same.
      expect(result.current.autoShowEnabled).toBe(false);
      expect(result.current.shouldAutoShow).toBe(true);
      expect(result.current.expandedCategories).toEqual([]);
    });

    it("loads preferences from storage on mount", async () => {
      const storedPreferences = createPreferences({
        showOnFirstVisit: false,
        hasSeen: true,
        expandedCategories: ["getting-started", "keyboard-shortcuts"],
      });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.autoShowEnabled).toBe(false);
      });

      expect(result.current.shouldAutoShow).toBe(false);
      expect(result.current.expandedCategories).toEqual([
        "getting-started",
        "keyboard-shortcuts",
      ]);
    });

    it("uses injected storage implementation", () => {
      renderHook(() => useTipsOverlay(createDefaultOptions()));

      expect(mockStorage.getItem).toHaveBeenCalledWith(TEST_STORAGE_KEY);
    });

    /*
     * Stored preferences were laid over the defaults whatever they held: a
     * word where a yes or no belongs was a yes, and a word where the list of
     * open categories belongs threw as soon as a category was closed.
     */
    it("takes a stored field only where it is of the kind the field is", async () => {
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify({ showOnStartup: "yes", showOnFirstVisit: 0, hasSeen: "no", lastDismissedAt: "today", expandedCategories: "drawing" }));

      const { result } = renderHook(() => useTipsOverlay(createDefaultOptions()));
      await act(async () => {
        await Promise.resolve();
      });

      // Every field is the default's: nothing stored was of the right kind.
      expect(result.current.autoShowEnabled).toBe(false);
      expect(result.current.shouldAutoShow).toBe(true);
      expect(result.current.expandedCategories).toEqual([]);
      // And the list of open categories is a list again: closing one used to throw.
      act(() => result.current.toggleCategory("drawing"));
      expect(result.current.expandedCategories).toEqual(["drawing"]);
      act(() => result.current.toggleCategory("drawing"));
      expect(result.current.expandedCategories).toEqual([]);
    });

    it("keeps the stored fields that are right beside ones that are not", async () => {
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify({ showOnStartup: true, hasSeen: true, expandedCategories: ["tools", 7, "export"], lastDismissedAt: "never" }));

      const { result } = renderHook(() => useTipsOverlay(createDefaultOptions()));
      await act(async () => {
        await Promise.resolve();
      });

      expect(result.current.autoShowEnabled).toBe(true);
      // Only the names in the list are categories.
      expect(result.current.expandedCategories).toEqual(["tools", "export"]);
    });

    it.each(["null", "7", '"tips"', "[1,2]"])("starts from the defaults for stored %s", async (stored) => {
      mockStorage.setItem(TEST_STORAGE_KEY, stored);

      const { result } = renderHook(() => useTipsOverlay(createDefaultOptions()));
      await act(async () => {
        await Promise.resolve();
      });

      expect(result.current.autoShowEnabled).toBe(false);
      expect(result.current.expandedCategories).toEqual([]);
    });

    it("handles corrupted JSON in storage gracefully", async () => {
      mockStorage.setItem(TEST_STORAGE_KEY, "invalid json {{{");

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      // Should fall back to defaults
      await act(async () => {
        await Promise.resolve();
      });

      expect(result.current.autoShowEnabled).toBe(false);
      expect(result.current.shouldAutoShow).toBe(true);
    });
  });

  describe("isOpen state", () => {
    it("starts with overlay closed", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      expect(result.current.isOpen).toBe(false);
    });

    it("opens the overlay manually with open()", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.open();
      });

      expect(result.current.isOpen).toBe(true);
    });

    it("closes the overlay with close()", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.open();
      });

      expect(result.current.isOpen).toBe(true);

      act(() => {
        result.current.close();
      });

      expect(result.current.isOpen).toBe(false);
    });

    it("can toggle open/closed multiple times", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.open();
      });
      expect(result.current.isOpen).toBe(true);

      act(() => {
        result.current.close();
      });
      expect(result.current.isOpen).toBe(false);

      act(() => {
        result.current.open();
      });
      expect(result.current.isOpen).toBe(true);
    });
  });

  describe("auto-show behavior", () => {
    it("auto-shows for first-time users after delay when enabled", async () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions({ enabled: true })),
      );

      // Should not be open immediately
      expect(result.current.isOpen).toBe(false);

      // Advance past the 1000ms delay
      await act(async () => {
        jest.advanceTimersByTime(1100);
      });

      expect(result.current.isOpen).toBe(true);
    });

    it("does not auto-show when enabled is false", async () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions({ enabled: false })),
      );

      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      expect(result.current.isOpen).toBe(false);
    });

    it("does not auto-show when tips have already been seen", async () => {
      const storedPreferences = createPreferences({ hasSeen: true });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      expect(result.current.isOpen).toBe(false);
    });

    it("does not auto-show when showOnFirstVisit is false", async () => {
      const storedPreferences = createPreferences({ showOnFirstVisit: false });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      expect(result.current.isOpen).toBe(false);
    });

    it("clears auto-show timer on unmount", async () => {
      const { result, unmount } = renderHook(() =>
        useTipsOverlay(createDefaultOptions({ enabled: true })),
      );

      // Unmount before timer fires
      unmount();

      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      // Timer should have been cleared, so no state update
      expect(result.current.isOpen).toBe(false);
    });
  });

  /*
   * The switch in the overlay reads "Show on startup". It was bound to the
   * preference for the first visit, and the first close marks the tips as seen
   * for good: the switch then read "on" and the tips never came back.
   */
  describe("the Show on startup switch", () => {
    const mount = () => renderHook(() => useTipsOverlay(createDefaultOptions()));
    const afterTheDelay = () =>
      act(async () => {
        jest.advanceTimersByTime(1100);
      });

    it("starts off, for a new user and for preferences stored before it existed", async () => {
      expect(mount().result.current.autoShowEnabled).toBe(false);

      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify({ showOnFirstVisit: true, hasSeen: true, lastDismissedAt: 5, expandedCategories: [] }));
      const { result } = mount();
      await afterTheDelay();
      expect(result.current.autoShowEnabled).toBe(false);
      expect(result.current.isOpen).toBe(false);
    });

    it("opens the tips at the next start once it is turned on, though they have been seen", async () => {
      // A first visit: the tips are shown, and closed.
      const first = mount();
      await afterTheDelay();
      act(() => first.result.current.markAsSeen());
      act(() => first.result.current.close());
      first.unmount();

      // A later visit: opened by hand, the switch turned on, closed.
      const second = mount();
      await afterTheDelay();
      expect(second.result.current.isOpen).toBe(false);
      act(() => second.result.current.open());
      act(() => second.result.current.setAutoShowEnabled(true));
      act(() => second.result.current.close());
      second.unmount();

      const third = mount();
      await afterTheDelay();

      expect(third.result.current.autoShowEnabled).toBe(true);
      expect(third.result.current.isOpen).toBe(true);
    });

    it("stays shut at the next start when it is left off", async () => {
      const first = mount();
      await afterTheDelay();
      act(() => first.result.current.markAsSeen());
      act(() => first.result.current.close());
      first.unmount();

      const second = mount();
      await afterTheDelay();

      expect(second.result.current.isOpen).toBe(false);
    });

    it("stops the tips again when it is turned off", async () => {
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(createPreferences({ hasSeen: true, showOnStartup: true })));
      const first = mount();
      await afterTheDelay();
      expect(first.result.current.isOpen).toBe(true);
      act(() => first.result.current.setAutoShowEnabled(false));
      act(() => first.result.current.close());
      first.unmount();

      const second = mount();
      await afterTheDelay();

      expect(second.result.current.isOpen).toBe(false);
      expect(JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!)).toMatchObject({ showOnStartup: false });
    });

    it("still shows the tips once on a first visit, with the switch off", async () => {
      const { result } = mount();
      await afterTheDelay();

      expect(result.current.isOpen).toBe(true);
      expect(result.current.autoShowEnabled).toBe(false);
    });
  });

  describe("shouldAutoShow", () => {
    it("returns true when hasSeen is false and showOnFirstVisit is true", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      expect(result.current.shouldAutoShow).toBe(true);
    });

    it("returns false when hasSeen is true", async () => {
      const storedPreferences = createPreferences({ hasSeen: true });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.shouldAutoShow).toBe(false);
      });
    });

    it("returns false when showOnFirstVisit is false", async () => {
      const storedPreferences = createPreferences({ showOnFirstVisit: false });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.shouldAutoShow).toBe(false);
      });
    });

    it("returns false when both hasSeen is true and showOnFirstVisit is false", async () => {
      const storedPreferences = createPreferences({
        hasSeen: true,
        showOnFirstVisit: false,
      });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.shouldAutoShow).toBe(false);
      });
    });
  });

  describe("markAsSeen", () => {
    it("sets hasSeen to true", async () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      expect(result.current.shouldAutoShow).toBe(true);

      act(() => {
        result.current.markAsSeen();
      });

      expect(result.current.shouldAutoShow).toBe(false);
    });

    it("persists hasSeen to storage", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.markAsSeen();
      });

      expect(mockStorage.setItem).toHaveBeenCalled();
      const stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
      expect(stored.hasSeen).toBe(true);
    });

    it("sets lastDismissedAt timestamp", () => {
      const now = Date.now();
      jest.setSystemTime(now);

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.markAsSeen();
      });

      const stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
      expect(stored.lastDismissedAt).toBe(now);
    });

    it("does not update if already seen", async () => {
      const storedPreferences = createPreferences({
        hasSeen: true,
        lastDismissedAt: 1000,
      });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.shouldAutoShow).toBe(false);
      });

      // Clear the mock to check if setItem is called again
      mockStorage.setItem.mockClear();

      act(() => {
        result.current.markAsSeen();
      });

      // Should not call setItem again since already seen
      expect(mockStorage.setItem).not.toHaveBeenCalled();
    });
  });

  describe("setAutoShowEnabled", () => {
    it("turns the switch on", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );
      expect(result.current.autoShowEnabled).toBe(false);

      act(() => {
        result.current.setAutoShowEnabled(true);
      });

      expect(result.current.autoShowEnabled).toBe(true);
    });

    it("turns the switch off again", async () => {
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(createPreferences({ showOnStartup: true })));
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );
      await waitFor(() => {
        expect(result.current.autoShowEnabled).toBe(true);
      });

      act(() => {
        result.current.setAutoShowEnabled(false);
      });

      expect(result.current.autoShowEnabled).toBe(false);
    });

    it("persists the switch as showOnStartup, and leaves the first-visit preference alone", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.setAutoShowEnabled(true);
      });

      expect(mockStorage.setItem).toHaveBeenCalled();
      const stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
      expect(stored.showOnStartup).toBe(true);
      expect(stored.showOnFirstVisit).toBe(true);
    });

    it("decides whether tips that have been seen are shown again", async () => {
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(createPreferences({ hasSeen: true })));
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );
      await waitFor(() => {
        expect(result.current.shouldAutoShow).toBe(false);
      });

      act(() => {
        result.current.setAutoShowEnabled(true);
      });
      expect(result.current.shouldAutoShow).toBe(true);

      act(() => {
        result.current.setAutoShowEnabled(false);
      });
      expect(result.current.shouldAutoShow).toBe(false);
    });
  });

  describe("resetPreferences", () => {
    it("resets to DEFAULT_TIPS_PREFERENCES", async () => {
      const storedPreferences = createPreferences({
        showOnFirstVisit: false,
        hasSeen: true,
        lastDismissedAt: 12345,
        expandedCategories: ["category-1", "category-2"],
      });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.autoShowEnabled).toBe(false);
      });

      act(() => {
        result.current.resetPreferences();
      });

      expect(result.current.autoShowEnabled).toBe(false);
      expect(result.current.shouldAutoShow).toBe(true);
      expect(result.current.expandedCategories).toEqual([]);
    });

    it("persists reset preferences to storage", () => {
      const storedPreferences = createPreferences({
        hasSeen: true,
        expandedCategories: ["category-1"],
      });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.resetPreferences();
      });

      const stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
      expect(stored).toEqual(DEFAULT_TIPS_PREFERENCES);
    });

    it("resets hasSeen to false", async () => {
      const storedPreferences = createPreferences({ hasSeen: true });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.shouldAutoShow).toBe(false);
      });

      act(() => {
        result.current.resetPreferences();
      });

      expect(result.current.shouldAutoShow).toBe(true);
    });
  });

  describe("category management", () => {
    describe("toggleCategory", () => {
      it("expands a collapsed category", () => {
        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        expect(result.current.expandedCategories).not.toContain(
          "getting-started",
        );

        act(() => {
          result.current.toggleCategory("getting-started");
        });

        expect(result.current.expandedCategories).toContain("getting-started");
      });

      it("collapses an expanded category", async () => {
        const storedPreferences = createPreferences({
          expandedCategories: ["getting-started"],
        });
        mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        await waitFor(() => {
          expect(result.current.expandedCategories).toContain("getting-started");
        });

        act(() => {
          result.current.toggleCategory("getting-started");
        });

        expect(result.current.expandedCategories).not.toContain(
          "getting-started",
        );
      });

      it("persists toggled state to storage", () => {
        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        act(() => {
          result.current.toggleCategory("keyboard-shortcuts");
        });

        const stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
        expect(stored.expandedCategories).toContain("keyboard-shortcuts");
      });
    });

    describe("expandCategory", () => {
      it("adds category to expandedCategories", () => {
        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        act(() => {
          result.current.expandCategory("drawing-tools");
        });

        expect(result.current.expandedCategories).toContain("drawing-tools");
      });

      it("does not duplicate already expanded category", async () => {
        const storedPreferences = createPreferences({
          expandedCategories: ["drawing-tools"],
        });
        mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        await waitFor(() => {
          expect(result.current.expandedCategories).toContain("drawing-tools");
        });

        // Clear mock to check if setItem is called
        mockStorage.setItem.mockClear();

        act(() => {
          result.current.expandCategory("drawing-tools");
        });

        // Should not call setItem since already expanded
        expect(mockStorage.setItem).not.toHaveBeenCalled();
        expect(
          result.current.expandedCategories.filter(
            (id) => id === "drawing-tools",
          ).length,
        ).toBe(1);
      });

      it("persists expanded category to storage", () => {
        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        act(() => {
          result.current.expandCategory("file-operations");
        });

        const stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
        expect(stored.expandedCategories).toContain("file-operations");
      });
    });

    describe("collapseCategory", () => {
      it("removes category from expandedCategories", async () => {
        const storedPreferences = createPreferences({
          expandedCategories: ["getting-started", "keyboard-shortcuts"],
        });
        mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        await waitFor(() => {
          expect(result.current.expandedCategories).toContain("getting-started");
        });

        act(() => {
          result.current.collapseCategory("getting-started");
        });

        expect(result.current.expandedCategories).not.toContain(
          "getting-started",
        );
        expect(result.current.expandedCategories).toContain("keyboard-shortcuts");
      });

      it("does nothing for already collapsed category", () => {
        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        // Clear mock to check if setItem is called
        mockStorage.setItem.mockClear();

        act(() => {
          result.current.collapseCategory("non-existent-category");
        });

        // Should not call setItem since already collapsed
        expect(mockStorage.setItem).not.toHaveBeenCalled();
      });

      it("persists collapsed state to storage", async () => {
        const storedPreferences = createPreferences({
          expandedCategories: ["category-to-collapse"],
        });
        mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        await waitFor(() => {
          expect(result.current.expandedCategories).toContain(
            "category-to-collapse",
          );
        });

        act(() => {
          result.current.collapseCategory("category-to-collapse");
        });

        const stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
        expect(stored.expandedCategories).not.toContain("category-to-collapse");
      });
    });

    describe("multiple category operations", () => {
      it("handles expanding multiple categories", () => {
        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        act(() => {
          result.current.expandCategory("category-1");
        });

        act(() => {
          result.current.expandCategory("category-2");
        });

        act(() => {
          result.current.expandCategory("category-3");
        });

        expect(result.current.expandedCategories).toEqual([
          "category-1",
          "category-2",
          "category-3",
        ]);
      });

      it("handles mixed expand and collapse operations", () => {
        const { result } = renderHook(() =>
          useTipsOverlay(createDefaultOptions()),
        );

        act(() => {
          result.current.expandCategory("cat-1");
        });

        act(() => {
          result.current.expandCategory("cat-2");
        });

        act(() => {
          result.current.collapseCategory("cat-1");
        });

        act(() => {
          result.current.expandCategory("cat-3");
        });

        expect(result.current.expandedCategories).toEqual(["cat-2", "cat-3"]);
      });
    });
  });

  describe("persistence", () => {
    it("saves all changes to storage", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.setAutoShowEnabled(true);
      });

      let stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
      expect(stored.showOnStartup).toBe(true);

      act(() => {
        result.current.expandCategory("test-category");
      });

      stored = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
      expect(stored.expandedCategories).toContain("test-category");
    });

    it("handles storage errors gracefully on save", () => {
      const errorStorage: IKeyValueStorage = {
        getItem: () => null,
        setItem: () => {
          throw new Error("Storage quota exceeded");
        },
        removeItem: () => {},
      };

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions({ storage: errorStorage })),
      );

      // Should not throw
      expect(() => {
        act(() => {
          result.current.markAsSeen();
        });
      }).not.toThrow();
    });

    it("handles storage errors gracefully on load", () => {
      const errorStorage: IKeyValueStorage = {
        getItem: () => {
          throw new Error("Storage unavailable");
        },
        setItem: () => {},
        removeItem: () => {},
      };

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions({ storage: errorStorage })),
      );

      // Should fall back to defaults without throwing
      expect(result.current.autoShowEnabled).toBe(false);
      expect(result.current.shouldAutoShow).toBe(true);
    });
  });

  describe("storage injection", () => {
    it("uses the provided storage implementation", () => {
      const customStorage = createMockStorage();

      renderHook(() =>
        useTipsOverlay(createDefaultOptions({ storage: customStorage })),
      );

      expect(customStorage.getItem).toHaveBeenCalledWith(TEST_STORAGE_KEY);
    });

    it("uses different storage keys correctly", () => {
      const storage1 = createMockStorage();
      const storage2 = createMockStorage();

      const { result: result1 } = renderHook(() =>
        useTipsOverlay({
          storageKey: "key-1",
          storage: storage1,
        }),
      );

      const { result: result2 } = renderHook(() =>
        useTipsOverlay({
          storageKey: "key-2",
          storage: storage2,
        }),
      );

      act(() => {
        result1.current.expandCategory("category-a");
      });

      act(() => {
        result2.current.expandCategory("category-b");
      });

      expect(storage1.setItem).toHaveBeenCalledWith(
        "key-1",
        expect.any(String),
      );
      expect(storage2.setItem).toHaveBeenCalledWith(
        "key-2",
        expect.any(String),
      );

      const stored1 = JSON.parse(storage1.getItem("key-1")!);
      const stored2 = JSON.parse(storage2.getItem("key-2")!);

      expect(stored1.expandedCategories).toContain("category-a");
      expect(stored2.expandedCategories).toContain("category-b");
    });
  });

  describe("return value stability", () => {
    it("returns stable function references across renders", () => {
      const { result, rerender } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      const initialOpen = result.current.open;
      const initialClose = result.current.close;
      const initialMarkAsSeen = result.current.markAsSeen;
      const initialResetPreferences = result.current.resetPreferences;
      const initialToggleCategory = result.current.toggleCategory;
      const initialExpandCategory = result.current.expandCategory;
      const initialCollapseCategory = result.current.collapseCategory;

      rerender();

      expect(result.current.open).toBe(initialOpen);
      expect(result.current.close).toBe(initialClose);
      // Note: These may change due to dependencies in useCallback
      expect(typeof result.current.markAsSeen).toBe("function");
      expect(typeof result.current.resetPreferences).toBe("function");
      expect(typeof result.current.setAutoShowEnabled).toBe("function");
      expect(typeof result.current.toggleCategory).toBe("function");
      expect(typeof result.current.expandCategory).toBe("function");
      expect(typeof result.current.collapseCategory).toBe("function");
      expect(typeof initialMarkAsSeen).toBe("function");
      expect(typeof initialResetPreferences).toBe("function");
      expect(typeof initialToggleCategory).toBe("function");
      expect(typeof initialExpandCategory).toBe("function");
      expect(typeof initialCollapseCategory).toBe("function");
    });
  });

  describe("edge cases", () => {
    it("handles empty storage key", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions({ storageKey: "" })),
      );

      act(() => {
        result.current.markAsSeen();
      });

      expect(mockStorage.setItem).toHaveBeenCalledWith("", expect.any(String));
    });

    it("handles special characters in storage key", () => {
      const specialKey = "test-key:with/special\\chars";

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions({ storageKey: specialKey })),
      );

      act(() => {
        result.current.markAsSeen();
      });

      expect(mockStorage.setItem).toHaveBeenCalledWith(
        specialKey,
        expect.any(String),
      );
    });

    it("handles empty expandedCategories array in storage", async () => {
      const storedPreferences = createPreferences({
        expandedCategories: [],
      });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(storedPreferences));

      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      await act(async () => {
        await Promise.resolve();
      });

      expect(result.current.expandedCategories).toEqual([]);
    });

    it("handles category IDs with special characters", () => {
      const { result } = renderHook(() =>
        useTipsOverlay(createDefaultOptions()),
      );

      act(() => {
        result.current.expandCategory("category-with-special/chars");
      });

      act(() => {
        result.current.expandCategory("category:with:colons");
      });

      expect(result.current.expandedCategories).toContain(
        "category-with-special/chars",
      );
      expect(result.current.expandedCategories).toContain(
        "category:with:colons",
      );
    });

    it("defaults enabled to true when not specified", async () => {
      const { result } = renderHook(() =>
        useTipsOverlay({
          storageKey: TEST_STORAGE_KEY,
          storage: mockStorage,
        }),
      );

      // With enabled defaulting to true, should auto-show
      await act(async () => {
        jest.advanceTimersByTime(1100);
      });

      expect(result.current.isOpen).toBe(true);
    });
  });

  describe("DEFAULT_TIPS_PREFERENCES export", () => {
    it("exports DEFAULT_TIPS_PREFERENCES with correct shape", () => {
      expect(DEFAULT_TIPS_PREFERENCES).toEqual({
        showOnFirstVisit: true,
        showOnStartup: false,
        hasSeen: false,
        lastDismissedAt: null,
        expandedCategories: [],
      });
    });
  });
});
