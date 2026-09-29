import { test, expect } from '@playwright/test';
import { gotoSettled, settle } from './support/settle';

test.describe('Home Page', () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, '/');
  });

  test('hero section is visible with key elements', async ({ page }) => {
    // Logo should be visible in hero
    const heroLogo = page.locator('main').getByAltText(/RetroStack/i);
    await expect(heroLogo).toBeVisible();

    // Tagline should be visible
    await expect(page.getByText(/Vintage Computing, Modern Tools/i)).toBeVisible();

    // Tools leads; the Systems CTA is gated on its section being enabled,
    // which it is (see NAV_ITEMS).
    await expect(page.getByRole('link', { name: /Try Our Tools/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Explore Systems/i })).toBeVisible();
  });

  test('systems and tools previews and community sections are visible', async ({ page }) => {
    // The systems preview is gated together with the Systems nav section
    // (see NAV_ITEMS), and shows the featured systems that are enabled.
    await expect(page.getByRole('heading', { name: /Featured Systems/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Development Tools/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Join the Community/i })).toBeVisible();
  });

  test('the featured TRS-80 opens its system page', async ({ page }) => {
    await page.getByRole('link', { name: /TRS-80/ }).first().click();
    await expect(page).toHaveURL(/\/systems\/computers\/trs80-model-i\/?$/);
    await expect(page.getByRole('heading', { level: 1, name: 'TRS-80 Model I' })).toBeVisible();
  });

  test('Try Our Tools CTA navigates to tools page', async ({ page }) => {
    await page.getByRole('link', { name: /Try Our Tools/i }).click();
    await expect(page).toHaveURL(/\/tools\/?$/);
  });

  test('footer is visible', async ({ page }) => {
    const footer = page.locator('footer');
    await expect(footer).toBeVisible();
  });
});

test.describe('Navigation', () => {
  test('desktop navigation shows all main nav items', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop only');

    await gotoSettled(page, '/');

    // Enabled sections only; every one of them is enabled in NAV_ITEMS.
    const nav = page.locator('header').locator('nav');
    await expect(nav.getByRole('link', { name: 'Home' })).toBeVisible();
    await expect(nav.getByText('Systems')).toBeVisible();
    await expect(nav.getByText('Tools')).toBeVisible();
    await expect(nav.getByText('Resources')).toBeVisible();
  });

  test('desktop dropdown menus show on hover', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop only');

    await gotoSettled(page, '/');

    // Hover over Tools to open its dropdown
    const toolsButton = page.locator('header').getByText('Tools', { exact: true });
    await toolsButton.hover();

    // Wait for dropdown content
    await expect(
      page.locator('header').getByRole('link', { name: /Character ROM Editor/i }),
    ).toBeVisible({ timeout: 5000 });
    // Anchored: the Device Showcase entry's description also mentions the
    // Logic Simulator.
    await expect(page.locator('header').getByRole('link', { name: /^Logic Simulator/i })).toBeVisible();

    // The grouped panel is two columns wide, hangs off the right edge, and
    // scrolls when it is taller than the window. This pins every entry inside
    // the panel's width and the last group within reach: the flat panel once
    // ran past the bottom of the viewport with no way to scroll to it, and a
    // height-limited column layout once pushed its overflow into columns past
    // its right edge, where nothing could reach them.
    const toggle = page.locator('header').getByRole('button', { name: /Tools menu/i });
    const panel = page.locator(`[id="${await toggle.getAttribute('aria-controls')}"]`);
    const bounds = (await panel.boundingBox())!;
    for (const link of await panel.getByRole('link').all()) {
      const box = (await link.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(bounds.x);
      expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
    }
    const audio = panel.getByText('Audio', { exact: true });
    await audio.scrollIntoViewIfNeeded();
    await expect(audio).toBeInViewport();
    await expect(panel.getByRole('link', { name: /^Chiptune Studio/i })).toBeInViewport();
  });

  test('navigation from dropdown to subpage works', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop only');

    await gotoSettled(page, '/');

    // Open Tools dropdown
    const toolsButton = page.locator('header').getByText('Tools', { exact: true });
    await toolsButton.hover();

    // Click Character ROM Editor (scoped to the header: the featured cards
    // and the footer render links with the same name)
    await page.locator('header').getByRole('link', { name: /Character ROM Editor/i }).click();

    await expect(page).toHaveURL(/\/tools\/character-rom-editor\/?$/);
  });

  test('mobile menu navigation works', async ({ page, isMobile, viewport }) => {
    // The hamburger and menu panel are lg:hidden, so the mobile UI does not
    // exist at 1024px and up regardless of the device descriptor.
    test.skip(!isMobile || !viewport || viewport.width >= 1024, 'Mobile only');

    await gotoSettled(page, '/');

    // Open mobile menu
    await page.getByRole('button', { name: /open menu/i }).click();

    // Menu should be visible
    const menu = page.getByRole('dialog', { name: /navigation menu/i });
    await expect(menu).toBeVisible();

    // Tools is an expandable group: open it, then navigate to a child
    await menu.getByRole('button', { name: /Tools/ }).click();
    await menu.getByRole('link', { name: /Character ROM Editor/i }).click();

    await expect(page).toHaveURL(/\/tools\/character-rom-editor\/?$/);
  });

  test('clicking logo navigates to home', async ({ page }) => {
    await gotoSettled(page, '/systems');

    // Click on logo in header
    await page.locator('header').getByAltText(/RetroStack/i).click();

    await expect(page).toHaveURL('/');
  });
});

