/**
 * The labels in a folder's components that name no field.
 *
 * A `<label>` is its field's by `htmlFor`, or by holding the field. One that
 * does neither is text that looks like a label: a click on it does nothing,
 * and a screen reader comes to the field after it with no name. A heading
 * over a group of fields or buttons is a `<span>` that names the group.
 *
 * A label that is tied to a field must not act on a click itself: the click
 * presses the field already, so a handler of the label's own makes one click
 * two changes, and a switch ends where it began.
 *
 * Read off the source, so that a page that is hard to stand up in a test is
 * held to it as well. A tool's test lists its folder and expects none.
 */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * What a label can hold and be the label of: a field, or what its caller gives
 * it to hold. A help button is not among them: its label is its own.
 */
const HELD = /<(input|textarea|select|button|ToggleSwitch|NumberField|TextInput|Slider)\b|\{children\}/;

/** Where the opening tag that starts at `from` ends: its ">" outside any `{…}`. */
function tagEnd(source: string, from: number): number {
  let depth = 0;
  for (let i = from; i < source.length; i++) {
    const char = source[i];
    if (char === "{") depth++;
    else if (char === "}") depth--;
    else if (char === ">" && depth === 0) return i;
  }
  return source.length;
}

/** The loose labels of one source text, as `line text`. */
export function looseLabelsIn(source: string): string[] {
  const loose: string[] = [];
  for (const match of source.matchAll(/<label\b/g)) {
    const opened = tagEnd(source, match.index);
    const tag = source.slice(match.index, opened);
    const closed = source.indexOf("</label>", opened);
    const inside = source.slice(opened + 1, closed === -1 ? opened + 1 : closed);
    const tied = /\bhtmlFor=/.test(tag);
    const pressedTwice = tied && /\bonClick=/.test(tag);
    if (!pressedTwice && (tied || HELD.test(inside))) continue;
    const line = source.slice(0, match.index).split("\n").length;
    const text = inside.replace(/<[^>]*>|\{[^}]*\}/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    loose.push(`${line} ${text}${pressedTwice ? " (pressed twice)" : ""}`.trim());
  }
  return loose;
}

/** Every loose label under `folder` (from the repository's root), as `file:line text`. */
export function looseLabels(folder: string): string[] {
  const root = process.cwd();
  const files = globSync(`${folder}/**/*.tsx`, { cwd: root }).filter((file) => !file.includes("__tests__"));
  // A folder that holds nothing would pass for one that holds no loose label.
  if (files.length === 0) throw new Error(`No components under ${folder}`);
  return files.sort().flatMap((file) => looseLabelsIn(readFileSync(path.join(root, file), "utf8")).map((found) => `${file}:${found}`));
}
