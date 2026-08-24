/**
 * Datasheet link checker for the component catalog.
 *
 * Probes every datasheet URL in the generated data files and reports the
 * dead ones. Read-only: pruning is a deliberate edit (regeneration or a
 * hand pass), not a side effect of checking.
 *
 * Usage: npm run check:datasheets [-- --limit 50]
 */
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "src", "resources", "catalog", "lib", "data");
const TIMEOUT_MS = 15000;
const CONCURRENCY = 8;

function readEntries(file) {
  const text = fs.readFileSync(file, "utf8");
  const start = text.indexOf("= [");
  const end = text.lastIndexOf("];");
  return JSON.parse(text.slice(start + 2, end + 1));
}

async function probe(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // HEAD first; some hosts reject it, so fall back to a ranged GET.
    let res = await fetch(url, { method: "HEAD", redirect: "follow", signal: controller.signal });
    if (res.status === 405 || res.status === 501) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { Range: "bytes=0-0" },
      });
    }
    return { url, ok: res.ok, status: res.status };
  } catch (error) {
    return { url, ok: false, status: 0, error: error.name === "AbortError" ? "timeout" : String(error) };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const limitArg = process.argv.indexOf("--limit");
  const limit = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : Infinity;

  const files = fs.existsSync(DATA_DIR) ? fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".ts")) : [];
  if (files.length === 0) {
    console.error("No generated data files found - run generate:catalog first.");
    process.exit(1);
  }

  const targets = [];
  for (const file of files) {
    for (const entry of readEntries(path.join(DATA_DIR, file))) {
      for (const link of entry.datasheets ?? []) {
        targets.push({ slug: entry.slug, url: link.url });
      }
    }
  }

  const unique = [...new Map(targets.map((t) => [t.url, t])).values()].slice(0, limit);
  console.log(`Probing ${unique.length} unique datasheet URLs (${targets.length} references)...`);

  const results = [];
  for (let i = 0; i < unique.length; i += CONCURRENCY) {
    const batch = unique.slice(i, i + CONCURRENCY);
    results.push(...(await Promise.all(batch.map((t) => probe(t.url)))));
    process.stdout.write(`\r${Math.min(i + CONCURRENCY, unique.length)}/${unique.length}`);
  }
  process.stdout.write("\n");

  const dead = results.filter((r) => !r.ok);
  console.log(`Alive: ${results.length - dead.length}, dead: ${dead.length}`);
  for (const d of dead) {
    console.log(`  DEAD (${d.status || d.error}): ${d.url}`);
  }
}

main();
