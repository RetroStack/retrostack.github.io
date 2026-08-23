import type { Page } from "@playwright/test";

/**
 * Suppress the overlays both editors show on a first visit.
 *
 * Two of them open automatically:
 *
 *   - the tips overlay, when `!hasSeen && showOnFirstVisit`
 *     (`core/hooks/useTipsOverlay.ts:127`)
 *   - the onboarding tour, when `!completed && !dismissed`
 *     (`core/hooks/useOnboarding.ts:160`)
 *
 * For visual tests that is a correctness problem in both directions: a modal
 * lands in every full-page baseline, and its backdrop intercepts pointer events
 * so any test that clicks the canvas or a character cell times out.
 *
 * `addInitScript` runs before the page's own scripts on every navigation, so
 * the preferences are already in place by the time the hooks read them.
 *
 * Timestamps are pinned to 0 rather than `Date.now()` - a real clock value
 * would make the stored state differ between runs, and anything that renders it
 * would make the baselines unstable.
 */

const TOOLS = ["character-editor", "binary-editor"] as const;

export async function suppressFirstRunOverlays(page: Page): Promise<void> {
  await page.addInitScript((tools: readonly string[]) => {
    for (const tool of tools) {
      try {
        localStorage.setItem(
          `retrostack-${tool}-tips-overlay`,
          JSON.stringify({ showOnFirstVisit: false, hasSeen: true, lastDismissedAt: 0, expandedCategories: [] }),
        );
        localStorage.setItem(
          `retrostack-${tool}-onboarding`,
          JSON.stringify({ completed: true, dismissed: true, updatedAt: 0 }),
        );
      } catch {
        // localStorage can throw in a restricted context. The overlays will
        // then render and the screenshot will differ - which is a visible
        // failure rather than a silent one, so there is nothing to do here.
      }
    }
  }, TOOLS);
}
