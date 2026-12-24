/**
 * Says out loud which ROM-dependent suites can run.
 *
 * public/roms/ is gitignored, so a fresh clone — and CI — has none of them. The e2e suites
 * skip themselves in that case, and a run where they all skipped looks identical to a run
 * where they all passed unless something says otherwise. This is the something.
 */
import { romInventory } from "@/tools/ide/testing/roms";

describe("ROM availability", () => {
  it("reports which ROMs are on disk", () => {
    const inventory = romInventory();
    const missing = inventory.filter((r) => !r.present).map((r) => r.file);

    expect(inventory.length).toBeGreaterThan(0); // "no machine config declares a ROM"

    if (missing.length > 0) {
      console.warn(
        `\n[ROMs] ${inventory.length - missing.length}/${inventory.length} present. ` +
          `The machine e2e suites that need the missing ${missing.length} DID NOT RUN:\n` +
          missing.map((f) => `  - ${f}`).join("\n") +
          "\nDrop them into public/roms/ to exercise those suites.\n",
      );
    }
  });

  it("declares every ROM file a machine config asks for", () => {
    // A typo in a config's `file` shows up here as a permanently absent ROM rather than as
    // a machine that mysteriously boots to garbage.
    for (const { file } of romInventory()) {
      expect(file).not.toContain("/"); // "ROM filenames must be plain names, not paths"
    }
  });
});
