import { createAsyncLocalStorageWrapper, createLocalStorageWrapper, createMemoryStorage, trySetItem } from "../interfaces";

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

describe("createAsyncLocalStorageWrapper", () => {
  it("reads and writes through localStorage", async () => {
    const storage = createAsyncLocalStorageWrapper();
    await storage.setItem("retrostack-test", "value");

    expect(await storage.getItem("retrostack-test")).toBe("value");
    await storage.removeItem("retrostack-test");
    expect(await storage.getItem("retrostack-test")).toBeNull();
  });

  describe("when the browser denies storage access", () => {
    let restore: () => void;

    beforeEach(() => {
      restore = denyLocalStorage();
    });

    afterEach(() => {
      restore();
    });

    it("reads as absent instead of rejecting", async () => {
      // The callers are effects that read a preference and do not catch: a
      // rejection here was an unhandled one on every page that mounted them.
      await expect(createAsyncLocalStorageWrapper().getItem("retrostack-test")).resolves.toBeNull();
    });

    it("removes silently instead of rejecting", async () => {
      await expect(createAsyncLocalStorageWrapper().removeItem("retrostack-test")).resolves.toBeUndefined();
    });

    it("still lets a failed write surface, so callers can report it", async () => {
      await expect(createAsyncLocalStorageWrapper().setItem("retrostack-test", "value")).rejects.toThrow();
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

/*
 * A preference is written where it is changed, and a browser that refuses the
 * write (storage full, or blocked) throws there. Seven places each caught
 * that for themselves and said nothing; the theme toggle did not, once, and
 * the page did not change.
 */
describe("trySetItem", () => {
  const refusing = {
    setItem: () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    },
  };
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("writes the value and says it did", () => {
    const storage = createMemoryStorage();

    expect(trySetItem(storage, "retrostack-theme", "light")).toBe(true);
    expect(storage.getItem("retrostack-theme")).toBe("light");
  });

  it("says it did not, and does not throw, when the browser refuses the write", () => {
    expect(() => trySetItem(refusing, "retrostack-theme", "light")).not.toThrow();
    expect(trySetItem(refusing, "retrostack-theme", "light")).toBe(false);
  });

  it("is quiet about it, and says so once for each key where the address asks for the storage log", () => {
    const said = jest.spyOn(console, "debug").mockImplementation(() => {});

    trySetItem(refusing, "retrostack-quiet", "1");
    expect(said).not.toHaveBeenCalled();

    window.history.replaceState(null, "", "/?debug=storage");
    trySetItem(refusing, "retrostack-page-size", "24");
    trySetItem(refusing, "retrostack-page-size", "48");
    trySetItem(refusing, "retrostack-sort", "name");

    expect(said.mock.calls.map(([line]) => line)).toEqual([
      '[storage] "retrostack-page-size" could not be written; the setting holds for this visit only:',
      '[storage] "retrostack-sort" could not be written; the setting holds for this visit only:',
    ]);
    expect(said.mock.calls[0]![1]).toBeInstanceOf(DOMException);
    said.mockRestore();
  });
});
