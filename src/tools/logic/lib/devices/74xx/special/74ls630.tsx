"use client";

/**
 * 74LS630 - 16-Bit Parallel Error Detection and Correction Circuit
 * 28-pin DIP package
 *
 * Pinout:
 * 1: DEF      28: VCC (not simulated)
 * 2: DB0      27: SEF
 * 3: DB1      26: S1
 * 4: DB2      25: S0
 * 5: DB3      24: CB0
 * 6: DB4      23: CB1
 * 7: DB5      22: CB2
 * 8: DB6      21: CB3
 * 9: DB7      20: CB4
 * 10: DB8     19: CB5
 * 11: DB9     18: DB15
 * 12: DB10    17: DB14
 * 13: DB11    16: DB13
 * 14: GND     15: DB12
 *
 * DB[15:0] = Data word, in and out (three-state)
 * CB[5:0] = Check word, in and out (three-state)
 * S1, S0 = Function select: write, read, latch and flag, correct
 * SEF = Single error flag: an error was found
 * DEF = Dual error flag: two bits are wrong, and the word is not corrected
 *
 * The function table and the code are in `edac-device.tsx` and `edac.ts`.
 *
 * The device was a stand-in before: a sixteen-input parity checker in twenty
 * pins, with D0 to D15 and two outputs the part does not have. It is kept as
 * the "simplified" pinout, which a sheet saved with it opens as.
 */

import type { DeviceContext, DeviceId, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { SN74LS630_CODE } from "@/tools/logic/lib/devices/74xx/special/edac";
import { EDAC_INITIAL_STATE, edacCompute, withSimplifiedPinout } from "@/tools/logic/lib/devices/74xx/special/edac-device";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 28,
  bodyWidth: 70,
  left: [
    { name: "DEF", slot: -6.5, kind: "output" },
    { name: "DB0", slot: -5.5, kind: "bidirectional" },
    { name: "DB1", slot: -4.5, kind: "bidirectional" },
    { name: "DB2", slot: -3.5, kind: "bidirectional" },
    { name: "DB3", slot: -2.5, kind: "bidirectional" },
    { name: "DB4", slot: -1.5, kind: "bidirectional" },
    { name: "DB5", slot: -0.5, kind: "bidirectional" },
    { name: "DB6", slot: 0.5, kind: "bidirectional" },
    { name: "DB7", slot: 1.5, kind: "bidirectional" },
    { name: "DB8", slot: 2.5, kind: "bidirectional" },
    { name: "DB9", slot: 3.5, kind: "bidirectional" },
    { name: "DB10", slot: 4.5, kind: "bidirectional" },
    { name: "DB11", slot: 5.5, kind: "bidirectional" },
  ],
  right: [
    { name: "SEF", slot: -6.5, kind: "output" },
    { name: "S1", slot: -5.5 },
    { name: "S0", slot: -4.5 },
    { name: "CB0", slot: -3.5, kind: "bidirectional" },
    { name: "CB1", slot: -2.5, kind: "bidirectional" },
    { name: "CB2", slot: -1.5, kind: "bidirectional" },
    { name: "CB3", slot: -0.5, kind: "bidirectional" },
    { name: "CB4", slot: 0.5, kind: "bidirectional" },
    { name: "CB5", slot: 1.5, kind: "bidirectional" },
    { name: "DB15", slot: 2.5, kind: "bidirectional" },
    { name: "DB14", slot: 3.5, kind: "bidirectional" },
    { name: "DB13", slot: 4.5, kind: "bidirectional" },
    { name: "DB12", slot: 5.5, kind: "bidirectional" },
  ],
};

/** A data word on DB15 to DB0, by the pins that are high. */
const dataWord = (...high: number[]) => Object.fromEntries(Array.from({ length: 16 }, (_, bit) => [`DB${bit}`, high.includes(bit)]));
const checkWord = (...high: number[]) => Object.fromEntries(Array.from({ length: 6 }, (_, bit) => [`CB${bit}`, high.includes(bit)]));

