/**
 * ROM availability for the end-to-end suites.
 *
 * public/roms/ is gitignored and nothing in it is tracked, so a fresh clone has no ROMs at
 * all and the machine e2e suites cannot pass. They are skipped rather than failed — but
 * skipped LOUDLY: a suite that quietly reports "0 failed" when it never ran is how a
 * regression reaches a release.
 */
import fs from "node:fs";
import path from "node:path";

const ROMS_DIR = path.join(process.cwd(), "public/roms");

export function romsPresent(...files: string[]): boolean {
  return files.every((f) => fs.existsSync(path.join(ROMS_DIR, f)));
}

/** Every ROM any shipped machine asks for, and whether it is on disk. */
export function romInventory(): { file: string; present: boolean }[] {
  const machinesDir = path.join(process.cwd(), "src/tools/ide/lib/machines");
  const wanted = new Set<string>();
  for (const entry of fs.readdirSync(machinesDir)) {
    if (!entry.endsWith(".json")) continue;
    const config = JSON.parse(fs.readFileSync(path.join(machinesDir, entry), "utf8"));
    for (const rom of config.roms ?? []) {
      if (typeof rom.file === "string") wanted.add(rom.file);
    }
  }
  return [...wanted]
    .sort()
    .map((file) => ({ file, present: fs.existsSync(path.join(ROMS_DIR, file)) }));
}
