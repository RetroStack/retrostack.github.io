import { test, expect } from '@playwright/test';
import { gotoSettled } from './support/settle';

test.describe('Home Page', () => {
  test('should load the home page', async ({ page }) => {
    await gotoSettled(page, '/');
    await expect(page).toHaveTitle(/RetroStack/);
  });

  test('should have navigation', async ({ page, viewport }) => {
    await gotoSettled(page, '/');

    // The lg (1024px) breakpoint decides which chrome renders, regardless
    // of the device descriptor's isMobile flag.
    if (viewport && viewport.width >= 1024) {
      // At lg and up, the main navigation should be visible
      const nav = page.locator('header').locator('nav');
      await expect(nav.first()).toBeVisible();
    } else {
      // Below lg, the hamburger button should be visible
      const hamburger = page.getByRole('button', { name: /open menu/i });
      await expect(hamburger).toBeVisible();
    }
  });

  test('should have responsive header', async ({ page }) => {
    await gotoSettled(page, '/');

    // Header should always be visible
    const header = page.locator('header');
    await expect(header).toBeVisible();

    // Logo should be visible (header-scoped: the hero renders the same alt)
    const logo = header.getByAltText(/RetroStack/i);
    await expect(logo).toBeVisible();
  });

  test('should have touch-friendly targets on mobile', async ({ page, isMobile, viewport }) => {
    // The hamburger is lg:hidden, so it does not exist at 1024px and up.
    test.skip(!isMobile || !viewport || viewport.width >= 1024, 'Only run on mobile');

    await gotoSettled(page, '/');

    // Check hamburger button has proper touch target
    const hamburger = page.getByRole('button', { name: /open menu/i });
    const box = await hamburger.boundingBox();

    // 44px is the minimum iOS touch target
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  });

  test('mobile menu should open and close', async ({ page, isMobile, viewport }) => {
    // The hamburger is lg:hidden, so it does not exist at 1024px and up.
    test.skip(!isMobile || !viewport || viewport.width >= 1024, 'Only run on mobile');

    await gotoSettled(page, '/');

    // Open mobile menu
    await page.getByRole('button', { name: /open menu/i }).click();

    // Menu should be visible
    const menu = page.getByRole('dialog', { name: /navigation menu/i });
    await expect(menu).toBeVisible();

    // Close menu
    await page.getByRole('button', { name: /close menu/i }).click();

    // Menu should be hidden
    await expect(menu).not.toBeVisible();
  });
});