/** 1010 0101 1100 0011, and the check word the part writes with it. */
const DATA = dataWord(0, 1, 6, 7, 8, 10, 13, 15);
const CHECK = checkWord(2, 3);
const ALL_DATA_LOW = dataWord();
const ALL_DATA_HIGH = dataWord(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15);
/** A connection of the showcase. */
const wire = (from: DeviceId, fromPin: string, to: DeviceId, toPin: string) => ({ from: { deviceId: from, pinName: fromPin }, to: { deviceId: to, pinName: toPin } });
const WRITE = { S1: false, S0: false };
const READ = { S1: false, S0: true };
const LATCH = { S1: true, S0: true };
const CORRECT = { S1: true, S0: false };

const DATASHEET = defineDipDevice({
  displayName: "74LS630",
  description: "16-Bit Error Detection and Correction (28-pin DIP)",
  category: "74xx-special",
  table: PIN_TABLE,
  sublabel: "16-bit EDAC",

  getInitialState: () => ({ ...EDAC_INITIAL_STATE }),

  compute: edacCompute(SN74LS630_CODE),

  /*
   * Every data pin is driven in every case: one left open reads high, as a
   * TTL input does, and would be a part of the word.
   */
  testCases: {
    truthTable: [
      {
        description: "Write (S1=L, S0=L): data of all lows: CB0 and CB1, whose sense is inverted, are high, and the flags are low",
        inputs: { ...WRITE, ...ALL_DATA_LOW },
        expectedOutputs: { ...checkWord(0, 1), SEF: false, DEF: false },
      },
      {
        description: "Write: DB0 alone high turns over CB0, CB1 and CB3, the three check groups it is in",
        inputs: { ...WRITE, ...ALL_DATA_LOW, DB0: true },
        expectedOutputs: checkWord(3),
      },
      {
        description: "Write: data of all highs: eight bits to every group, so the check word of all lows again",
        inputs: { ...WRITE, ...ALL_DATA_HIGH },
        expectedOutputs: checkWord(0, 1),
      },
      {
        description: "Write: the check word of 1010 0101 1100 0011, and the data pins are not driven",
        inputs: { ...WRITE, ...DATA },
        expectedOutputs: { ...CHECK, DB0: null, DB15: null },
      },
      {
        description: "Read (S1=L, S0=H): neither port is driven, and the flags are low whatever is read",
        inputs: { ...READ, ...ALL_DATA_HIGH, ...checkWord(0, 1, 2, 3, 4, 5) },
        expectedOutputs: { DB0: null, CB0: null, CB5: null, SEF: false, DEF: false },
      },
    ],
    sequences: [
      {
        description: "A word read back as written: no flag, and the correction passes it with a syndrome of all highs",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, ...CHECK } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: false, DEF: false, DB0: null, CB0: null } },
          { tick: 2, inputs: CORRECT, expectedOutputs: { ...DATA, ...checkWord(0, 1, 2, 3, 4, 5), SEF: false, DEF: false } },
        ],
      },
      {
        description: "DB9 wrong in memory: a single error, put right, and named by the syndrome L H L H H L",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, DB9: true, ...CHECK } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true, DEF: false } },
          { tick: 2, inputs: CORRECT, expectedOutputs: { ...DATA, ...checkWord(1, 3, 4), SEF: true, DEF: false } },
        ],
      },
      {
        description: "CB5 wrong in memory: a single error, the data passed as read, the syndrome H H H H H L",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, ...CHECK, CB5: true } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true, DEF: false } },
          { tick: 2, inputs: CORRECT, expectedOutputs: { ...DATA, ...checkWord(0, 1, 2, 3, 4) } },
        ],
      },
      {
        description: "DB2 and DB12 both wrong: both flags, and the word is passed as read, not corrected",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, DB2: true, DB12: true, ...CHECK } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true, DEF: true } },
          { tick: 2, inputs: CORRECT, expectedOutputs: { ...DATA, DB2: true, DB12: true, SEF: true, DEF: true } },
        ],
      },
      {
        description: "All lows from memory is detected",
        steps: [
          { tick: 0, inputs: { ...READ, ...ALL_DATA_LOW, ...checkWord() } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true, DEF: true } },
        ],
      },
      {
        description: "All highs from memory is detected",
        steps: [
          { tick: 0, inputs: { ...READ, ...ALL_DATA_HIGH, ...checkWord(0, 1, 2, 3, 4, 5) } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true, DEF: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS630 Demo",
    description: "A write cycle: with S0 and S1 low, the part generates the six check bits for the sixteen-bit data word set on the two rows of switches.",
    width: 620,
    height: 560,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "GND", x: 480, y: 60 },
        { id: "D1", type: "DIP_SWITCH", x: 60, y: 150, config: { switchCount: 8 } },
        { id: "D2", type: "DIP_SWITCH", x: 60, y: 420, config: { switchCount: 8 } },
        { id: "D3", type: "74LS630", x: 320, y: 290, config: { pinout: "datasheet" } },
        { id: "D4", type: "LED", x: 500, y: 180 },
        { id: "D5", type: "LED", x: 500, y: 225 },
        { id: "D6", type: "LED", x: 500, y: 270 },
        { id: "D7", type: "LED", x: 500, y: 315 },
        { id: "D8", type: "LED", x: 500, y: 360 },
        { id: "D9", type: "LED", x: 500, y: 405 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S1" } },
        ...Array.from({ length: 8 }, (_, bit) => wire("D1", `Q${bit}`, "D3", `DB${bit}`)),
        ...Array.from({ length: 8 }, (_, bit) => wire("D2", `Q${bit}`, "D3", `DB${bit + 8}`)),
        ...Array.from({ length: 6 }, (_, bit) => wire("D3", `CB${bit}`, `D${bit + 4}` as const, "IN")),
      ],
    },
  },
});

