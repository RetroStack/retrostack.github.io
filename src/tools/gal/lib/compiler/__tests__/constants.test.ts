/**
 * The per-chip configuration tables.
 *
 * `CHIP_CONFIGS` is where every device difference in this compiler lives: fuse
 * addresses, row layouts, pin-to-column mappings, reserved pins and the error
 * to report for each. Nothing else validates it, and a wrong number here does
 * not throw — it produces a JEDEC file that is subtly wrong, which is the
 * worst failure this tool has.
 *
 * These are structural invariants rather than recorded values. A golden
 * fixture proves one program compiles to one output; these prove the table
 * itself is internally consistent, which is what a new device or a refactor
 * would break.
 */
import {
  createInitialOLMCConfigs,
  getChipConfig,
  MODE_LABELS,
  PIN_KIND_LABELS,
  PIN_TYPE_LABELS,
  TRICON_LABELS,
  getOLMCRowMapping,
  getOLMCSize,
  getPinToFuseMapping,
  MAX_FUSE_ADR16,
  MAX_FUSE_ADR20,
  MAX_FUSE_ADR20RA10,
  MAX_FUSE_ADR22V10,
  NUMOFFUSES16,
  NUMOFFUSES20,
  NUMOFFUSES20RA10,
  NUMOFFUSES22V10,
  SIG_SIZE,
} from "@/tools/gal/lib/compiler/constants";
import { ERROR_MESSAGES } from "@/tools/gal/lib/compiler/errors";
import { GAL_TYPES, type GalType, type OperatingMode } from "@/tools/gal/lib/compiler/types";

const DEVICES: GalType[] = ["GAL16V8", "GAL20V8", "GAL22V10", "GAL20RA10"];
const MODES: OperatingMode[] = ["MODE1", "MODE2", "MODE3"];

/*
 * What the views print for the compiler's own values. The page read "Mode:
 * MODE3" and "Type: REGOUT": the names the compiler keeps, which agents are
 * still given as they are.
 */
describe("the labels of the compiler's values", () => {
  it("names each operating mode by its number and what it is for", () => {
    expect(MODE_LABELS).toEqual({ MODE1: "Mode 1 (Simple)", MODE2: "Mode 2 (Complex)", MODE3: "Mode 3 (Registered)" });
  });

  it("says in words what each macrocell is configured as and how its output is enabled", () => {
    expect(PIN_TYPE_LABELS.REGOUT).toBe("Registered output");
    expect(PIN_TYPE_LABELS.COM_TRI_OUT).toBe("Combinational or tristate output");
    expect(TRICON_LABELS.DEFINED).toBe("Enable equation (.E)");
    expect(PIN_KIND_LABELS.OE).toBe("/OE");
  });

  it("never prints a value as the compiler spells it, where there are words for it", () => {
    for (const labels of [MODE_LABELS, PIN_TYPE_LABELS, TRICON_LABELS]) {
      // VCC and GND are what the pins are called, and stay.
      const raw = Object.entries(labels).filter(([value, label]) => label === value && value !== "VCC" && value !== "GND");
      expect(raw).toEqual([]);
    }
  });

  it("lists the devices once, for the lexer and the editor to share", () => {
    expect(GAL_TYPES).toEqual(DEVICES);
  });
});

