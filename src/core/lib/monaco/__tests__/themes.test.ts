/**
 * Monaco Theme Tests
 *
 * Monaco cannot read the site's CSS custom properties, so these guard the one
 * thing that keeps the editors in step with the rest of the page: both palettes
 * exist, and the resolved site theme picks the matching one.
 */
import {
  defineRetroMonacoThemes,
  monacoThemeFor,
  RETRO_DARK_THEME,
  RETRO_LIGHT_THEME,
  type MonacoThemeApi,
} from "../themes";

function fakeMonaco() {
  const defined = new Map<string, Parameters<MonacoThemeApi["editor"]["defineTheme"]>[1]>();
  const api: MonacoThemeApi = {
    editor: {
      defineTheme: (name, theme) => {
        defined.set(name, theme);
      },
      setTheme: () => {},
    },
  };
  return { api, defined };
}

describe("monacoThemeFor", () => {
  it("picks the light theme for a light document", () => {
    expect(monacoThemeFor("light")).toBe(RETRO_LIGHT_THEME);
  });

  it("picks the dark theme for a dark document", () => {
    expect(monacoThemeFor("dark")).toBe(RETRO_DARK_THEME);
  });
});

describe("defineRetroMonacoThemes", () => {
  it("registers both site themes", () => {
    const { api, defined } = fakeMonaco();
    defineRetroMonacoThemes(api);

    expect(defined.has(RETRO_DARK_THEME)).toBe(true);
    expect(defined.has(RETRO_LIGHT_THEME)).toBe(true);
  });

  it("builds each theme on the matching Monaco base", () => {
    const { api, defined } = fakeMonaco();
    defineRetroMonacoThemes(api);

    expect(defined.get(RETRO_DARK_THEME)?.base).toBe("vs-dark");
    expect(defined.get(RETRO_LIGHT_THEME)?.base).toBe("vs");
  });

  it("gives the two themes different backgrounds", () => {
    const { api, defined } = fakeMonaco();
    defineRetroMonacoThemes(api);

    const dark = defined.get(RETRO_DARK_THEME)?.colors["editor.background"];
    const light = defined.get(RETRO_LIGHT_THEME)?.colors["editor.background"];

    expect(dark).toBeDefined();
    expect(light).toBeDefined();
    expect(dark).not.toBe(light);
  });

  it("colours the same token set in both themes", () => {
    const { api, defined } = fakeMonaco();
    defineRetroMonacoThemes(api);

    const tokensOf = (name: string) =>
      (defined.get(name)?.rules ?? []).map((rule) => rule.token).sort();

    // A token styled only in dark would fall back to Monaco's default in light.
    expect(tokensOf(RETRO_LIGHT_THEME)).toEqual(tokensOf(RETRO_DARK_THEME));
  });

  it("can be called repeatedly without duplicating a registration", () => {
    const { api, defined } = fakeMonaco();
    defineRetroMonacoThemes(api);
    defineRetroMonacoThemes(api);

    expect(defined.size).toBe(2);
  });
});
