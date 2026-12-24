/**
 * Which of the corpus's parts a catalogue entry is.
 *
 * The plan, the merge and the overlay each matched entries to parts with a
 * copy of the same loops. An entry is every part any of whose sheets prints
 * one of the entry's part numbers, by the key that folds vendor spellings.
 */
import { corpusHits, indexByPartNumber } from "../match";
import type { PartFacts } from "../types";

const facts = (key: string, ...printed: string[]) =>
  ({ key, partNumbers: printed.map((part) => ({ part, vendor: "TI", databook: "ti-ttl-1985" })) }) as unknown as PartFacts;
const entry = (id: string, ...parts: string[]) => ({ id, partNumbers: parts.map((part) => ({ part })) });

describe("indexByPartNumber", () => {
  it("files a part under its own key and under every number its sheets print", () => {
    const nand = facts("7400", "SN7400N", "DM7400N");
    const index = indexByPartNumber([nand]);

    expect(index.get("7400")).toEqual([nand]);
    // A part filed twice under one key (its own, and a sheet's spelling of it) is there once.
    expect([...index.values()].every((list) => list.length === 1)).toBe(true);
  });

  it("keeps every part that shares a number, in the order given", () => {
    const first = facts("2114", "MM2114");
    const second = facts("2114L", "MM2114");
    const shared = [...indexByPartNumber([first, second]).values()].find((list) => list.length === 2);

    expect(shared).toEqual([first, second]);
  });

  it("files nothing under a number that folds to no key", () => {
    expect(indexByPartNumber([facts("7400", "")]).has("")).toBe(false);
  });
});

describe("corpusHits", () => {
  const nand = facts("7400", "SN7400N");
  const ls = facts("74LS00", "SN74LS00N");
  const index = indexByPartNumber([nand, ls]);

  it("finds an entry by its id, whatever the vendor spells", () => {
    expect(corpusHits(entry("7400"), index)).toEqual([nand]);
  });

  it("finds an entry by any of its part numbers, each part once", () => {
    expect(corpusHits(entry("Quad NAND", "SN7400N", "7400", "SN74LS00N"), index)).toEqual([nand, ls]);
  });

  it("finds nothing for an entry the corpus does not document", () => {
    expect(corpusHits(entry("Z80", "Z8400"), index)).toEqual([]);
  });
});
