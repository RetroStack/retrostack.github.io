import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import { IDLE_TIMEOUT_MS } from "../constants";
import { DEFAULT_SETTINGS, readSettings, writeSettings } from "../settings";

describe("readSettings", () => {
  it("returns defaults for empty storage", () => {
    expect(readSettings(createMemoryStorage())).toEqual(DEFAULT_SETTINGS);
  });

  it("returns defaults when no storage is supplied at all", () => {
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("round-trips written settings", () => {
    const storage = createMemoryStorage();
    const settings = { enabled: false, timeoutMs: 3000, driveLetter: "D" };
    writeSettings(settings, storage);
    expect(readSettings(storage)).toEqual(settings);
  });

  it("falls back to defaults on corrupt JSON", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, "{not json");
    expect(readSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it("falls back to defaults when the stored value is not an object", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, '"enabled"');
    expect(readSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it("ignores fields of the wrong type and keeps the rest", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      CORE_STORAGE_KEY_SCREENSAVER,
      JSON.stringify({ enabled: "yes", timeoutMs: "soon", driveLetter: 4 }),
    );
    expect(readSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps a partial object's valid fields", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ enabled: false }));
    expect(readSettings(storage)).toEqual({ ...DEFAULT_SETTINGS, enabled: false });
  });

  it("clamps an absurdly short timeout rather than firing constantly", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ timeoutMs: 0 }));
    expect(readSettings(storage).timeoutMs).toBeGreaterThanOrEqual(1000);
  });

  it("rejects a non-finite timeout", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ timeoutMs: null }));
    expect(readSettings(storage).timeoutMs).toBe(IDLE_TIMEOUT_MS);
  });

  it("normalises the drive letter to a single upper-case character", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ driveLetter: "def" }));
    expect(readSettings(storage).driveLetter).toBe("D");
  });

  it("survives storage that throws on read", () => {
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(readSettings(throwing)).toEqual(DEFAULT_SETTINGS);
  });
});

describe("automation default", () => {
  const original = Object.getOwnPropertyDescriptor(navigator, "webdriver");

  afterEach(() => {
    if (original) Object.defineProperty(navigator, "webdriver", original);
  });

  it("defaults to disabled under an automated browser", () => {
    // Nothing in the suite can trip a five-minute timer today, but one spec
    // already runs for five minutes and an overlay in a full-page baseline
    // would be a confusing failure a long way from its cause.
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });
    expect(readSettings(createMemoryStorage()).enabled).toBe(false);
  });

  it("still honours an explicit opt-in under automation", () => {
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ enabled: true }));
    expect(readSettings(storage).enabled).toBe(true);
  });
});