describe.each(DEVICES)("%s configuration", (galType) => {
  const config = getChipConfig(galType);

  it("reports its own type", () => {
    expect(config.type).toBe(galType);
  });

  it("sizes the logic array as rowSize x numColumns", () => {
    // The generator allocates `logicSize` and indexes it as a grid; if these
    // disagree, writes land in the wrong row rather than out of bounds.
    expect(config.logicSize).toBe(config.rowSize * config.numColumns);
  });

  it("gives every OLMC a row and a size", () => {
    expect(config.olmcRows).toHaveLength(config.olmcSizes.length);
  });

  it("accounts for every row of the matrix across its OLMCs", () => {
    const total = config.olmcSizes.reduce((sum, size) => sum + size, 0);
    expect(total).toBe(config.rowSize);
  });

  it("gives each OLMC a block of rows that does not overlap any other", () => {
    // Deliberately order-agnostic. The tables run *descending* - OLMC 0 sits
    // at the highest row and the last OLMC at row 0 - so asserting ascending
    // order would be asserting the opposite of the truth. What actually
    // matters is that no two OLMCs claim the same row, because an overlap
    // would make one output silently overwrite another's product terms.
    const blocks = config.olmcRows
      .map((start, i) => ({ start, end: start + config.olmcSizes[i] }))
      .sort((a, b) => a.start - b.start);

    const overlaps = blocks.filter((block, i) => i > 0 && block.start < blocks[i - 1].end);
    expect(overlaps).toEqual([]);
  });

  it("keeps every OLMC block inside the matrix", () => {
    const outside = config.olmcRows
      .map((start, i) => ({ olmc: i, start, end: start + config.olmcSizes[i] }))
      .filter((block) => block.start < 0 || block.end > config.rowSize);
    expect(outside).toEqual([]);
  });

  it("leaves no unclaimed rows between OLMC blocks", () => {
    // Every row of the matrix belongs to exactly one OLMC (AR/SP included on
    // the parts that have them), which is the other half of the sum check.
    const blocks = config.olmcRows
      .map((start, i) => ({ start, end: start + config.olmcSizes[i] }))
      .sort((a, b) => a.start - b.start);

    expect(blocks[0].start).toBe(0);
    expect(blocks[blocks.length - 1].end).toBe(config.rowSize);
    const gaps = blocks.filter((block, i) => i > 0 && block.start !== blocks[i - 1].end);
    expect(gaps).toEqual([]);
  });

  it("maps one fuse column per pin, in every mode", () => {
    for (const mode of MODES) {
      expect(config.pinToFuse[mode]).toHaveLength(config.numPins);
    }
  });

  it("keeps every mapped fuse column inside the array, or marks it unusable with -1", () => {
    const outOfRange: Array<{ mode: OperatingMode; pin: number; column: number }> = [];
    for (const mode of MODES) {
      config.pinToFuse[mode].forEach((column, index) => {
        if (column === -1) return;
        if (column < 0 || column >= config.numColumns) {
          outOfRange.push({ mode, pin: index + 1, column });
        }
      });
    }
    expect(outOfRange).toEqual([]);
  });

  it("does not point two pins at the same fuse column", () => {
    // Two pins sharing a column would silently OR their signals together.
    for (const mode of MODES) {
      const used = config.pinToFuse[mode].filter((column) => column !== -1);
      expect(new Set(used).size).toBe(used.length);
    }
  });

  it("places the signature and XOR fields after the logic array", () => {
    expect(config.xorAddress).toBeGreaterThanOrEqual(config.logicSize);
    expect(config.signatureAddress).toBeGreaterThanOrEqual(config.logicSize);
  });

  it("fits the 64-bit signature inside the fuse count", () => {
    expect(config.signatureAddress + SIG_SIZE).toBeLessThanOrEqual(config.numFuses);
  });

  it("puts the first OLMC pin inside the package", () => {
    expect(config.firstOLMCPin).toBeGreaterThan(0);
    expect(config.firstOLMCPin).toBeLessThanOrEqual(config.numPins);
  });

  it("reports a reserved-pin error code that exists in the message table", () => {
    // The rule carries an error code; if it names one the table does not have,
    // the user gets "Unknown error (code N)".
    for (const rule of config.reservedInputPins) {
      expect(typeof ERROR_MESSAGES[rule.errorCode]).toBe("string");
    }
  });

  it("reserves only pins that exist", () => {
    for (const rule of config.reservedInputPins) {
      for (const pin of rule.pins) {
        expect(pin).toBeGreaterThan(0);
        expect(pin).toBeLessThanOrEqual(config.numPins);
      }
    }
  });
});