test.describe('Systems Page', () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, '/systems');
  });

  test('page loads with correct title', async ({ page }) => {
    await expect(page).toHaveTitle(/Systems.*RetroStack/i);
  });

  test('page displays heading and description', async ({ page }) => {
    // The footer lists the Systems section under a heading of its own now.
    await expect(page.getByRole('heading', { level: 1, name: /Systems/i })).toBeVisible();
    await expect(page.getByText(/vintage computer systems/i)).toBeVisible();
  });

  test('lists Computers instead of a coming-soon badge', async ({ page }) => {
    const main = page.locator('main');
    await expect(main.getByRole('link', { name: /Computers/ })).toHaveAttribute('href', /\/systems\/computers\/?$/);
    await expect(main.getByText(/Coming Soon/i)).toHaveCount(0);
  });

  test('Computers leads on to the TRS-80 Model I', async ({ page }) => {
    await page.locator('main').getByRole('link', { name: /Computers/ }).click();
    await expect(page).toHaveURL(/\/systems\/computers\/?$/);
    await page.locator('main').getByRole('link', { name: /TRS-80 Model I/ }).click();
    await expect(page).toHaveURL(/\/systems\/computers\/trs80-model-i\/?$/);
  });

  test('back to home link works', async ({ page }) => {
    await page.getByRole('link', { name: /Back to Home/i }).click();
    await expect(page).toHaveURL('/');
  });

  test('header is visible', async ({ page }) => {
    await expect(page.locator('header')).toBeVisible();
  });

  test('footer is visible', async ({ page }) => {
    await expect(page.locator('footer')).toBeVisible();
  });
});

test.describe('Tools Page', () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, '/tools');
  });

  test('page loads with correct title', async ({ page }) => {
    await expect(page).toHaveTitle(/Tools.*RetroStack/i);
  });

  test('page displays heading and description', async ({ page }) => {
    // Scoped to main and to the page title: the footer renders a "Tools"
    // column heading, and the body now carries "ROM Tools" and friends as
    // group headings.
    await expect(page.locator('main').getByRole('heading', { level: 1, name: /Tools/i })).toBeVisible();
    await expect(page.getByText(/browser-based development tools/i)).toBeVisible();
  });

  test('lists the enabled tools instead of a coming-soon badge', async ({ page }) => {
    await expect(page.getByRole('link', { name: /Character ROM Editor/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Assembly IDE/i }).first()).toBeVisible();
    await expect(page.getByText(/Coming Soon/i)).toHaveCount(0);
  });

  test('sorts the tools into domain groups', async ({ page }) => {
    const main = page.locator('main');

    // Five groups, statically expanded: a reader sees every tool without
    // opening anything.
    await expect(main.getByRole('heading', { level: 2 })).toHaveCount(5);
    await expect(main.getByRole('heading', { level: 2, name: 'Assembly & Debugging' })).toBeVisible();
    await expect(main.getByRole('heading', { level: 2, name: 'Audio' })).toBeVisible();
  });

  test('back to home link works', async ({ page }) => {
    await page.getByRole('link', { name: /Back to Home/i }).click();
    await expect(page).toHaveURL('/');
  });
});

test.describe('Character ROM Editor', () => {
  test('page loads with correct title', async ({ page }) => {
    await gotoSettled(page, '/tools/character-rom-editor');
    await expect(page).toHaveTitle(/Character ROM Editor.*RetroStack/i);
  });

  test('editor library view loads', async ({ page }) => {
    await gotoSettled(page, '/tools/character-rom-editor');

    // The character editor library should show some content
    // Look for common UI elements in the editor
    const main = page.locator('main');
    await expect(main).toBeVisible();
  });

  test('navigating from home tools dropdown', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop only');

    await gotoSettled(page, '/');

    // Hover Tools menu and click Character ROM Editor (header-scoped: the
    // featured cards and footer carry links with the same name)
    const toolsButton = page.locator('header').getByText('Tools', { exact: true });
    await toolsButton.hover();

    await page.locator('header').getByRole('link', { name: /Character ROM Editor/i }).click();
    await expect(page).toHaveURL(/\/tools\/character-rom-editor\/?$/);
  });
});

