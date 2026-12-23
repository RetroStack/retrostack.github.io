import { test, type Page, type TestInfo } from "@playwright/test";

/**
 * Which projects a case is for, said in one place.
 *
 * The suite runs on eleven projects: three desktop engines, a wide desktop and
 * seven devices. Most cases are about behaviour that does not change with the
 * engine or the width, and repeating them eleven times buys nothing but time;
 * some cannot run elsewhere at all (WebMCP, PDF output). Each says so with a
 * reason, which is what a skipped case shows in the report.
 */

/** The desktop Chromium project, which every run includes. */
const ONE_PROJECT = "chromium";

/** Skip everywhere but on desktop Chromium. Call it first in the case or hook. */
export function chromiumOnly(testInfo: TestInfo, reason: string): void {
  test.skip(testInfo.project.name !== ONE_PROJECT, reason);
}

/**
 * Skip below `lg` (1024 px), where the editors put their side panels into a
 * sheet and a sidebar is not there to be clicked or looked at.
 */
export function largeScreenOnly(page: Page, reason: string): void {
  const viewport = page.viewportSize();
  test.skip(!viewport || viewport.width < 1024, reason);
}
