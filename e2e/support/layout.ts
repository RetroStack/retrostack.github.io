import { expect, type Page } from "@playwright/test";

/**
 * Viewports the responsive assertions use.
 *
 * These are the two the Chrome audit measured at, not arbitrary numbers: 390x844
 * is the iPhone 14/15/16 class that every overflow in the audit reproduced on,
 * and 820x1180 is iPad portrait, which sits just below the `lg` (1024px)
 * breakpoint the codebase treats as its mobile/desktop divide.
 */
export const PHONE = { width: 390, height: 844 } as const;
export const TABLET = { width: 820, height: 1180 } as const;

/**
 * Assert the document does not scroll sideways.
 *
 * The audit found five routes where it did, and horizontal page scroll is the
 * one layout failure that is both trivially measurable and always wrong: it
 * means content the user cannot reach without a gesture no phone UI suggests.
 *
 * `scrollWidth` is compared against `clientWidth` on the documentElement rather
 * than against the viewport, so a page that legitimately hides overflow does not
 * register. A 1px tolerance absorbs sub-pixel rounding in transformed elements.
 */
export async function expectNoHorizontalOverflow(page: Page, label?: string): Promise<void> {
  const { scrollWidth, clientWidth, worst } = await page.evaluate(() => {
    const de = document.documentElement;
    let worst: string | null = null;
    let worstRight = de.clientWidth;
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width > 2 && r.height > 2 && r.right > worstRight) {
        worstRight = r.right;
        worst = `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)}`;
      }
    }
    return { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, worst };
  });

  const overflow = scrollWidth - clientWidth;
  const where = label ? ` on ${label}` : "";
  // The widest offending element is in the message because "overflows by 29px"
  // alone sends you hunting; the element name points straight at the container.
  expect(
    overflow,
    `page scrolls horizontally by ${overflow}px${where} (${scrollWidth} vs ${clientWidth})` +
      (worst ? `; widest element: ${worst}` : ""),
  ).toBeLessThanOrEqual(1);
}

/**
 * Assert a scrollable strip can actually be scrolled to its end.
 *
 * A tab bar that overflows is fine *if* it scrolls; the GAL output tabs were
 * unreachable precisely because they did neither. This checks the container
 * itself overflows (so there is something to reach) and that scrolling reaches
 * it, which is the property that matters rather than the raw width.
 */
export async function expectScrollableToEnd(page: Page, selector: string): Promise<void> {
  const reached = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { found: false, overflows: false, reached: false };
    const overflows = el.scrollWidth > el.clientWidth + 1;
    if (!overflows) return { found: true, overflows: false, reached: true };
    el.scrollLeft = el.scrollWidth;
    const reached = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    el.scrollLeft = 0;
    return { found: true, overflows, reached };
  }, selector);

  expect(reached.found, `no element matched ${selector}`).toBe(true);
  expect(
    reached.reached,
    `${selector} overflows but cannot be scrolled to its end — its content is unreachable`,
  ).toBe(true);
}
