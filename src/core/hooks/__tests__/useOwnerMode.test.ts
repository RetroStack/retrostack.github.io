import { renderHook, act } from "@testing-library/react";
import { useOwnerMode } from "../useOwnerMode";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";

// Storage key used by the hook
const STORAGE_KEY = "retrostack-owner-mode";

// Create a fresh mock localStorage for each test
function createMockLocalStorage() {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] || null),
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
    key: jest.fn((index: number) => Object.keys(store)[index] || null),
    _getStore: () => store,
    _setStore: (newStore: Record<string, string>) => {
      store = newStore;
    },
  };
}

// Track storage event listeners
type StorageEventHandler = (event: StorageEvent) => void;
let storageEventListeners: StorageEventHandler[] = [];
let mockLocalStorage: ReturnType<typeof createMockLocalStorage>;

// Save original implementations
const originalAddEventListener = window.addEventListener;
const originalRemoveEventListener = window.removeEventListener;
const originalDispatchEvent = window.dispatchEvent;

describe("useOwnerMode", () => {
  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    storageEventListeners = [];

    // Create fresh localStorage mock
    mockLocalStorage = createMockLocalStorage();

    // Setup localStorage mock
    Object.defineProperty(window, "localStorage", {
      value: mockLocalStorage,
      writable: true,
      configurable: true,
    });

    // Mock addEventListener to track storage listeners
    window.addEventListener = jest.fn((event: string, handler: EventListener) => {
      if (event === "storage") {
        storageEventListeners.push(handler as StorageEventHandler);
      }
      return originalAddEventListener.call(window, event, handler);
    }) as typeof window.addEventListener;

    // Mock removeEventListener to track removal
    window.removeEventListener = jest.fn((event: string, handler: EventListener) => {
      if (event === "storage") {
        storageEventListeners = storageEventListeners.filter((h) => h !== handler);
      }
      return originalRemoveEventListener.call(window, event, handler);
    }) as typeof window.removeEventListener;

    // Mock dispatchEvent to capture storage events
    window.dispatchEvent = jest.fn((event: Event) => {
      if (event instanceof StorageEvent && event.type === "storage") {
        storageEventListeners.forEach((listener) => {
          listener(event);
        });
      }
      return originalDispatchEvent.call(window, event);
    }) as typeof window.dispatchEvent;
  });

  afterEach(() => {
    window.addEventListener = originalAddEventListener;
    window.removeEventListener = originalRemoveEventListener;
    window.dispatchEvent = originalDispatchEvent;
  });

  describe("initial state", () => {
    it("returns false when no localStorage value exists", () => {
      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);
    });

    it("returns false when localStorage value is not 'true'", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "false");

      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);
    });

    it("returns false when localStorage value is empty string", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "");

      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);
    });

    it("returns false for any value other than 'true'", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "yes");

      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);
    });
  });

  describe("persisted state", () => {
    it("returns true when localStorage has 'true'", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "true");

      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(true);
    });

    it("reads from the correct storage key", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "true");

      renderHook(() => useOwnerMode());

      expect(mockLocalStorage.getItem).toHaveBeenCalledWith(STORAGE_KEY);
    });
  });

  describe("toggle on", () => {
    it("sets localStorage to 'true' when toggling from off to on", () => {
      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);

      act(() => {
        result.current.toggleOwnerMode();
      });

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(STORAGE_KEY, "true");
      expect(result.current.isOwnerMode).toBe(true);
    });

    it("dispatches storage event for same-tab reactivity when toggling on", () => {
      const { result } = renderHook(() => useOwnerMode());

      act(() => {
        result.current.toggleOwnerMode();
      });

      expect(window.dispatchEvent).toHaveBeenCalled();
      const dispatchedEvent = (window.dispatchEvent as jest.Mock).mock.calls.find(
        (call) => call[0] instanceof StorageEvent && call[0].key === STORAGE_KEY,
      );
      expect(dispatchedEvent).toBeDefined();
    });
  });

  describe("toggle off", () => {
    it("removes localStorage key when toggling from on to off", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "true");

      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(true);

      act(() => {
        result.current.toggleOwnerMode();
      });

      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith(STORAGE_KEY);
      expect(result.current.isOwnerMode).toBe(false);
    });

    it("dispatches storage event for same-tab reactivity when toggling off", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "true");

      const { result } = renderHook(() => useOwnerMode());

      act(() => {
        result.current.toggleOwnerMode();
      });

      expect(window.dispatchEvent).toHaveBeenCalled();
      const dispatchedEvent = (window.dispatchEvent as jest.Mock).mock.calls.find(
        (call) => call[0] instanceof StorageEvent && call[0].key === STORAGE_KEY,
      );
      expect(dispatchedEvent).toBeDefined();
    });
  });

  describe("cross-tab sync", () => {
    it("subscribes to storage events on mount", () => {
      renderHook(() => useOwnerMode());

      expect(window.addEventListener).toHaveBeenCalledWith("storage", expect.any(Function));
      expect(storageEventListeners.length).toBe(1);
    });

    it("unsubscribes from storage events on unmount", () => {
      const { unmount } = renderHook(() => useOwnerMode());

      expect(storageEventListeners.length).toBe(1);

      unmount();

      expect(window.removeEventListener).toHaveBeenCalledWith("storage", expect.any(Function));
      expect(storageEventListeners.length).toBe(0);
    });

    it("responds to storage events from other tabs", () => {
      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);

      // Simulate storage change from another tab
      mockLocalStorage.setItem(STORAGE_KEY, "true");
      act(() => {
        const event = new StorageEvent("storage", {
          key: STORAGE_KEY,
          newValue: "true",
          oldValue: null,
        });
        storageEventListeners.forEach((listener) => listener(event));
      });

      expect(result.current.isOwnerMode).toBe(true);
    });

    it("updates to false when another tab removes the key", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "true");

      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(true);

      // Simulate storage change from another tab (key removed)
      mockLocalStorage.removeItem(STORAGE_KEY);
      act(() => {
        const event = new StorageEvent("storage", {
          key: STORAGE_KEY,
          newValue: null,
          oldValue: "true",
        });
        storageEventListeners.forEach((listener) => listener(event));
      });

      expect(result.current.isOwnerMode).toBe(false);
    });
  });

  describe("same-tab reactivity", () => {
    it("dispatches storage event with correct key when toggling", () => {
      const { result } = renderHook(() => useOwnerMode());

      act(() => {
        result.current.toggleOwnerMode();
      });

      const dispatchCalls = (window.dispatchEvent as jest.Mock).mock.calls;
      const storageEventCall = dispatchCalls.find(
        (call) => call[0] instanceof StorageEvent && call[0].key === STORAGE_KEY,
      );

      expect(storageEventCall).toBeDefined();
      expect(storageEventCall[0].key).toBe(STORAGE_KEY);
    });

    it("updates state when storage event is dispatched in same tab", () => {
      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);

      // Toggle should update state via the dispatched storage event
      act(() => {
        result.current.toggleOwnerMode();
      });

      expect(result.current.isOwnerMode).toBe(true);
    });
  });

  describe("storage event filtering", () => {
    it("only responds to events with the correct storage key", () => {
      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);

      // Simulate storage event with a different key
      act(() => {
        const event = new StorageEvent("storage", {
          key: "some-other-key",
          newValue: "true",
          oldValue: null,
        });
        storageEventListeners.forEach((listener) => listener(event));
      });

      // Should not change because the key doesn't match
      expect(result.current.isOwnerMode).toBe(false);
    });

    it("ignores storage events with null key", () => {
      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);

      // Simulate storage event with null key (happens when storage.clear() is called)
      act(() => {
        const event = new StorageEvent("storage", {
          key: null,
          newValue: null,
          oldValue: null,
        });
        storageEventListeners.forEach((listener) => listener(event));
      });

      // Should not trigger any state change
      expect(result.current.isOwnerMode).toBe(false);
    });
  });

  describe("SSR safety", () => {
    it("getServerSnapshot returns false", () => {
      // The hook uses useSyncExternalStore with getServerSnapshot returning false
      // We can verify this behavior by checking that the hook works correctly
      // when there's no localStorage value (simulating server environment)

      const { result } = renderHook(() => useOwnerMode());

      // Initial state should be false (what getServerSnapshot returns)
      expect(result.current.isOwnerMode).toBe(false);
    });
  });

  describe("error handling", () => {
    it("handles localStorage.getItem throwing an error gracefully", () => {
      mockLocalStorage.getItem.mockImplementation(() => {
        throw new Error("localStorage not available");
      });

      const { result } = renderHook(() => useOwnerMode());

      // Should return false when localStorage throws
      expect(result.current.isOwnerMode).toBe(false);
    });

    it("handles localStorage.setItem throwing an error gracefully", () => {
      // First, we need to let the hook initialize normally
      const { result } = renderHook(() => useOwnerMode());

      // Now mock setItem to throw
      mockLocalStorage.setItem.mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });

      // Should not throw when toggling
      expect(() => {
        act(() => {
          result.current.toggleOwnerMode();
        });
      }).not.toThrow();
    });

    it("handles localStorage.removeItem throwing an error gracefully", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "true");

      const { result } = renderHook(() => useOwnerMode());

      // Now mock removeItem to throw
      mockLocalStorage.removeItem.mockImplementation(() => {
        throw new Error("Storage error");
      });

      // Should not throw when toggling off
      expect(() => {
        act(() => {
          result.current.toggleOwnerMode();
        });
      }).not.toThrow();
    });

    it("handles dispatchEvent throwing an error gracefully", () => {
      const { result } = renderHook(() => useOwnerMode());

      // Mock dispatchEvent to throw
      window.dispatchEvent = jest.fn(() => {
        throw new Error("Event dispatch error");
      });

      // Should not throw when toggling
      expect(() => {
        act(() => {
          result.current.toggleOwnerMode();
        });
      }).not.toThrow();
    });
  });

  describe("stable function reference", () => {
    it("returns stable toggleOwnerMode function reference", () => {
      const { result, rerender } = renderHook(() => useOwnerMode());

      const initialToggle = result.current.toggleOwnerMode;

      rerender();

      expect(result.current.toggleOwnerMode).toBe(initialToggle);
    });

    it("maintains stable function reference after state changes", () => {
      const { result } = renderHook(() => useOwnerMode());

      const initialToggle = result.current.toggleOwnerMode;

      act(() => {
        result.current.toggleOwnerMode();
      });

      expect(result.current.toggleOwnerMode).toBe(initialToggle);
    });
  });

  describe("multiple toggles", () => {
    it("handles multiple toggles with separate act calls correctly", () => {
      const { result } = renderHook(() => useOwnerMode());

      expect(result.current.isOwnerMode).toBe(false);

      // Toggle multiple times with separate act calls
      act(() => {
        result.current.toggleOwnerMode(); // false -> true
      });
      expect(result.current.isOwnerMode).toBe(true);

      act(() => {
        result.current.toggleOwnerMode(); // true -> false
      });
      expect(result.current.isOwnerMode).toBe(false);

      act(() => {
        result.current.toggleOwnerMode(); // false -> true
      });
      expect(result.current.isOwnerMode).toBe(true);

      act(() => {
        result.current.toggleOwnerMode(); // true -> false
      });
      expect(result.current.isOwnerMode).toBe(false);
    });

    it("verifies localStorage state after toggles", () => {
      const { result } = renderHook(() => useOwnerMode());

      // Toggle on
      act(() => {
        result.current.toggleOwnerMode();
      });
      expect(mockLocalStorage._getStore()[STORAGE_KEY]).toBe("true");

      // Toggle off
      act(() => {
        result.current.toggleOwnerMode();
      });
      expect(mockLocalStorage._getStore()[STORAGE_KEY]).toBeUndefined();

      // Toggle on again
      act(() => {
        result.current.toggleOwnerMode();
      });
      expect(mockLocalStorage._getStore()[STORAGE_KEY]).toBe("true");
    });
  });

  describe("multiple hook instances", () => {
    it("keeps multiple hook instances in sync via storage events", () => {
      const { result: result1 } = renderHook(() => useOwnerMode());
      const { result: result2 } = renderHook(() => useOwnerMode());

      expect(result1.current.isOwnerMode).toBe(false);
      expect(result2.current.isOwnerMode).toBe(false);

      // Both hooks should have registered listeners
      expect(storageEventListeners.length).toBe(2);

      // Toggle from first instance - this will dispatch a storage event
      // that both instances listen to
      act(() => {
        result1.current.toggleOwnerMode();
      });

      // Both should be updated because the storage event triggers both
      expect(result1.current.isOwnerMode).toBe(true);
      expect(result2.current.isOwnerMode).toBe(true);
    });

    it("both instances read the same localStorage value", () => {
      mockLocalStorage.setItem(STORAGE_KEY, "true");

      const { result: result1 } = renderHook(() => useOwnerMode());
      const { result: result2 } = renderHook(() => useOwnerMode());

      expect(result1.current.isOwnerMode).toBe(true);
      expect(result2.current.isOwnerMode).toBe(true);
    });
  });

  describe("return value structure", () => {
    it("returns object with isOwnerMode boolean and toggleOwnerMode function", () => {
      const { result } = renderHook(() => useOwnerMode());

      expect(typeof result.current.isOwnerMode).toBe("boolean");
      expect(typeof result.current.toggleOwnerMode).toBe("function");
    });

    it("returns only isOwnerMode and toggleOwnerMode properties", () => {
      const { result } = renderHook(() => useOwnerMode());

      const keys = Object.keys(result.current);
      expect(keys).toHaveLength(2);
      expect(keys).toContain("isOwnerMode");
      expect(keys).toContain("toggleOwnerMode");
    });
  });
});

describe("useOwnerMode with injected storage", () => {
  it("reads and toggles through the injected storage, leaving localStorage alone", () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEY, "true");
    const { result } = renderHook(() => useOwnerMode({ storage }));
    expect(result.current.isOwnerMode).toBe(true);

    act(() => {
      result.current.toggleOwnerMode();
    });

    expect(result.current.isOwnerMode).toBe(false);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
