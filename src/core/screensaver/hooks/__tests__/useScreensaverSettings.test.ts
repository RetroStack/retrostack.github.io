import { renderHook } from "@testing-library/react";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import { DEFAULT_SETTINGS, useScreensaverSettings } from "../useScreensaverSettings";

describe("useScreensaverSettings", () => {
  it("returns defaults for empty storage", () => {
    const { result } = renderHook(() => useScreensaverSettings({ storage: createMemoryStorage() }));
    expect(result.current).toEqual(DEFAULT_SETTINGS);
  });

  it("returns what was stored", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ enabled: false, timeoutMs: 4000 }));

    const { result } = renderHook(() => useScreensaverSettings({ storage }));
    expect(result.current.enabled).toBe(false);
    expect(result.current.timeoutMs).toBe(4000);
  });

  it("reads storage once rather than on every render", () => {
    const storage = createMemoryStorage();
    const getItem = jest.spyOn(storage, "getItem");

    const { rerender } = renderHook(() => useScreensaverSettings({ storage }));
    rerender();
    rerender();

    expect(getItem).toHaveBeenCalledTimes(1);
  });

  it("does not throw without an injected storage", () => {
    expect(() => renderHook(() => useScreensaverSettings())).not.toThrow();
  });
});
