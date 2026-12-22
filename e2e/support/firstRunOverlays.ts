import type { Page } from "@playwright/test";

/**
 * Suppress the overlays both editors show on a first visit.
 *
 * Two of them open automatically:
 *
 *   - the tips overlay, when `!hasSeen && showOnFirstVisit`, or when the user
 *     has turned on "Show on startup" (`shouldAutoShow` in
 *     `core/hooks/useTipsOverlay.ts`)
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

const TOOLS = ["character-editor", "binary-editor", "chiptune"] as const;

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

/**
 * Suppress the one-time "your data is stored locally" toast.
 *
 * `core/components/ServiceWorkerRegistration.tsx` shows it 1.5s after mount
 * whenever `retrostack-storage-info-shown` is unset, and it stays for 4s -
 * squarely inside the window a visual test screenshots in. Whether a baseline
 * contains it then depends on how long the page had been mounted when the
 * shot was taken, which is how `binary-edit-empty-chromium` came to carry the
 * toast while the same test's iphone-se baseline did not.
 *
 * Opt-in and separate from `suppressFirstRunOverlays` because the two answer
 * different questions: the overlays are first-visit state a test should always
 * clear, whereas a test *about* the toast needs it to appear. All three visual
 * specs opt in — the character editor's did so once its baselines were
 * regenerated, which is what the note here used to be waiting for.
 */
export async function suppressStorageInfoToast(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("retrostack-storage-info-shown", "true");
    } catch {
      // As above: a throw means the toast renders and the shot differs, which
      // is a visible failure rather than a silent one.
    }
  });
}
