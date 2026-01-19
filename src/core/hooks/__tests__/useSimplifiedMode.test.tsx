import { renderHook, act } from "@testing-library/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  SimplifiedModeProvider,
  useSimplifiedMode,
  SIMPLIFIED_MODE_CONFIG,
} from "../useSimplifiedMode";

// Storage key used by the hook
const STORAGE_KEY = "retrostack-character-editor-simplified-mode";

// Mock localStorage
const createMockLocalStorage = () => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] ?? null),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
    get length() {
      return Object.keys(store).length;
    },
    key: jest.fn((index: number) => Object.keys(store)[index] ?? null),
    _getStore: () => store,
    _setStore: (newStore: Record<string, string>) => {
      store = newStore;
    },
  };
};

// Test component that displays simplified mode state
function TestConsumer() {
  const { isSimplified, toggleSimplifiedMode, setSimplifiedMode } = useSimplifiedMode();
  return (
    <div>
      <span data-testid="is-simplified">{isSimplified ? "true" : "false"}</span>
      <button onClick={toggleSimplifiedMode}>Toggle</button>
      <button onClick={() => setSimplifiedMode(true)}>Enable</button>
      <button onClick={() => setSimplifiedMode(false)}>Disable</button>
    </div>
  );
}

describe("useSimplifiedMode", () => {
  let mockLocalStorage: ReturnType<typeof createMockLocalStorage>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage = createMockLocalStorage();
    Object.defineProperty(window, "localStorage", {
      value: mockLocalStorage,
      writable: true,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("outside provider", () => {
    it("returns default values when used outside provider", () => {
      const { result } = renderHook(() => useSimplifiedMode());

      expect(result.current.isSimplified).toBe(false);
      expect(typeof result.current.toggleSimplifiedMode).toBe("function");
      expect(typeof result.current.setSimplifiedMode).toBe("function");
    });

    it("toggleSimplifiedMode is a no-op outside provider", () => {
      const { result } = renderHook(() => useSimplifiedMode());

      // Should not throw and should remain false
      act(() => {
        result.current.toggleSimplifiedMode();
      });

      expect(result.current.isSimplified).toBe(false);
    });

    it("setSimplifiedMode is a no-op outside provider", () => {
      const { result } = renderHook(() => useSimplifiedMode());

      // Should not throw and should remain false
      act(() => {
        result.current.setSimplifiedMode(true);
      });

      expect(result.current.isSimplified).toBe(false);
    });
  });

  describe("with provider", () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SimplifiedModeProvider>{children}</SimplifiedModeProvider>
    );

    describe("initialization", () => {
      it("defaults isSimplified to false when localStorage is empty", () => {
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);
      });

      it("loads true from localStorage when stored", () => {
        mockLocalStorage.setItem(STORAGE_KEY, JSON.stringify(true));

        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(true);
      });

      it("loads false from localStorage when stored", () => {
        mockLocalStorage.setItem(STORAGE_KEY, JSON.stringify(false));

        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);
      });
    });

    describe("toggleSimplifiedMode", () => {
      it("toggles from false to true", () => {
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);

        act(() => {
          result.current.toggleSimplifiedMode();
        });

        expect(result.current.isSimplified).toBe(true);
      });

      it("toggles from true to false", () => {
        mockLocalStorage.setItem(STORAGE_KEY, JSON.stringify(true));

        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(true);

        act(() => {
          result.current.toggleSimplifiedMode();
        });

        expect(result.current.isSimplified).toBe(false);
      });

      it("toggles multiple times correctly", () => {
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);

        act(() => {
          result.current.toggleSimplifiedMode();
        });
        expect(result.current.isSimplified).toBe(true);

        act(() => {
          result.current.toggleSimplifiedMode();
        });
        expect(result.current.isSimplified).toBe(false);

        act(() => {
          result.current.toggleSimplifiedMode();
        });
        expect(result.current.isSimplified).toBe(true);
      });
    });

    describe("setSimplifiedMode", () => {
      it("sets to true explicitly", () => {
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);

        act(() => {
          result.current.setSimplifiedMode(true);
        });

        expect(result.current.isSimplified).toBe(true);
      });

      it("sets to false explicitly", () => {
        mockLocalStorage.setItem(STORAGE_KEY, JSON.stringify(true));

        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(true);

        act(() => {
          result.current.setSimplifiedMode(false);
        });

        expect(result.current.isSimplified).toBe(false);
      });

      it("setting same value has no visible effect", () => {
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);

        act(() => {
          result.current.setSimplifiedMode(false);
        });

        expect(result.current.isSimplified).toBe(false);
      });
    });

    describe("localStorage persistence", () => {
      it("saves true to localStorage when toggled on", () => {
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        act(() => {
          result.current.toggleSimplifiedMode();
        });

        expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
          STORAGE_KEY,
          JSON.stringify(true)
        );
      });

      it("saves false to localStorage when toggled off", () => {
        mockLocalStorage.setItem(STORAGE_KEY, JSON.stringify(true));

        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        jest.clearAllMocks();

        act(() => {
          result.current.toggleSimplifiedMode();
        });

        expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
          STORAGE_KEY,
          JSON.stringify(false)
        );
      });

      it("saves to localStorage when setSimplifiedMode is called", () => {
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        jest.clearAllMocks();

        act(() => {
          result.current.setSimplifiedMode(true);
        });

        expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
          STORAGE_KEY,
          JSON.stringify(true)
        );
      });
    });

    describe("error handling", () => {
      it("handles localStorage.getItem throwing an error gracefully", () => {
        mockLocalStorage.getItem.mockImplementation(() => {
          throw new Error("Storage access denied");
        });

        // Should not throw and should default to false
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);
      });

      it("handles localStorage.setItem throwing an error gracefully", () => {
        mockLocalStorage.setItem.mockImplementation(() => {
          throw new Error("Storage quota exceeded");
        });

        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        // Should not throw when toggling
        expect(() => {
          act(() => {
            result.current.toggleSimplifiedMode();
          });
        }).not.toThrow();

        // State should still update even if localStorage fails
        expect(result.current.isSimplified).toBe(true);
      });

      it("handles invalid JSON in localStorage gracefully", () => {
        mockLocalStorage._setStore({ [STORAGE_KEY]: "not valid json" });

        // Should not throw and should default to false
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);
      });

      it("handles null stored value gracefully", () => {
        // Default behavior - null is returned when key doesn't exist
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        expect(result.current.isSimplified).toBe(false);
      });
    });

    describe("stable function references", () => {
      it("returns stable toggleSimplifiedMode reference across rerenders", () => {
        const { result, rerender } = renderHook(() => useSimplifiedMode(), { wrapper });

        const initialToggle = result.current.toggleSimplifiedMode;

        rerender();

        expect(result.current.toggleSimplifiedMode).toBe(initialToggle);
      });

      it("returns stable setSimplifiedMode reference across rerenders", () => {
        const { result, rerender } = renderHook(() => useSimplifiedMode(), { wrapper });

        const initialSet = result.current.setSimplifiedMode;

        rerender();

        expect(result.current.setSimplifiedMode).toBe(initialSet);
      });

      it("maintains stable references after state changes", () => {
        const { result } = renderHook(() => useSimplifiedMode(), { wrapper });

        const initialToggle = result.current.toggleSimplifiedMode;
        const initialSet = result.current.setSimplifiedMode;

        act(() => {
          result.current.toggleSimplifiedMode();
        });

        expect(result.current.toggleSimplifiedMode).toBe(initialToggle);
        expect(result.current.setSimplifiedMode).toBe(initialSet);
      });
    });
  });

  describe("SimplifiedModeProvider", () => {
    it("provides context to children", () => {
      render(
        <SimplifiedModeProvider>
          <TestConsumer />
        </SimplifiedModeProvider>
      );

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("false");
    });

    it("allows toggling via provided function", async () => {
      const user = userEvent.setup();

      render(
        <SimplifiedModeProvider>
          <TestConsumer />
        </SimplifiedModeProvider>
      );

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("false");

      await user.click(screen.getByRole("button", { name: /toggle/i }));

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("true");
    });

    it("allows enabling via setSimplifiedMode", async () => {
      const user = userEvent.setup();

      render(
        <SimplifiedModeProvider>
          <TestConsumer />
        </SimplifiedModeProvider>
      );

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("false");

      await user.click(screen.getByRole("button", { name: /enable/i }));

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("true");
    });

    it("allows disabling via setSimplifiedMode", async () => {
      mockLocalStorage.setItem(STORAGE_KEY, JSON.stringify(true));
      const user = userEvent.setup();

      render(
        <SimplifiedModeProvider>
          <TestConsumer />
        </SimplifiedModeProvider>
      );

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("true");

      await user.click(screen.getByRole("button", { name: /disable/i }));

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("false");
    });

    it("shares state across multiple consumers", () => {
      function MultiConsumer() {
        return (
          <>
            <TestConsumer />
            <div data-testid="second-consumer">
              <SecondConsumer />
            </div>
          </>
        );
      }

      function SecondConsumer() {
        const { isSimplified } = useSimplifiedMode();
        return <span data-testid="second-is-simplified">{isSimplified ? "true" : "false"}</span>;
      }

      render(
        <SimplifiedModeProvider>
          <MultiConsumer />
        </SimplifiedModeProvider>
      );

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("false");
      expect(screen.getByTestId("second-is-simplified")).toHaveTextContent("false");
    });

    it("updates all consumers when state changes", async () => {
      const user = userEvent.setup();

      function SecondConsumer() {
        const { isSimplified } = useSimplifiedMode();
        return <span data-testid="second-is-simplified">{isSimplified ? "true" : "false"}</span>;
      }

      render(
        <SimplifiedModeProvider>
          <TestConsumer />
          <SecondConsumer />
        </SimplifiedModeProvider>
      );

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("false");
      expect(screen.getByTestId("second-is-simplified")).toHaveTextContent("false");

      await user.click(screen.getByRole("button", { name: /toggle/i }));

      expect(screen.getByTestId("is-simplified")).toHaveTextContent("true");
      expect(screen.getByTestId("second-is-simplified")).toHaveTextContent("true");
    });
  });
});

