import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";
import { gal } from "./support/importedTools";
import { BLIP_TEST_ID, openSongDirectly, selectFirstClip } from "./support/chiptune";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";
import { chromiumOnly } from "./support/projects";

/**
 * The accessibility findings from the Chrome audit.
 *
 * Three separate shapes of the same problem: a control that looks like it does
 * something and does not tell an assistive technology what, a control that
 * announces an action it cannot perform, and text no one can read.
 */

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

/**
 * The GAL output tabs were five plain buttons.
 *
 * No `role="tablist"`, no `role="tab"`, no `aria-selected` — the selected one
 * was distinguished by colour alone, and each was its own tab stop, so a
 * keyboard user passed through five of them to reach the output.
 */
test.describe("GAL output tabs", () => {
  test("are a tablist, and say which one is selected", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "one project is enough");

    await gal.goto(page);

    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveCount(5);
    await expect(page.getByRole("tablist")).toHaveCount(1);

    // Exactly one selected, and it is the one being shown.
    const selected = page.locator('[role="tab"][aria-selected="true"]');
    await expect(selected).toHaveCount(1);
    await expect(selected).toHaveText("JEDEC");

    // The panel is tied to it, so a screen reader can follow the relationship.
    const panel = page.getByRole("tabpanel");
    await expect(panel).toHaveCount(1);
    expect(await panel.getAttribute("aria-labelledby")).toBe(await selected.getAttribute("id"));
  });

  test("moves between tabs with the arrow keys", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "one project is enough");

    await gal.goto(page);
    // The source editor takes the focus when it has loaded, which can be a
    // second after the rest of the page is ready. Until it has, it can take
    // the focus from the tab strip in the middle of this test.
    await page.waitForFunction(() => document.activeElement?.closest(".monaco-editor") != null);

    // One tab stop for the strip, not five: only the selected tab is reachable
    // by Tab, and the arrows move within.
    await page.getByRole("tab", { name: "JEDEC" }).focus();
    await page.keyboard.press("ArrowRight");
    await settle(page);

    const selected = page.locator('[role="tab"][aria-selected="true"]');
    await expect(selected).toHaveText("Fuse Table");
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("Fuse Table");

    // End goes to the last, Home back to the first — and it wraps.
    await page.keyboard.press("End");
    await settle(page);
    await expect(selected).toHaveText("Internals");

    await page.keyboard.press("ArrowRight");
    await settle(page);
    await expect(selected).toHaveText("JEDEC");
  });
});

/**
 * A read-only song's piano keys announced an action they could not perform.
 *
 * Sixty buttons labelled "Play C-7" and so on, none of them disabled, none of
 * them producing a sound: the built-in songs pass no audition callback, so every
 * key was inert while still being offered as an action.
 */
test.describe("piano keys on a read-only song", () => {
  test("are disabled rather than silently inert", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "one project is enough");

    await openSongDirectly(page, BLIP_TEST_ID);
    await selectFirstClip(page);

    // The premise: a piano roll is on screen.
    const keys = page.locator("button[aria-label^='Play ']");
    const roll = page.locator("button[aria-hidden='true'][disabled]");
    expect((await keys.count()) + (await roll.count())).toBeGreaterThan(20);

    // A built-in song is read-only, so nothing offers to play a note.
    await expect(keys).toHaveCount(0);
  });
});

/**
 * Four colour pairs that failed WCAG AA for small text.
 *
 * Measured with the translucent layers composited down — a `bg-retro-amber/15`
 * badge read on its own is not the colour anybody sees, and reading it that way
 * is what made the first pass's numbers wrong in both directions.
 */
const CONTRAST_TARGETS = [
  { path: "/", text: "Launch Tool", was: { dark: 3.62 } },
  // The card's badge, while no entry is confirmed, is one note on the page in the badge's colors.
  {
    path: "/resources/components",
    text: "No entry has been checked by hand against its datasheet yet. Every section of a part's page says where it comes from.",
    was: { light: 2.44 },
  },
  { path: "/resources/components", text: "Family", was: { light: 2.49 } },

  /*
   * The three imported tools.
   *
   * They were exempt from the light theme entirely until this stack put them on
   * the design tokens, so there was nothing here to measure - `force-dark` kept
   * them dark whatever the toggle said. Each target is a small muted label,
   * which is the weight most at risk: the panel greys they used to carry had no
   * light-theme mapping at all.
   */
  { path: "/tools/gal", text: "Source Code (*.pld)" },
  { path: "/tools/ide", text: "Assemble" },
  { path: "/tools/logic", text: "Select a device, wire or shape to edit it" },
  // The mode in use: text on a solid accent fill. It was the page's text colour, on cyan.
  { path: "/tools/logic", text: "Edit", was: { dark: 1.16, light: 3.35 } },
  { path: "/tools/assembly-converter", text: "Source" },
  { path: "/tools/disassembler", text: "No file loaded" },

  /*
   * The KiCad Viewer and the TRS-80 Model I page: two badges on translucent
   * fills, and the muted labels of the viewer's header and the spec sheet. The
   * library's cards arrive after the page, once its files are read.
   */
  { path: "/tools/schematics", text: "Built-in" },
  { path: "/tools/schematics/trs80-model-i-g-e1", text: "← Projects" },
  { path: "/tools/schematics/trs80-model-i-g-e1?mark=suspect:Z19", text: "Suspect" },
  { path: "/systems/computers/trs80-model-i", text: "Preferred" },
  { path: "/systems/computers/trs80-model-i", text: "Released" },

  /*
   * Small amber and violet text that used the accent itself, where the theme
   * has a weight of each made to be read. The accents are mid-tones: fine as a
   * border or a fill, and under 4.5:1 as small text on their own tint. The
   * badge on every section of every part page, the read-only badge of every
   * editor, a library card's tag and the home page's category label stand
   * for the rest.
   */
  { path: "/", text: "Computers", was: { dark: 4.26 } },
  { path: "/resources/components/2764", text: "Unconfirmed · medium · unified_ic_catalog.json", was: { light: 2.44 } },
  { path: "/tools/chiptune-studio/edit?id=builtin-blip-test", text: "Built-in" },
  { path: "/tools/chiptune-studio", text: "example" },
] as const;

