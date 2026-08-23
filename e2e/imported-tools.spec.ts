import { test, expect } from "@playwright/test";

/**
 * Smoke coverage for the tools imported from the WebGAL and Z80 apps: each route
 * renders its own landmark, and the Tools navigation lists all of them. The tools
 * keep their standalone chrome for now, so this asserts reachability, not design.
 */
const TOOLS: { href: string; label: string; landmark: RegExp; title: RegExp }[] = [
  { href: "/tools/ide", label: "Assembly IDE", landmark: /Tools/, title: /Assembly IDE/ },
  { href: "/tools/assembly-converter", label: "Assembly Converter", landmark: /Syntax Converter/, title: /Assembly Converter/ },
  { href: "/tools/disassembler", label: "Disassembler", landmark: /Disassembler/, title: /Disassembler/ },
  { href: "/tools/tape-converter", label: "Tape Converter", landmark: /Tape Format Converter/, title: /Tape Converter/ },
  { href: "/tools/disk-converter", label: "Disk Converter", landmark: /Disk Format Converter/, title: /Disk Converter/ },
  { href: "/tools/gal", label: "GAL Assembler", landmark: /GAL Assembler/, title: /GAL Assembler/ },
  { href: "/tools/logic", label: "Logic Simulator", landmark: /Edit Mode/, title: /Logic Simulator/ },
];

test.describe("Imported tools", () => {
  for (const tool of TOOLS) {
    test(`${tool.label} renders at ${tool.href}`, async ({ page }) => {
      await page.goto(tool.href, { waitUntil: "load" });
      await expect(page).toHaveTitle(tool.title);
      await expect(page.getByText(tool.landmark).first()).toBeVisible();
    });
  }

  test("the device showcase renders a runnable schematic", async ({ page }) => {
    await page.goto("/tools/logic/devices", { waitUntil: "load" });
    await expect(page.getByText("Device Showcase").first()).toBeVisible();
    await expect(page.locator("svg").first()).toBeVisible();
  });

  test("the tools hub lists every imported tool", async ({ page }) => {
    await page.goto("/tools", { waitUntil: "load" });
    for (const tool of TOOLS) {
      await expect(page.getByRole("link", { name: new RegExp(tool.label) }).first()).toBeVisible();
    }
  });
});
