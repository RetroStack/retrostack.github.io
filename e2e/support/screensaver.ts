import type { Page } from "@playwright/test";

/**
 * Screensaver helpers.
 *
 * Note that no spec needs to call `disableScreensaver` defensively: the
 * feature already defaults to disabled whenever `navigator.webdriver` is set,
 * which every Playwright browser reports. That default exists precisely so
 * that a forgotten helper cannot put a full-screen overlay into a `fullPage`
 * baseline - the opt-in pattern of `firstRunOverlays.ts` is easy to miss
 * across six snapshot directories.
 *
 * These helpers are for specs that want the screensaver rather than specs
 * that want to be rid of it.
 */

/** Turn the screensaver on, optionally with a timeout short enough to wait for. */
export async function enableScreensaver(page: Page, timeoutMs = 300_000): Promise<void> {
  await page.addInitScript(
    (ms: number) => {
      try {
        localStorage.setItem(
          "retrostack-screensaver",
          JSON.stringify({ enabled: true, timeoutMs: ms, driveLetter: "C" }),
        );
      } catch {
        // A restricted context. The screensaver stays off, which the spec
        // asserting on it will report as a visible failure.
      }
    },
    timeoutMs,
  );
}

/** Belt and braces for a spec that must not see it, on top of the default. */
export async function disableScreensaver(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("retrostack-screensaver", JSON.stringify({ enabled: false }));
    } catch {
      // As above.
    }
  });
}

/** Reveal the owner-mode Dev links the manual launcher lives in. */
export async function enableOwnerMode(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("retrostack-owner-mode", "true");
    } catch {
      // As above.
    }
  });
}
