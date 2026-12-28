import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** The Substitution Finder's agent tools in the browser, through WebMCP, over the real footprint table. */

const TOOLS = ["finder_choose_part", "finder_get_substitutes", "finder_search_parts", "finder_set_options"];

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/substitute-finder/");
  await waitForAgentTools(page, TOOLS);
});

test("finds what stands in for a 2764, and reads the cuts a bigger EPROM needs", async ({ page }) => {
  const chosen = await callAgentTool(page, "finder_choose_part", { part: "2764" });
  expect(chosen).toMatchObject({ ok: true, result: { socket: { part: "2764", pins: 28 }, total: 29 } });
  await expect(page.getByText("29 parts could stand in")).toBeVisible();

  const read = await callAgentTool(page, "finder_get_substitutes", { limit: 60 });
  const substitutes = (read.result as { substitutes: { part: string; tieOffs: { pin: number; to: string }[] }[] }).substitutes;
  expect(substitutes.find((fit) => fit.part === "27C256")?.tieOffs).toEqual([expect.objectContaining({ pin: 26, to: "GND" })]);

  const widened = await callAgentTool(page, "finder_set_options", { differentFunction: true });
  expect(widened).toMatchObject({ ok: true, result: { total: 60 } });
  await expect(page.getByRole("switch", { name: "Also show parts that fit but do a different job" })).toBeChecked();
});
