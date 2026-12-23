import { test, expect } from '@playwright/test';
import { suppressStorageInfoToast } from './support/firstRunOverlays';
import { chromiumOnly } from './support/projects';
import { settleForScreenshot } from './support/settle';

/**
 * Full-page baselines of the site's standard pages.
 *
 * Same determinism recipe as the editor visual specs: the one-time storage
 * toast is suppressed, the page is given a moment to settle after
 * hydration, CSS animations (the neon flicker and glow) are frozen at their final
 * frame, and 2% of pixels may drift before a shot is treated as a regression.
 */

test.describe('Visual Regression', () => {
  test.beforeEach(async ({ page }) => {
    await suppressStorageInfoToast(page);
  });

  test('home page screenshot', async ({ page }) => {
    await page.goto('/');
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot('home.png', { fullPage: true });
  });

  test('home page mobile', async ({ page }, testInfo) => {
    chromiumOnly(testInfo, 'sets its own size; the device projects bring theirs');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot('home-mobile.png', { fullPage: true });
  });

  test('systems page screenshot', async ({ page }) => {
    await page.goto('/systems');
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot('systems.png', { fullPage: true });
  });

  test('tools page screenshot', async ({ page }) => {
    await page.goto('/tools');
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot('tools.png', { fullPage: true });
  });

  test('resources page screenshot', async ({ page }) => {
    await page.goto('/resources');
    await settleForScreenshot(page);
    await expect(page).toHaveScreenshot('resources.png', { fullPage: true });
  });
});