describe("device differences that must not blur together", () => {
  it("gives the 20-pin and 24-pin parts their documented pin counts", () => {
    expect(getChipConfig("GAL16V8").numPins).toBe(20);
    expect(getChipConfig("GAL20V8").numPins).toBe(24);
    expect(getChipConfig("GAL22V10").numPins).toBe(24);
    expect(getChipConfig("GAL20RA10").numPins).toBe(24);
  });

  it("gives the V8 parts 8 OLMCs and the others 10", () => {
    expect(getChipConfig("GAL16V8").numOLMCs).toBe(8);
    expect(getChipConfig("GAL20V8").numOLMCs).toBe(8);
    expect(getChipConfig("GAL22V10").numOLMCs).toBe(10);
    expect(getChipConfig("GAL20RA10").numOLMCs).toBe(10);
  });

  it("gives only the V8 parts architecture bits and a dedicated OE pin", () => {
    // The presence of archBits is what makes mode selection run at all.
    expect(getChipConfig("GAL16V8").archBits).not.toBeNull();
    expect(getChipConfig("GAL20V8").archBits).not.toBeNull();
    expect(getChipConfig("GAL22V10").archBits).toBeNull();
    expect(getChipConfig("GAL20RA10").archBits).toBeNull();

    expect(getChipConfig("GAL16V8").oePin).not.toBeNull();
    expect(getChipConfig("GAL20V8").oePin).not.toBeNull();
    expect(getChipConfig("GAL22V10").oePin).toBeNull();
    expect(getChipConfig("GAL20RA10").oePin).toBeNull();
  });

  it("gives only the GAL22V10 the AR/SP pseudo-OLMCs", () => {
    expect(getChipConfig("GAL22V10").pseudoOlmcs).not.toBeNull();
    for (const galType of ["GAL16V8", "GAL20V8", "GAL20RA10"] as GalType[]) {
      expect(getChipConfig(galType).pseudoOlmcs).toBeNull();
    }
  });

  it("gives only the GAL20RA10 per-OLMC async controls", () => {
    expect(getChipConfig("GAL20RA10").perOlmcAsyncControls).toBe(true);
    for (const galType of ["GAL16V8", "GAL20V8", "GAL22V10"] as GalType[]) {
      expect(getChipConfig(galType).perOlmcAsyncControls).toBe(false);
    }
  });

  it("gives the GAL22V10 two extra rows for its AR and SP terms", () => {
    // 10 OLMCs plus AR and SP.
    expect(getChipConfig("GAL22V10").olmcRows).toHaveLength(12);
  });

  it("gives the GAL22V10 variable product terms per OLMC, unlike the V8 parts", () => {
    expect(new Set(getChipConfig("GAL22V10").olmcSizes).size).toBeGreaterThan(1);
    expect(new Set(getChipConfig("GAL16V8").olmcSizes).size).toBe(1);
  });

  it("matches the exported fuse totals", () => {
    expect(getChipConfig("GAL16V8").numFuses).toBe(NUMOFFUSES16);
    expect(getChipConfig("GAL20V8").numFuses).toBe(NUMOFFUSES20);
    expect(getChipConfig("GAL22V10").numFuses).toBe(NUMOFFUSES22V10);
    expect(getChipConfig("GAL20RA10").numFuses).toBe(NUMOFFUSES20RA10);
  });

  it("keeps the max fuse address one below the column count", () => {
    // The JEDEC row formatter walks 0..MAX inclusive.
    expect(MAX_FUSE_ADR16).toBe(getChipConfig("GAL16V8").numColumns - 1);
    expect(MAX_FUSE_ADR20).toBe(getChipConfig("GAL20V8").numColumns - 1);
    expect(MAX_FUSE_ADR22V10).toBe(getChipConfig("GAL22V10").numColumns - 1);
    expect(MAX_FUSE_ADR20RA10).toBe(getChipConfig("GAL20RA10").numColumns - 1);
  });
});

