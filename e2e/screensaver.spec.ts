import { expect, test } from "@playwright/test";
import { gotoSettled } from "./support/settle";
import { disableScreensaver, enableOwnerMode, enableScreensaver } from "./support/screensaver";
import { chromiumOnly } from "./support/projects";

const OVERLAY = '[data-testid="screensaver-overlay"]';

// The behaviour here is browser-independent, and one project is enough for it.
test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "one project is enough");
  await enableOwnerMode(page);
});

test.describe("automatic start", () => {
  test("does not fire on its own shortly after load", async ({ page }) => {
    // Cheap insurance that the five-minute constant was not shipped as five
    // seconds - the sort of typo nothing else here would catch. Enabled, and
    // with no timeout of the test's own, so it is the shipped one that runs:
    // switched off, as this used to be, the overlay could not have appeared
    // whatever the constant said. The idle check polls every fifteen seconds,
    // so the wait has to outlast the first poll to see anything either.
    await enableScreensaver(page);
    await gotoSettled(page, "/");
    await page.waitForTimeout(20_000);
    await expect(page.locator(OVERLAY)).toHaveCount(0);
  });

  test("fires once the configured idle time has passed", async ({ page }) => {
    await enableScreensaver(page, 2000);
    await gotoSettled(page, "/");
    // The idle poll decides, so this waits well past the timeout itself.
    await expect(page.locator(OVERLAY)).toBeVisible({ timeout: 40_000 });
  });
});

test.describe("manual launch", () => {
  test.beforeEach(async ({ page }) => {
    await disableScreensaver(page);
    await gotoSettled(page, "/");
  });

  test("runs from the owner-mode footer entry", async ({ page }) => {
    const launcher = page.getByRole("button", { name: "Run Screensaver" });
    await expect(launcher).toBeVisible();
    await launcher.click();

    await expect(page.locator(OVERLAY)).toBeVisible();
    await expect(page.getByText("Defragmenting Drive C")).toBeVisible();
  });

  test("covers the whole viewport", async ({ page }) => {
    await page.getByRole("button", { name: "Run Screensaver" }).click();
    await expect(page.locator(OVERLAY)).toBeVisible();

    const viewport = page.viewportSize();
    const box = await page.locator(OVERLAY).boundingBox();
    expect(box?.width).toBeCloseTo(viewport?.width ?? 0, 0);
    expect(box?.height).toBeCloseTo(viewport?.height ?? 0, 0);

    // Nothing of the page underneath is reachable, including at the very top
    // where the site header sits.
    const topmostIsOverlay = await page.evaluate(() => {
      const element = document.elementFromPoint(window.innerWidth / 2, 4);
      return element?.closest('[data-testid="screensaver-overlay"]') !== null;
    });
    expect(topmostIsOverlay).toBe(true);
  });

  test("hides the app behind it from the tab order", async ({ page }) => {
    await page.getByRole("button", { name: "Run Screensaver" }).click();
    await expect(page.locator(OVERLAY)).toBeVisible();
    await expect(page.locator("#app-root")).toHaveAttribute("inert", "");
  });
});

test.describe("dismissal", () => {
  test.beforeEach(async ({ page }) => {
    await disableScreensaver(page);
    await gotoSettled(page, "/");
    await page.getByRole("button", { name: "Run Screensaver" }).click();
    await expect(page.locator(OVERLAY)).toBeVisible();
  });

  test("closes from the title-bar button and leaves the page usable", async ({ page }) => {
    await page.getByRole("button", { name: "Close screensaver" }).click();
    await expect(page.locator(OVERLAY)).toHaveCount(0);
    await expect(page.locator("#app-root")).not.toHaveAttribute("inert", "");

    // The page underneath really is interactive again, not merely uncovered.
    await page.getByRole("button", { name: "Run Screensaver" }).click();
    await expect(page.locator(OVERLAY)).toBeVisible();
  });

  test("closes from Stop", async ({ page }) => {
    await page.getByRole("button", { name: "Stop" }).click();
    await expect(page.locator(OVERLAY)).toHaveCount(0);
  });

  test("closes on Escape", async ({ page }) => {
    await page.keyboard.press("Escape");
    await expect(page.locator(OVERLAY)).toHaveCount(0);
  });

  test("stays up for an ordinary keystroke or a pointer move", async ({ page }) => {
    // Dismissal is explicit only. This is what keeps the close button
    // reachable: moving toward it cannot dismiss the thing on the way.
    await page.keyboard.press("a");
    await page.mouse.move(50, 50);
    await page.mouse.move(400, 300);
    await expect(page.locator(OVERLAY)).toBeVisible();
  });
});

