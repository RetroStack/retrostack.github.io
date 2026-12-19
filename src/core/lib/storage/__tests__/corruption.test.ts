/**
 * Database Corruption Detection Tests
 *
 * Tests for corruption detection utilities and corruption manager.
 */

import {
  isCorruptionError,
  createCorruptionManager,
  sharedDatabaseCorruption,
  type ICorruptionManager,
  type CorruptionState,
} from "@/core/lib/storage/corruption";

// ============================================================================
// isCorruptionError Tests
// ============================================================================

describe("isCorruptionError", () => {
  describe("DOMException with corruption error names", () => {
    it("returns true for InvalidStateError", () => {
      const error = new DOMException("Database is in an invalid state", "InvalidStateError");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns true for UnknownError", () => {
      const error = new DOMException("An unknown error occurred", "UnknownError");
      expect(isCorruptionError(error)).toBe(true);
    });

    // A refusal is an answer about one request. None of these says the store
    // is damaged, and the dialog they used to open offers to delete data.
    it.each([
      ["ConstraintError", "A name or key that is already taken"],
      ["DataError", "The key given to the request was not a valid key"],
      ["AbortError", "The transaction was aborted"],
      ["VersionError", "The requested version is lower than the stored one"],
      ["TransactionInactiveError", "The transaction has finished"],
      ["ReadOnlyError", "The transaction is read-only"],
    ])("returns false for %s, a refused request", (name, message) => {
      expect(isCorruptionError(new DOMException(message, name))).toBe(false);
    });

    it("still returns true for a refusal whose message names corruption", () => {
      const error = new DOMException("Data is corrupted", "DataError");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns false for QuotaExceededError (not in corruption list)", () => {
      const error = new DOMException("Storage quota exceeded", "QuotaExceededError");
      expect(isCorruptionError(error)).toBe(false);
    });

    it("returns false for NotFoundError (not in corruption list)", () => {
      const error = new DOMException("Object store not found", "NotFoundError");
      expect(isCorruptionError(error)).toBe(false);
    });
  });

  describe("DOMException with corruption keywords in message", () => {
    it("returns true for message containing 'corrupt'", () => {
      const error = new DOMException("The database file is corrupt", "SyntaxError");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns true for message containing 'Corrupt' (case-insensitive)", () => {
      const error = new DOMException("Corrupt data detected", "SyntaxError");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns false for a message that only says 'invalid'", () => {
      // "The parameter is not a valid key" and its relatives describe the
      // request, not the store.
      const error = new DOMException("Invalid key range", "SyntaxError");
      expect(isCorruptionError(error)).toBe(false);
    });

    it("returns true for message containing 'internal error'", () => {
      const error = new DOMException("Internal error while reading", "SyntaxError");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns true for message containing 'backing store'", () => {
      const error = new DOMException("Backing store error occurred", "SyntaxError");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns false for DOMException with unrelated message", () => {
      const error = new DOMException("Permission denied", "SyntaxError");
      expect(isCorruptionError(error)).toBe(false);
    });
  });

  describe("string errors", () => {
    it("returns true for string containing 'corrupt'", () => {
      expect(isCorruptionError("Database is corrupt")).toBe(true);
    });

    it("returns true for string containing 'Corrupt' (case-insensitive)", () => {
      expect(isCorruptionError("CORRUPT file detected")).toBe(true);
    });

    it("returns false for a string that only says 'invalid'", () => {
      expect(isCorruptionError("Invalid file name")).toBe(false);
      expect(isCorruptionError("INVALID data format")).toBe(false);
    });

    it("returns false for string without corruption keywords", () => {
      expect(isCorruptionError("Network timeout")).toBe(false);
    });

    it("returns false for empty string", () => {
      expect(isCorruptionError("")).toBe(false);
    });
  });

  describe("Error objects", () => {
    it("returns true for Error with message containing 'corrupt'", () => {
      const error = new Error("Database file is corrupt");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns true for Error with message containing 'Corrupt' (case-insensitive)", () => {
      const error = new Error("CORRUPT index detected");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns true for Error with message containing 'invalid state'", () => {
      const error = new Error("Database is in an invalid state");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns true for Error with message containing 'internal error'", () => {
      const error = new Error("IndexedDB internal error");
      expect(isCorruptionError(error)).toBe(true);
    });

    it("returns false for Error with unrelated message", () => {
      const error = new Error("Connection refused");
      expect(isCorruptionError(error)).toBe(false);
    });

    it("returns false for Error with message containing 'invalid' but not 'invalid state'", () => {
      // Note: The implementation checks for 'invalid state', not just 'invalid' for Error objects
      const error = new Error("Invalid argument provided");
      expect(isCorruptionError(error)).toBe(false);
    });
  });

  describe("null and undefined", () => {
    it("returns false for null", () => {
      expect(isCorruptionError(null)).toBe(false);
    });

    it("returns false for undefined", () => {
      expect(isCorruptionError(undefined)).toBe(false);
    });
  });

  describe("other types", () => {
    it("returns false for numbers", () => {
      expect(isCorruptionError(404)).toBe(false);
      expect(isCorruptionError(0)).toBe(false);
    });

    it("returns false for objects without message property", () => {
      expect(isCorruptionError({ code: "CORRUPTION" })).toBe(false);
    });

    it("returns false for arrays", () => {
      expect(isCorruptionError(["corrupt"])).toBe(false);
    });

    it("returns false for boolean values", () => {
      expect(isCorruptionError(true)).toBe(false);
      expect(isCorruptionError(false)).toBe(false);
    });

    it("returns false for plain objects", () => {
      expect(isCorruptionError({})).toBe(false);
    });
  });
});

