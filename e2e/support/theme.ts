import type { Page } from "@playwright/test";
import { CORE_STORAGE_KEY_THEME } from "@/core/lib/storage/keys";

/**
 * Pick the theme before the page loads.
 *
 * Stored before the page's own scripts read it, never toggled afterwards:
 * the site's theme hook seeds itself from storage on mount, and whatever
 * settles once on mount (Monaco, the IDE's dock, a canvas) would otherwise be
 * re-themed mid-life, with the repaint landing before or after the shot as
 * the machine pleases.
 *
 * Not `useTheme`, which the lint rule for React hooks takes for one.
 *
 * `setClass` also puts the class on the document at once. The pages with a
 * Monaco editor want that: it registers its theme when it initialises, which
 * can be before the site's own script has set the class.
 */
export async function pinTheme(page: Page, theme: "dark" | "light", options: { setClass?: boolean } = {}): Promise<void> {
  await page.addInitScript(
    ([key, value, setClass]) => {
      window.localStorage.setItem(key, value);
      if (!setClass) return;
      document.documentElement.classList.remove("dark", "light");
      document.documentElement.classList.add(value);
    },
    [CORE_STORAGE_KEY_THEME, theme, options.setClass === true] as const,
  );
}
