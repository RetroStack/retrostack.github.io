/**
 * A design read back from its JEDEC file.
 *
 * The views take a compiled design: its mode, what each macrocell is, its
 * pin table. A JEDEC file holds the fuses alone, so those are worked out
 * from the fuses, by the rules the generator writes them by. The check is the
 * compiler itself: what it compiled reads back as the design it compiled,
 * but for what a fuse map does not hold.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { getInputColumns } from "@/tools/gal/lib/chip-internals/layoutCalculator";
import { traceActivePaths } from "@/tools/gal/lib/chip-internals/fusePathTracer";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { designFromJedec } from "@/tools/gal/lib/compiler/jedecDesign";
import { JedecParseError, parseJedec } from "@/tools/gal/lib/compiler/jedecParse";
import type { CompileResult, OLMCConfig, PinInfo } from "@/tools/gal/lib/compiler/types";
import { EXAMPLES } from "@/tools/gal/lib/examples";

const FIXTURES = path.join(__dirname, "fixtures");
const SOURCES: [string, string][] = [
  ...EXAMPLES.map((example): [string, string] => [example.name, example.code]),
  ...readdirSync(FIXTURES)
    .filter((file) => file.endsWith(".pld") && !file.startsWith("cupl"))
    .map((file): [string, string] => [file, readFileSync(path.join(FIXTURES, file), "utf8")]),
];
const compiled = (source: string) => {
  const result = compile(source);
  if (!result.success) throw new Error(result.errors.map((error) => `line ${error.line}: ${error.message}`).join("\n"));
  return result;
};
const readBack = (result: CompileResult) => designFromJedec(parseJedec(result.jedecText), result.jedecText);
const design = (...lines: string[]) => readBack(compiled([...lines, "", "DESCRIPTION", ""].join("\n")));

/** An enable that is always on reads as that, whether the source wrote `.E = VCC` or only `.T`. */
const asRead = (configs: readonly OLMCConfig[]) => configs.map((config) => (config.pinType === "TRIOUT" && config.triCon === "NONE" ? { ...config, triCon: "VCC" } : config));
/** A pin without its name: a file has none. */
const unnamed = (pins: readonly PinInfo[]) => pins.map(({ number, type, olmcIndex }) => ({ number, type, olmcIndex }));

describe("designFromJedec - what the compiler compiled", () => {
  it.each(SOURCES)("reads %s back as the design it was", (_name, source) => {
    const result = compiled(source);

    const read = readBack(result);

    expect(read).toMatchObject({ success: true, galType: result.galType, jedecText: result.jedecText, fuseChecksum: result.fuseChecksum, fileChecksum: result.fileChecksum });
    expect(read.mode).toBe(result.mode);
    expect(read.jedec).toEqual(result.jedec);
    expect(read.olmcConfigs).toEqual(asRead(result.olmcConfigs));
    expect(unnamed(read.pinInfo)).toEqual(unnamed(result.pinInfo));
  });

  it.each(SOURCES)("traces the same terms in %s as in the compiled design", (_name, source) => {
    const result = compiled(source);
    const read = readBack(result);
    const terms = (of: CompileResult) =>
      traceActivePaths(of.galType, of.mode, of.jedec, getInputColumns(of.galType, of.mode, of.pinInfo), of.olmcConfigs).map((olmc) => [olmc.activeTerms.length, olmc.controlTerms.map((term) => term.control), olmc.isActiveHigh]);

    expect(terms(read)).toEqual(terms(result));
  });

  it("names the pins by their numbers, the supply pins as they are, and a pin the design does not use NC", () => {
    const read = readBack(compiled(EXAMPLES[0].code));
    const used = compiled(EXAMPLES[0].code).pinInfo.filter((pin) => !["NC", "GND", "VCC"].includes(pin.type));

    expect(used.length).toBeGreaterThan(0);
    for (const pin of used) expect(read.pinInfo[pin.number - 1]).toMatchObject({ name: `P${pin.number}`, isNegated: false });
    expect(read.pinInfo[9]).toMatchObject({ name: "GND", type: "GND" });
    expect(read.pinInfo[19]).toMatchObject({ name: "VCC", type: "VCC" });
    expect(read.pinInfo.filter((pin) => pin.type === "NC").every((pin) => pin.name === "NC")).toBe(true);
  });
});

/*
 * What a fuse map does not hold is not made up. Each of these is the same
 * fuses as something else, and reads as the plainer of the two.
 */
