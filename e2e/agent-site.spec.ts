import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, listAgentTools, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/**
 * The site tools, driven through WebMCP as a browser's agent drives them:
 * registered on every page, listing the site, and opening pages.
 */

// WebMCP is a Chromium feature; one project is enough for the site's side of it.
test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
});

test("registers the site tools on every page", async ({ page }) => {
  for (const route of ["/", "/systems/", "/resources/datasheets/"]) {
    await gotoSettled(page, route);
    await waitForAgentTools(page, ["site_list_tools", "site_navigate"]);
  }
});

test("lists the site's pages, with every tool's agent prefix", async ({ page }) => {
  await gotoSettled(page, "/tools/");
  await waitForAgentTools(page, ["site_list_tools"]);
  const { ok, result } = await callAgentTool(page, "site_list_tools");
  expect(ok).toBe(true);
  const { currentRoute, pages } = result as { currentRoute: string; pages: { route: string; agentPrefix?: string }[] };
  expect(currentRoute).toBe("/tools");
  const prefixes = pages.filter((p) => p.route.startsWith("/tools/")).map((p) => p.agentPrefix);
  expect(prefixes).toHaveLength(15);
  expect(prefixes.every(Boolean)).toBe(true);
});

test("opens a page and returns once it is there", async ({ page }) => {
  await gotoSettled(page, "/");
  await waitForAgentTools(page, ["site_navigate"]);
  const call = await callAgentTool(page, "site_navigate", { route: "/systems" });
  expect(call).toMatchObject({ ok: true, result: { route: "/systems", ready: true } });
  await expect(page).toHaveURL(/\/systems\/?$/);
  expect(await listAgentTools(page)).toEqual(expect.arrayContaining(["site_list_tools", "site_navigate"]));
});

test("refuses a route that is not one of the site's pages", async ({ page, baseURL }) => {
  await gotoSettled(page, "/");
  await waitForAgentTools(page, ["site_navigate"]);
  const call = await callAgentTool(page, "site_navigate", { route: "https://example.com/" });
  expect(call).toMatchObject({ ok: false, error: { code: "invalid-input" } });
  // Still on the home page, whichever server the suite runs against.
  await expect(page).toHaveURL(`${baseURL}/`);
});
