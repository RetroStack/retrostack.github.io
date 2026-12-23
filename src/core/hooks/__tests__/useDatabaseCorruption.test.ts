import { renderHook, act } from "@testing-library/react";
import { useDatabaseCorruption, DatabaseCorruptionHandlers } from "../useDatabaseCorruption";
import type { CorruptionState } from "@/core/lib/storage/corruption";

/**
 * Creates mock handlers for testing useDatabaseCorruption.
 * Includes a triggerCorruption helper to simulate corruption events.
 */
const createMockHandlers = (
  initialState: CorruptionState = { isCorrupted: false }
): DatabaseCorruptionHandlers & {
  triggerCorruption: (state: CorruptionState) => void;
} => {
  let callback: ((state: CorruptionState) => void) | null = null;
  let currentState = initialState;

  return {
    onDatabaseCorruption: jest.fn((cb) => {
      callback = cb;
      return jest.fn(() => {
        callback = null;
      });
    }),
    getDatabaseCorruptionState: jest.fn(() => currentState),
    triggerCorruption: (state) => {
      currentState = state;
      callback?.(state);
    },
  };
};

describe("useDatabaseCorruption", () => {
  describe("initialization", () => {
    it("initializes with default non-corrupted state", () => {
      const handlers = createMockHandlers({ isCorrupted: false });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.isCorrupted).toBe(false);
      expect(result.current.errorMessage).toBeUndefined();
    });

    it("gets initial state from getDatabaseCorruptionState", () => {
      const handlers = createMockHandlers({ isCorrupted: false });

      renderHook(() => useDatabaseCorruption(handlers));

      expect(handlers.getDatabaseCorruptionState).toHaveBeenCalledTimes(1);
    });

    it("reflects corruption on mount when initially corrupted", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        errorMessage: "Database was already corrupted",
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.isCorrupted).toBe(true);
      expect(result.current.errorMessage).toBe("Database was already corrupted");
    });

    it("initializes with errorMessage when provided in initial state", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        errorMessage: "IndexedDB read error: quota exceeded",
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.errorMessage).toBe(
        "IndexedDB read error: quota exceeded"
      );
    });
  });

  describe("subscription", () => {
    it("subscribes to onDatabaseCorruption on mount", () => {
      const handlers = createMockHandlers();

      renderHook(() => useDatabaseCorruption(handlers));

      expect(handlers.onDatabaseCorruption).toHaveBeenCalledTimes(1);
      expect(handlers.onDatabaseCorruption).toHaveBeenCalledWith(
        expect.any(Function)
      );
    });

    it("unsubscribes on unmount", () => {
      const handlers = createMockHandlers();
      const unsubscribe = jest.fn();
      handlers.onDatabaseCorruption = jest.fn(() => unsubscribe);

      const { unmount } = renderHook(() => useDatabaseCorruption(handlers));

      expect(unsubscribe).not.toHaveBeenCalled();

      unmount();

      expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    it("resubscribes when handlers change", () => {
      const handlers1 = createMockHandlers();
      const handlers2 = createMockHandlers();
      const unsubscribe1 = jest.fn();
      handlers1.onDatabaseCorruption = jest.fn(() => unsubscribe1);

      const { rerender } = renderHook(
        ({ handlers }) => useDatabaseCorruption(handlers),
        { initialProps: { handlers: handlers1 } }
      );

      expect(handlers1.onDatabaseCorruption).toHaveBeenCalledTimes(1);
      expect(unsubscribe1).not.toHaveBeenCalled();

      rerender({ handlers: handlers2 });

      expect(unsubscribe1).toHaveBeenCalledTimes(1);
      expect(handlers2.onDatabaseCorruption).toHaveBeenCalledTimes(1);
    });
  });

  describe("state updates", () => {
    it("updates state when corruption callback is called", () => {
      const handlers = createMockHandlers({ isCorrupted: false });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.isCorrupted).toBe(false);

      act(() => {
        handlers.triggerCorruption({
          isCorrupted: true,
          errorMessage: "Database corrupted during write",
        });
      });

      expect(result.current.isCorrupted).toBe(true);
      expect(result.current.errorMessage).toBe(
        "Database corrupted during write"
      );
    });

    it("updates from corrupted to non-corrupted state", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        errorMessage: "Initial corruption",
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.isCorrupted).toBe(true);

      act(() => {
        handlers.triggerCorruption({ isCorrupted: false });
      });

      expect(result.current.isCorrupted).toBe(false);
      expect(result.current.errorMessage).toBeUndefined();
    });

    it("handles multiple state changes correctly", () => {
      const handlers = createMockHandlers({ isCorrupted: false });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      // First corruption
      act(() => {
        handlers.triggerCorruption({
          isCorrupted: true,
          errorMessage: "First error",
        });
      });
      expect(result.current.isCorrupted).toBe(true);
      expect(result.current.errorMessage).toBe("First error");

      // Recovery
      act(() => {
        handlers.triggerCorruption({ isCorrupted: false });
      });
      expect(result.current.isCorrupted).toBe(false);
      expect(result.current.errorMessage).toBeUndefined();

      // Second corruption with different message
      act(() => {
        handlers.triggerCorruption({
          isCorrupted: true,
          errorMessage: "Second error",
        });
      });
      expect(result.current.isCorrupted).toBe(true);
      expect(result.current.errorMessage).toBe("Second error");
    });

    it("handles rapid state changes", () => {
      const handlers = createMockHandlers({ isCorrupted: false });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      act(() => {
        handlers.triggerCorruption({
          isCorrupted: true,
          errorMessage: "Error 1",
        });
        handlers.triggerCorruption({
          isCorrupted: true,
          errorMessage: "Error 2",
        });
        handlers.triggerCorruption({
          isCorrupted: true,
          errorMessage: "Error 3",
        });
      });

      // Should reflect the last state
      expect(result.current.isCorrupted).toBe(true);
      expect(result.current.errorMessage).toBe("Error 3");
    });
  });

  describe("error message handling", () => {
    it("passes through errorMessage correctly when corrupted", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        errorMessage: "Failed to open database: version mismatch",
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.errorMessage).toBe(
        "Failed to open database: version mismatch"
      );
    });

    it("handles undefined errorMessage", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        // No errorMessage provided
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.isCorrupted).toBe(true);
      expect(result.current.errorMessage).toBeUndefined();
    });

    it("handles empty string errorMessage", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        errorMessage: "",
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.errorMessage).toBe("");
    });

    it("clears errorMessage when state updates without it", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        errorMessage: "Initial error message",
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.errorMessage).toBe("Initial error message");

      act(() => {
        handlers.triggerCorruption({
          isCorrupted: true,
          // No errorMessage in the update
        });
      });

      expect(result.current.isCorrupted).toBe(true);
      expect(result.current.errorMessage).toBeUndefined();
    });

    it("updates errorMessage correctly on subsequent corruptions", () => {
      const handlers = createMockHandlers({ isCorrupted: false });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      act(() => {
        handlers.triggerCorruption({
          isCorrupted: true,
          errorMessage: "Network error during sync",
        });
      });

      expect(result.current.errorMessage).toBe("Network error during sync");

      act(() => {
        handlers.triggerCorruption({
          isCorrupted: true,
          errorMessage: "Disk full error",
        });
      });

      expect(result.current.errorMessage).toBe("Disk full error");
    });
  });

  describe("cleanup", () => {
    it("does not call callback after unmount", () => {
      const handlers = createMockHandlers({ isCorrupted: false });
      let capturedCallback: ((state: CorruptionState) => void) | null =
        null;

      handlers.onDatabaseCorruption = jest.fn((cb) => {
        capturedCallback = cb;
        return jest.fn(() => {
          capturedCallback = null;
        });
      });

      const { unmount } = renderHook(() => useDatabaseCorruption(handlers));

      unmount();

      // After unmount, the callback should have been cleared
      expect(capturedCallback).toBeNull();
    });

    it("handles unmount during corrupted state", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        errorMessage: "Database error",
      });
      const unsubscribe = jest.fn();
      handlers.onDatabaseCorruption = jest.fn(() => unsubscribe);

      const { unmount } = renderHook(() => useDatabaseCorruption(handlers));

      // Should unmount cleanly even when corrupted
      unmount();

      expect(unsubscribe).toHaveBeenCalledTimes(1);
    });
  });

  describe("return value structure", () => {
    it("returns isCorrupted and errorMessage properties", () => {
      const handlers = createMockHandlers({ isCorrupted: false });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current).toHaveProperty("isCorrupted");
      expect(result.current).toHaveProperty("errorMessage");
    });

    it("only returns documented properties", () => {
      const handlers = createMockHandlers({
        isCorrupted: true,
        errorMessage: "Test error",
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(Object.keys(result.current).sort()).toEqual(["errorMessage", "isCorrupted", "source"]);
    });

    it("passes on who reported the fault, which decides the reset that is offered", () => {
      const handlers = createMockHandlers({ isCorrupted: true, errorMessage: "Test error", source: "files" });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.source).toBe("files");
    });
  });

  describe("edge cases", () => {
    it("handles non-corrupted state with errorMessage (unusual but valid)", () => {
      const handlers = createMockHandlers({
        isCorrupted: false,
        errorMessage: "Warning: database needs repair",
      });

      const { result } = renderHook(() => useDatabaseCorruption(handlers));

      expect(result.current.isCorrupted).toBe(false);
      expect(result.current.errorMessage).toBe("Warning: database needs repair");
    });

    it("handles rerender with same handlers without resubscribing", () => {
      const handlers = createMockHandlers({ isCorrupted: false });

      const { rerender } = renderHook(() => useDatabaseCorruption(handlers));

      expect(handlers.onDatabaseCorruption).toHaveBeenCalledTimes(1);

      rerender();

      // Should not resubscribe on rerender with same handlers
      expect(handlers.onDatabaseCorruption).toHaveBeenCalledTimes(1);
    });
  });
});
