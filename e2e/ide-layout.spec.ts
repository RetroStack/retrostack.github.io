import { test, expect } from "@playwright/test";
import { ide } from "./support/importedTools";
import { chromiumOnly } from "./support/projects";

/**
 * IDE toolbar controls were unreachable below about 1400px.
 *
 * The toolbar was a single non-wrapping flex row inside `h-screen
 * overflow-hidden`, so anything past the right edge was gone — and gone for
 * good: `document.scrollWidth === clientWidth` and `scrollTo(9999, 0)` did
 * nothing, so there was no gesture that could bring the missing controls back.
 *
 * Measured before the fix: 1 control unreachable at 1280 (the Debug toggle), 7
 * at 820, and 12 at 390 — Assemble, Example, Save, Load, Share and Tools among
 * them, on screen sizes as ordinary as a 1280px laptop.
 */

/** Widths that bracket the failure: two laptops, a tablet and a phone. */
const WIDTHS = [1920, 1440, 1280, 820, 390] as const;

test.describe("IDE toolbar reachability", () => {
  test("every control is on screen at every width", async ({ page }, testInfo) => {
    // One project: this sets five widths of its own, so a device profile has
    // nothing to add, and booting the IDE is expensive.
    chromiumOnly(testInfo, "sets its own widths; one project is enough");

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await ide.goto(page);

      const unreachable = await page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".ide-root > div");
        if (!bar) return null;
        const viewportWidth = document.documentElement.clientWidth;
        const barBottom = bar.getBoundingClientRect().bottom;

        return [...bar.querySelectorAll("button, a")]
          .filter((control) => {
            const box = control.getBoundingClientRect();
            if (box.width === 0) return false;
            // Past either edge, or below the bar it is supposed to be inside.
            return box.right > viewportWidth + 1 || box.left < -1 || box.bottom > barBottom + 1;
          })
          .map((control) => control.getAttribute("aria-label") ?? control.textContent?.trim() ?? "?");
      });

      expect(unreachable, `the IDE toolbar should render at ${width}px`).not.toBeNull();

      // The premise: there are controls to check.
      expect(
        await page.evaluate(
          () => document.querySelectorAll(".ide-root > div button, .ide-root > div a").length,
        ),
      ).toBeGreaterThan(10);

      expect(unreachable, `unreachable at ${width}px: ${unreachable!.join(", ")}`).toEqual([]);
    }
  });
});

/**
 * The emulator screen was cut in half at default settings.
 *
 * The default screen scale is 2, which makes the TRS-80 canvas 1024 CSS px, and
 * the emulator panel is narrower than that at any ordinary window size. The CRT
 * wrapper's `overflow: hidden` — there to clip the scanline overlay — also hid
 * the fact that the canvas was too wide, so the scroll container outside never
 * saw anything to scroll to and the rest of the screen was simply gone.
 *
 * Measured before: 579px cut off at 1280, 467 at 1600, 355 at 1920. At 1600x1000
 * that showed only up to "AB" of the character-set demo, which reads as the
 * emulator rendering half a screen rather than as a layout fault.
 */
test.describe("IDE emulator screen", () => {
  test("fits its panel instead of being clipped", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "sets its own widths; one project is enough");

    for (const width of [1920, 1600, 1280] as const) {
      await page.setViewportSize({ width, height: 1000 });
      await ide.goto(page);

      const screen = page.locator("canvas[data-emulator-display]");
      await expect(screen).toBeVisible();

      const measured = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>("canvas[data-emulator-display]");
        if (!canvas) return null;
        let host = canvas.parentElement;
        while (host && !/overflow-auto/.test(host.className || "")) host = host.parentElement;
        if (!host) return null;
        const c = canvas.getBoundingClientRect();
        const h = host.getBoundingClientRect();
        return {
          canvasWidth: Math.round(c.width),
          canvasHeight: Math.round(c.height),
          panelWidth: Math.round(h.width),
          intrinsicRatio: canvas.width / canvas.height,
        };
      });

      expect(measured, `the emulator canvas should render at ${width}px`).not.toBeNull();

      // The premise: the panel is narrower than the canvas wants to be at the
      // default 2x scale, so fitting is actually being exercised.
      expect(measured!.panelWidth).toBeLessThan(1024);

      expect(
        measured!.canvasWidth,
        `emulator canvas is ${measured!.canvasWidth}px in a ${measured!.panelWidth}px panel at ${width}px`,
      ).toBeLessThanOrEqual(measured!.panelWidth);

      // Fitted, not squashed.
      const shown = measured!.canvasWidth / measured!.canvasHeight;
      expect(Math.abs(shown - measured!.intrinsicRatio)).toBeLessThan(0.05);
    }
  });
});

