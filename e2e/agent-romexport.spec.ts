import { expect, test } from "@playwright/test";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";

/** ROM Export's agent tools in the browser, through WebMCP, over the real character library. */

const TOOLS = ["romexport_export_roms", "romexport_get_export", "romexport_list_roms", "romexport_set_options", "romexport_set_roms", "romexport_set_view"];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/rom-export/");
  await waitForAgentTools(page, TOOLS);
});

test("chooses two built-in sets, exports them as JSON, and walks the wizard to its last step", async ({ page }) => {
  const listed = await callAgentTool(page, "romexport_list_roms", { limit: 2 });
  const [first, second] = (listed.result as { available: { id: string; name: string }[] }).available;
  expect(first).toBeDefined();
  expect(second).toBeDefined();

  const chosen = await callAgentTool(page, "romexport_set_roms", { add: [first!.id, second!.id] });
  expect((chosen.result as { chosen: { id: string }[] }).chosen.map((rom) => rom.id)).toEqual([first!.id, second!.id]);
  await expect(page.getByText(/^2 ROMs · /)).toBeVisible();

  expect(await callAgentTool(page, "romexport_set_options", { format: "json", json: { prettyPrint: false } })).toMatchObject({ ok: true, result: { format: "json", options: { prettyPrint: false } } });
  // Text comes back a page at a time; an agent reads on from each page's nextOffset.
  let text = "";
  for (let offset: number | null = 0; offset !== null; ) {
    const exported = await callAgentTool(page, "romexport_export_roms", { offset });
    expect(exported).toMatchObject({ ok: true, result: { downloaded: false } });
    const pageOf = exported.result as { text: string; nextOffset: number | null };
    text += pageOf.text;
    offset = pageOf.nextOffset;
  }
  expect(JSON.stringify(JSON.parse(text))).toContain(first!.name);

  expect(await callAgentTool(page, "romexport_set_view", { step: 4 })).toEqual({ ok: true, result: { step: 4, stepName: "Export" } });
  await expect(page.getByRole("button", { name: /Download/ })).toBeVisible();
});

test("starts a built-in set's export from the byte layout the set is stored with", async ({ page }) => {
  // Every built-in set is stored padded on the left.
  const listed = await callAgentTool(page, "romexport_list_roms", { limit: 200 });
  const builtIn = (listed.result as { available: { id: string; builtIn?: boolean }[] }).available.find((set) => set.builtIn);
  expect(builtIn).toBeDefined();

  expect(await callAgentTool(page, "romexport_set_roms", { add: [builtIn!.id] })).toMatchObject({ ok: true });

  // It was right padding whatever the set said, which shifts the rows of a set narrower than its bytes.
  const read = await callAgentTool(page, "romexport_get_export", {});
  expect(read).toMatchObject({ ok: true, result: { format: "binary", options: { padding: "left" } } });
  expect(read.result).not.toHaveProperty("byteLayoutNote");
});