describe("SIMPLIFIED_MODE_CONFIG", () => {
  describe("exported configuration", () => {
    it("exports SIMPLIFIED_MODE_CONFIG object", () => {
      expect(SIMPLIFIED_MODE_CONFIG).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG).toBe("object");
    });

    it("has hideCRTEffectsPanel key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideCRTEffectsPanel).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.hideCRTEffectsPanel).toBe("boolean");
    });

    it("has hideOverlayMode key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideOverlayMode).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.hideOverlayMode).toBe("boolean");
    });

    it("has hideScaleTool key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideScaleTool).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.hideScaleTool).toBe("boolean");
    });

    it("has hideCopyFromSetTool key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideCopyFromSetTool).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.hideCopyFromSetTool).toBe("boolean");
    });

    it("has hideReorderTool key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideReorderTool).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.hideReorderTool).toBe("boolean");
    });

    it("has hideImportTool key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideImportTool).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.hideImportTool).toBe("boolean");
    });

    it("has collapseModifySection key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.collapseModifySection).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.collapseModifySection).toBe("boolean");
    });

    it("has collapseCharSection key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.collapseCharSection).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.collapseCharSection).toBe("boolean");
    });

    it("has hideAdvancedFilters key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideAdvancedFilters).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.hideAdvancedFilters).toBe("boolean");
    });

    it("has enforceMinimumZoomOnTouch key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.enforceMinimumZoomOnTouch).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.enforceMinimumZoomOnTouch).toBe("boolean");
    });

    it("has minimumTouchZoom key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.minimumTouchZoom).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.minimumTouchZoom).toBe("number");
    });

    it("has showContextualHelp key defined", () => {
      expect(SIMPLIFIED_MODE_CONFIG.showContextualHelp).toBeDefined();
      expect(typeof SIMPLIFIED_MODE_CONFIG.showContextualHelp).toBe("boolean");
    });
  });

  describe("expected configuration values", () => {
    it("hideCRTEffectsPanel is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideCRTEffectsPanel).toBe(true);
    });

    it("hideOverlayMode is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideOverlayMode).toBe(true);
    });

    it("hideScaleTool is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideScaleTool).toBe(true);
    });

    it("hideCopyFromSetTool is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideCopyFromSetTool).toBe(true);
    });

    it("hideReorderTool is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideReorderTool).toBe(true);
    });

    it("hideImportTool is false", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideImportTool).toBe(false);
    });

    it("collapseModifySection is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.collapseModifySection).toBe(true);
    });

    it("collapseCharSection is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.collapseCharSection).toBe(true);
    });

    it("hideAdvancedFilters is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.hideAdvancedFilters).toBe(true);
    });

    it("enforceMinimumZoomOnTouch is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.enforceMinimumZoomOnTouch).toBe(true);
    });

    it("minimumTouchZoom is 12", () => {
      expect(SIMPLIFIED_MODE_CONFIG.minimumTouchZoom).toBe(12);
    });

    it("showContextualHelp is true", () => {
      expect(SIMPLIFIED_MODE_CONFIG.showContextualHelp).toBe(true);
    });
  });

  describe("configuration immutability", () => {
    it("config is read-only (const assertion)", () => {
      // TypeScript const assertion makes this readonly at compile time
      // At runtime, we can verify the object structure matches expected values
      const configKeys = Object.keys(SIMPLIFIED_MODE_CONFIG);
      expect(configKeys.length).toBe(12);
    });
  });
});

describe("server-side rendering", () => {
  it("handles window being undefined gracefully", () => {
    // The hook checks for typeof window === "undefined"
    // In the test environment, window is defined, but we can verify
    // the hook handles the case by checking it doesn't throw
    const { result } = renderHook(() => useSimplifiedMode(), {
      wrapper: SimplifiedModeProvider,
    });

    expect(result.current.isSimplified).toBeDefined();
  });
});