// ============================================================================
// createCorruptionManager Tests
// ============================================================================

describe("createCorruptionManager", () => {
  let manager: ICorruptionManager;

  beforeEach(() => {
    manager = createCorruptionManager();
  });

  describe("getState", () => {
    it("returns initial state with isCorrupted: false", () => {
      const state = manager.getState();
      expect(state).toEqual({ isCorrupted: false });
    });

    it("returns a copy of the state, not the original object", () => {
      const state1 = manager.getState();
      const state2 = manager.getState();
      expect(state1).not.toBe(state2);
      expect(state1).toEqual(state2);
    });

    it("returns updated state after setCorrupted is called", () => {
      manager.setCorrupted("Database error");
      const state = manager.getState();
      expect(state).toEqual({
        isCorrupted: true,
        errorMessage: "Database error",
        source: "database",
      });
    });

    it("returns reset state after clear is called", () => {
      manager.setCorrupted("Error");
      manager.clear();
      const state = manager.getState();
      expect(state).toEqual({ isCorrupted: false });
    });
  });

  describe("isCorrupted", () => {
    it("returns false initially", () => {
      expect(manager.isCorrupted()).toBe(false);
    });

    it("returns true after setCorrupted is called", () => {
      manager.setCorrupted("Corruption detected");
      expect(manager.isCorrupted()).toBe(true);
    });

    it("returns false after clear is called", () => {
      manager.setCorrupted("Error");
      manager.clear();
      expect(manager.isCorrupted()).toBe(false);
    });
  });

  describe("setCorrupted", () => {
    it("sets isCorrupted to true", () => {
      manager.setCorrupted("Error message");
      expect(manager.isCorrupted()).toBe(true);
    });

    it("sets the error message", () => {
      manager.setCorrupted("Database file is corrupt");
      expect(manager.getState().errorMessage).toBe("Database file is corrupt");
    });

    it("notifies subscribers", () => {
      const callback = jest.fn();
      manager.subscribe(callback);

      manager.setCorrupted("New error");

      // Callback is called once for initial subscription check (if corrupted),
      // then once for setCorrupted
      expect(callback).toHaveBeenCalledWith({
        isCorrupted: true,
        errorMessage: "New error",
        source: "database",
      });
    });

    it("says the fault came from the database unless told otherwise", () => {
      manager.setCorrupted("Could not open");
      expect(manager.getState().source).toBe("database");
    });

    it("records a fault the file store reported, since a different reset fixes it", () => {
      manager.setCorrupted("Could not read the files", "files");
      expect(manager.getState()).toEqual({
        isCorrupted: true,
        errorMessage: "Could not read the files",
        source: "files",
      });

      manager.clear();
      expect(manager.getState()).toEqual({ isCorrupted: false });
    });

    it("can be called multiple times with different messages", () => {
      manager.setCorrupted("First error");
      expect(manager.getState().errorMessage).toBe("First error");

      manager.setCorrupted("Second error");
      expect(manager.getState().errorMessage).toBe("Second error");
    });

    it("overwrites previous error message", () => {
      manager.setCorrupted("Original message");
      manager.setCorrupted("Updated message");

      const state = manager.getState();
      expect(state.errorMessage).toBe("Updated message");
    });
  });

  describe("clear", () => {
    it("resets isCorrupted to false", () => {
      manager.setCorrupted("Error");
      manager.clear();
      expect(manager.isCorrupted()).toBe(false);
    });

    it("clears the error message", () => {
      manager.setCorrupted("Error message");
      manager.clear();
      expect(manager.getState().errorMessage).toBeUndefined();
    });

    it("notifies subscribers", () => {
      manager.setCorrupted("Error");
      const callback = jest.fn();
      manager.subscribe(callback);

      manager.clear();

      // Called once for initial check (corrupted), once for clear
      expect(callback).toHaveBeenLastCalledWith({ isCorrupted: false });
    });

    it("can be called when not corrupted without error", () => {
      expect(() => manager.clear()).not.toThrow();
      expect(manager.isCorrupted()).toBe(false);
    });

    it("can be called multiple times without error", () => {
      manager.setCorrupted("Error");
      manager.clear();
      manager.clear();
      manager.clear();
      expect(manager.isCorrupted()).toBe(false);
    });
  });

  describe("subscribe", () => {
    it("returns an unsubscribe function", () => {
      const callback = jest.fn();
      const unsubscribe = manager.subscribe(callback);
      expect(typeof unsubscribe).toBe("function");
    });

    it("does not immediately notify if not corrupted", () => {
      const callback = jest.fn();
      manager.subscribe(callback);
      expect(callback).not.toHaveBeenCalled();
    });

    it("immediately notifies if already corrupted", () => {
      manager.setCorrupted("Pre-existing error");
      const callback = jest.fn();
      manager.subscribe(callback);

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({
        isCorrupted: true,
        errorMessage: "Pre-existing error",
        source: "database",
      });
    });

    it("notifies on setCorrupted", () => {
      const callback = jest.fn();
      manager.subscribe(callback);

      manager.setCorrupted("New error");

      expect(callback).toHaveBeenCalledWith({
        isCorrupted: true,
        errorMessage: "New error",
        source: "database",
      });
    });

    it("notifies on clear", () => {
      const callback = jest.fn();
      manager.subscribe(callback);

      manager.setCorrupted("Error");
      manager.clear();

      expect(callback).toHaveBeenLastCalledWith({ isCorrupted: false });
    });

    it("supports multiple subscribers", () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      const callback3 = jest.fn();

      manager.subscribe(callback1);
      manager.subscribe(callback2);
      manager.subscribe(callback3);

      manager.setCorrupted("Error");

      expect(callback1).toHaveBeenCalledWith({
        isCorrupted: true,
        errorMessage: "Error",
        source: "database",
      });
      expect(callback2).toHaveBeenCalledWith({
        isCorrupted: true,
        errorMessage: "Error",
        source: "database",
      });
      expect(callback3).toHaveBeenCalledWith({
        isCorrupted: true,
        errorMessage: "Error",
        source: "database",
      });
    });

    it("passes a copy of state to each subscriber", () => {
      const receivedStates: CorruptionState[] = [];
      const callback1 = (state: CorruptionState) => {
        receivedStates.push(state);
      };
      const callback2 = (state: CorruptionState) => {
        receivedStates.push(state);
      };

      manager.subscribe(callback1);
      manager.subscribe(callback2);
      manager.setCorrupted("Error");

      // Each callback should receive its own copy
      expect(receivedStates[0]).not.toBe(receivedStates[1]);
      expect(receivedStates[0]).toEqual(receivedStates[1]);
    });
  });

  describe("unsubscribe", () => {
    it("stops notifications after unsubscribing", () => {
      const callback = jest.fn();
      const unsubscribe = manager.subscribe(callback);

      manager.setCorrupted("First error");
      expect(callback).toHaveBeenCalledTimes(1);

      unsubscribe();

      manager.setCorrupted("Second error");
      expect(callback).toHaveBeenCalledTimes(1); // No additional calls
    });

    it("can be called multiple times without error", () => {
      const callback = jest.fn();
      const unsubscribe = manager.subscribe(callback);

      unsubscribe();
      unsubscribe();
      unsubscribe();

      manager.setCorrupted("Error");
      expect(callback).not.toHaveBeenCalled();
    });

    it("only unsubscribes the specific callback", () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();

      const unsubscribe1 = manager.subscribe(callback1);
      manager.subscribe(callback2);

      unsubscribe1();

      manager.setCorrupted("Error");

      expect(callback1).not.toHaveBeenCalled();
      expect(callback2).toHaveBeenCalledWith({
        isCorrupted: true,
        errorMessage: "Error",
        source: "database",
      });
    });

    it("handles unsubscribe during notification", () => {
      const callback1 = jest.fn();
      let unsubscribe2: (() => void) | null = null;
      const callback2 = jest.fn(() => {
        // Unsubscribe during notification
        unsubscribe2?.();
      });
      const callback3 = jest.fn();

      manager.subscribe(callback1);
      unsubscribe2 = manager.subscribe(callback2);
      manager.subscribe(callback3);

      manager.setCorrupted("Error");

      // All callbacks should have been called for the first notification
      expect(callback1).toHaveBeenCalled();
      expect(callback2).toHaveBeenCalled();
      expect(callback3).toHaveBeenCalled();

      // Clear all mocks
      callback1.mockClear();
      callback2.mockClear();
      callback3.mockClear();

      // callback2 should no longer be called
      manager.clear();
      expect(callback1).toHaveBeenCalled();
      expect(callback2).not.toHaveBeenCalled();
      expect(callback3).toHaveBeenCalled();
    });
  });

  describe("state immutability", () => {
    it("does not allow external modification of state", () => {
      const state = manager.getState();
      (state as { isCorrupted: boolean }).isCorrupted = true;

      expect(manager.isCorrupted()).toBe(false);
    });

    it("does not allow callback to modify internal state", () => {
      manager.subscribe((state) => {
        (state as { isCorrupted: boolean }).isCorrupted = false;
        (state as { errorMessage?: string }).errorMessage = "Modified";
      });

      manager.setCorrupted("Original error");

      expect(manager.isCorrupted()).toBe(true);
      expect(manager.getState().errorMessage).toBe("Original error");
    });
  });

  describe("independent instances", () => {
    it("creates independent managers", () => {
      const manager1 = createCorruptionManager();
      const manager2 = createCorruptionManager();

      manager1.setCorrupted("Error in manager 1");

      expect(manager1.isCorrupted()).toBe(true);
      expect(manager2.isCorrupted()).toBe(false);
    });

    it("subscribers are isolated between instances", () => {
      const manager1 = createCorruptionManager();
      const manager2 = createCorruptionManager();
      const callback1 = jest.fn();
      const callback2 = jest.fn();

      manager1.subscribe(callback1);
      manager2.subscribe(callback2);

      manager1.setCorrupted("Error");

      expect(callback1).toHaveBeenCalled();
      expect(callback2).not.toHaveBeenCalled();
    });
  });
});

