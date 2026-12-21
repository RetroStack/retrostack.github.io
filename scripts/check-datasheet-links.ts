/**
 * Datasheet link checker for the component catalog.
 *
 * Probes every datasheet URL in the generated data files and reports the
 * dead ones. Read-only: pruning is a deliberate edit (regeneration or a
 * hand pass), not a side effect of checking.
 *
 * Usage: npm run check:datasheets [-- --limit 50]
 */
import { listExistingCategories, readDataFile } from "./catalog-emit";
import { option } from "./schematics/lib/cliArgs";

const TIMEOUT_MS = 15000;
const CONCURRENCY = 8;
const USAGE = "Usage: npm run check:datasheets [-- --limit <how many links to probe>]";

export interface DatasheetTarget {
  slug: string;
  url: string;
}

interface ProbeResult {
  url: string;
  ok: boolean;
  status: number;
  error?: string;
}

/**
 * Every datasheet link of the catalogue, with the entry that cites it.
 *
 * Read through the catalogue's own readers, by category. The data folder
 * also holds generated files that are no list of entries (slugs.ts,
 * index-entries.ts); reading every .ts file in it as one threw on the first
 * of those, before a single link had been probed.
 */
export function collectDatasheetTargets(): DatasheetTarget[] {
  const targets: DatasheetTarget[] = [];
  for (const category of listExistingCategories()) {
    for (const entry of readDataFile<{ slug: string; datasheets?: { url: string }[] }>(category)) {
      for (const link of entry.datasheets ?? []) {
        targets.push({ slug: entry.slug, url: link.url });
      }
    }
  }
  return targets;
}

/** One target for each URL, the first that cites it: a link is probed once. */
export function uniqueByUrl(targets: readonly DatasheetTarget[]): DatasheetTarget[] {
  return [...new Map([...targets].reverse().map((target) => [target.url, target])).values()].reverse();
}

/**
 * How many links to probe: all of them, or the whole number after `--limit`.
 * Anything else is refused. It used to become NaN, which probed nothing and
 * reported that every link of the none it had probed was alive.
 */
export function parseLimit(args: string[]): number {
  if (!args.includes("--limit")) return Infinity;
  const value = option(args, "--limit");
  if (value === undefined || !/^[1-9]\d*$/.test(value)) {
    throw new Error(`--limit takes a whole number of links, not ${value === undefined ? "nothing" : JSON.stringify(value)}.\n${USAGE}`);
  }
  return Number(value);
}

async function probe(url: string): Promise<ProbeResult> {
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
    const timedOut = error instanceof Error && error.name === "AbortError";
    return { url, ok: false, status: 0, error: timedOut ? "timeout" : String(error) };
  } finally {
    clearTimeout(timer);
  }
}

async function main(): Promise<void> {
  const limit = parseLimit(process.argv.slice(2));

  const targets = collectDatasheetTargets();
  if (targets.length === 0) {
    throw new Error("No datasheet links found in the generated data files - run generate:catalog first.");
  }

  const unique = uniqueByUrl(targets).slice(0, limit);
  console.log(`Probing ${unique.length} unique datasheet URLs (${targets.length} references)...`);

  const results: ProbeResult[] = [];
  for (let i = 0; i < unique.length; i += CONCURRENCY) {
    const batch = unique.slice(i, i + CONCURRENCY);
    results.push(...(await Promise.all(batch.map((target) => probe(target.url)))));
    process.stdout.write(`\r${Math.min(i + CONCURRENCY, unique.length)}/${unique.length}`);
  }
  process.stdout.write("\n");

  const dead = results.filter((result) => !result.ok);
  console.log(`Alive: ${results.length - dead.length}, dead: ${dead.length}`);
  for (const d of dead) {
    console.log(`  DEAD (${d.status || d.error}): ${d.url}`);
  }
}

// Run as a script, not when a test imports the functions above.
if (require.main === module) {
  main().catch((error: unknown) => {
    // The message, not a stack: what went wrong is for whoever ran the check.
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
