/**
 * Monaco's theme, kept in step with the site's.
 *
 * The editor and the theme settle independently: the site theme is read in an
 * effect, and Monaco mounts whenever its chunk has loaded. Whichever comes
 * second has to do the applying. Left to the editor's `theme` prop alone, a
 * theme named before it was defined fell back to Monaco's built-in light one,
 * and a white editor stood in the middle of a dark page.
 */
import { act, renderHook } from "@testing-library/react";
import { RETRO_DARK_THEME, RETRO_LIGHT_THEME } from "@/core/lib/monaco/themes";
import { useRetroMonacoTheme } from "../useRetroMonacoTheme";

/** Monaco, as far as themes go: which are defined, and which is set. */
function fakeMonaco() {
  const defined: string[] = [];
  const set: string[] = [];
  return { defined, set, api: { editor: { defineTheme: (name: string) => void defined.push(name), setTheme: (name: string) => void set.push(name) } } };
}

/** The site's theme, switched as the theme toggle switches it: a class on the root element. */
async function siteTheme(theme: "dark" | "light") {
  await act(async () => {
    document.documentElement.classList.toggle("light", theme === "light");
    // The class is watched by an observer, which reports after the task.
    await Promise.resolve();
  });
}

afterEach(() => document.documentElement.classList.remove("light"));

describe("useRetroMonacoTheme", () => {
  it("names the dark theme on a dark site and the light one on a light site", async () => {
    const { result } = renderHook(() => useRetroMonacoTheme());
    expect(result.current.theme).toBe(RETRO_DARK_THEME);

    await siteTheme("light");

    expect(result.current.theme).toBe(RETRO_LIGHT_THEME);
  });

  it("defines both palettes and sets the current one when the editor mounts", () => {
    const { result } = renderHook(() => useRetroMonacoTheme());
    const monaco = fakeMonaco();

    act(() => result.current.applyOnMount(monaco.api));

    expect(monaco.defined.sort()).toEqual([RETRO_DARK_THEME, RETRO_LIGHT_THEME]);
    expect(monaco.set).toEqual([RETRO_DARK_THEME]);
  });

  it("sets the theme the site has settled on when the editor mounts after it", async () => {
    await siteTheme("light");
    const { result } = renderHook(() => useRetroMonacoTheme());
    const monaco = fakeMonaco();

    act(() => result.current.applyOnMount(monaco.api));

    expect(monaco.set).toEqual([RETRO_LIGHT_THEME]);
  });

  it("re-applies when the site's theme changes under a mounted editor", async () => {
    const { result } = renderHook(() => useRetroMonacoTheme());
    const monaco = fakeMonaco();
    act(() => result.current.applyOnMount(monaco.api));

    await siteTheme("light");
    await siteTheme("dark");

    expect(monaco.set).toEqual([RETRO_DARK_THEME, RETRO_LIGHT_THEME, RETRO_DARK_THEME]);
  });

  it("gives the same mount function every render, so it can be a dependency", async () => {
    const { result, rerender } = renderHook(() => useRetroMonacoTheme());
    const first = result.current.applyOnMount;

    rerender();
    await siteTheme("light");

    expect(result.current.applyOnMount).toBe(first);
  });
});
