import { expect, test, type Page } from "@playwright/test";
import { gotoSettled } from "./support/settle";
import { chromiumOnly } from "./support/projects";

/**
 * The on-device assistant's panel, where it cannot run a model: a browser
 * without a GPU to give, and a download that fails. Running a model needs a
 * real GPU, which the evaluation (`npm run assistant:eval`) has and CI does
 * not.
 */

test.beforeEach(({}, testInfo) => {
  chromiumOnly(testInfo, "The assistant's panel is the same in every browser; Chromium runs its worker");
});

/** Owner mode and the automated-browser opt-in, with WebGPU as `gpu` describes it. */
async function offerAssistant(page: Page, adapter: "none" | "fake") {
  await page.addInitScript((kind) => {
    localStorage.setItem("retrostack-owner-mode", "true");
    localStorage.setItem("retrostack-assistant-webdriver", "true");
    const requestAdapter = async () => (kind === "none" ? null : { features: new Set(["shader-f16"]), limits: { maxBufferSize: 2 ** 30 } });
    Object.defineProperty(navigator, "gpu", { configurable: true, value: { requestAdapter } });
  }, adapter);
}

const panel = (page: Page) => page.getByRole("dialog", { name: "Assistant" });

test("is not offered to an automated browser unless a test asks for it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("retrostack-owner-mode", "true"));
  await gotoSettled(page, "/");
  // The theme button takes its label once the header has mounted, as the launcher would have.
  await expect(page.getByRole("button", { name: /Switch to (light|dark) mode/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Assistant" })).toHaveCount(0);
});

test("says so when the browser has no GPU to give", async ({ page }) => {
  await offerAssistant(page, "none");
  await gotoSettled(page, "/");
  await page.getByRole("button", { name: "Assistant" }).click();

  await expect(panel(page).getByText(/this browser offers no GPU to it/)).toBeVisible();
  // The assistant is only offered where there is WebGPU, so this is the one way to get here:
  // WebGPU and no adapter. Another browser is not the advice; this one's own GPU is what is missing.
  await expect(panel(page).getByText(/It has WebGPU, but found no graphics adapter it can use/)).toBeVisible();
  await expect(panel(page).getByText(/Chrome and Edge do on most computers/)).toHaveCount(0);
  await expect(panel(page).getByRole("button", { name: "Download and start" })).toHaveCount(0);
});


test("explains a download that fails, and fetched nothing before it was asked to", async ({ page, context }) => {
  test.setTimeout(180_000);
  const modelRequests: string[] = [];
  await context.route(/^https:\/\/(huggingface\.co|raw\.githubusercontent\.com)\//, (route) => {
    modelRequests.push(route.request().url());
    return route.fulfill({ status: 404, body: "Not found" });
  });
  await offerAssistant(page, "fake");
  await gotoSettled(page, "/tools/chiptune-studio/");
  await page.getByRole("button", { name: "Assistant" }).click();
  await expect(panel(page).getByText(/MB from huggingface\.co and raw\.githubusercontent\.com/)).toBeVisible();
  expect(modelRequests).toEqual([]);

  await panel(page).getByRole("button", { name: "Download and start" }).click();

  await expect(panel(page).getByRole("alert")).toContainText("Check the connection and try again.", { timeout: 150_000 });
  expect(modelRequests[0]).toMatch(/^https:\/\/huggingface\.co\/mlc-ai\/[\w.-]+\/resolve\/[0-9a-f]{40}\/mlc-chat-config\.json$/);
  await expect(panel(page).getByRole("button", { name: "Download and start" })).toBeVisible();
});
