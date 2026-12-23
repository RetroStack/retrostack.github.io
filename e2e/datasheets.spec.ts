import { test, expect } from "@playwright/test";

/**
 * The Datasheets page fetches its index and its per-part shards at runtime,
 * which is the whole reason 2,533 parts cost one route instead of 2,533. The
 * round trip is what is worth asserting.
 */
test.describe("Datasheets", () => {
  test("lists the corpus and its databooks", async ({ page }) => {
    await page.goto("/resources/datasheets/");
    await expect(page.getByRole("heading", { name: "Datasheets", level: 1 })).toBeVisible();
    // Every part, with nothing typed: it read "200 of 2533 parts", as if 200 matched.
    await expect(page.getByText("2533 parts · 74 databooks")).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("heading", { name: "The databooks" })).toBeVisible();
  });

  test("reaches a part beyond the first two hundred without searching for it", async ({ page }) => {
    await page.goto("/resources/datasheets/");
    await expect(page.getByText("Showing 200 of 2533.")).toBeVisible({ timeout: 20000 });
    const cards = page.locator('a[href*="/resources/datasheets?part="], a[href*="/resources/datasheets/?part="]');
    await expect(cards).toHaveCount(200);

    await page.getByRole("button", { name: "Show more" }).click();

    await expect(page.getByText("Showing 400 of 2533.")).toBeVisible();
    await expect(cards).toHaveCount(400);
    // The 300th part is one the list never used to show.
    await cards.nth(299).click();
    await expect(page.getByRole("button", { name: /Back to all parts/ })).toBeVisible({ timeout: 20000 });
  });

  test("opens one part and shows every vendor's reading of it", async ({ page }) => {
    await page.goto("/resources/datasheets/?part=2764");
    await expect(page.getByRole("heading", { name: "2764", level: 2 })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("heading", { name: /DIP-28/ })).toBeVisible();
    // Pin 1 of a 2764 is VPP, and the table carries one column per datasheet.
    await expect(page.getByRole("table")).toContainText("VPP");
    await expect(page.getByRole("link", { name: /What else fits this socket/ })).toBeVisible();
  });

  test("hands the part to the Substitution Finder, which opens on it", async ({ page }) => {
    await page.goto("/resources/datasheets/?part=2764");
    await expect(page.getByRole("heading", { name: "2764", level: 2 })).toBeVisible({ timeout: 20000 });

    await page.getByRole("link", { name: /What else fits this socket/ }).click();

    // The link used to open an empty Finder: nothing there read the part it carries.
    await expect(page.getByRole("heading", { name: "Substitution Finder", level: 1 })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("heading", { name: "In the socket" })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("heading", { name: /Drop-in/i })).toBeVisible();
  });

  test("is reachable from Resources with nothing coming soon", async ({ page }) => {
    await page.goto("/resources/");
    await expect(page.getByRole("link", { name: /Datasheets/ }).first()).toBeVisible();
    await expect(page.getByText(/Coming Soon/i)).toHaveCount(0);
  });
});
