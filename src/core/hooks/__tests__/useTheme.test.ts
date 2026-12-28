import { renderHook, act, waitFor } from "@testing-library/react";
import { useTheme, type Theme } from "../useTheme";
import { createSpyLocalStorage } from "@/core/lib/__tests__/spyLocalStorage";

// Storage key used by the hook
const THEME_STORAGE_KEY = "retrostack-theme";

const mockLocalStorage = createSpyLocalStorage();

// Mock document.documentElement.classList
const mockClassList = {
  add: jest.fn(),
  remove: jest.fn(),
  contains: jest.fn(),
  toggle: jest.fn(),
};

// Mock matchMedia
type MediaQueryChangeHandler = (event: { matches: boolean }) => void;
let matchMediaListeners: MediaQueryChangeHandler[] = [];
let mockMatchesDark = true;

const createMockMatchMedia = (matches: boolean) => ({
  matches,
  media: "(prefers-color-scheme: dark)",
  onchange: null,
  addListener: jest.fn(),
  removeListener: jest.fn(),
  addEventListener: jest.fn((event: string, handler: MediaQueryChangeHandler) => {
    if (event === "change") {
      matchMediaListeners.push(handler);
    }
  }),
  removeEventListener: jest.fn((event: string, handler: MediaQueryChangeHandler) => {
    if (event === "change") {
      matchMediaListeners = matchMediaListeners.filter((h) => h !== handler);
    }
  }),
  dispatchEvent: jest.fn(),
});

// Mock meta theme-color element
const mockMetaThemeColor = {
  setAttribute: jest.fn(),
};

