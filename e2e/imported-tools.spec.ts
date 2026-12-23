import { test, expect } from "@playwright/test";
import { gotoSettled } from "./support/settle";
import { ROUTES, gal, ide, logic } from "./support/importedTools";

/**
 * Smoke coverage for the tools imported from the WebGAL and Z80 apps: each route
 * renders its own landmark, and the Tools navigation lists all of them. This
 * asserts reachability; the tools are on the site layouts now, and their design
 * is covered by `visual-{gal,ide,logic}.spec.ts` and by the contrast checks in
 * `accessibility.spec.ts`.
 *
 * Interaction coverage lives in the per-tool specs; this file stays a smoke test.
 * It routes through `support/importedTools` so the shared page objects are
 * exercised by every run rather than only by the specs that came later.
 */
const TOOLS: { href: string; label: string; landmark: RegExp; title: RegExp }[] = [
  { href: ROUTES.ide, label: "Assembly IDE", landmark: /Tools/, title: /Assembly IDE/ },
  // The landmark is the tool's own name now. It used to be "Syntax Converter",
  // from a hand-rolled `<h1>` that said "Retro Assembly Syntax Converter" while
  // the navigation, the page title and the tools hub all said "Assembly
  // Converter". `ToolLayout` renders one heading from one name, so the three
  // agree.
  { href: ROUTES.assemblyConverter, label: "Assembly Converter", landmark: /Assembly Converter/, title: /Assembly Converter/ },
  { href: ROUTES.disassembler, label: "Disassembler", landmark: /Disassembler/, title: /Disassembler/ },
  { href: ROUTES.tapeConverter, label: "Tape Converter", landmark: /Tape Format Converter/, title: /Tape Converter/ },
  { href: ROUTES.diskConverter, label: "Disk Converter", landmark: /Disk Format Converter/, title: /Disk Converter/ },
  { href: ROUTES.gal, label: "GAL Assembler", landmark: /GAL Assembler/, title: /GAL Assembler/ },
  { href: ROUTES.logic, label: "Logic Simulator", landmark: /Edit Mode/, title: /Logic Simulator/ },
];

test.describe("Imported tools", () => {
  for (const tool of TOOLS) {
    test(`${tool.label} renders at ${tool.href}`, async ({ page }) => {
      await gotoSettled(page, tool.href);
      await expect(page).toHaveTitle(tool.title);
      await expect(page.getByText(tool.landmark).first()).toBeVisible();
    });
  }

  test("the device showcase renders a runnable schematic", async ({ page }) => {
    await logic.gotoDevices(page);
    await expect(page.getByText("Device Showcase").first()).toBeVisible();
  });

  test("the tools hub lists every imported tool", async ({ page }) => {
    await gotoSettled(page, "/tools");
    for (const tool of TOOLS) {
      await expect(page.getByRole("link", { name: new RegExp(tool.label) }).first()).toBeVisible();
    }
  });

  /**
   * The three page objects the interaction specs are built on. Landing them here
   * means a selector that rots is caught by the smoke run rather than by the
   * first spec that happens to use it.
   */
  test("the shared page objects find their landmarks", async ({ page }) => {
    await gal.goto(page);
    // Monaco is fetched and initialised after the route renders, and this suite
    // runs eight workers against one `next dev` server — 5s is the assertion
    // default, not a considered budget, and firefox missed it.
    await expect(gal.editor(page)).toBeVisible({ timeout: 30_000 });

    await logic.goto(page);
    await expect(logic.canvas(page)).toBeAttached();

    await ide.goto(page);
    await expect(ide.editor(page)).toBeVisible();
    // Polled: the status bar is drawn a moment after the editor is.
    await expect.poll(() => ide.runState(page)).not.toBe("unknown");
  });
});
