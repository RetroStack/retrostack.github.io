/** @jest-environment node */
import { parseSiglentCsv } from "@/tools/schematics/lib/scope/siglentCsv";
import { clockChanges, logicVolts, siglentCsv, type ScopeSetup } from "../syntheticScope";

const setup: ScopeSetup = {
  secondsPerDiv: 1e-6,
  sampleRate: 1e8,
  seed: 7,
  channels: [
    { volts: () => 1.3, voltsPerDiv: 0.5, offset: -1 },
    { volts: () => 100, voltsPerDiv: 2, offset: 3 },
  ],
};

describe("siglentCsv", () => {
  it("writes the SDS1104X-E export header, which the importer reads back with the same settings", () => {
    const csv = siglentCsv(setup);
    expect(csv.split("\n").slice(0, 6)).toEqual([
      "Record Length,Analog:1400",
      "Sample Rate,100000000.0",
      "Vertical Scale,CH1: 0.50,CH2: 2.00",
      "Vertical Offset,CH1:-1.00000,CH2:3.00000",
      "Horizontal Scale, 0.000001000",
      "Second,Volt,Volt",
    ]);
    const parsed = parseSiglentCsv(csv);
    expect(parsed).toMatchObject({ start: -7e-6, sampleInterval: 1e-8, recordLength: 1400, secondsPerDiv: 1e-6, warnings: [] });
    expect(parsed.channels.map((c) => [c.name, c.voltsPerDiv, c.offset])).toEqual([
      ["C1", 0.5, -1],
      ["C2", 2, 3],
    ]);
  });

  it("centres 14 divisions on the trigger and digitises 25 codes per division, clipped to 8 bits", () => {
    const rows = siglentCsv(setup).trimEnd().split("\n").slice(6).map((row) => row.split(",").map(Number));
    expect(rows[0]![0]).toBe(-7e-6);
    expect(rows[700]![0]).toBe(0);
    const codes = rows.map(([, c1]) => (c1! - 1) / 0.02);
    // 1.3 V sits 15 codes up; noise moves it by a code now and then, never off the code grid.
    expect(codes.every((code) => Math.abs(code - Math.round(code)) < 1e-6 && Math.abs(code - 15) <= 2)).toBe(true);
    expect(new Set(codes.map(Math.round)).size).toBeGreaterThan(1);
    // 100 V is off the scale: the ADC stops at code 127, 127 · 0.08 V − 3 V.
    expect(new Set(rows.map(([, , c2]) => c2))).toEqual(new Set([7.16]));
  });

  it("comes out the same for the same seed, so regenerated examples do not churn", () => {
    expect(siglentCsv(setup)).toBe(siglentCsv(setup));
    expect(siglentCsv({ ...setup, seed: 8 })).not.toBe(siglentCsv(setup));
  });
});

describe("logicVolts", () => {
  const shape = { rise: 10e-9, fall: 4e-9 };

  it("steps between levels, 10–90 % in the rise or fall time around each change", () => {
    const signal = { initial: 0, changes: [[0, 5], [1e-6, 0]] as [number, number][], shape };
    expect(logicVolts(signal, -5e-9)).toBeCloseTo(0.5, 6);
    expect(logicVolts(signal, 0)).toBeCloseTo(2.5, 6);
    expect(logicVolts(signal, 5e-9)).toBeCloseTo(4.5, 6);
    expect(logicVolts(signal, 1e-6 + 2e-9)).toBeCloseTo(0.5, 6);
  });

  it("finishes a pulled-up rising edge slowly above the driver's knee", () => {
    const signal = { initial: 0.4, changes: [[0, 4.8]] as [number, number][], shape: { ...shape, pullUp: { knee: 3.4, tau: 20e-9 } } };
    expect(logicVolts(signal, 15e-9)).toBeGreaterThan(3.4);
    expect(logicVolts(signal, 15e-9)).toBeLessThan(4.2);
    expect(logicVolts(signal, 200e-9)).toBeCloseTo(4.8, 3);
  });
});

describe("clockChanges", () => {
  it("covers the window with a rise every period and a fall after the high time", () => {
    const { initial, changes } = clockChanges(0, 10, 4, [0, 1], [-15, 15]);
    expect(initial).toBe(0);
    expect(changes[0]![0]).toBeLessThan(-15);
    expect(changes.at(-1)![0]).toBeGreaterThan(15);
    expect(changes.filter(([t]) => t >= -15 && t <= 15)).toEqual([
      [-10, 1],
      [-6, 0],
      [0, 1],
      [4, 0],
      [10, 1],
      [14, 0],
    ]);
  });
});
