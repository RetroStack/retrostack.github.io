import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import { IDLE_TIMEOUT_MS } from "../constants";
import {
  DEFAULT_SETTINGS,
  getSettingsSnapshot,
  readSettings,
  resetSettingsSnapshotsForTests,
  subscribeSettings,
  updateSettings,
  writeSettings,
} from "../settings";

describe("readSettings", () => {
  it("returns defaults for empty storage", () => {
    expect(readSettings(createMemoryStorage())).toEqual(DEFAULT_SETTINGS);
  });

  it("returns defaults when no storage is supplied at all", () => {
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("round-trips written settings", () => {
    const storage = createMemoryStorage();
    const settings = { enabled: false, muted: true, timeoutMs: 3000, driveLetter: "D" };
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

/*
 * The drive's noise could not be turned off, and the only ways to stop the
 * screensaver starting were DevTools and the reduced-motion preference: the
 * settings had a writer nothing called.
 */
describe("what the window's buttons store", () => {
  beforeEach(() => resetSettingsSnapshotsForTests());

  it("is not muted until somebody mutes it, and ignores a mute that is not a yes or a no", () => {
    const storage = createMemoryStorage();
    expect(readSettings(storage).muted).toBe(false);

    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ muted: true }));
    expect(readSettings(storage).muted).toBe(true);

    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ muted: "quiet" }));
    expect(readSettings(storage).muted).toBe(false);
  });

  it("stores the choice beside what was stored, and none of today's defaults with it", () => {
    const storage = createMemoryStorage();

    updateSettings({ muted: true }, storage);
    // Only the choice: a default written down here would outlive a change to the default.
    expect(JSON.parse(storage.getItem(CORE_STORAGE_KEY_SCREENSAVER)!)).toEqual({ muted: true });

    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ timeoutMs: 4000, muted: true }));
    resetSettingsSnapshotsForTests();
    updateSettings({ enabled: false }, storage);
    expect(JSON.parse(storage.getItem(CORE_STORAGE_KEY_SCREENSAVER)!)).toEqual({ timeoutMs: 4000, muted: true, enabled: false });
    expect(readSettings(storage)).toEqual({ ...DEFAULT_SETTINGS, timeoutMs: 4000, muted: true, enabled: false });
  });

  it("gives one snapshot until something changes, then a new one, and tells who is listening", () => {
    const storage = createMemoryStorage();
    const heard = jest.fn();
    const stop = subscribeSettings(storage, heard);

    const before = getSettingsSnapshot(storage);
    expect(getSettingsSnapshot(storage)).toBe(before);
    expect(before).toEqual({ settings: DEFAULT_SETTINGS, turnedOff: false });

    updateSettings({ muted: true }, storage);

    expect(heard).toHaveBeenCalledTimes(1);
    expect(getSettingsSnapshot(storage)).not.toBe(before);
    expect(getSettingsSnapshot(storage).settings.muted).toBe(true);

    stop();
    updateSettings({ muted: false }, storage);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("follows a change made in another tab", () => {
    const storage = createMemoryStorage();
    const heard = jest.fn();
    const stop = subscribeSettings(storage, heard);
    expect(getSettingsSnapshot(storage).settings.enabled).toBe(true);

    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ enabled: false }));
    window.dispatchEvent(new StorageEvent("storage", { key: CORE_STORAGE_KEY_SCREENSAVER }));

    expect(heard).toHaveBeenCalledTimes(1);
    expect(getSettingsSnapshot(storage)).toEqual({ settings: { ...DEFAULT_SETTINGS, enabled: false }, turnedOff: true });

    // Another key is not this one's business.
    window.dispatchEvent(new StorageEvent("storage", { key: "retrostack-theme" }));
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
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

  // Off for the automated browser is not the user's choice, and must not be stored or shown as one.
  it("does not turn the browser's default into the user's choice when something else is stored", () => {
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });
    const storage = createMemoryStorage();
    resetSettingsSnapshotsForTests();
    expect(getSettingsSnapshot(storage)).toMatchObject({ settings: { enabled: false }, turnedOff: false });

    updateSettings({ muted: true }, storage);

    expect(JSON.parse(storage.getItem(CORE_STORAGE_KEY_SCREENSAVER)!)).toEqual({ muted: true });
    expect(getSettingsSnapshot(storage).turnedOff).toBe(false);
  });

  it("still honours an explicit opt-in under automation", () => {
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ enabled: true }));
    expect(readSettings(storage).enabled).toBe(true);
  });
});
