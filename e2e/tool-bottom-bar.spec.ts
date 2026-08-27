import { test, expect } from "@playwright/test";
import { gotoSettled, reloadSettled, settle } from "./support/settle";
import { PHONE } from "./support/layout";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";
import {
  ROM_HANDOFF_SESSION_KEY_PENDING_FILE,
  ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME,
} from "@/core/lib/storage/keys";

/**
 * The fixed bottom bar covered the bottom of every small-screen tool.
 *
 * `ToolContent` reserved a hard `pb-14` — 56px — while the bar holds the tab row
 * *and* `smallScreenFooter`, which is the history slider all three editors
 * enable. Measured on a phone the bar is 114px, so 58px of the content sat
 * permanently underneath it. In Chiptune that was a third of the piano roll
 * viewport: `document.elementFromPoint` returned the tab bar, and a tap there
 * added no note. Even with no footer the tab row alone is 72px, so the padding
 * under-reserved on every small-screen tool, footer or not.
 */

const sessionKeys = {
  file: ROM_HANDOFF_SESSION_KEY_PENDING_FILE,
  name: ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME,
};

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

test.describe("small screen bottom bar", () => {
  test("reserves exactly the room it occupies", async ({ page }, testInfo) => {
    // One project. The viewport is set explicitly, so running the same
    // measurement on eleven device profiles adds nothing — and seeding a
    // document is heavy enough that the whole matrix in parallel times out on
    // whichever project happens to lose the race.
    test.skip(testInfo.project.name !== "chromium", "seeding is slow; one project is enough");

    await page.setViewportSize(PHONE);
    await gotoSettled(page, "/tools/binary-rom-editor/edit");

    const bytes = new Uint8Array(256);
    for (let i = 0; i < 256; i++) bytes[i] = i;
    await page.evaluate(
      ({ data, keys }) => {
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, "bottom-bar-probe.bin");
      },
      { data: Buffer.from(bytes).toString("base64"), keys: sessionKeys },
    );
    await reloadSettled(page);
    await settle(page);

    // The bar only exists once a document is open — before that the editor
    // renders an empty state with no `ToolContent` at all, and measuring then
    // would report nothing rather than a mismatch.
    const bar = page.locator("div.fixed.bottom-0.left-0.right-0.z-30");
    await expect(bar).toBeVisible({ timeout: 15_000 });

    const measure = () =>
      page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>("div.fixed.bottom-0.left-0.right-0.z-30");
        const scroller = document.querySelector<HTMLElement>(".flex-1.overflow-auto");
        if (!bar || !scroller) return null;
        return {
          barHeight: Math.round(bar.getBoundingClientRect().height),
          reserved: Math.round(parseFloat(getComputedStyle(scroller).paddingBottom)),
        };
      });

    // The reservation is derived from the measured bar, so it lands an observer
    // callback after the bar itself. Read once and the two disagree by the whole
    // bar height on a slow machine — 91px in the run that caught this — which
    // looks exactly like the defect this test exists to catch.
    await expect
      .poll(async () => {
        const m = await measure();
        return m ? Math.abs(m.barHeight - m.reserved) : -1;
      })
      .toBeLessThanOrEqual(1);

    const measured = await measure();

    expect(measured, "the small-screen tab bar and its scroller should both exist").not.toBeNull();

    // The premise: the bar is taller than the 56px the layout used to assume,
    // so an equality check below is not passing by coincidence.
    expect(measured!.barHeight).toBeGreaterThan(56);

    // Within a pixel: the reservation is measured from the bar itself, so any
    // gap is content the user cannot see or tap.
    expect(Math.abs(measured!.barHeight - measured!.reserved)).toBeLessThanOrEqual(1);
  });
});
