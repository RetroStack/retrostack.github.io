import { expect, test } from "@playwright/test";
import { boardCanvas, pane, param, prepareViewer } from "./support/schematics";
import { chromiumOnly } from "./support/projects";

/**
 * /h/, the TRS-80 Model I Test Harness's short link, as a phone opens it from the harness's QR codes:
 * a diagnosis link opens its board coloured, the bare link the harness's user guide, and a link
 * this site cannot read says why.
 */
test.describe.configure({ mode: "serial" });

const GUIDE = "https://github.com/RetroStack/TRS-80-Model-I-Test-Harness/blob/main/docs/user-guide.md";
const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** States two to a character, as the harness writes them; an odd count padded with 7. */
const encode = (states: number[]) => Array.from({ length: Math.ceil(states.length / 2) }, (_, i) => BASE64URL[states[2 * i]! * 8 + (states[2 * i + 1] ?? 7)]).join("");

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "one project is enough");
  await prepareViewer(page);
});

test("opens a Rev G diagnosis on its board alone, every part coloured and the suspect named", async ({ page }) => {
  // The Rev G table's 87 parts: Z19, the thirtieth, suspect; the rest tested good.
  const states = Array.from({ length: 87 }, (_, i) => (i === 29 ? 0 : 4));
  await page.goto(`/h/?v=1&b=g&p=J4.Q1-6.R50-51.R58.Y1.Z1-76&s=${encode(states)}`);
  await expect(page).toHaveURL(/\/tools\/schematics\/trs80-model-i-g-e1\/\?mark=/, { timeout: 60_000 });
  await expect(boardCanvas(page)).toBeVisible({ timeout: 60_000 });
  expect(param(page, "panes")).toBe("board");
  expect(param(page, "mark")).toBe("suspect:Z19|tested-good:J4,Q1-6,R50-51,R58,Y1,Z1-18,Z20-76");
  await expect(pane(page, "Schematic")).toHaveCount(0);
  const legend = page.getByRole("region", { name: "Diagnosis" });
  await expect(legend).toContainText("Suspect1Z19");
  await expect(legend).toContainText("Tested good86");
  // Marks are not a selection: nothing is selected, so the board stays fitted to its outline.
  expect(param(page, "select")).toBe("");
});

test("opens an interface's diagnosis on the Expansion Interface Rev D", async ({ page }) => {
  await page.goto(`/h/?v=1&b=i&p=J2.Q1-3.R19.R26-27.Y1.Z1-51&s=${encode(Array.from({ length: 59 }, (_, i) => (i === 13 ? 1 : 3)))}`);
  await expect(page).toHaveURL(/\/tools\/schematics\/trs80-model-i-expansion-interface-rev-d\/\?mark=/, { timeout: 60_000 });
  await expect(page.getByRole("region", { name: "Diagnosis" })).toContainText("Undecided1Z6");
});

test("leads the bare link, the harness's Help code, to the user guide", async ({ page }) => {
  await page.route("https://github.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>User guide</title>" }));
  await page.goto("/h/");
  await expect(page).toHaveURL(GUIDE, { timeout: 30_000 });
});

test("says why it cannot read a link from a newer harness, or one that is cut short, and offers the board", async ({ page }) => {
  await page.goto("/h/?v=2&b=k&p=SW1-65.Z1-4&s=AAAA");
  await expect(page.getByText("This link was made by a newer test harness than this site can read.")).toBeVisible({ timeout: 30_000 });
  await page.goto("/h/?v=1&b=k&p=SW1-65.Z1-4&s=AAAA");
  await expect(page.getByText("This link holds states for 8 parts but lists 69.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "Open the TRS-80 Model I ALPS keyboard without the diagnosis" }).click();
  await expect(page).toHaveURL(/\/tools\/schematics\/trs80-model-i-keyboard-alps\/?$/);
  await expect(boardCanvas(page)).toBeVisible({ timeout: 60_000 });
});
