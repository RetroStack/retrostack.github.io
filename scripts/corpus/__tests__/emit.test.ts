/**
 * The evidence layer's shape.
 *
 * These run against what is committed, so they are the check that the
 * artifacts in the repository agree with each other - the same guarantee
 * `import:corpus check` gives, minus the corpus, which CI cannot see either.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkEvidence, EVIDENCE_DIR, OVERLAY_PATH, shardOf } from "../emit";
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

  // The check `import:corpus check` runs. It was written out a second time
  // here, and the two had drifted: this copy never asked whether the evidence
  // and the overlay name the same databooks, or whether a file is in the
  // folder that the importer does not write.
  it("agrees with itself: every part indexed and in the shard it hashes to, and nothing the importer does not write", () => {
    const committed = checkEvidence(overlay);

    expect(committed.problems).toEqual([]);
    expect(committed.parts).toBe(index.parts.length);
    expect(committed.shards).toBeGreaterThan(10);
  });

  it("gives every databook a publisher, and tolerates the three with no year", () => {
    // "Unknown" is what a book gets when the corpus's publisher table is missing or does not list it.
    expect(index.databooks.filter((b) => b.publisher === "" || b.publisher === "Unknown").map((b) => b.id)).toEqual([]);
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

/** A part as the importer writes one. */
const part = () => ({
  key: "7400",
  displayPart: "7400",
  canonDescription: "Quad 2-input NAND gate",
  tier: "silver",
  equivalents: [{ part: "74LS00", vendor: "TI", basis: "pinout", claimKind: "equivalent", databook: "ti-ttl-1985", family: "74" }],
  footprints: [{ part: "7400", vendor: "TI", databook: "ti-ttl-1985", pinCount: 14, names: ["1A", "1B"], rawNames: ["1A", "1B"], activeLow: [], fpHash: "abc", fpText: "1A|1B", minConfidence: 0.9, packageId: 1 }],
  partNumbers: [{ part: "SN7400N", vendor: "TI", vendorRaw: "Texas Instruments", vendorSource: "book", databook: "ti-ttl-1985" }],
});

describe("what the importer may publish", () => {
  // The datasheets are copyrighted. Citations and extracted facts cross
  // over; a vendor's prose, and a claim's verbatim quote, never do.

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
});

/*
 * `import:corpus check` is what CI has in place of the corpus. It called
 * process.exit, so nothing could test that it sees what it is there to see.
 */
describe("checkEvidence", () => {
  const SHARD = shardOf("7400");
  const book = { id: "ti-ttl-1985", title: "TTL Data Book", publisher: "TI", year: 1985, devices: 1 };
  const row = { key: "7400", part: "7400", shard: SHARD, tier: "single", description: "Quad 2-input NAND gate", pins: [14], vendors: ["TI"], category: "logic", categoryClass: "gate" };
  const overlay = (parts: unknown[] = [part()], databooks: unknown[] = [book]) =>
    ({ corpus: { devices: 1, claims: 2, packages: 3, pins: 4, maxDeviceId: 5 }, databooks, parts }) as unknown as Overlay;

  let dir: string;
  const write = (relative: string, value: unknown) => {
    const file = path.join(dir, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(value));
  };
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "evidence-"));
    write("index.json", { databooks: [book], parts: [row] });
    write(`parts/${SHARD}.json`, { "7400": part() });
    write("footprints.json", []);
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("finds nothing wrong with an overlay and evidence that agree, and counts what it read", () => {
    expect(checkEvidence(overlay(), dir)).toEqual({ problems: [], parts: 1, shards: 1, databooks: 1 });
  });

  it("names an overlay part the evidence does not index", () => {
    expect(checkEvidence(overlay([part(), { ...part(), key: "7402" }]), dir).problems).toEqual(["overlay part 7402 is not in the evidence index"]);
  });

  it("names a part indexed in a shard it does not hash to", () => {
    write("index.json", { databooks: [book], parts: [{ ...row, shard: "zz" }] });

    expect(checkEvidence(overlay(), dir).problems).toEqual([`7400 is indexed in shard zz but hashes to ${SHARD}`]);
  });

  it("names a shard that is indexed and not there, and a part its shard does not hold", () => {
    fs.rmSync(path.join(dir, "parts", `${SHARD}.json`));
    expect(checkEvidence(overlay(), dir).problems).toEqual([`shard ${SHARD} is indexed but missing`]);

    write(`parts/${SHARD}.json`, {});
    expect(checkEvidence(overlay(), dir).problems).toEqual([`7400 is indexed in shard ${SHARD} but not in it`]);
  });

  it("names a databook the evidence cites and the overlay does not know", () => {
    expect(checkEvidence(overlay([part()], []), dir).problems).toEqual(["evidence names databook ti-ttl-1985, the overlay does not"]);
  });

  it("names a file in the folder that the importer does not write", () => {
    fs.writeFileSync(path.join(dir, "parts", "notes.txt"), "scanned page 12");

    expect(checkEvidence(overlay(), dir).problems).toEqual(["parts/notes.txt is in the evidence folder, and the importer writes no such file"]);
  });

  it("names, with its file, anything published that is not a citation or an extracted fact", () => {
    write(`parts/${SHARD}.json`, { "7400": { ...part(), quote: "The SN7400 contains four independent gates." } });

    expect(checkEvidence(overlay(), dir).problems).toEqual([`parts/${SHARD}.json: shard.7400.quote is not a key the importer publishes`]);
  });
});