/** The stand-in's pins, as sheets saved with it are wired. */
const SIMPLIFIED_PIN_TABLE: DipPinTable = {
  pinCount: 20,
  bodyWidth: 70,
  left: [
    { name: "D0", slot: -4.5 },
    { name: "D1", slot: -3.5 },
    { name: "D2", slot: -2.5 },
    { name: "D3", slot: -1.5 },
    { name: "D4", slot: -0.5 },
    { name: "D5", slot: 0.5 },
    { name: "D6", slot: 1.5 },
    { name: "D7", slot: 2.5 },
    { name: "D8", slot: 3.5 },
  ],
  right: [
    { name: "D15", slot: -4.5 },
    { name: "D14", slot: -3.5 },
    { name: "D13", slot: -2.5 },
    { name: "D12", slot: -1.5 },
    { name: "D11", slot: -0.5 },
    { name: "D10", slot: 0.5 },
    { name: "D9", slot: 1.5 },
    { name: "SER", slot: 2.5, kind: "output" },
    { name: "S", slot: 3.5, kind: "output" },
  ],
};

/** The stand-in, as it was: both outputs high for an odd number of high inputs. */
const SIMPLIFIED = defineDipDevice({
  displayName: "74LS630",
  description: "16-Bit Error Detection and Correction (20-pin DIP), simplified",
  category: "74xx-special",
  table: SIMPLIFIED_PIN_TABLE,
  sublabel: "16-bit ECC",

  compute: (context: DeviceContext): ComputeResults => {
    let ones = 0;
    for (let i = 0; i < 16; i++) {
      if (getSingleInput(context.input, `D${i}`) === true) ones += 1;
    }
    const s = ones % 2 === 1;

    return [{
      ticks: 0,
      output: {
        S: s,
        SER: s,
      },
    }];
  },

  // The device's cases and its showcase are the part's, above.
  testCases: {},
  showcaseSchematic: DATASHEET.showcaseSchematic!,
});

export const IC_74LS630_DEFINITION = withSimplifiedPinout(DATASHEET, SIMPLIFIED);
