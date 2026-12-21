/**
 * Adds a note, or a picture such as a scope screenshot, to a project's annotations.
 *
 *   npm run schematics:note -- --project <id> --anchor Z40:6 [--anchor net:/CPU/ZCLK] --title "…" [--text "…"]
 *       [--image screen.png [--synthetic]] [--id <id>] [--date YYYY-MM-DD] [--replace]
 *
 * Every anchor is checked against the project's last import. An image is copied into
 * annotations/images/.
 */
import { parseAnchor } from "@/tools/schematics/lib/annotations/annotationTypes";
import { checkAnchors, saveNote } from "./lib/annotationStore";
import { flag, option, options, slug } from "./lib/cliArgs";

const USAGE = "usage: npm run schematics:note -- --project <id> --anchor REF:PIN|net:<name> [--anchor …] --title <title> [--text <text>] [--image <file> [--synthetic]] [--id <id>] [--date YYYY-MM-DD] [--replace]";

function main() {
  const args = process.argv.slice(2);
  const [project, title] = [option(args, "--project"), option(args, "--title")];
  const anchors = options(args, "--anchor").map(parseAnchor);
  if (!project || !title || anchors.length === 0) {
    console.error(USAGE);
    process.exit(2);
  }
  checkAnchors(project, anchors);
  const id = option(args, "--id") ?? slug(title);
  const annotation = saveNote(
    project,
    { id, title, text: option(args, "--text"), date: option(args, "--date"), anchors, image: option(args, "--image"), synthetic: flag(args, "--synthetic") },
    flag(args, "--replace"),
  );
  console.log(`Added ${annotation.kind} "${id}" to ${project}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
