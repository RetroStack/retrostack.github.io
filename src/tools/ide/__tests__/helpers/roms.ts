/**
 * ROM availability for the end-to-end suites.
 *
 * public/roms/ is gitignored and nothing in it is tracked, so a fresh clone has no ROMs at
 * all and the machine e2e suites cannot pass. They are skipped rather than failed — but
 * skipped LOUDLY: a suite that quietly reports "0 failed" when it never ran is how a
 * regression reaches a release.
 */
import { announceSkippedSuite } from "@/core/lib/testing/skippedSuite";
import fs from "node:fs";
import path from "node:path";

const ROMS_DIR = path.join(process.cwd(), "public/roms");

export function romsPresent(...files: string[]): boolean {
  const absent = files.filter((f) => !fs.existsSync(path.join(ROMS_DIR, f)));
  // Every caller skips its suites on a false, so this is where to say so.
  if (absent.length > 0) {
    announceSkippedSuite(
      path.basename(expect.getState().testPath ?? "A ROM-gated suite"),
      `${absent.join(", ")} not found in public/roms (machine ROMs are user-supplied)`,
    );
  }
  return absent.length === 0;
}

/** A ROM's bytes from public/roms, or null where the file is not there. */
export function readRom(file: string): Uint8Array | null {
  const romPath = path.join(ROMS_DIR, file);
  return fs.existsSync(romPath) ? new Uint8Array(fs.readFileSync(romPath)) : null;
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
