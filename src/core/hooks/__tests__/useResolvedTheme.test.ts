/**
 * useResolvedTheme Hook Tests
 *
 * The behaviour that matters: a component following the theme keeps up with the
 * header's toggle, which writes a class onto `<html>` and emits no event.
 */
import { renderHook, act } from "@testing-library/react";
import { useResolvedTheme } from "../useResolvedTheme";

function setHtmlTheme(theme: "dark" | "light") {
  document.documentElement.classList.remove("dark", "light");
  document.documentElement.classList.add(theme);
}

afterEach(() => {
  document.documentElement.classList.remove("dark", "light");
});

describe("useResolvedTheme", () => {
  it("reports dark when the document carries the dark class", () => {
    setHtmlTheme("dark");
    const { result } = renderHook(() => useResolvedTheme());
    expect(result.current).toBe("dark");
  });

  it("reports light when the document carries the light class", () => {
    setHtmlTheme("light");
    const { result } = renderHook(() => useResolvedTheme());
    expect(result.current).toBe("light");
  });

  it("defaults to dark when no theme class is present", () => {
    const { result } = renderHook(() => useResolvedTheme());
    expect(result.current).toBe("dark");
  });

  it("follows a later change to the document class", async () => {
    setHtmlTheme("dark");
    const { result } = renderHook(() => useResolvedTheme());
    expect(result.current).toBe("dark");

    await act(async () => {
      setHtmlTheme("light");
      // MutationObserver callbacks are delivered as microtasks.
      await Promise.resolve();
    });

    expect(result.current).toBe("light");
  });

  it("stops observing once unmounted", async () => {
    setHtmlTheme("dark");
    const { result, unmount } = renderHook(() => useResolvedTheme());
    unmount();

    await act(async () => {
      setHtmlTheme("light");
      await Promise.resolve();
    });

    // No update after teardown, and no "set state on an unmounted component".
    expect(result.current).toBe("dark");
  });
});
