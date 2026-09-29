/**
 * Writes the example oscilloscope captures of the TRS-80 project: made-up waveforms in
 * the SDS1104X-E's CSV format, read back by the same code as `schematics:capture` and marked
 * synthetic.
 *
 *   npm run schematics:examples
 *
 * The CSV files land in .cache/schematics/example-captures/; the captures and their entries in
 * the project's annotations/ folder, replacing earlier runs.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseAnchor } from "@/tools/schematics/lib/annotations/annotationTypes";
import { addCapture } from "./lib/captureImport";
import { EXAMPLE_CAPTURES, EXAMPLE_PROJECT } from "./lib/exampleCaptures";
import { siglentCsv } from "./lib/syntheticScope";

async function main() {
  const dir = path.join(".cache", "schematics", "example-captures");
  mkdirSync(dir, { recursive: true });
  for (const { id, title, text, probes, scope } of EXAMPLE_CAPTURES) {
    const file = path.join(dir, `${id}.csv`);
    writeFileSync(file, siglentCsv(scope));
    const anchors = new Map(Object.entries(probes).map(([channel, pin]) => [channel, parseAnchor(pin)]));
    const parsed = await addCapture({ project: EXAMPLE_PROJECT, file, probes: anchors, id, title, text, synthetic: true, replace: true });
    console.log(`${id}: ${parsed.recordLength} samples of ${parsed.channels.map((c) => c.name).join(", ")}`);
    for (const warning of parsed.warnings) console.log(`  warning: ${warning}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
