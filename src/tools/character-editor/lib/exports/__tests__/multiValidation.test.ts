import { validateSlotOptions, validateBankedOptions } from "../multiValidation";
import type { RomEntry } from "../multi";
import { getRomColor } from "../multi";

function rom(index: number): RomEntry {
  const config = { width: 8, height: 8, padding: "right" as const, bitDirection: "msb" as const, byteOrder: "big" as const };
  return {
    id: `${index}`,
    characterSetId: `${index}`,
    name: `ROM${index}`,
    characters: [{ pixels: Array.from({ length: 8 }, () => new Array(8).fill(false)) }],
    config,
    size: 8,
    color: getRomColor(index),
  };
}

describe("empty-slot warnings", () => {
  const roms = [0, 1, 2, 3, 4].map(rom);

  it("warns that MSB addressing spreads the ROMs over more slots than there are ROMs", () => {
    const result = validateSlotOptions(roms, {
      mode: "slot",
      slotSize: 16,
      addressingDirection: "msb",
      invertAddressBits: false,
      fillerByte: 0,
    });
    expect(result.valid).toBe(true);
    expect(result.warnings.join(" ")).toMatch(/5 ROMs.*8 slots.*3/);
  });

  it("warns the same way for banks", () => {
    const result = validateBankedOptions([rom(0), rom(1), rom(2)], {
      mode: "banked",
      bankSize: 16,
      headerFormat: "none",
      addressingDirection: "msb",
      fillerByte: 0,
    });
    expect(result.warnings.join(" ")).toMatch(/3 ROMs.*4 banks.*1/);
  });

  it("does not warn for plain LSB addressing", () => {
    const result = validateSlotOptions(roms, {
      mode: "slot",
      slotSize: 16,
      addressingDirection: "lsb",
      invertAddressBits: false,
      fillerByte: 0,
    });
    expect(result.warnings).toEqual([]);
  });
});
