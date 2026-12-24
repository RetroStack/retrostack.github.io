import { act, renderHook } from "@testing-library/react";
import { resetScreensaverStoreForTests, setScreensaverInhibited, startScreensaver } from "@/core/screensaver/lib/store";
import { useScreensaver } from "../useScreensaver";
import { useScreensaverInhibit } from "../useScreensaverInhibit";

beforeEach(() => resetScreensaverStoreForTests());

describe("useScreensaver", () => {
  it("starts idle", () => {
    const { result } = renderHook(() => useScreensaver());
    expect(result.current.isRunning).toBe(false);
    expect(result.current.source).toBeNull();
  });

  it("reflects a start and a stop", () => {
    const { result } = renderHook(() => useScreensaver());

    act(() => result.current.start("manual"));
    expect(result.current.isRunning).toBe(true);
    expect(result.current.source).toBe("manual");

    act(() => result.current.stop());
    expect(result.current.isRunning).toBe(false);
  });

  it("defaults a start to a manual one", () => {
    const { result } = renderHook(() => useScreensaver());
    act(() => result.current.start());
    expect(result.current.source).toBe("manual");
  });

  it("sees changes made outside React", () => {
    const { result } = renderHook(() => useScreensaver());
    act(() => startScreensaver("auto"));
    expect(result.current.source).toBe("auto");
  });

  it("does not re-render when the store publishes no change", () => {
    // The snapshot identity guard, observed from the React side: a fresh
    // object per read would loop here rather than settle.
    let renders = 0;
    renderHook(() => {
      renders++;
      return useScreensaver();
    });
    const baseline = renders;

    act(() => {
      for (let i = 0; i < 50; i++) setScreensaverInhibited("nobody", false);
    });
    expect(renders).toBe(baseline);
  });

  it("keeps a stable start and stop identity across renders", () => {
    const { result, rerender } = renderHook(() => useScreensaver());
    const first = result.current.start;
    rerender();
    expect(result.current.start).toBe(first);
  });
});

describe("useScreensaverInhibit", () => {
  it("holds the screensaver off while active", () => {
    const { result } = renderHook(() => {
      useScreensaverInhibit("chiptune", true);
      return useScreensaver();
    });
    expect(result.current.inhibited).toBe(true);
  });

  it("releases when it goes inactive", () => {
    const { result, rerender } = renderHook(
      ({ active }) => {
        useScreensaverInhibit("chiptune", active);
        return useScreensaver();
      },
      { initialProps: { active: true } },
    );
    expect(result.current.inhibited).toBe(true);

    rerender({ active: false });
    expect(result.current.inhibited).toBe(false);
  });

  it("releases on unmount", () => {
    // A tool page navigated away from while playing would otherwise hold the
    // screensaver off for the rest of the session.
    const inhibit = renderHook(() => useScreensaverInhibit("chiptune", true));
    const observer = renderHook(() => useScreensaver());
    expect(observer.result.current.inhibited).toBe(true);

    inhibit.unmount();
    observer.rerender();
    expect(observer.result.current.inhibited).toBe(false);
  });
});