/** Runs in the page: the composited contrast ratio for the first exact match. */
function contrastOf(needle: string): number | null {
  const labToRgb = (L: number, a: number, bStar: number) => {
    const fy = (L + 16) / 116;
    const fx = fy + a / 500;
    const fz = fy - bStar / 200;
    const inv = (t: number) => (t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29));
    const X = 0.9642956 * inv(fx);
    const Y = inv(fy);
    const Z = 0.8251046 * inv(fz);
    const lin = [
      3.1341359 * X - 1.6172664 * Y - 0.4906146 * Z,
      -0.9787684 * X + 1.9161415 * Y + 0.033454 * Z,
      0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z,
    ];
    const enc = (v: number) =>
      Math.max(
        0,
        Math.min(255, Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))),
      );
    return { r: enc(lin[0]), g: enc(lin[1]), b: enc(lin[2]), a: 1 };
  };

  // Computed styles come back as `lab()` wherever a colour has been through
  // Tailwind v4's interpolation, and a regex over the string reads those as
  // near-black — which is how a light grey nav measured 1.3:1 on a dark page.
  // A colour with an opacity comes back as `oklab(L a b / alpha)`. Read as plain numbers
  // that is near-black at any lightness, which made a pale toast measure 1.14:1 under dark text.
  const oklabToRgb = (L: number, a: number, bStar: number, alpha: number) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * bStar) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * bStar) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * bStar) ** 3;
    const lin = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    const enc = (v: number) =>
      Math.max(0, Math.min(255, Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))));
    return { r: enc(lin[0]), g: enc(lin[1]), b: enc(lin[2]), a: alpha };
  };

  const parse = (c: string) => {
    const opacity = c.match(/\/\s*([\d.]+)(%?)\s*\)$/);
    const alpha = opacity ? Number(opacity[1]) / (opacity[2] ? 100 : 1) : 1;
    const oklab = c.match(/^oklab\(([-\d.]+)(%?)\s+([-\d.]+)\s+([-\d.]+)/);
    if (oklab) return oklabToRgb(Number(oklab[1]) / (oklab[2] ? 100 : 1), Number(oklab[3]), Number(oklab[4]), alpha);
    const lab = c.match(/^lab\(([-\d.]+)%?\s+([-\d.]+)\s+([-\d.]+)/);
    if (lab) return { ...labToRgb(Number(lab[1]), Number(lab[2]), Number(lab[3])), a: alpha };
    const p = (c.match(/[\d.]+/g) ?? []).map(Number);
    return { r: p[0] ?? 0, g: p[1] ?? 0, b: p[2] ?? 0, a: p[3] === undefined ? 1 : p[3] };
  };

  const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
    const f = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };

  const bgOf = (el: Element) => {
    const layers = [];
    for (let n: Element | null = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c.a === 0) continue;
      layers.push(c);
      if (c.a === 1) break;
    }
    let out =
      layers.length && layers[layers.length - 1].a === 1
        ? layers.pop()!
        : { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) {
      const c = layers[i];
      out = {
        r: c.r * c.a + out.r * (1 - c.a),
        g: c.g * c.a + out.g * (1 - c.a),
        b: c.b * c.a + out.b * (1 - c.a),
        a: 1,
      };
    }
    return out;
  };

  // By its text, or - for one of several elements that say the same - by a selector, given as "css=…".
  const el = needle.startsWith("css=")
    ? document.querySelector(needle.slice(4))
    : [...document.querySelectorAll("*")].find(
        (n) =>
          n.children.length === 0 && (n.textContent ?? "").trim().toLowerCase() === needle.toLowerCase(),
      );
  if (!el) return null;

  const behind = bgOf(el);
  const ink = parse(getComputedStyle(el).color);
  // Text with an opacity is seen over what is behind it.
  const a = lum({ r: ink.r * ink.a + behind.r * (1 - ink.a), g: ink.g * ink.a + behind.g * (1 - ink.a), b: ink.b * ink.a + behind.b * (1 - ink.a) });
  const b = lum(behind);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