describe("getPinToFuseMapping", () => {
  it("returns the mode's own table on a part that has modes", () => {
    const config = getChipConfig("GAL16V8");
    for (const mode of MODES) {
      expect(getPinToFuseMapping("GAL16V8", mode)).toEqual(config.pinToFuse[mode]);
    }
  });

  it("falls back to MODE1 when no mode is given", () => {
    expect(getPinToFuseMapping("GAL16V8")).toEqual(getChipConfig("GAL16V8").pinToFuse.MODE1);
  });

  it("returns the same table under every mode on a part without modes", () => {
    for (const galType of ["GAL22V10", "GAL20RA10"] as GalType[]) {
      const one = getPinToFuseMapping(galType, "MODE1");
      expect(getPinToFuseMapping(galType, "MODE2")).toEqual(one);
      expect(getPinToFuseMapping(galType, "MODE3")).toEqual(one);
      expect(getPinToFuseMapping(galType)).toEqual(one);
    }
  });

  it("differs between modes on the V8 parts", () => {
    // If these were equal the mode machinery would be doing nothing.
    const mode1 = getPinToFuseMapping("GAL16V8", "MODE1");
    const mode3 = getPinToFuseMapping("GAL16V8", "MODE3");
    expect(mode1).not.toEqual(mode3);
  });
});

describe("getOLMCRowMapping and getOLMCSize", () => {
  it.each(DEVICES)("%s agrees with its config table", (galType) => {
    const config = getChipConfig(galType);
    expect(getOLMCRowMapping(galType)).toEqual(config.olmcRows);
    for (let i = 0; i < config.olmcSizes.length; i++) {
      expect(getOLMCSize(galType, i)).toBe(config.olmcSizes[i]);
    }
  });

  it("gives every GAL16V8 OLMC eight product terms", () => {
    for (let i = 0; i < 8; i++) expect(getOLMCSize("GAL16V8", i)).toBe(8);
  });

  it("gives the GAL22V10 a symmetric 9-to-17 term spread", () => {
    // The part is documented as 8..16 product terms; this table carries one
    // extra row per OLMC, so the values run 9,11,13,15,17,17,15,13,11,9 and
    // sum with AR and SP to the 132-row matrix. Pinned as it is rather than as
    // the datasheet reads, because the generator indexes these directly.
    const sizes = Array.from({ length: 10 }, (_, i) => getOLMCSize("GAL22V10", i));
    expect(sizes).toEqual([9, 11, 13, 15, 17, 17, 15, 13, 11, 9]);
    expect(sizes).toEqual([...sizes].reverse());
  });

  it("gives the GAL22V10 one row each for the AR and SP pseudo-OLMCs", () => {
    const config = getChipConfig("GAL22V10");
    const pseudo = config.pseudoOlmcs!;
    expect(config.olmcSizes[pseudo.ar]).toBe(1);
    expect(config.olmcSizes[pseudo.sp]).toBe(1);
  });
});

describe("createInitialOLMCConfigs", () => {
  it("creates the requested number", () => {
    expect(createInitialOLMCConfigs(8)).toHaveLength(8);
  });

  it("starts every OLMC unused, so an untouched pin stays an input", () => {
    for (const olmc of createInitialOLMCConfigs(4)) {
      expect(olmc.pinType).toBe("NOTUSED");
    }
  });

  it("returns independent objects rather than shared references", () => {
    // The analyzer mutates these in place; a shared object would configure
    // every OLMC at once.
    const configs = createInitialOLMCConfigs(3);
    configs[0].pinType = "REGOUT";
    expect(configs[1].pinType).toBe("NOTUSED");
  });

  it("returns nothing for a count of zero", () => {
    expect(createInitialOLMCConfigs(0)).toEqual([]);
  });
});