test.describe("the defragmenter", () => {
  test.beforeEach(async ({ page }) => {
    await disableScreensaver(page);
    await gotoSettled(page, "/");
    await page.getByRole("button", { name: "Run Screensaver" }).click();
    await expect(page.locator(OVERLAY)).toBeVisible();
  });

  test("opens the legend without dismissing itself", async ({ page }) => {
    await page.getByRole("button", { name: "Legend" }).click();
    await expect(page.getByRole("dialog", { name: "Legend" })).toBeVisible();
    await expect(page.getByText("Data that cannot be moved")).toBeVisible();

    await page.getByRole("button", { name: "OK" }).click();
    await expect(page.getByRole("dialog", { name: "Legend" })).toHaveCount(0);
    await expect(page.locator(OVERLAY)).toBeVisible();
  });

  test("pauses and resumes", async ({ page }) => {
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
    await page.getByRole("button", { name: "Resume" }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  });

  test("makes progress", async ({ page }) => {
    const bar = page.getByRole("progressbar", { name: "Defragmentation progress" });
    const start = Number(await bar.getAttribute("aria-valuenow"));
    await expect
      .poll(async () => Number(await bar.getAttribute("aria-valuenow")), { timeout: 30_000 })
      .toBeGreaterThan(start);
  });
});

test.describe("over a tool page", () => {
  test("covers the assembly IDE, whose Monaco stylesheet stacks to 10000", async ({ page }) => {
    // The z-index check that matters. Monaco ships
    // `.monaco-editor-overlaymessage { z-index: 10000 }` and `.monaco-editor`
    // sets no z-index of its own, so it does not contain that value - which is
    // why the overlay sits far above the app's own ladder rather than one step
    // over the tallest Tailwind class in it.
    //
    // Tool pages render no footer, so the manual launcher is unreachable here
    // and the screensaver has to arrive the way it really would: on its own,
    // after the page has been left alone.
    await enableScreensaver(page, 2000);
    await gotoSettled(page, "/tools/ide");

    await expect(page.locator(OVERLAY)).toBeVisible({ timeout: 40_000 });

    const topmostIsOverlay = await page.evaluate(() => {
      const element = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      return element?.closest('[data-testid="screensaver-overlay"]') !== null;
    });
    expect(topmostIsOverlay).toBe(true);
  });
});

test.describe("reduced motion", () => {
  test("never arms itself, however long the page is left alone", async ({ page }) => {
    // Emulated per page rather than through `test.use`: the option is on the
    // context, and this file's own project filter runs before any of it.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await enableScreensaver(page, 2000);
    await gotoSettled(page, "/");

    // A full-screen animated takeover is exactly what the preference asks to
    // avoid, and the CSS allowlist in globals.css cannot see a rAF loop — so
    // the gate has to be in the arming, not in the animation.
    await page.waitForTimeout(8000);
    await expect(page.locator(OVERLAY)).toHaveCount(0);
  });

  test("still runs when it is asked for, holding a single frame", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await disableScreensaver(page);
    await gotoSettled(page, "/");

    await page.getByRole("button", { name: "Run Screensaver" }).click();
    await expect(page.locator(OVERLAY)).toBeVisible();

    // The user asked for it, so it runs; what it does not do is animate. The
    // progress bar therefore stays where it opened.
    const bar = page.locator(OVERLAY).getByRole("progressbar").first();
    const opening = Number(await bar.getAttribute("aria-valuenow"));
    await page.waitForTimeout(3000);

    expect(Number(await bar.getAttribute("aria-valuenow"))).toBe(opening);
  });
});

/*
 * A hidden tab pauses the run and lets go of the audio device. Only the start
 * of a run ever took it back, so after Resume the drive was silent until the
 * screensaver was closed and run again.
 */
test.describe("sound, after the tab was hidden", () => {
  type Recorded = Window & { __audioContexts?: AudioContext[] };

  test("is back once the run is resumed", async ({ page }) => {
    // Every context the page makes, so that the screensaver's own can be asked how it is.
    await page.addInitScript(() => {
      const Original = window.AudioContext;
      const made: AudioContext[] = [];
      (window as Recorded).__audioContexts = made;
      window.AudioContext = class extends Original {
        constructor(options?: AudioContextOptions) {
          super(options);
          made.push(this);
        }
      };
    });
    const audio = () => page.evaluate(() => (window as Recorded).__audioContexts?.map((context) => context.state) ?? []);
    const setHidden = (hidden: boolean) =>
      page.evaluate((value) => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => value });
        document.dispatchEvent(new Event("visibilitychange"));
      }, hidden);

    // Switched on, as it is for a visitor: a screensaver that is off never asks for sound.
    // It is run by hand here all the same; on its own it would wait its five minutes.
    await enableScreensaver(page);
    await gotoSettled(page, "/");
    // The click is the gesture that lets the page have sound at all.
    await page.getByRole("button", { name: "Run Screensaver" }).click();
    await expect(page.locator(OVERLAY)).toBeVisible();
    await expect.poll(audio).toEqual(["running"]);

    await setHidden(true);
    await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
    await expect.poll(audio).toEqual(["suspended"]);

    await setHidden(false);
    await page.getByRole("button", { name: "Resume" }).click();

    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect.poll(audio).toEqual(["running"]);
  });
});