async function setTheme(page: Page, theme: "dark" | "light"): Promise<void> {
  await page.evaluate((t) => {
    document.documentElement.classList.toggle("light", t === "light");
  }, theme);
  // The global colour transition has to finish, or this measures a mid-fade.
  await settle(page);
  await page.waitForTimeout(600);
}

/*
 * Status colours on things that have to be opened: a toast, the button that
 * confirms a deletion, and the Delete entry of a card's menu. They used raw
 * shades (green-900 under the page's text colour, red-400 as text) that the
 * light theme has no values for.
 */
test.describe("status colours that have to be opened", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`clear 4.5:1 in the ${theme} theme`, async ({ page }, testInfo) => {
      chromiumOnly(testInfo, "colours do not vary by device");
      test.setTimeout(120_000);
      const measured: Record<string, number | null> = {};

      // A toast, and the button that confirms a deletion: Files makes a folder and offers to delete it.
      await gotoSettled(page, "/tools/files");
      await setTheme(page, theme);
      await page.getByRole("button", { name: "New Folder" }).click();
      await page.getByRole("dialog").getByRole("textbox").fill("Contrast check");
      await page.getByRole("dialog").getByRole("button", { name: "Create" }).click();
      await expect(page.getByRole("status").filter({ hasText: 'Created "Contrast check"' })).toBeVisible();
      await page.waitForTimeout(400);
      measured["a success toast's message"] = await page.evaluate(contrastOf, 'Created "Contrast check"');

      await page.getByRole("listbox", { name: "Files" }).getByRole("option", { name: /Contrast check/ }).click();
      await page.getByRole("complementary", { name: "Selected item" }).getByRole("button", { name: "Delete" }).click();
      const confirm = page.getByRole("alertdialog").getByRole("button", { name: "Delete" });
      await expect(confirm).toBeVisible();
      await page.waitForTimeout(400);
      // Two buttons say Delete here; this one is marked so that the measure finds it.
      await confirm.evaluate((node) => node.setAttribute("data-contrast-probe", "confirm"));
      measured["the button that confirms a deletion"] = await page.evaluate(contrastOf, 'css=[data-contrast-probe="confirm"]');
      await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();

      // The Delete entry of a card's menu: a song of one's own has one.
      await gotoSettled(page, "/tools/chiptune-studio/new/");
      await page.getByRole("button", { name: /simple loop/i }).click();
      await page.getByRole("button", { name: /create song/i }).click();
      await page.waitForURL(/\/edit\/?\?id=/, { timeout: 30_000 });
      await gotoSettled(page, "/tools/chiptune-studio/");
      await setTheme(page, theme);
      // The newest song is one's own: the built-in ones have no Delete. Its menu is the first that offers one.
      const menus = page.getByRole("button", { name: "Song actions" });
      await expect(menus.first()).toBeVisible({ timeout: 20_000 });
      const entry = page.getByRole("menuitem", { name: "Delete" });
      for (let at = 0; at < (await menus.count()) && !(await entry.isVisible()); at++) {
        await menus.nth(at).click();
        if (!(await entry.isVisible())) await page.keyboard.press("Escape");
      }
      await expect(entry).toBeVisible();
      await page.waitForTimeout(400);
      await entry.evaluate((node) => node.setAttribute("data-contrast-probe", "menu"));
      measured["a menu's Delete entry"] = await page.evaluate(contrastOf, 'css=[data-contrast-probe="menu"]');

      expect(Object.entries(measured).filter(([, ratio]) => ratio === null || ratio < 4.5)).toEqual([]);
    });
  }
});

test.describe("small text contrast", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`clears 4.5:1 in the ${theme} theme`, async ({ page }, testInfo) => {
      chromiumOnly(testInfo, "colours do not vary by device");
      // Fifteen pages, one after another; beside a full run's other workers each can take seconds.
      test.setTimeout(180_000);

      const failures: string[] = [];

      for (const target of CONTRAST_TARGETS) {
        await gotoSettled(page, target.path);
        // Content a page renders after it loads, such as library cards, gets a moment to arrive.
        await page.getByText(target.text, { exact: true }).first().waitFor({ timeout: 10_000 }).catch(() => undefined);
        await setTheme(page, theme);

        const ratio = await page.evaluate(contrastOf, target.text);
        // Missing is a failure, not a pass: a renamed label must not silently
        // stop being checked.
        if (ratio === null) {
          failures.push(`"${target.text}" not found on ${target.path}`);
        } else if (ratio < 4.5) {
          failures.push(`"${target.text}" on ${target.path} is ${ratio}:1`);
        }
      }

      expect(failures, failures.join("; ")).toEqual([]);
    });
  }
});