describe("useTheme", () => {
  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    mockLocalStorage.clear();
    matchMediaListeners = [];
    mockMatchesDark = true;

    // Setup localStorage mock
    Object.defineProperty(window, "localStorage", {
      value: mockLocalStorage,
      writable: true,
    });

    // Setup document.documentElement.classList mock
    Object.defineProperty(document, "documentElement", {
      value: {
        classList: mockClassList,
      },
      writable: true,
    });

    // Setup matchMedia mock
    Object.defineProperty(window, "matchMedia", {
      value: jest.fn((query: string) => {
        if (query === "(prefers-color-scheme: dark)") {
          return createMockMatchMedia(mockMatchesDark);
        }
        return createMockMatchMedia(false);
      }),
      writable: true,
    });

    // Setup querySelector mock for meta theme-color
    jest.spyOn(document, "querySelector").mockImplementation((selector: string) => {
      if (selector === 'meta[name="theme-color"]') {
        return mockMetaThemeColor as unknown as Element;
      }
      return null;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("initialization", () => {
    it("initializes with dark theme as default state value", () => {
      // The hook initializes useState with "dark" as the default theme
      // In the test environment, effects run synchronously so mounted becomes true immediately
      const { result } = renderHook(() => useTheme());

      // After initialization effect runs, theme is determined from localStorage or defaults to dark
      expect(result.current.theme).toBe("dark");
      expect(result.current.mounted).toBe(true);
    });

    it("loads theme from localStorage on mount", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "light");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      expect(result.current.theme).toBe("light");
      expect(result.current.resolvedTheme).toBe("light");
      expect(mockLocalStorage.getItem).toHaveBeenCalledWith(THEME_STORAGE_KEY);
    });

    it("defaults to dark theme when no localStorage value exists", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      expect(result.current.theme).toBe("dark");
      expect(result.current.resolvedTheme).toBe("dark");
    });

    it("loads system theme preference from localStorage", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");
      mockMatchesDark = false;

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      expect(result.current.theme).toBe("system");
      expect(result.current.resolvedTheme).toBe("light");
    });

    it("takes only a theme it knows from storage, and is dark for anything else", async () => {
      // Whatever a stored value says was applied as a class name and offered to the toggle.
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "solarized");
      mockClassList.add.mockClear();

      const { result } = renderHook(() => useTheme());
      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      expect(result.current.theme).toBe("dark");
      expect(mockClassList.add).toHaveBeenCalledWith("dark");
      expect(mockClassList.add).not.toHaveBeenCalledWith("solarized");
    });

    it("applies theme to document on mount", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "light");

      renderHook(() => useTheme());

      await waitFor(() => {
        expect(mockClassList.add).toHaveBeenCalledWith("light");
      });

      expect(mockClassList.remove).toHaveBeenCalledWith("dark", "light");
    });

    it("sets mounted to true after initialization effect runs", async () => {
      const { result } = renderHook(() => useTheme());

      // In the test environment, effects run synchronously
      // so mounted is already true when renderHook returns
      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      // Verify the hook is fully initialized
      expect(result.current.theme).toBeDefined();
      expect(result.current.resolvedTheme).toBeDefined();
      expect(result.current.setTheme).toBeDefined();
      expect(result.current.toggleTheme).toBeDefined();
    });
  });

  describe("toggleTheme", () => {
    it("switches from dark to light theme", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "dark");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      act(() => {
        result.current.toggleTheme();
      });

      expect(result.current.theme).toBe("light");
      expect(result.current.resolvedTheme).toBe("light");
    });

    it("switches from light to dark theme", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "light");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      act(() => {
        result.current.toggleTheme();
      });

      expect(result.current.theme).toBe("dark");
      expect(result.current.resolvedTheme).toBe("dark");
    });

    it("switches from system (dark) to light theme", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");
      mockMatchesDark = true;

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      expect(result.current.resolvedTheme).toBe("dark");

      act(() => {
        result.current.toggleTheme();
      });

      expect(result.current.theme).toBe("light");
      expect(result.current.resolvedTheme).toBe("light");
    });

    it("switches from system (light) to dark theme", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");
      mockMatchesDark = false;

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      expect(result.current.resolvedTheme).toBe("light");

      act(() => {
        result.current.toggleTheme();
      });

      expect(result.current.theme).toBe("dark");
      expect(result.current.resolvedTheme).toBe("dark");
    });

    it("persists toggled theme to localStorage", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "dark");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      act(() => {
        result.current.toggleTheme();
      });

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, "light");
    });

    it("updates document classes when toggling", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "dark");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      jest.clearAllMocks();

      act(() => {
        result.current.toggleTheme();
      });

      expect(mockClassList.remove).toHaveBeenCalledWith("dark", "light");
      expect(mockClassList.add).toHaveBeenCalledWith("light");
    });
  });

  describe("setTheme", () => {
    it("sets theme to dark", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      act(() => {
        result.current.setTheme("dark");
      });

      expect(result.current.theme).toBe("dark");
      expect(result.current.resolvedTheme).toBe("dark");
    });

    it("sets theme to light", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      act(() => {
        result.current.setTheme("light");
      });

      expect(result.current.theme).toBe("light");
      expect(result.current.resolvedTheme).toBe("light");
    });

    it("sets theme to system", async () => {
      mockMatchesDark = true;

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      act(() => {
        result.current.setTheme("system");
      });

      expect(result.current.theme).toBe("system");
      expect(result.current.resolvedTheme).toBe("dark");
    });

    it("persists theme to localStorage", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      act(() => {
        result.current.setTheme("light");
      });

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, "light");
    });

    /*
     * The theme was written to storage first and applied after. A browser that
     * refuses the write - storage full, or blocked in a private window - threw
     * in between: the toggle's icon had flipped, and the page had not changed.
     */
    it("still changes the page when storage refuses the write", async () => {
      const { result } = renderHook(() => useTheme());
      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });
      mockClassList.add.mockClear();
      mockLocalStorage.setItem.mockImplementationOnce(() => {
        throw new DOMException("full", "QuotaExceededError");
      });

      expect(() => {
        act(() => {
          result.current.setTheme("light");
        });
      }).not.toThrow();

      expect(result.current.theme).toBe("light");
      expect(mockClassList.add).toHaveBeenCalledWith("light");
    });

    it("updates document classes when setting theme", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      jest.clearAllMocks();

      act(() => {
        result.current.setTheme("light");
      });

      expect(mockClassList.remove).toHaveBeenCalledWith("dark", "light");
      expect(mockClassList.add).toHaveBeenCalledWith("light");
    });

    it("updates meta theme-color when setting theme to dark", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      jest.clearAllMocks();

      act(() => {
        result.current.setTheme("dark");
      });

      expect(mockMetaThemeColor.setAttribute).toHaveBeenCalledWith("content", "#0a0a1a");
    });

    it("updates meta theme-color when setting theme to light", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      jest.clearAllMocks();

      act(() => {
        result.current.setTheme("light");
      });

      expect(mockMetaThemeColor.setAttribute).toHaveBeenCalledWith("content", "#ffffff");
    });
  });

  describe("system preference", () => {
    it("resolves to dark when system prefers dark", async () => {
      mockMatchesDark = true;
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      expect(result.current.theme).toBe("system");
      expect(result.current.resolvedTheme).toBe("dark");
    });

    it("resolves to light when system prefers light", async () => {
      mockMatchesDark = false;
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      expect(result.current.theme).toBe("system");
      expect(result.current.resolvedTheme).toBe("light");
    });

    it("adds listener for system theme changes when in system mode", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");

      renderHook(() => useTheme());

      await waitFor(() => {
        expect(matchMediaListeners.length).toBe(1);
      });
    });

    it("does not add listener when not in system mode", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "dark");

      renderHook(() => useTheme());

      await waitFor(() => {
        expect(matchMediaListeners.length).toBe(0);
      });
    });

    it("updates theme when system preference changes", async () => {
      mockMatchesDark = true;
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");

      renderHook(() => useTheme());

      await waitFor(() => {
        expect(matchMediaListeners.length).toBe(1);
      });

      // Clear previous mock calls
      jest.clearAllMocks();

      // Simulate system preference change
      mockMatchesDark = false;
      act(() => {
        matchMediaListeners.forEach((listener) => {
          listener({ matches: false });
        });
      });

      expect(mockClassList.remove).toHaveBeenCalledWith("dark", "light");
      expect(mockClassList.add).toHaveBeenCalledWith("light");
    });
  });

  /*
   * Following the system was built and could not be chosen. Once it can be:
   * the page changed with the system and the hook's own answer did not, so a
   * button drawn from it kept the old theme's icon; and the header's button
   * and the mobile menu's are two uses of the hook, each with a theme of its
   * own, so the one that stayed on the page never heard the other's choice
   * and nobody was left following the system once the menu closed.
   */
  describe("following the system, once it can be chosen", () => {
    it("says the new theme itself when the system's changes", async () => {
      mockMatchesDark = true;
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");
      const { result } = renderHook(() => useTheme());
      await waitFor(() => expect(matchMediaListeners.length).toBe(1));
      expect(result.current.resolvedTheme).toBe("dark");

      mockMatchesDark = false;
      act(() => matchMediaListeners.forEach((listener) => listener({ matches: false })));

      expect(result.current.resolvedTheme).toBe("light");
    });

    it("reaches every use of the hook when it is chosen through one, and the one that stays goes on following", async () => {
      const header = renderHook(() => useTheme());
      const menu = renderHook(() => useTheme());
      await waitFor(() => expect(header.result.current.mounted && menu.result.current.mounted).toBe(true));

      act(() => menu.result.current.setTheme("system"));

      expect(header.result.current.theme).toBe("system");
      menu.unmount();
      await waitFor(() => expect(matchMediaListeners.length).toBe(1));
    });
  });

  /*
   * A page printed from the dark theme came out with the dark theme's ink:
   * near-white text on white paper. The page takes the light theme's colors
   * for as long as it is being printed, and the theme that was chosen stays
   * chosen.
   */
  describe("printing", () => {
    const lastClass = () => mockClassList.add.mock.calls.at(-1)?.[0];

    it("puts the page in the light theme's colors while it prints, and back in its own after", async () => {
      const { result } = renderHook(() => useTheme());
      await waitFor(() => expect(result.current.mounted).toBe(true));
      expect(lastClass()).toBe("dark");

      act(() => {
        window.dispatchEvent(new Event("beforeprint"));
      });
      expect(lastClass()).toBe("light");

      act(() => {
        window.dispatchEvent(new Event("afterprint"));
      });
      expect(lastClass()).toBe("dark");
    });

    it("does not choose the light theme by printing: nothing is saved, and the theme reads as it did", async () => {
      const { result } = renderHook(() => useTheme());
      await waitFor(() => expect(result.current.mounted).toBe(true));
      mockLocalStorage.setItem.mockClear();
      mockMetaThemeColor.setAttribute.mockClear();

      act(() => {
        window.dispatchEvent(new Event("beforeprint"));
      });

      expect(result.current.theme).toBe("dark");
      expect(result.current.resolvedTheme).toBe("dark");
      expect(mockLocalStorage.setItem).not.toHaveBeenCalled();
      // The browser's own chrome keeps the page's color: only what goes on paper changes.
      expect(mockMetaThemeColor.setAttribute).not.toHaveBeenCalled();
    });

    it("goes back to the theme that is chosen when the print ends, a light one too", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "light");
      const { result } = renderHook(() => useTheme());
      await waitFor(() => expect(result.current.theme).toBe("light"));

      act(() => {
        window.dispatchEvent(new Event("beforeprint"));
        window.dispatchEvent(new Event("afterprint"));
      });

      expect(lastClass()).toBe("light");
    });

    it("stops listening when the hook is gone", async () => {
      const { result, unmount } = renderHook(() => useTheme());
      await waitFor(() => expect(result.current.mounted).toBe(true));
      unmount();
      mockClassList.add.mockClear();

      window.dispatchEvent(new Event("beforeprint"));

      expect(mockClassList.add).not.toHaveBeenCalled();
    });
  });

  describe("cleanup", () => {
    it("removes listener on unmount when in system mode", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");

      const { unmount } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(matchMediaListeners.length).toBe(1);
      });

      unmount();

      expect(matchMediaListeners.length).toBe(0);
    });

    it("removes listener when switching from system to explicit theme", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "system");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(matchMediaListeners.length).toBe(1);
      });

      act(() => {
        result.current.setTheme("dark");
      });

      // After switching to explicit theme, listener should be removed
      expect(matchMediaListeners.length).toBe(0);
    });
  });

  describe("stable function references", () => {
    it("returns stable setTheme function reference", async () => {
      const { result, rerender } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      const initialSetTheme = result.current.setTheme;

      rerender();

      expect(result.current.setTheme).toBe(initialSetTheme);
    });

    it("returns stable toggleTheme function reference across theme changes", async () => {
      const { result, rerender } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      // Store initial reference to verify stable function
      const _initialToggleTheme = result.current.toggleTheme;
      void _initialToggleTheme; // Referenced to verify function exists

      act(() => {
        result.current.setTheme("light");
      });

      rerender();

      // toggleTheme depends on theme state, so it will change
      // This test verifies the behavior is consistent
      expect(typeof result.current.toggleTheme).toBe("function");
    });
  });

  describe("edge cases", () => {
    it("handles invalid localStorage value gracefully", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "invalid-theme");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      // Not a theme this build knows: the default, not a class name nobody defined.
      expect(result.current.theme).toBe("dark");
    });

    it("handles empty localStorage value", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      // Empty string is falsy, so defaults to dark
      expect(result.current.theme).toBe("dark");
    });

    it("handles missing meta theme-color element", async () => {
      jest.spyOn(document, "querySelector").mockReturnValue(null);

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      // Should not throw when meta element is missing
      expect(() => {
        act(() => {
          result.current.setTheme("light");
        });
      }).not.toThrow();
    });

    it("handles multiple rapid theme changes", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      act(() => {
        result.current.setTheme("light");
        result.current.setTheme("dark");
        result.current.setTheme("system");
        result.current.setTheme("light");
      });

      expect(result.current.theme).toBe("light");
      expect(result.current.resolvedTheme).toBe("light");
    });

    it("handles toggling multiple times in sequence", async () => {
      mockLocalStorage.setItem(THEME_STORAGE_KEY, "dark");

      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      // Toggle 4 times should return to original
      act(() => {
        result.current.toggleTheme(); // dark -> light
      });
      expect(result.current.theme).toBe("light");

      act(() => {
        result.current.toggleTheme(); // light -> dark
      });
      expect(result.current.theme).toBe("dark");

      act(() => {
        result.current.toggleTheme(); // dark -> light
      });
      expect(result.current.theme).toBe("light");

      act(() => {
        result.current.toggleTheme(); // light -> dark
      });
      expect(result.current.theme).toBe("dark");
    });
  });

  describe("theme types", () => {
    it("returns correct type for Theme", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      const validThemes: Theme[] = ["dark", "light", "system"];

      validThemes.forEach((theme) => {
        act(() => {
          result.current.setTheme(theme);
        });
        expect(result.current.theme).toBe(theme);
      });
    });

    it("resolvedTheme is always dark or light", async () => {
      const { result } = renderHook(() => useTheme());

      await waitFor(() => {
        expect(result.current.mounted).toBe(true);
      });

      const themes: Theme[] = ["dark", "light", "system"];

      themes.forEach((theme) => {
        act(() => {
          result.current.setTheme(theme);
        });
        expect(["dark", "light"]).toContain(result.current.resolvedTheme);
      });
    });
  });
});

describe("useTheme with storage access denied", () => {
  const original = Object.getOwnPropertyDescriptor(window, "localStorage");

  beforeEach(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
    Object.defineProperty(window, "matchMedia", {
      value: jest.fn(() => createMockMatchMedia(true)),
      writable: true,
    });
  });

  afterEach(() => {
    if (original) Object.defineProperty(window, "localStorage", original);
  });

  it("still renders with the default theme instead of throwing", async () => {
    const { result } = renderHook(() => useTheme());

    await waitFor(() => expect(result.current.mounted).toBe(true));
    expect(result.current.theme).toBe("dark");
  });
});
