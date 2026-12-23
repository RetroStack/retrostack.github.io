/**
 * The evidence layer's shape.
 *
 * These run against what is committed, so they are the check that the
 * artifacts in the repository agree with each other - the same guarantee
 * `import:corpus check` gives, minus the corpus, which CI cannot see either.
 */
import fs from "node:fs";
import path from "node:path";
import { EVIDENCE_DIR, OVERLAY_PATH, shardOf } from "../emit";
import { MAX_DESCRIPTION_LENGTH, unpublishable } from "../publishable";
import type { Overlay, PartFacts } from "../types";

const indexPath = path.join(EVIDENCE_DIR, "index.json");
const hasArtifacts = fs.existsSync(indexPath) && fs.existsSync(OVERLAY_PATH);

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

describe("the committed evidence layer", () => {
  // Both files are tracked, so a tree without them is broken, and the
  // Datasheets page with it. That used to skip these checks with a notice. It
  // fails, and says what to do.
  if (!hasArtifacts) {
    it("is in the repository", () => {
      throw new Error(
        `The committed evidence layer is missing: ${indexPath} or ${OVERLAY_PATH}. Both are tracked, so restore them with git; ` +
          "the importer that writes them reads a corpus this repository does not hold.",
      );
    });
    return;
  }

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

describe("what the importer may publish", () => {
  // The datasheets are copyrighted. Citations and extracted facts cross
  // over; a vendor's prose, and a claim's verbatim quote, never do.
  const part = () => ({
    key: "7400",
    displayPart: "7400",
    canonDescription: "Quad 2-input NAND gate",
    tier: "silver",
    equivalents: [{ part: "74LS00", vendor: "TI", basis: "pinout", claimKind: "equivalent", databook: "ti-ttl-1985", family: "74" }],
    footprints: [{ part: "7400", vendor: "TI", databook: "ti-ttl-1985", pinCount: 14, names: ["1A", "1B"], rawNames: ["1A", "1B"], activeLow: [], fpHash: "abc", fpText: "1A|1B", minConfidence: 0.9, packageId: 1 }],
    partNumbers: [{ part: "SN7400N", vendor: "TI", vendorRaw: "Texas Instruments", vendorSource: "book", databook: "ti-ttl-1985" }],
  });

  it("is what the importer writes today", () => {
    expect(unpublishable("shard", { "7400": part() })).toEqual([]);
    expect(unpublishable("overlay", { corpus: { devices: 1, claims: 2, packages: 3, pins: 4, maxDeviceId: 5 }, databooks: [], parts: [part()] })).toEqual([]);
    expect(unpublishable("index", { databooks: [{ id: "a", title: "TTL Data Book", publisher: "TI", year: 1985, devices: 1 }], parts: [{ key: "7400", part: "7400", shard: "0a", tier: "silver", description: "Quad 2-input NAND gate", pins: 14, vendors: ["TI"], category: "logic", categoryClass: "gate" }] })).toEqual([]);
    expect(unpublishable("footprints", [{ key: "7400", part: "7400", names: "1A|1B", pins: 14, code: "x", tier: "silver", vendors: 1, description: "Quad 2-input NAND gate", category: "logic", categoryClass: "gate", width: null, depth: null }])).toEqual([]);
  });

  it("is not a claim's quote, wherever it is put", () => {
    const quoted = part();
    Object.assign(quoted.equivalents[0], { quote: "The SN74LS00 is a direct replacement for the SN7400 in all applications." });

    expect(unpublishable("shard", { "7400": quoted })).toEqual(["shard.7400.equivalents[0].quote is not a key the importer publishes"]);
    expect(unpublishable("overlay", { corpus: {}, databooks: [], parts: [{ ...part(), claims: [{ quote: "x" }] }] })).toEqual(["overlay.parts[0].claims is not a key the importer publishes"]);
  });

  it("is not an object where a value was, which is where a list of claims would hide", () => {
    expect(unpublishable("shard", { "7400": { ...part(), series: [{ quote: "x" }] } })).toEqual(["shard.7400.series holds an object where the importer writes a value"]);
    expect(unpublishable("shard", { "7400": { ...part(), series: { quote: "x" } } })).toEqual(["shard.7400.series holds an object where the importer writes a value"]);
  });

  it("is not a paragraph in a description's place", () => {
    const prose = "The device contains four independent 2-input NAND gates. ".repeat(9).trim();
    expect(prose.length).toBeGreaterThanOrEqual(500);

    expect(unpublishable("shard", { "7400": { ...part(), canonDescription: prose } })).toEqual([
      `shard.7400.canonDescription is ${prose.length} characters; a description is a line of at most ${MAX_DESCRIPTION_LENGTH}`,
    ]);
    expect(unpublishable("index", { databooks: [], parts: [{ key: "7400", description: prose }] })).toHaveLength(1);
    expect(unpublishable("footprints", [{ key: "7400", description: "x".repeat(MAX_DESCRIPTION_LENGTH) }])).toEqual([]);
  });

  (hasArtifacts ? it : it.skip)("holds for every file that is committed", () => {
    const read = (file: string) => JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
    const shards = fs.readdirSync(path.join(EVIDENCE_DIR, "parts")).filter((name) => name.endsWith(".json"));
    expect(shards.length).toBeGreaterThan(10);

    expect(unpublishable("index", read(indexPath))).toEqual([]);
    expect(unpublishable("footprints", read(path.join(EVIDENCE_DIR, "footprints.json")))).toEqual([]);
    expect(unpublishable("overlay", read(OVERLAY_PATH))).toEqual([]);
    for (const shard of shards) expect([shard, unpublishable("shard", read(path.join(EVIDENCE_DIR, "parts", shard)))]).toEqual([shard, []]);
  });
});
