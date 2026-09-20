/**
 * The merge precedence rules.
 *
 * One rule governs the rest: the corpus may add, may fill a hole, and may
 * contradict into a report. It replaces something the catalogue already has in
 * exactly one case, and this suite is what holds that case to its boundary.
 */
import { mergeOverlay } from "../reconcile";
import type { Footprint, Overlay, PartFacts } from "../types";
import type { ComponentEntry } from "../../../src/resources/catalog/lib/types";

const BOOK_A = { id: "1989_National_Book", title: "National Book", publisher: "NATIONAL", year: 1989, devices: 10 };
const BOOK_B = { id: "1991_SGS_Book", title: "SGS Book", publisher: "SGS-THOMSON", year: 1991, devices: 10 };

const LS00 = ["1A", "1B", "1Y", "2A", "2B", "2Y", "GND", "3Y", "3A", "3B", "4Y", "4A", "4B", "VCC"];

function footprint(vendor: string, names: string[], databook = BOOK_A.id): Footprint {
  return {
    packageId: `DIP-${names.length}`,
    pinCount: names.length,
    names,
    rawNames: names,
    activeLow: names.map(() => null),
    fpHash: "h",
    fpText: "",
    minConfidence: 0.9,
    part: `X${vendor}`,
    vendor,
    databook,
  };
}

function facts(overrides: Partial<PartFacts> = {}): PartFacts {
  return {
    key: "74LS00",
    displayPart: "74LS00",
    category: "gate",
    categoryClass: "logic",
    partNumbers: [
      { part: "DM54LS00", vendor: "NATIONAL", vendorRaw: "National", vendorSource: "datasheet", databook: BOOK_A.id },
    ],
    footprints: [footprint("NATIONAL", LS00)],
    tier: "single",
    equivalents: [],
    ...overrides,
  };
}

function overlayOf(parts: PartFacts[]): Overlay {
  return {
    corpus: { devices: 1, packages: 1, pins: 1, claims: 0, maxDeviceId: 1 },
    databooks: [BOOK_A, BOOK_B],
    parts,
  };
}

function entry(overrides: Partial<ComponentEntry> = {}): ComponentEntry {
  return {
    slug: "74ls00",
    id: "74LS00",
    kind: "part",
    category: "logic",
    description: "Quad 2-input NAND gate",
    partNumbers: [{ part: "SN74LS00", manufacturer: "Texas Instruments" }],
    pinCount: 14,
    datasheets: [],
    replacements: [],
    provenance: { description: { status: "unconfirmed", confidence: "medium", source: "seed" } },
    ...overrides,
  };
}

describe("part numbers", () => {
  it("adds what a page prints, and marks it as attested", () => {
    const e = entry();
    mergeOverlay([e], overlayOf([facts()]));
    expect(e.partNumbers).toEqual([
      { part: "SN74LS00", manufacturer: "Texas Instruments" },
      { part: "DM54LS00", manufacturer: "NATIONAL", attested: true },
    ]);
  });

  it("does not re-add a spelling the catalogue already lists", () => {
    const e = entry({ partNumbers: [{ part: "DM54LS00", manufacturer: "National Semiconductor" }] });
    mergeOverlay([e], overlayOf([facts()]));
    expect(e.partNumbers).toHaveLength(1);
  });
});

describe("specs", () => {
  it("replaces a nominal supply with the measured range", () => {
    // The one field the corpus is strictly better at: "5V" cannot tell a 74LS
    // from a 4000B, because both print 5.
    const e = entry({ specs: [{ label: "Supply voltage", value: "5V" }] });
    mergeOverlay([e], overlayOf([facts({ supplyMinV: 4.75, supplyMaxV: 5.25 })]));
    expect(e.specs).toEqual([{ label: "Supply voltage", value: "4.75–5.25 V" }]);
    expect(e.provenance.specs?.status).toBe("unconfirmed");
  });

  it("leaves a spec the corpus has nothing to say about", () => {
    const e = entry({ specs: [{ label: "Era", value: "1970s" }] });
    mergeOverlay([e], overlayOf([facts()]));
    expect(e.specs).toEqual([{ label: "Era", value: "1970s" }]);
  });
});