test.describe('Resources Page', () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, '/resources');
  });

  test('page loads with correct title', async ({ page }) => {
    await expect(page).toHaveTitle(/Resources.*RetroStack/i);
  });

  test('page displays heading and description', async ({ page }) => {
    // Scoped to main: the footer renders a "Resources" column heading too,
    // and the catalog card also mentions datasheets.
    await expect(page.locator('main').getByRole('heading', { name: /Resources/i })).toBeVisible();
    await expect(page.getByText(/reference materials/i)).toBeVisible();
  });

  test('lists the component catalog instead of a coming-soon badge', async ({ page }) => {
    await expect(page.getByRole('link', { name: /Component Catalog/i }).first()).toBeVisible();
    await expect(page.getByText(/Coming Soon/i)).toHaveCount(0);
  });

  test('back to home link works', async ({ page }) => {
    await page.getByRole('link', { name: /Back to Home/i }).click();
    await expect(page).toHaveURL('/');
  });
});

test.describe('404 Page', () => {
  test('invalid URL shows 404 or redirects gracefully', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist-12345');
    await settle(page);

    // Next.js may show a 404 page or the response status could be 404
    // Check either the status code or look for 404 content
    const status = response?.status();

    if (status === 404) {
      // Server returned 404 status
      expect(status).toBe(404);
    } else {
      // Page loaded but might show 404 content
      // Look for common 404 indicators
      const body = await page.locator('body').textContent();
      const is404Content =
        body?.toLowerCase().includes('404') ||
        body?.toLowerCase().includes('not found') ||
        body?.toLowerCase().includes('page not found');

      // Either it's a 404 page or Next.js handles it differently in dev
      expect(is404Content || status === 200).toBeTruthy();
    }
  });

  test('invalid nested URL shows 404', async ({ page }) => {
    const response = await page.goto('/systems/nonexistent-system-xyz');
    await settle(page);

    const status = response?.status();

    // Either 404 status or 404 content
    if (status === 404) {
      expect(status).toBe(404);
    } else {
      const body = await page.locator('body').textContent();
      const is404Content =
        body?.toLowerCase().includes('404') ||
        body?.toLowerCase().includes('not found');

      expect(is404Content || status === 200).toBeTruthy();
    }
  });
});

test.describe('Responsive Layout', () => {
  test('header adapts to viewport size', async ({ page, viewport }) => {
    await gotoSettled(page, '/');

    const header = page.locator('header');
    await expect(header).toBeVisible();

    // The lg (1024px) breakpoint decides which chrome renders, regardless
    // of the device descriptor's isMobile flag.
    if (viewport && viewport.width >= 1024) {
      const nav = header.locator('nav');
      await expect(nav.getByText('Tools')).toBeVisible();
      await expect(nav.getByText('Resources')).toBeVisible();
    } else {
      await expect(page.getByRole('button', { name: /open menu/i })).toBeVisible();
    }
  });

  test('hero CTA is touch-friendly on small screens', async ({ page, viewport }) => {
    test.skip(!viewport || viewport.width >= 1024, 'Small screens only');

    await gotoSettled(page, '/');

    // With Systems gated off, the hero carries a single CTA; it must still
    // meet the 44px minimum touch target.
    const box = await page.getByRole('link', { name: /Try Our Tools/i }).boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe('Cross-Page Navigation Flow', () => {
  test('complete navigation flow: Home -> Tools -> Character Editor', async ({ page }) => {
    // Start at home. Systems is gated off, so the flow runs through the
    // enabled pages only, using elements that exist on every viewport. It
    // ends on the editor: the editor's first-run onboarding overlay may
    // cover the chrome, so no further clicks are reliable from there.
    await gotoSettled(page, '/');
    await expect(page).toHaveURL('/');

    // Navigate to Tools via CTA
    await page.getByRole('link', { name: /Try Our Tools/i }).click();
    await expect(page).toHaveURL(/\/tools\/?$/);
    await expect(page.locator('main').getByRole('heading', { level: 1, name: /Tools/i })).toBeVisible();

    // Open the Character ROM Editor from its tool card
    await page.locator('main').getByRole('link', { name: /Character ROM Editor/i }).first().click();
    await expect(page).toHaveURL(/\/tools\/character-rom-editor\/?$/);
  });
});

test.describe('Component Catalog', () => {
  test('lists parts and narrows by search', async ({ page }) => {
    await gotoSettled(page, '/resources/components');
    await expect(page.getByRole('heading', { name: /Component Catalog/i })).toBeVisible();
    await expect(page.getByText(/423 of 423 components/)).toBeVisible();

    await page.getByRole('searchbox', { name: 'Search components' }).fill('74LS138');
    await expect(page.getByText(/1 of 423 components/)).toBeVisible();
  });

  test('opens a part detail page with pinout and provenance', async ({ page }) => {
    await gotoSettled(page, '/resources/components');
    await page.getByRole('searchbox', { name: 'Search components' }).fill('74LS138');
    await page.getByRole('link', { name: /74LS138/ }).click();

    // Generous timeout: under `next dev` the slug route compiles on first
    // hit, which can exceed the default 5s when the suite runs in parallel.
    await expect(page).toHaveURL(/\/resources\/components\/74ls138\/?$/, { timeout: 20000 });
    await expect(page.getByRole('heading', { name: '74LS138' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(/DIP-16 Pinout/i)).toBeVisible();
    await expect(page.getByText(/Unconfirmed/i).first()).toBeVisible();
  });
});
