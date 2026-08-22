import { createLocalStorageWrapper, createMemoryStorage } from "../interfaces";

/** Replace window.localStorage with one whose every access throws, as a browser with storage disabled does. */
function denyLocalStorage(): () => void {
  const original = Object.getOwnPropertyDescriptor(window, "localStorage");
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });
  return () => {
    if (original) Object.defineProperty(window, "localStorage", original);
  };
}

describe("createLocalStorageWrapper", () => {
  it("reads and writes through localStorage", () => {
    const storage = createLocalStorageWrapper();
    storage.setItem("retrostack-test", "value");

    expect(storage.getItem("retrostack-test")).toBe("value");
    storage.removeItem("retrostack-test");
    expect(storage.getItem("retrostack-test")).toBeNull();
  });

  describe("when the browser denies storage access", () => {
    let restore: () => void;

    beforeEach(() => {
      restore = denyLocalStorage();
    });

    afterEach(() => {
      restore();
    });

    it("reads as absent instead of throwing", () => {
      const storage = createLocalStorageWrapper();

      expect(storage.getItem("retrostack-test")).toBeNull();
    });

    it("removes silently instead of throwing", () => {
      const storage = createLocalStorageWrapper();

      expect(() => storage.removeItem("retrostack-test")).not.toThrow();
    });

    it("still lets a failed write surface, so callers can report it", () => {
      const storage = createLocalStorageWrapper();

      expect(() => storage.setItem("retrostack-test", "value")).toThrow();
    });
  });
});

describe("createMemoryStorage", () => {
  it("keeps values in memory only", () => {
    const storage = createMemoryStorage();
    storage.setItem("k", "v");

    expect(storage.getItem("k")).toBe("v");
    expect(window.localStorage.getItem("k")).toBeNull();
  });
});
