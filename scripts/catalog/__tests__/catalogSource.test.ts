/** @jest-environment node */
/*
 * What the generator reads. A file that was not there surfaced as a raw
 * ENOENT, and a group the seed did not have became an empty category,
 * written out, with "0 entries" in the log as the only sign.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { groupItems, readJsonSource } from "../catalogSource";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "catalog-source-"));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("readJsonSource", () => {
  it("reads a file that is there", () => {
    const file = path.join(dir, "report.json");
    fs.writeFileSync(file, JSON.stringify({ results: [{ url: "https://example.test/a.pdf", status: "failed" }] }));

    expect(readJsonSource(file, "the download report")).toEqual({ results: [{ url: "https://example.test/a.pdf", status: "failed" }] });
  });

  it("says which file is missing and what it is, in place of a raw ENOENT", () => {
    const file = path.join(dir, "gone.json");

    expect(() => readJsonSource(file, "the generator needs the research/ corpus checked out.")).toThrow(
      new Error(`Missing ${file} - the generator needs the research/ corpus checked out.`),
    );
  });
});

describe("groupItems", () => {
  const seed = { groups: { ttl: { items: [{ id: "74LS00" }] }, memory: { items: [] } } };

  it("gives a group's items", () => {
    expect(groupItems(seed, "ttl", "seed.json")).toEqual([{ id: "74LS00" }]);
    expect(groupItems(seed, "memory", "seed.json")).toEqual([]);
  });

  it("refuses a group the seed does not have, and lists the ones it has", () => {
    expect(() => groupItems(seed, "cmos", "seed.json")).toThrow(
      new Error('seed.json has no group "cmos"; it has: ttl, memory. A category generated from a missing group would be written out empty.'),
    );
  });

  it("says so of a seed with no groups at all", () => {
    expect(() => groupItems({}, "ttl", "seed.json")).toThrow('seed.json has no group "ttl"; it has: none.');
  });
});
