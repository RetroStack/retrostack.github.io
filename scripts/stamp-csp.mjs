/**
 * Adds the hash of every inline script to each exported page's policy.
 *
 * The policy the root layout emits has to allow inline scripts: Next inlines
 * the flight data each page hydrates from, and the layout inlines the
 * install-prompt hook. It allows them with 'unsafe-inline', which allows any
 * other inline script as well. A hash in `script-src` narrows that to the
 * scripts the build wrote: a browser that reads hashes ignores
 * 'unsafe-inline' next to one, and one that does not still has it to fall
 * back on.
 *
 * The hashes are only known once the export exists, and differ per page, so
 * they are added here, to every `out/**` page, in a second policy tag after
 * the layout's own. Two things about that tag, both measured in a browser:
 *
 * - It is a second tag, not a longer first one. React compares the tag in
 *   the page with the one it would render, finds the content changed, and
 *   inserts its own beside it. A tag it never rendered it leaves alone.
 * - It carries the whole policy, not `script-src` alone. Each policy is
 *   judged by itself, and one with no `worker-src` judges a worker by its
 *   `script-src`: Monaco's blob workers were refused.
 *
 * A page stays under both, so if this step is ever skipped the layout's
 * policy is still there.
 *
 * Runs as part of npm's `postbuild` hook, after stamp-sw. Takes the export
 * folder as its argument; `out/` when there is none.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const outDir = process.argv[2] ?? join(process.cwd(), "out");

function fail(message) {
  console.error(`[stamp-csp] ${message}`);
  process.exit(1);
}

const MARK = "data-inline-scripts";
const POLICY_TAG = /<meta\b[^>]*\bhttp-equiv="Content-Security-Policy"[^>]*>/gi;
const SCRIPT_OPEN = /<script(?=[\s/>])/gi;
const SCRIPT_CLOSE = /<\/script(?=[\s/>])/gi;

const ENTITIES = { "&#x27;": "'", "&#39;": "'", "&quot;": '"', "&lt;": "<", "&gt;": ">", "&amp;": "&" };
const decode = (text) => text.replace(/&#x27;|&#39;|&quot;|&lt;|&gt;|&amp;/g, (entity) => ENTITIES[entity]);
const encode = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The text of every inline script in the page, as a browser's parser reads it. */
function inlineScripts(html, page) {
  const scripts = [];
  SCRIPT_OPEN.lastIndex = 0;
  for (let open = SCRIPT_OPEN.exec(html); open; open = SCRIPT_OPEN.exec(html)) {
    // The tag ends at the first `>` outside a quoted attribute value.
    let at = SCRIPT_OPEN.lastIndex;
    for (let quote = ""; at < html.length && (quote || html[at] !== ">"); at++) {
      if (quote) quote = html[at] === quote ? "" : quote;
      else if (html[at] === '"' || html[at] === "'") quote = html[at];
    }
    const attributes = html.slice(SCRIPT_OPEN.lastIndex, at);

    SCRIPT_CLOSE.lastIndex = at + 1;
    const close = SCRIPT_CLOSE.exec(html);
    if (!close) fail(`${page}: a <script> is never closed.`);
    const text = html.slice(at + 1, close.index);
    SCRIPT_OPEN.lastIndex = close.index;

    if (/(?:^|\s)src\s*=/i.test(attributes)) continue;
    // After `<!--` a script can hold a `</script>` that does not end it, and this scan would stop short.
    if (text.includes("<!--")) fail(`${page}: an inline script contains "<!--", which this script cannot read as a browser does.`);
    // A parser reads every line ending as a line feed, and the hash is of what it read.
    scripts.push(text.replace(/\r\n?/g, "\n"));
  }
  return scripts;
}

/** The page with its inline scripts' hashes in a second policy tag, after the layout's. */
function stamp(html, page) {
  // Start from what the export wrote, so that a second run changes nothing.
  const exported = html.replace(POLICY_TAG, (tag) => (tag.includes(MARK) ? "" : tag));
  const tags = exported.match(POLICY_TAG) ?? [];
  if (tags.length !== 1) fail(`${page}: expected the layout's one policy tag, found ${tags.length}.`);
  const content = /\bcontent="([^"]*)"/.exec(tags[0]);
  if (!content) fail(`${page}: the policy tag has no content.`);

  const scripts = inlineScripts(exported, page);
  if (scripts.length === 0) fail(`${page}: no inline script. Every page has the layout's install hook; if that changed, update this script.`);
  const hashes = [...new Set(scripts.map((text) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`))];

  const directives = decode(content[1]).split(";").map((directive) => directive.trim());
  const scriptSrc = directives.findIndex((directive) => /^script-src\s/.test(directive));
  if (scriptSrc === -1) fail(`${page}: the policy has no script-src to add hashes to.`);
  directives[scriptSrc] = `${directives[scriptSrc]} ${hashes.join(" ")}`;

  const stamped = `<meta http-equiv="Content-Security-Policy" ${MARK}="" content="${encode(directives.join("; "))}"/>`;
  return { html: exported.replace(tags[0], () => `${tags[0]}${stamped}`), scripts: scripts.length };
}

if (!existsSync(outDir)) {
  fail(`No export at ${outDir}. Run \`next build\` first.`);
}

const pages = readdirSync(outDir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
  .map((entry) => join(entry.parentPath, entry.name));
if (pages.length === 0) {
  fail(`No pages in ${outDir}. Expected the export to write them there.`);
}

let scripts = 0;
for (const file of pages) {
  const html = readFileSync(file, "utf8");
  const result = stamp(html, relative(outDir, file));
  scripts += result.scripts;
  if (result.html !== html) writeFileSync(file, result.html);
}

console.log(`[stamp-csp] ${pages.length} pages: the hashes of ${scripts} inline scripts added to their policies.`);
