/**
 * The evidence layer's shape.
 *
 * These run against what is committed, so they are the check that the
 * artifacts in the repository agree with each other - the same guarantee
 * `import:corpus check` gives, minus the corpus, which CI cannot see either.
 */
import fs from "node:fs";
import path from "node:path";
import { announceSkippedSuite } from "@/core/lib/testing/skippedSuite";
import { EVIDENCE_DIR, OVERLAY_PATH, shardOf } from "../emit";
import type { Overlay, PartFacts } from "../types";

const indexPath = path.join(EVIDENCE_DIR, "index.json");
const hasArtifacts = fs.existsSync(indexPath) && fs.existsSync(OVERLAY_PATH);
if (!hasArtifacts) {
  announceSkippedSuite("The committed evidence layer's checks", `${indexPath} or ${OVERLAY_PATH} is missing`);
}

describe("shardOf", () => {
  it("is deterministic", () => {
    expect(shardOf("74LS00")).toBe(shardOf("74LS00"));
  });

  it("spreads the corpus instead of piling it into one bucket", () => {
    // A third of the corpus's part numbers begin "74", so a prefix bucket
    // would put a third of the data in one file.
    const keys = Array.from({ length: 400 }, (_, i) => `74LS${i}`);
    const buckets = new Set(keys.map(shardOf));
    expect(buckets.size).toBeGreaterThan(32);
  });
});

(hasArtifacts ? describe : describe.skip)("the committed evidence layer", () => {
  const index = JSON.parse(fs.readFileSync(indexPath, "utf8")) as {
    databooks: Array<{ id: string; publisher: string; title: string; year?: number }>;
    parts: Array<{ key: string; shard: string; part: string; tier: string }>;
  };
  const overlay = JSON.parse(fs.readFileSync(OVERLAY_PATH, "utf8")) as Overlay;

  it("indexes every part into the shard it hashes to", () => {
    const misfiled = index.parts.filter((row) => row.shard !== shardOf(row.key));
    expect(misfiled).toEqual([]);
  });

  it("puts every indexed part in the shard file that claims it", () => {
    const byShard = new Map<string, string[]>();
    for (const row of index.parts) {
      const list = byShard.get(row.shard) ?? [];
      list.push(row.key);
      byShard.set(row.shard, list);
    }
    const missing: string[] = [];
    for (const [shard, keys] of byShard) {
      const file = path.join(EVIDENCE_DIR, "parts", `${shard}.json`);
      const contents = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, PartFacts>;
      for (const key of keys) if (!(key in contents)) missing.push(`${shard}/${key}`);
    }
    expect(missing).toEqual([]);
  });

  it("carries every overlay part in the evidence too", () => {
    const indexed = new Set(index.parts.map((row) => row.key));
    const orphans = overlay.parts.filter((facts) => !indexed.has(facts.key));
    expect(orphans.map((f) => f.key)).toEqual([]);
  });

  it("gives every databook a publisher, and tolerates the three with no year", () => {
    expect(index.databooks.every((b) => b.publisher !== "")).toBe(true);
    // 1974_ITT..., TI and Panasonic_Bipolar... - the folder carries no year for
    // three of them, including the largest book in the corpus.
    expect(index.databooks.filter((b) => b.year === undefined).length).toBeLessThanOrEqual(5);
  });

  it("never publishes a footprint whose pin list does not fill the package", () => {
    const shards = fs.readdirSync(path.join(EVIDENCE_DIR, "parts"));
    const bad: string[] = [];
    for (const file of shards) {
      const contents = JSON.parse(
        fs.readFileSync(path.join(EVIDENCE_DIR, "parts", file), "utf8"),
      ) as Record<string, PartFacts>;
      for (const [key, facts] of Object.entries(contents)) {
        for (const footprint of facts.footprints) {
          if (footprint.names.length !== footprint.pinCount) bad.push(`${key} ${footprint.packageId}`);
          if (footprint.activeLow.length !== footprint.pinCount) bad.push(`${key} ${footprint.packageId} polarity`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
