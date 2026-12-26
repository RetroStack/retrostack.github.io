import { act, renderHook } from "@testing-library/react";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import { resetSettingsSnapshotsForTests } from "@/core/screensaver/lib/settings";
import { DEFAULT_SETTINGS, useScreensaverSettings } from "../useScreensaverSettings";

describe("useScreensaverSettings", () => {
  beforeEach(() => resetSettingsSnapshotsForTests());

  it("returns defaults for empty storage", () => {
    const { result } = renderHook(() => useScreensaverSettings({ storage: createMemoryStorage() }));
    expect(result.current.settings).toEqual(DEFAULT_SETTINGS);
    expect(result.current.turnedOff).toBe(false);
  });

  it("returns what was stored", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ enabled: false, timeoutMs: 4000 }));

    const { result } = renderHook(() => useScreensaverSettings({ storage }));
    expect(result.current.settings.enabled).toBe(false);
    expect(result.current.settings.timeoutMs).toBe(4000);
    expect(result.current.turnedOff).toBe(true);
  });

  it("reads storage once rather than on every render", () => {
    const storage = createMemoryStorage();
    const getItem = jest.spyOn(storage, "getItem");

    const { rerender } = renderHook(() => useScreensaverSettings({ storage }));
    rerender();
    rerender();

    expect(getItem).toHaveBeenCalledTimes(1);
  });

  /*
   * The settings were read once a mount, so a choice made in the window would
   * have reached nothing until the page was loaded again: not the idle timer,
   * and not the footer.
   */
  it("stores a change, and every reader of the settings follows it", () => {
    const storage = createMemoryStorage();
    const window = renderHook(() => useScreensaverSettings({ storage }));
    const footer = renderHook(() => useScreensaverSettings({ storage }));

    act(() => window.result.current.update({ enabled: false }));

    expect(footer.result.current.settings.enabled).toBe(false);
    expect(footer.result.current.turnedOff).toBe(true);
    expect(JSON.parse(storage.getItem(CORE_STORAGE_KEY_SCREENSAVER)!)).toEqual({ enabled: false });

    act(() => footer.result.current.update({ enabled: true }));
    expect(window.result.current.settings.enabled).toBe(true);
    expect(window.result.current.turnedOff).toBe(false);
  });

  it("does not throw without an injected storage", () => {
    expect(() => renderHook(() => useScreensaverSettings())).not.toThrow();
  });
});
