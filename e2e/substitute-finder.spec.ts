import { test, expect } from "@playwright/test";
import { gotoSettled } from "./support/settle";

/**
 * The Substitution Finder runs entirely in the browser over a fetched table,
 * so the thing worth asserting end to end is that the fetch, the search and
 * the wiring instructions all survive the round trip.
 *
 * Every test waits for hydration before it types. A bare `goto` returns on
 * `load`, and WebKit then filled the search box before React was listening:
 * the text was in the field, no search ran, and all four tests timed out
 * waiting for a result on that engine alone.
 */
test.describe("Substitution Finder", () => {
  test("finds a drop-in for a 2764 socket", async ({ page }) => {
    await gotoSettled(page, "/tools/substitute-finder/");
    await expect(page.getByRole("heading", { name: "Substitution Finder", level: 1 })).toBeVisible();

    const search = page.getByRole("searchbox", { name: "Search for the part in the socket" });
    await search.fill("2764");
    await page.getByRole("button", { name: /^2764\s/ }).first().click();

    await expect(page.getByRole("heading", { name: /Drop-in/i })).toBeVisible({ timeout: 20000 });
    const first = page.locator("article").first();
    await expect(first).toContainText(/Pins that match\s*28\/28/);
  });

  test("opens on the part a link names, with what fits it", async ({ page }) => {
    // The address every "What else fits this socket" link on the Datasheets page has.
    await gotoSettled(page, "/tools/substitute-finder/?part=2764");

    await expect(page.getByRole("heading", { name: "In the socket" })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("searchbox", { name: "Search for the part in the socket" })).toHaveValue("2764");
    await expect(page.getByRole("heading", { name: /Drop-in/i })).toBeVisible();
    await expect(page.locator("article").first()).toContainText(/Pins that match\s*28\/28/);
  });

  test("lists the packages of a linked part that comes in several, and says when there is no such part", async ({ page }) => {
    await gotoSettled(page, "/tools/substitute-finder/?part=6506");
    await expect(page.getByRole("button", { name: /^6506\s*DIP-28/ })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("button", { name: /^6506\s*DIP-40/ })).toBeVisible();

    await gotoSettled(page, "/tools/substitute-finder/?part=NOPE99");
    await expect(page.getByText('No part matches "NOPE99".')).toBeVisible({ timeout: 20000 });
  });

  test("works out the adapter for a bigger part in a smaller socket", async ({ page }) => {
    await gotoSettled(page, "/tools/substitute-finder/");

    const search = page.getByRole("searchbox", { name: "Search for the part in the socket" });
    await search.fill("6116");
    await page.getByRole("button", { name: /^6116\s/ }).first().click();
    await expect(page.locator("article").first()).toBeVisible({ timeout: 20000 });

    // A 32K SRAM in a 2K socket: the bigger part overhangs, so socket pin 1
    // meets a part pin further down, with the address lines the socket does
    // not drive pulled low.
    const carried = page.locator("article", { hasText: "Tie off" }).first();
    await expect(carried).toContainText(/socket pin 1 → part pin \d+/);
    await expect(carried).toContainText(/→\s*GND/);
    await expect(carried).toContainText(/Cut and rewire/i);
  });

  test("marks the pins to cut and tie on the package", async ({ page }) => {
    await gotoSettled(page, "/tools/substitute-finder/");

    const search = page.getByRole("searchbox", { name: "Search for the part in the socket" });
    await search.fill("6116");
    await page.getByRole("button", { name: /^6116\s/ }).first().click();

    // The prose says what to do; the drawing has to say where.
    const carried = page.locator("article", { hasText: "Tie off" }).first();
    await expect(carried).toBeVisible({ timeout: 20000 });
    await carried.getByRole("group").click();

    await expect(carried.locator("[data-mark]").first()).toBeVisible();
    await expect(carried.getByText(/tie this pin to ground/i)).toBeVisible();
  });

  test("says where the answers come from", async ({ page }) => {
    await gotoSettled(page, "/tools/substitute-finder/");
    const search = page.getByRole("searchbox", { name: "Search for the part in the socket" });
    await search.fill("74LS00");
    await page.getByRole("button", { name: /^74LS00\s/ }).first().click();
    await expect(page.locator("article").first()).toBeVisible({ timeout: 20000 });

    // The output is wiring instructions, so the page has to say it is derived
    // rather than vetted.
    await expect(page.getByText(/Check it against the datasheet before you cut anything/i)).toBeVisible();
  });
});
