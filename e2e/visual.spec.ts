import { test, expect, type Page } from '@playwright/test';
import { suppressStorageInfoToast } from './support/firstRunOverlays';

/**
 * Full-page baselines of the site's standard pages.
 *
 * Same determinism recipe as the editor visual specs: the one-time storage
 * toast is suppressed, the page is given a moment to settle after network
 * idle, CSS animations (the neon flicker and glow) are frozen at their final
 * frame, and 2% of pixels may drift before a shot is treated as a regression.
 */
const SHOT = { fullPage: true, animations: 'disabled', maxDiffPixelRatio: 0.02 } as const;

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
}

test.describe('Visual Regression', () => {
  test.beforeEach(async ({ page }) => {
    await suppressStorageInfoToast(page);
  });

  test('home page screenshot', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page).toHaveScreenshot('home.png', SHOT);
  });

  test('home page mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await settle(page);
    await expect(page).toHaveScreenshot('home-mobile.png', SHOT);
  });

  test('systems page screenshot', async ({ page }) => {
    await page.goto('/systems');
    await settle(page);
    await expect(page).toHaveScreenshot('systems.png', SHOT);
  });

  test('tools page screenshot', async ({ page }) => {
    await page.goto('/tools');
    await settle(page);
    await expect(page).toHaveScreenshot('tools.png', SHOT);
  });

  test('resources page screenshot', async ({ page }) => {
    await page.goto('/resources');
    await settle(page);
    await expect(page).toHaveScreenshot('resources.png', SHOT);
  });
});
