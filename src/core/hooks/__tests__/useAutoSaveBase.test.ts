import { renderHook, act, waitFor } from "@testing-library/react";
import {
  useAutoSaveBase,
  DEFAULT_AUTO_SAVE_INTERVAL,
  type UseAutoSaveBaseOptions,
} from "@/core/hooks/useAutoSaveBase";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import type { AutoSaveDataBase } from "@/core/lib/storage/snapshotInterfaces";

/**
 * Test-specific auto-save data structure
 */
interface TestAutoSaveData extends AutoSaveDataBase {
  content: string;
  metadata?: Record<string, unknown>;
}

/**
 * Creates a mock storage implementation with jest spies
 */
const createMockStorage = (): IKeyValueStorage & {
  _store: Map<string, string>;
} => {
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

describe("useAutoSaveBase", () => {
  const TEST_STORAGE_KEY = "test-autosave-key";
  const TEST_ENTITY_ID = "entity-123";

  let mockStorage: ReturnType<typeof createMockStorage>;

  beforeEach(() => {
    // Set fake timers with a specific system time to make timing predictable
    jest.useFakeTimers({ now: 0 });
    mockStorage = createMockStorage();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  /**
   * Helper to create default options for the hook
   */
  function createDefaultOptions(
    overrides?: Partial<UseAutoSaveBaseOptions<TestAutoSaveData>>,
  ): UseAutoSaveBaseOptions<TestAutoSaveData> {
    return {
      entityId: TEST_ENTITY_ID,
      isDirty: true,
      enabled: true,
      storageKey: TEST_STORAGE_KEY,
      createSaveData: () => ({
        entityId: TEST_ENTITY_ID,
        content: "test content",
        timestamp: Date.now(),
        isDirty: true,
      }),
      kvStorage: mockStorage,
      ...overrides,
    };
  }

  /**
   * Helper to create valid recovery data
   */
  function createRecoveryData(
    overrides?: Partial<TestAutoSaveData>,
  ): TestAutoSaveData {
    return {
      entityId: TEST_ENTITY_ID,
      content: "recovered content",
      timestamp: Date.now() - 60000,
      isDirty: true,
      ...overrides,
    };
  }

  describe("initialization", () => {
    it("initializes with hasRecoveryData as false when no saved data exists", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      expect(result.current.hasRecoveryData).toBe(false);
      expect(result.current.recoveryData).toBeNull();
    });

    it("does not check storage when entityId is null", () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ entityId: null })),
      );

      expect(result.current.hasRecoveryData).toBe(false);
      expect(mockStorage.getItem).not.toHaveBeenCalled();
    });

    it("exports DEFAULT_AUTO_SAVE_INTERVAL as 30 seconds", () => {
      expect(DEFAULT_AUTO_SAVE_INTERVAL).toBe(30000);
    });
  });

  describe("recovery detection", () => {
    // Work that was autosaved and cannot be read back is work lost: it was passed over without a word.
    it("says when an autosaved copy cannot be read, and offers nothing", async () => {
      const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
      mockStorage.setItem(TEST_STORAGE_KEY, "{not json");

      const { result } = renderHook(() => useAutoSaveBase(createDefaultOptions()));

      expect(result.current.recoveryData).toBeNull();
      expect(warned).toHaveBeenCalledWith(
        `[autosave] the copy under "${TEST_STORAGE_KEY}" for "${TEST_ENTITY_ID}" could not be read and is ignored:`,
        expect.any(SyntaxError),
      );
      warned.mockRestore();
    });

    it("detects valid recovery data on mount when entityId matches and isDirty", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      expect(result.current.recoveryData).not.toBeNull();
      expect(result.current.recoveryData?.entityId).toBe(TEST_ENTITY_ID);
      expect(result.current.recoveryData?.content).toBe("recovered content");
    });

    it("provides recovery data with all saved fields", async () => {
      const savedData = createRecoveryData({
        content: "special content",
        metadata: { key: "value" },
      });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      expect(result.current.recoveryData?.content).toBe("special content");
      expect(result.current.recoveryData?.metadata).toEqual({ key: "value" });
    });
  });

  describe("recovery validation", () => {
    it("ignores recovery data when entityId does not match", async () => {
      const savedData = createRecoveryData({ entityId: "different-entity" });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await act(async () => {
        await Promise.resolve();
      });

      expect(result.current.hasRecoveryData).toBe(false);
      expect(result.current.recoveryData).toBeNull();
    });

    it("ignores recovery data when isDirty is false", async () => {
      const savedData = createRecoveryData({ isDirty: false });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await act(async () => {
        await Promise.resolve();
      });

      expect(result.current.hasRecoveryData).toBe(false);
      expect(result.current.recoveryData).toBeNull();
    });

    it("uses custom validateRecoveryData function when provided", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const customValidator = jest.fn(() => false);

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            validateRecoveryData: customValidator,
          }),
        ),
      );

      await act(async () => {
        await Promise.resolve();
      });

      expect(customValidator).toHaveBeenCalledWith(savedData, TEST_ENTITY_ID);
      expect(result.current.hasRecoveryData).toBe(false);
    });

    it("accepts recovery data when custom validator returns true", async () => {
      const savedData = createRecoveryData({ isDirty: false });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const customValidator = jest.fn(() => true);

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            validateRecoveryData: customValidator,
          }),
        ),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });
    });

    it("handles corrupted JSON gracefully", async () => {
      mockStorage.setItem(TEST_STORAGE_KEY, "invalid json {{{");

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await act(async () => {
        await Promise.resolve();
      });

      expect(result.current.hasRecoveryData).toBe(false);
      expect(result.current.recoveryData).toBeNull();
    });
  });

  describe("recover()", () => {
    it("returns recovery data when available", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      let recovered: TestAutoSaveData | null = null;
      act(() => {
        recovered = result.current.recover();
      });

      expect(recovered).toEqual(savedData);
    });

    it("clears recovery data state after being called", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      act(() => {
        result.current.recover();
      });

      expect(result.current.hasRecoveryData).toBe(false);
      expect(result.current.recoveryData).toBeNull();
    });

    it("returns null when no recovery data exists", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      let recovered: TestAutoSaveData | null;
      act(() => {
        recovered = result.current.recover();
      });

      expect(recovered!).toBeNull();
    });

    it("returns null on subsequent calls", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      let firstRecover: TestAutoSaveData | null;
      let secondRecover: TestAutoSaveData | null;

      act(() => {
        firstRecover = result.current.recover();
      });

      act(() => {
        secondRecover = result.current.recover();
      });

      expect(firstRecover!).not.toBeNull();
      expect(secondRecover!).toBeNull();
    });
  });

  describe("discard()", () => {
    it("clears recovery data from state", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      act(() => {
        result.current.discard();
      });

      expect(result.current.hasRecoveryData).toBe(false);
      expect(result.current.recoveryData).toBeNull();
    });

    it("removes data from storage", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      act(() => {
        result.current.discard();
      });

      expect(mockStorage.removeItem).toHaveBeenCalledWith(TEST_STORAGE_KEY);
      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("works even when no recovery data exists", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      act(() => {
        result.current.discard();
      });

      expect(result.current.hasRecoveryData).toBe(false);
      expect(mockStorage.removeItem).toHaveBeenCalledWith(TEST_STORAGE_KEY);
    });

    it("handles storage errors gracefully", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const errorStorage: IKeyValueStorage = {
        getItem: () => JSON.stringify(savedData),
        setItem: () => {},
        removeItem: () => {
          throw new Error("Storage error");
        },
      };

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            kvStorage: errorStorage,
          }),
        ),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      expect(() => {
        act(() => {
          result.current.discard();
        });
      }).not.toThrow();

      expect(result.current.hasRecoveryData).toBe(false);
    });
  });

  describe("saveNow()", () => {
    it("saves data to storage with correct key", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      act(() => {
        result.current.saveNow();
      });

      expect(mockStorage.setItem).toHaveBeenCalled();
      const storedValue = mockStorage.getItem(TEST_STORAGE_KEY);
      expect(storedValue).not.toBeNull();

      const parsed = JSON.parse(storedValue!);
      expect(parsed.entityId).toBe(TEST_ENTITY_ID);
      expect(parsed.content).toBe("test content");
      expect(parsed.isDirty).toBe(true);
      expect(typeof parsed.timestamp).toBe("number");
    });

    it("uses createSaveData function to generate data", () => {
      const customCreateSaveData = jest.fn(() => ({
        entityId: TEST_ENTITY_ID,
        content: "custom content",
        timestamp: 1234567890,
        isDirty: true,
      }));

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            createSaveData: customCreateSaveData,
          }),
        ),
      );

      act(() => {
        result.current.saveNow();
      });

      expect(customCreateSaveData).toHaveBeenCalled();
      const parsed = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
      expect(parsed.content).toBe("custom content");
    });

    it("does nothing when enabled is false", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ enabled: false })),
      );

      act(() => {
        result.current.saveNow();
      });

      expect(mockStorage.setItem).not.toHaveBeenCalled();
      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("does nothing when entityId is null", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ entityId: null })),
      );

      act(() => {
        result.current.saveNow();
      });

      expect(mockStorage.setItem).not.toHaveBeenCalled();
      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("reports a failed write instead of hiding it", () => {
      const errorStorage: IKeyValueStorage = {
        getItem: () => null,
        setItem: () => {
          throw new Error("Storage quota exceeded");
        },
        removeItem: () => {},
      };

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            kvStorage: errorStorage,
          }),
        ),
      );

      // Auto-save runs on a timer, so it must not throw into the caller.
      // But "does not throw" was the whole contract, which meant a full quota
      // was completely invisible: the recovery copy silently stopped being
      // written while the UI showed nothing.
      let returned: boolean | undefined;
      expect(() => {
        act(() => {
          returned = result.current.saveNow();
        });
      }).not.toThrow();

      expect(returned).toBe(false);
      expect(result.current.saveFailed).toBe(true);
      // Under which key, for what: "Auto-save failed:" said neither.
      expect(console.error).toHaveBeenCalledWith(
        `[autosave] could not write "${TEST_STORAGE_KEY}" for "${TEST_ENTITY_ID}":`,
        expect.any(Error),
      );
    });

    it("clears the failure flag once a write succeeds again", () => {
      let shouldFail = true;
      const flakyStorage: IKeyValueStorage = {
        getItem: () => null,
        setItem: () => {
          if (shouldFail) throw new Error("Storage quota exceeded");
        },
        removeItem: () => {},
      };

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            kvStorage: flakyStorage,
          }),
        ),
      );

      act(() => {
        result.current.saveNow();
      });
      expect(result.current.saveFailed).toBe(true);

      shouldFail = false;
      act(() => {
        result.current.saveNow();
      });
      expect(result.current.saveFailed).toBe(false);
    });

    it("updates timestamp on each save", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      act(() => {
        result.current.saveNow();
      });

      const firstSave = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);

      act(() => {
        jest.advanceTimersByTime(1000);
      });

      act(() => {
        result.current.saveNow();
      });

      const secondSave = JSON.parse(mockStorage.getItem(TEST_STORAGE_KEY)!);
      expect(secondSave.timestamp).toBeGreaterThan(firstSave.timestamp);
    });
  });

  describe("auto-save timer", () => {
    it("triggers save after interval when dirty", () => {
      renderHook(() => useAutoSaveBase(createDefaultOptions({ isDirty: true })));

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();

      act(() => {
        jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();
    });

    it("uses custom interval when provided", () => {
      const customInterval = 10000;
      renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            isDirty: true,
            interval: customInterval,
          }),
        ),
      );

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();

      act(() => {
        jest.advanceTimersByTime(customInterval - 1);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();

      act(() => {
        jest.advanceTimersByTime(1);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();
    });

    it("does not trigger when not dirty", () => {
      renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ isDirty: false })),
      );

      act(() => {
        jest.advanceTimersByTime(60000);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("does not trigger when disabled", () => {
      renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            isDirty: true,
            enabled: false,
          }),
        ),
      );

      act(() => {
        jest.advanceTimersByTime(60000);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("does not trigger when entityId is null", () => {
      renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            isDirty: true,
            entityId: null,
          }),
        ),
      );

      act(() => {
        jest.advanceTimersByTime(60000);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("reschedules timer when interval changes", () => {
      const { rerender } = renderHook(
        (props) => useAutoSaveBase(createDefaultOptions(props)),
        {
          initialProps: { isDirty: true, interval: 30000 },
        },
      );

      // Wait 15 seconds (half of original interval)
      act(() => {
        jest.advanceTimersByTime(15000);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();

      // Change to a shorter interval
      rerender({ isDirty: true, interval: 10000 });

      // The new timer should trigger based on the new interval
      act(() => {
        jest.advanceTimersByTime(10000);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();
    });
  });

  describe("timer management", () => {
    it("clears timer when isDirty changes to false", () => {
      const { result, rerender } = renderHook(
        (props) => useAutoSaveBase(createDefaultOptions(props)),
        {
          initialProps: { isDirty: true },
        },
      );

      act(() => {
        jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();

      act(() => {
        result.current.clearAutoSave();
      });

      rerender({ isDirty: false });

      act(() => {
        jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("clears timer when enabled changes to false", () => {
      const { result, rerender } = renderHook(
        (props) => useAutoSaveBase(createDefaultOptions(props)),
        {
          initialProps: { isDirty: true, enabled: true },
        },
      );

      act(() => {
        jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();

      act(() => {
        result.current.clearAutoSave();
      });

      rerender({ isDirty: true, enabled: false });

      act(() => {
        jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("schedules subsequent saves after manual save", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ isDirty: true })),
      );

      act(() => {
        result.current.saveNow();
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();

      act(() => {
        result.current.clearAutoSave();
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();

      act(() => {
        jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();
    });

    it("clears timer when entityId changes to null", () => {
      const { result, rerender } = renderHook(
        (props: { isDirty: boolean; entityId: string | null }) =>
          useAutoSaveBase(createDefaultOptions(props)),
        {
          initialProps: { isDirty: true, entityId: TEST_ENTITY_ID as string | null },
        },
      );

      act(() => {
        jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();

      act(() => {
        result.current.clearAutoSave();
      });

      rerender({ isDirty: true, entityId: null });

      act(() => {
        jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });
  });

  describe("clearAutoSave()", () => {
    it("removes stored auto-save data", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      act(() => {
        result.current.saveNow();
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();

      act(() => {
        result.current.clearAutoSave();
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
      expect(mockStorage.removeItem).toHaveBeenCalledWith(TEST_STORAGE_KEY);
    });

    it("works when no auto-save data exists", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      act(() => {
        result.current.clearAutoSave();
      });

      expect(mockStorage.removeItem).toHaveBeenCalledWith(TEST_STORAGE_KEY);
    });

    it("does not clear recovery data state", async () => {
      const savedData = createRecoveryData();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      act(() => {
        result.current.clearAutoSave();
      });

      expect(result.current.hasRecoveryData).toBe(true);
    });

    it("handles storage errors gracefully", () => {
      const errorStorage: IKeyValueStorage = {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {
          throw new Error("Storage error");
        },
      };

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            kvStorage: errorStorage,
          }),
        ),
      );

      expect(() => {
        act(() => {
          result.current.clearAutoSave();
        });
      }).not.toThrow();
    });
  });

  describe("beforeunload handler", () => {
    it("saves on beforeunload when dirty and enabled", () => {
      renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            isDirty: true,
            enabled: true,
          }),
        ),
      );

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();

      const event = new Event("beforeunload") as BeforeUnloadEvent;
      Object.defineProperty(event, "preventDefault", {
        value: jest.fn(),
        writable: true,
      });
      Object.defineProperty(event, "returnValue", {
        value: "",
        writable: true,
      });

      act(() => {
        window.dispatchEvent(event);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();
    });

    it("does not save on beforeunload when not dirty", () => {
      renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            isDirty: false,
            enabled: true,
          }),
        ),
      );

      const event = new Event("beforeunload");

      act(() => {
        window.dispatchEvent(event);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("does not save on beforeunload when disabled", () => {
      renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            isDirty: true,
            enabled: false,
          }),
        ),
      );

      const event = new Event("beforeunload");

      act(() => {
        window.dispatchEvent(event);
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();
    });

    it("removes beforeunload handler on unmount", () => {
      const { unmount } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            isDirty: true,
            enabled: true,
          }),
        ),
      );

      unmount();
      // Unmounting flushes the pending save once; the unload handler must be
      // gone so the same event can no longer trigger another write.
      const writesAfterUnmount = (mockStorage.setItem as jest.Mock).mock.calls.length;

      const event = new Event("beforeunload");

      window.dispatchEvent(event);

      expect(mockStorage.setItem).toHaveBeenCalledTimes(writesAfterUnmount);
    });
  });

  describe("enabled flag", () => {
    it("defaults enabled to true when not specified", () => {
      const options = createDefaultOptions();
      delete (options as Partial<typeof options>).enabled;

      const { result } = renderHook(() => useAutoSaveBase(options));

      act(() => {
        result.current.saveNow();
      });

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();
    });

    it("prevents all saving operations when false", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ enabled: false })),
      );

      act(() => {
        result.current.saveNow();
      });

      act(() => {
        jest.advanceTimersByTime(60000);
      });

      expect(mockStorage.setItem).not.toHaveBeenCalled();
    });
  });

  describe("return value stability", () => {
    it("returns stable function references across renders", () => {
      const { result, rerender } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      const initialRecover = result.current.recover;
      const initialDiscard = result.current.discard;
      const initialClearAutoSave = result.current.clearAutoSave;
      const initialSaveNow = result.current.saveNow;

      rerender();

      expect(result.current.discard).toBe(initialDiscard);
      expect(result.current.clearAutoSave).toBe(initialClearAutoSave);
      expect(typeof result.current.recover).toBe("function");
      expect(typeof result.current.saveNow).toBe("function");
      expect(typeof initialRecover).toBe("function");
      expect(typeof initialSaveNow).toBe("function");
    });

    it("updates functions when dependencies change", () => {
      const { result, rerender } = renderHook(
        (props) => useAutoSaveBase(createDefaultOptions(props)),
        {
          initialProps: { entityId: "entity-1" },
        },
      );

      const initialSaveNow = result.current.saveNow;

      rerender({ entityId: "entity-2" });

      expect(result.current.saveNow).not.toBe(initialSaveNow);
    });
  });

  describe("edge cases", () => {
    it("handles empty string entityId", () => {
      const savedData = createRecoveryData({ entityId: "" });
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData));

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ entityId: "" })),
      );

      expect(result.current.hasRecoveryData).toBe(false);
    });

    it("handles special characters in storage key", () => {
      const specialKey = "test-key:with/special\\chars";

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            storageKey: specialKey,
          }),
        ),
      );

      act(() => {
        result.current.saveNow();
      });

      expect(mockStorage.setItem).toHaveBeenCalledWith(
        specialKey,
        expect.any(String),
      );
    });

    it("handles large data objects", () => {
      const largeContent = "x".repeat(100000);

      const { result } = renderHook(() =>
        useAutoSaveBase(
          createDefaultOptions({
            createSaveData: () => ({
              entityId: TEST_ENTITY_ID,
              content: largeContent,
              timestamp: Date.now(),
              isDirty: true,
            }),
          }),
        ),
      );

      act(() => {
        result.current.saveNow();
      });

      const stored = mockStorage.getItem(TEST_STORAGE_KEY);
      expect(stored).not.toBeNull();

      const parsed = JSON.parse(stored!);
      expect(parsed.content.length).toBe(100000);
    });

    it("handles rapid successive saves", () => {
      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      act(() => {
        result.current.saveNow();
        result.current.saveNow();
        result.current.saveNow();
      });

      expect(mockStorage.setItem).toHaveBeenCalledTimes(3);
    });

    it("handles storage returning empty string", async () => {
      mockStorage.setItem(TEST_STORAGE_KEY, "");

      const { result } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions()),
      );

      await act(async () => {
        await Promise.resolve();
      });

      expect(result.current.hasRecoveryData).toBe(false);
    });

    it("re-checks recovery data when entityId changes", async () => {
      const savedData1 = createRecoveryData({ entityId: "entity-1" });
      const savedData2 = createRecoveryData({ entityId: "entity-2" });

      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData1));

      const { result, rerender } = renderHook(
        (props) => useAutoSaveBase(createDefaultOptions(props)),
        {
          initialProps: { entityId: "entity-1" },
        },
      );

      await waitFor(() => {
        expect(result.current.hasRecoveryData).toBe(true);
      });

      mockStorage._store.clear();
      mockStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(savedData2));

      rerender({ entityId: "entity-2" });

      await waitFor(() => {
        expect(result.current.recoveryData?.entityId).toBe("entity-2");
      });
    });
  });

  describe("unmount flush", () => {
    it("saves once on unmount when dirty, so a client-side route change does not drop the pending save", () => {
      const { unmount } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ isDirty: true, enabled: true })),
      );
      expect(mockStorage.getItem(TEST_STORAGE_KEY)).toBeNull();

      unmount();

      expect(mockStorage.getItem(TEST_STORAGE_KEY)).not.toBeNull();
      expect(mockStorage.setItem).toHaveBeenCalledTimes(1);
    });

    it("does not save on unmount when there is nothing unsaved", () => {
      const { unmount } = renderHook(() =>
        useAutoSaveBase(createDefaultOptions({ isDirty: false, enabled: true })),
      );

      unmount();

      expect(mockStorage.setItem).not.toHaveBeenCalled();
    });
  });
});
