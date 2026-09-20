/**
 * The gate's two judgement calls.
 *
 * Which names are real part numbers, and how much a pinout is worth when more
 * than one sheet documents it. Both decide what reaches the catalogue, so both
 * are pinned against what the corpus actually contains.
 */
import { classifyTier, isUsablePartName } from "../select";
import type { Footprint } from "../types";

function footprint(overrides: Partial<Footprint> & { vendor: string; names: string[] }): Footprint {
  return {
    packageId: `DIP-${overrides.names.length}`,
    pinCount: overrides.names.length,
    rawNames: overrides.names,
    activeLow: overrides.names.map(() => null),
    fpHash: "hash",
    fpText: "",
    minConfidence: 0.9,
    part: "PART",
    databook: "1990_Book",
    ...overrides,
  };
}

const LS00 = ["1A", "1B", "1Y", "2A", "2B", "2Y", "GND", "3Y", "3A", "3B", "4Y", "4A", "4B", "VCC"];

describe("isUsablePartName", () => {
  it("keeps real part numbers", () => {
    for (const key of ["74LS00", "2764", "27C256", "8T10", "MK4104"]) {
      expect([key, isUsablePartName(key, "Quad 2-input NAND gate")]).toEqual([key, true]);
    }
  });

  it("drops the names that are not part numbers", () => {
    // Every one of these is in the corpus under the gate's other filters.
    expect(isUsablePartName("IN", "Buffer, 74AS")).toBe(false); // too short
    expect(isUsablePartName("ICE", "4096 x 10 static RAM")).toBe(false); // no digit
    expect(isUsablePartName("500", "Counter")).toBe(false); // a bare function number
    expect(isUsablePartName("AN805", "Application note")).toBe(false);
    expect(isUsablePartName("MC3456", "Board")).toBe(false);
    expect(isUsablePartName("XYZ1234", "Single board")).toBe(false);
  });

  it("accepts a name with no description, since most fields are optional", () => {
    expect(isUsablePartName("74LS138", null)).toBe(true);
  });
});

describe("classifyTier", () => {
  it("calls one sheet a single source, however good it is", () => {
    expect(classifyTier([footprint({ vendor: "TI", names: LS00 })], "gate")).toBe("single");
  });

  it("needs two independent vendors before calling agreement unanimous", () => {
    const sameVendorTwice = [
      footprint({ vendor: "TI", names: LS00 }),
      footprint({ vendor: "TI", names: LS00 }),
    ];
    // One vendor reading its own sheet twice is one reading, not corroboration.
    expect(classifyTier(sameVendorTwice, "gate")).toBe("single");

    const twoVendors = [
      footprint({ vendor: "TI", names: LS00 }),
      footprint({ vendor: "SGS-THOMSON", names: LS00 }),
    ];
    expect(classifyTier(twoVendors, "gate")).toBe("unanimous");
  });

  it("counts a respelling as agreement", () => {
    const respelled = LS00.map((n) => (n === "VCC" ? "+5V" : n));
    expect(
      classifyTier(
        [footprint({ vendor: "TI", names: LS00 }), footprint({ vendor: "MOSTEK", names: respelled })],
        "gate",
      ),
    ).toBe("unanimous");
  });

  it("calls it split when the corpus disagrees with itself", () => {
    const swapped = [...LS00];
    [swapped[9], swapped[10]] = [swapped[10], swapped[9]];
    expect(
      classifyTier(
        [footprint({ vendor: "TI", names: LS00 }), footprint({ vendor: "NATIONAL", names: swapped })],
        "gate",
      ),
    ).toBe("split");
  });

  it("calls it contested when a majority agrees and one sheet does not", () => {
    const swapped = [...LS00];
    [swapped[9], swapped[10]] = [swapped[10], swapped[9]];
    expect(
      classifyTier(
        [
          footprint({ vendor: "TI", names: LS00 }),
          footprint({ vendor: "SGS-THOMSON", names: LS00 }),
          footprint({ vendor: "NATIONAL", names: swapped }),
        ],
        "gate",
      ),
    ).toBe("contested");
  });

  it("ignores a different package rather than comparing across pin counts", () => {
    expect(
      classifyTier(
        [footprint({ vendor: "TI", names: LS00 }), footprint({ vendor: "NATIONAL", names: LS00.slice(0, 8) })],
        "gate",
      ),
    ).toBe("single");
  });
});
