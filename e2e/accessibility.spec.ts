import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";
import { gal } from "./support/importedTools";
import { BLIP_TEST_ID, openSongDirectly, selectFirstClip } from "./support/chiptune";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";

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
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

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
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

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
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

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
  { path: "/resources/components", text: "Unverified", was: { light: 2.44 } },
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
  { path: "/tools/logic", text: "No selection" },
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
  const parse = (c: string) => {
    const lab = c.match(/^lab\(([-\d.]+)%?\s+([-\d.]+)\s+([-\d.]+)/);
    if (lab) return labToRgb(Number(lab[1]), Number(lab[2]), Number(lab[3]));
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

  const el = [...document.querySelectorAll("*")].find(
    (n) =>
      n.children.length === 0 && (n.textContent ?? "").trim().toLowerCase() === needle.toLowerCase(),
  );
  if (!el) return null;

  const a = lum(parse(getComputedStyle(el).color));
  const b = lum(bgOf(el));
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

test.describe("small text contrast", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`clears 4.5:1 in the ${theme} theme`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium", "colours do not vary by device");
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