// ============================================================================
// sharedDatabaseCorruption Tests
// ============================================================================

describe("sharedDatabaseCorruption", () => {
  afterEach(() => {
    // Clean up shared state after each test
    sharedDatabaseCorruption.clear();
  });

  it("is an ICorruptionManager instance", () => {
    expect(sharedDatabaseCorruption).toBeDefined();
    expect(typeof sharedDatabaseCorruption.getState).toBe("function");
    expect(typeof sharedDatabaseCorruption.isCorrupted).toBe("function");
    expect(typeof sharedDatabaseCorruption.setCorrupted).toBe("function");
    expect(typeof sharedDatabaseCorruption.clear).toBe("function");
    expect(typeof sharedDatabaseCorruption.subscribe).toBe("function");
  });

  it("has getState method", () => {
    const state = sharedDatabaseCorruption.getState();
    expect(state).toHaveProperty("isCorrupted");
  });

  it("has isCorrupted method", () => {
    const result = sharedDatabaseCorruption.isCorrupted();
    expect(typeof result).toBe("boolean");
  });

  it("has setCorrupted method", () => {
    sharedDatabaseCorruption.setCorrupted("Test error");
    expect(sharedDatabaseCorruption.isCorrupted()).toBe(true);
    expect(sharedDatabaseCorruption.getState().errorMessage).toBe("Test error");
  });

  it("has clear method", () => {
    sharedDatabaseCorruption.setCorrupted("Error");
    sharedDatabaseCorruption.clear();
    expect(sharedDatabaseCorruption.isCorrupted()).toBe(false);
  });

  it("has subscribe method that returns unsubscribe function", () => {
    const callback = jest.fn();
    const unsubscribe = sharedDatabaseCorruption.subscribe(callback);
    expect(typeof unsubscribe).toBe("function");
    unsubscribe();
  });

  it("is a singleton instance", () => {
    // Import the same module and verify it's the same instance
    sharedDatabaseCorruption.setCorrupted("Singleton test");

    // Re-access through the same import
    expect(sharedDatabaseCorruption.isCorrupted()).toBe(true);
    expect(sharedDatabaseCorruption.getState().errorMessage).toBe("Singleton test");
  });

  it("notifies subscribers when corrupted", () => {
    const callback = jest.fn();
    const unsubscribe = sharedDatabaseCorruption.subscribe(callback);

    sharedDatabaseCorruption.setCorrupted("Shared error");

    expect(callback).toHaveBeenCalledWith({
      isCorrupted: true,
      errorMessage: "Shared error",
      source: "database",
    });

    unsubscribe();
  });
});

describe("VersionError is not corruption", () => {
  it("does not classify a downgrade as a corrupted database", () => {
    // Rolling a deploy back makes indexedDB.open reject with VersionError.
    // The character editor used to carry its own copy of this check that
    // matched any message containing "version" or "database", so a rollback
    // was reported as corruption and the user was offered a dialog whose
    // confirm button deletes their data - to fix a database that was fine.
    const error = new DOMException(
      "The requested version (13) is less than the existing version (14).",
      "VersionError"
    );

    expect(isCorruptionError(error)).toBe(false);
  });

  it("does not classify a missing store as a corrupted database", () => {
    // NotFoundError is what an older schema looks like, not a broken one.
    const error = new DOMException("No objectStore named x in this database", "NotFoundError");

    expect(isCorruptionError(error)).toBe(false);
  });
});
