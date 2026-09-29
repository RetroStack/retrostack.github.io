/**
 * Adds an oscilloscope capture to a project's annotations.
 *
 *   npm run schematics:capture -- --project <id> --file SDS00001.CSV --probe C1=Z40:6 [--probe C2=net:/CPU/ZCLK]
 *       --title "Z80 clock" [--text "…"] [--id <id>] [--date YYYY-MM-DD] [--synthetic] [--replace]
 *
 * Reads a Siglent CSV export (streamed, so exports of millions of points work), keeps
 * long records as min/max envelopes, checks every probe's pin or net against the
 * project's last import, then writes annotations/captures/<id>.json and adds the
 * capture to annotations/index.json. Channels without --probe are kept, unanchored.
 */
import { parseAnchor } from "@/tools/schematics/lib/annotations/annotationTypes";
import { addCapture } from "./lib/captureImport";
import { flag, option, options, slug } from "./lib/cliArgs";

const USAGE = "usage: npm run schematics:capture -- --project <id> --file <export.csv> --probe C1=REF:PIN [--probe C2=net:<name>] --title <title> [--text <text>] [--id <id>] [--date YYYY-MM-DD] [--synthetic] [--replace]";

async function main() {
  const args = process.argv.slice(2);
  const [project, file, title] = [option(args, "--project"), option(args, "--file"), option(args, "--title")];
  if (!project || !file || !title) {
    console.error(USAGE);
    process.exit(2);
  }
  const probes = new Map(
    options(args, "--probe").map((probe) => {
      const match = /^(C\d)=(.+)$/i.exec(probe);
      if (!match) throw new Error(`--probe ${probe} should be C<n>=REF:PIN or C<n>=net:<name>`);
      return [match[1]!.toUpperCase(), parseAnchor(match[2]!)] as const;
    }),
  );
  const id = option(args, "--id") ?? slug(title);
  const parsed = await addCapture({
    project,
    file,
    probes,
    id,
    title,
    text: option(args, "--text"),
    date: option(args, "--date"),
    synthetic: flag(args, "--synthetic"),
    replace: flag(args, "--replace"),
  });
  console.log(`Added capture "${id}" to ${project}: ${parsed.recordLength} samples of ${parsed.channels.map((c) => c.name).join(", ")}`);
  for (const warning of parsed.warnings) console.log(`  warning: ${warning}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
