import { expect, test, type Page } from "@playwright/test";
import { prepareViewer } from "./support/schematics";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";

/** The KiCad Viewer's library through WebMCP, over the browser's own storage. */

const LIBRARY_TOOLS = [
  "kicad_delete_projects",
  "kicad_go_to",
  "kicad_list_projects",
  "kicad_open_project",
  "kicad_pin_project",
  "kicad_rename_project",
  "kicad_set_library_view",
];

const cards = (page: Page) => page.locator("main .card-retro").getByRole("heading", { level: 3 });

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "WebMCP ships in Chromium");
  await installWebMcp(page);
  await prepareViewer(page);
});

test("pins and finds a hosted board in the library, then opens it at its own address", async ({ page }) => {
  await gotoSettled(page, "/tools/schematics/");
  await waitForAgentTools(page, LIBRARY_TOOLS, 60_000);

  expect(await callAgentTool(page, "kicad_pin_project", { id: "XRX", pinned: true })).toMatchObject({ ok: true, result: { pinned: true } });
  await expect(cards(page).first()).toHaveText("XRX");

  const shown = await callAgentTool(page, "kicad_set_library_view", { search: "Rev G" });
  expect(shown).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ name: "TRS-80 Model I Rev G", origin: "built-in", hasBoard: true }] } });
  await expect(cards(page)).toHaveText(["TRS-80 Model I Rev G"]);

  const opening = await callAgentTool(page, "kicad_open_project", { id: "TRS-80 Model I Rev G" });
  expect(opening).toEqual({ ok: true, result: { navigatingTo: "/tools/schematics/trs80-model-i-g-e1/" } });
  await expect(page).toHaveURL(/\/tools\/schematics\/trs80-model-i-g-e1\/?$/, { timeout: 60_000 });
});