describe("designFromJedec - what a fuse map does not hold", () => {
  const MODE1 = ["GAL16V8", "M1", "", "A B C D E F G NC NC GND", "NC NC NC NC NC Y4 Y3 Y2 Y1 VCC", ""];

  it("reads an active-low output that is never true as a pin not used: the two are the same fuses", () => {
    const read = design(...MODE1, "Y1 = GND", "", "/Y2 = GND", "", "Y4 = A * /B");

    // Y1 is pin 19, Y2 pin 18: macrocells 7 and 6.
    expect(read.olmcConfigs[7]).toMatchObject({ pinType: "COMOUT", active: "HIGH" });
    expect(read.olmcConfigs[6]).toMatchObject({ pinType: "NOTUSED" });
    expect(read.pinInfo[17]).toMatchObject({ name: "NC", type: "NC" });
  });

  it("reads an input the source named and no term reads as a pin not used", () => {
    const read = design(...MODE1, "Y4 = A * /B");

    expect(read.pinInfo.slice(0, 3).map((pin) => [pin.name, pin.type])).toEqual([
      ["P1", "INPUT"],
      ["P2", "INPUT"],
      ["NC", "NC"],
    ]);
  });

  it("reads an enable that is always on as that, whether the source asked for it or left it out", () => {
    const read = design("GAL16V8", "M2", "", "A B C D E F G NC NC GND", "NC NC NC NC NC NC Y3 Y2 Y1 VCC", "", "Y1.T = B", "", "Y2 = C + D", "", "Y3.T = /G", "Y3.E = E * F");

    expect(read.mode).toBe("MODE2");
    expect(read.olmcConfigs.slice(5).map((olmc) => [olmc.pinType, olmc.triCon])).toEqual([
      ["TRIOUT", "DEFINED"],
      ["TRIOUT", "VCC"],
      ["TRIOUT", "VCC"],
    ]);
  });
});

describe("designFromJedec - each kind of macrocell", () => {
  it("tells a register from a tristate output and an input in mode 3, by AC1 and the enable row", () => {
    const read = design("GAL16V8", "M3", "", "Clk B C D E F G NC NC GND", "/OE NC NC NC In Y4 Y3 Y2 Y1 VCC", "", "Y1.R = B * In", "", "Y2 = C + D", "", "/Y3.T = /G", "Y3.E = E * F", "", "Y4.T = B");

    expect(read.mode).toBe("MODE3");
    expect(read.olmcConfigs.slice(3).map((olmc) => [olmc.pinType, olmc.active, olmc.triCon])).toEqual([
      ["INPUT", "LOW", "NONE"],
      ["TRIOUT", "HIGH", "VCC"],
      ["TRIOUT", "LOW", "DEFINED"],
      ["TRIOUT", "HIGH", "VCC"],
      ["REGOUT", "HIGH", "NONE"],
    ]);
    expect(read.olmcConfigs[3]!.hasFeedback).toBe(true);
    expect([read.pinInfo[0]!.type, read.pinInfo[10]!.type]).toEqual(["CLOCK", "OE"]);
  });

  it("reads the GAL22V10's registers by S1, and its reset and preset terms only where they were written", () => {
    const PINS = ["GAL22V10", "NoArSp", "", "Clock A B C D E F NC NC NC NC GND", "NC NC NC NC NC NC In Y4 Y3 Y2 Y1 VCC", ""];
    const plain = design(...PINS, "Y1.R = A * B", "", "Y2.R = C * In", "Y2.E = D", "", "Y3 = E", "", "/Y4.T = F", "Y4.E = A");

    expect(plain.mode).toBeUndefined();
    expect(plain.olmcConfigs.slice(5, 10).map((olmc) => [olmc.pinType, olmc.active, olmc.triCon])).toEqual([
      ["INPUT", "LOW", "NONE"],
      ["TRIOUT", "LOW", "DEFINED"],
      ["TRIOUT", "HIGH", "VCC"],
      ["REGOUT", "HIGH", "DEFINED"],
      ["REGOUT", "HIGH", "NONE"],
    ]);
    expect(plain.olmcConfigs.slice(10).map((olmc) => olmc.pinType)).toEqual(["NOTUSED", "NOTUSED"]);

    const withTerms = design(...PINS, "Y1.R = A * B", "", "AR = F", "", "SP = E");
    expect(withTerms.olmcConfigs.slice(10).map((olmc) => olmc.pinType)).toEqual(["COMOUT", "COMOUT"]);
  });

  it("reads the GAL20RA10's registers by their clock, with the reset and preset they have", () => {
    const read = design("GAL20RA10", "RA", "", "/PL A B C D E NC NC NC NC NC GND", "/OE NC NC NC NC NC In Y4 Y3 Y2 Y1 VCC", "", "Y1.R = A * In", "Y1.CLK = B", "Y1.ARST = C", "", "/Y2 = C", "", "Y3.T = D", "Y3.E = E");

    expect(read.olmcConfigs.slice(5).map((olmc) => [olmc.pinType, olmc.active, olmc.triCon, olmc.hasClock, olmc.hasARST, olmc.hasAPRST])).toEqual([
      ["INPUT", "LOW", "NONE", false, false, false],
      ["NOTUSED", "LOW", "NONE", false, false, false],
      ["TRIOUT", "HIGH", "DEFINED", false, false, false],
      ["TRIOUT", "LOW", "VCC", false, false, false],
      ["REGOUT", "HIGH", "NONE", true, true, false],
    ]);
  });
});

describe("designFromJedec - a file with no mode", () => {
  it("refuses a GAL16V8 file whose SYN and AC0 fuses select none of its modes", () => {
    const parsed = parseJedec(compiled(EXAMPLES[0].code).jedecText);
    const neither = { ...parsed, jedec: { ...parsed.jedec, synBit: 0, ac0Bit: 0 } };

    expect(() => designFromJedec(neither, "")).toThrow(JedecParseError);
    expect(() => designFromJedec(neither, "")).toThrow("The file's SYN and AC0 fuses are both 0, which selects none of the GAL16V8's three modes.");
  });
});