describe("replacements", () => {
  it("keeps hand-authored rows and appends its own", () => {
    const e = entry({ replacements: [{ part: "74HCT00", kind: "drop-in", note: "hand-written" }] });
    mergeOverlay(
      [e],
      overlayOf([facts({ equivalents: [{ part: "74AC00", basis: "same-function", databook: BOOK_A.id }] })]),
    );
    expect(e.replacements[0]).toEqual({ part: "74HCT00", kind: "drop-in", note: "hand-written" });
    expect(e.replacements[1]).toMatchObject({ part: "74AC00", kind: "functional", attested: true });
  });

  it("retracts a row the corpus has stopped documenting", () => {
    // Attested rows are dropped and re-derived on every run, so one that is no
    // longer in the corpus stops being listed.
    const e = entry({
      replacements: [
        { part: "74HCT00", kind: "drop-in", note: "hand-written" },
        { part: "GONE00", kind: "functional", note: "from a previous run", attested: true },
      ],
    });
    mergeOverlay([e], overlayOf([facts()]));
    expect(e.replacements.map((r) => r.part)).toEqual(["74HCT00"]);
  });

  it("never calls a shared function code a drop-in", () => {
    // A 74LS00 and a CD4011B are both quad 2-input NAND gates and are not
    // interchangeable in a circuit.
    const e = entry();
    mergeOverlay(
      [e],
      overlayOf([facts({ equivalents: [{ part: "CD4011B", basis: "same-function", databook: BOOK_A.id }] })]),
    );
    expect(e.replacements[0].kind).toBe("functional");
  });
});

describe("pinout", () => {
  const swapped = (() => {
    const copy = [...LS00];
    [copy[9], copy[10]] = [copy[10], copy[9]];
    return copy;
  })();

  it("raises confidence when two vendors agree with the catalogue", () => {
    const e = entry({
      pinout: LS00,
      provenance: { pinout: { status: "unconfirmed", confidence: "medium", source: "seed" } },
    });
    mergeOverlay(
      [e],
      overlayOf([facts({ footprints: [footprint("NATIONAL", LS00), footprint("SGS-THOMSON", LS00, BOOK_B.id)] })]),
    );
    expect(e.pinout).toEqual(LS00);
    expect(e.provenance.pinout).toMatchObject({ confidence: "high" });
    expect(e.provenance.pinout?.status === "unconfirmed" && e.provenance.pinout.source).toContain("National Book");
  });

  it("overrules the catalogue only when two vendors agree against it", () => {
    const e = entry({ pinout: swapped, provenance: {} });
    const { conflicts } = mergeOverlay(
      [e],
      overlayOf([facts({ footprints: [footprint("NATIONAL", LS00), footprint("SGS-THOMSON", LS00, BOOK_B.id)] })]),
    );
    expect(e.pinout).toEqual(LS00);
    expect(conflicts).toHaveLength(0);
  });

  it("leaves one dissenting sheet alone and reports it instead", () => {
    const e = entry({ pinout: swapped, provenance: {} });
    const { conflicts } = mergeOverlay([e], overlayOf([facts()]));
    expect(e.pinout).toEqual(swapped);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({ id: "74LS00", pinCount: 14 });
  });

  it("will not fill an empty pinout from a single sheet", () => {
    const e = entry({ provenance: {} });
    mergeOverlay([e], overlayOf([facts()]));
    expect(e.pinout).toBeUndefined();
  });

  it("keeps the catalogue's spelling on every pin the two agree about", () => {
    // Replacing wholesale would trade "/CE" for "CE" across a whole package to
    // fix two pins.
    const ours = ["/CE", "1B", "1Y", "2A", "2B", "2Y", "GND", "3Y", "3A", "3B", "4Y", "4A", "4B", "VCC"];
    const theirs = ["VPP", "B1", "Y1", "A2", "B2", "Y2", "GND", "Y3", "A3", "B3", "Y4", "A4", "B4", "VCC"];
    const e = entry({ pinout: ours, provenance: {} });
    mergeOverlay(
      [e],
      overlayOf([
        facts({ footprints: [footprint("NATIONAL", theirs), footprint("SGS-THOMSON", theirs, BOOK_B.id)] }),
      ]),
    );
    expect(e.pinout?.[0]).toBe("VPP");
    expect(e.pinout?.slice(1)).toEqual(ours.slice(1));
  });
});

describe("citations", () => {
  it("names the book and the part number it prints, and nothing from inside it", () => {
    const e = entry();
    mergeOverlay([e], overlayOf([facts()]));
    expect(e.citations).toEqual([
      { id: BOOK_A.id, title: "National Book", publisher: "NATIONAL", year: 1989, part: "DM54LS00" },
    ]);
    expect(e.provenance.citations?.status).toBe("unconfirmed");
  });
});
