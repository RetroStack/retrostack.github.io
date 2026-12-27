"use client";

/**
 * 74LS636 - 8-Bit Parallel Error Detection and Correction Circuit
 * 20-pin DIP package
 *
 * Pinout:
 * 1: DEF      20: VCC (not simulated)
 * 2: DB0      19: SEF
 * 3: DB1      18: S1
 * 4: DB2      17: S0
 * 5: DB3      16: CB0
 * 6: DB4      15: CB1
 * 7: DB5      14: CB2
 * 8: DB6      13: CB3
 * 9: DB7      12: NC
 * 10: GND     11: CB4
 *
 * DB[7:0] = Data word, in and out (three-state)
 * CB[4:0] = Check word, in and out (three-state)
 * S1, S0 = Function select: write, read, latch and flag, correct
 * SEF = Single error flag: an error was found
 * DEF = Dual error flag: two bits are wrong, and the word is not corrected
 *
 * The function table and the code are in `edac-device.tsx` and `edac.ts`.
 *
 * The device was a stand-in before: check bits by a code of its own, flags
 * that never rose, and an OE, a G/P and an S pin the part does not have. It
 * is kept as the "simplified" pinout, which a sheet saved with it opens as.
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { SN74LS636_CODE } from "@/tools/logic/lib/devices/74xx/special/edac";
import { EDAC_INITIAL_STATE, edacCompute, withSimplifiedPinout } from "@/tools/logic/lib/devices/74xx/special/edac-device";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 20,
  bodyWidth: 70,
  left: [
    { name: "DEF", slot: -4.5, kind: "output" },
    { name: "DB0", slot: -3.5, kind: "bidirectional" },
    { name: "DB1", slot: -2.5, kind: "bidirectional" },
    { name: "DB2", slot: -1.5, kind: "bidirectional" },
    { name: "DB3", slot: -0.5, kind: "bidirectional" },
    { name: "DB4", slot: 0.5, kind: "bidirectional" },
    { name: "DB5", slot: 1.5, kind: "bidirectional" },
    { name: "DB6", slot: 2.5, kind: "bidirectional" },
    { name: "DB7", slot: 3.5, kind: "bidirectional" },
  ],
  right: [
    { name: "SEF", slot: -4.5, kind: "output" },
    { name: "S1", slot: -3.5 },
    { name: "S0", slot: -2.5 },
    { name: "CB0", slot: -1.5, kind: "bidirectional" },
    { name: "CB1", slot: -0.5, kind: "bidirectional" },
    { name: "CB2", slot: 0.5, kind: "bidirectional" },
    { name: "CB3", slot: 1.5, kind: "bidirectional" },
    // Pin 12 has no internal connection.
    { name: "CB4", slot: 3.5, kind: "bidirectional" },
  ],
};

/** The data word 1010 0101 on DB7 to DB0, and the check word the part writes with it. */
const DATA = { DB0: true, DB1: false, DB2: true, DB3: false, DB4: false, DB5: true, DB6: false, DB7: true };
const CHECK = { CB0: true, CB1: true, CB2: true, CB3: true, CB4: false };
const WRITE = { S1: false, S0: false };
const READ = { S1: false, S0: true };
const LATCH = { S1: true, S0: true };
const CORRECT = { S1: true, S0: false };
const ALL_DATA_LOW = { DB0: false, DB1: false, DB2: false, DB3: false, DB4: false, DB5: false, DB6: false, DB7: false };
const ALL_DATA_HIGH = { DB0: true, DB1: true, DB2: true, DB3: true, DB4: true, DB5: true, DB6: true, DB7: true };

const DATASHEET = defineDipDevice({
  displayName: "74LS636",
  description: "8-Bit Error Detection and Correction (20-pin DIP)",
  category: "74xx-special",
  table: PIN_TABLE,
  sublabel: "8-bit EDAC",

  getInitialState: () => ({ ...EDAC_INITIAL_STATE }),

  compute: edacCompute(SN74LS636_CODE),

  /*
   * Every data pin is driven in every case: one left open reads high, as a
   * TTL input does, and would be a part of the word.
   */
  testCases: {
    truthTable: [
      {
        description: "Write (S1=L, S0=L): data of all lows has a check word of all lows, and the flags are low",
        inputs: { ...WRITE, ...ALL_DATA_LOW },
        expectedOutputs: { CB0: false, CB1: false, CB2: false, CB3: false, CB4: false, SEF: false, DEF: false },
      },
      {
        description: "Write: DB0 alone high sets CB0, CB1 and CB3, the three check groups it is in",
        inputs: { ...WRITE, ...ALL_DATA_LOW, DB0: true },
        expectedOutputs: { CB0: true, CB1: true, CB2: false, CB3: true, CB4: false },
      },
      {
        description: "Write: data of all highs: CB0 is the parity of four bits, the others of five",
        inputs: { ...WRITE, ...ALL_DATA_HIGH },
        expectedOutputs: { CB0: false, CB1: true, CB2: true, CB3: true, CB4: true },
      },
      {
        description: "Write: the check word of 1010 0101, and the data pins are not driven",
        inputs: { ...WRITE, ...DATA },
        expectedOutputs: { ...CHECK, DB0: null, DB7: null },
      },
      {
        description: "Read (S1=L, S0=H): neither port is driven, and the flags are low whatever is read",
        inputs: { ...READ, ...ALL_DATA_HIGH, CB0: true, CB1: true, CB2: true, CB3: true, CB4: true },
        expectedOutputs: { DB0: null, CB0: null, CB4: null, SEF: false, DEF: false },
      },
    ],
    sequences: [
      {
        description: "A word read back as written: no flag, and the correction passes it with a syndrome of all highs",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, ...CHECK } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: false, DEF: false, DB0: null, CB0: null } },
          { tick: 2, inputs: CORRECT, expectedOutputs: { ...DATA, CB0: true, CB1: true, CB2: true, CB3: true, CB4: true, SEF: false, DEF: false } },
        ],
      },
      {
        description: "DB3 wrong in memory: a single error, put right, and named by the syndrome L L H H L",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, DB3: true, ...CHECK } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true, DEF: false } },
          { tick: 2, inputs: CORRECT, expectedOutputs: { ...DATA, CB0: false, CB1: false, CB2: true, CB3: true, CB4: false, SEF: true, DEF: false } },
        ],
      },
      {
        description: "CB2 wrong in memory: a single error, the data passed as read, the syndrome H H L H H",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, ...CHECK, CB2: false } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true, DEF: false } },
          { tick: 2, inputs: CORRECT, expectedOutputs: { ...DATA, CB0: true, CB1: true, CB2: false, CB3: true, CB4: true } },
        ],
      },
      {
        description: "DB3 and DB6 both wrong: both flags, and the word is passed as read, not corrected",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, DB3: true, DB6: true, ...CHECK } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true, DEF: true } },
          { tick: 2, inputs: CORRECT, expectedOutputs: { ...DATA, DB3: true, DB6: true, SEF: true, DEF: true } },
        ],
      },
      {
        description: "All highs from memory is detected",
        steps: [
          { tick: 0, inputs: { ...READ, ...ALL_DATA_HIGH, CB0: true, CB1: true, CB2: true, CB3: true, CB4: true } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: true } },
        ],
      },
      {
        description: "The word is held from the rise of S1: what the pins do after it changes nothing",
        steps: [
          { tick: 0, inputs: { ...READ, ...DATA, ...CHECK } },
          { tick: 1, inputs: LATCH, expectedOutputs: { SEF: false, DEF: false } },
          { tick: 2, inputs: { DB3: true, DB6: true, CB0: false }, expectedOutputs: { SEF: false, DEF: false } },
          { tick: 3, inputs: CORRECT, expectedOutputs: { ...DATA, SEF: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS636 Demo",
    description: "A write cycle: with S0 and S1 low, the part generates the five check bits for the data word set on the switches.",
    width: 560,
    height: 420,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 420, y: 60 },
        { id: "D1", type: "DIP_SWITCH", x: 60, y: 210, config: { switchCount: 8 } },
        { id: "D2", type: "74LS636", x: 280, y: 210, config: { pinout: "datasheet" } },
        { id: "D3", type: "LED", x: 440, y: 170 },
        { id: "D4", type: "LED", x: 440, y: 215 },
        { id: "D5", type: "LED", x: 440, y: 260 },
        { id: "D6", type: "LED", x: 440, y: 305 },
        { id: "D7", type: "LED", x: 440, y: 350 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "S0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "S1" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "DB0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "DB1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "DB2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "DB3" } },
        { from: { deviceId: "D1", pinName: "Q4" }, to: { deviceId: "D2", pinName: "DB4" } },
        { from: { deviceId: "D1", pinName: "Q5" }, to: { deviceId: "D2", pinName: "DB5" } },
        { from: { deviceId: "D1", pinName: "Q6" }, to: { deviceId: "D2", pinName: "DB6" } },
        { from: { deviceId: "D1", pinName: "Q7" }, to: { deviceId: "D2", pinName: "DB7" } },
        { from: { deviceId: "D2", pinName: "CB0" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "CB1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "CB2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "CB3" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "CB4" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
});

/** The stand-in's pins, as sheets saved with it are wired. */
const SIMPLIFIED_PIN_TABLE: DipPinTable = {
  pinCount: 20,
  bodyWidth: 70,
  left: [
    { name: "DB0", slot: -4.5 },
    { name: "DB1", slot: -3.5 },
    { name: "DB2", slot: -2.5 },
    { name: "DB3", slot: -1.5 },
    { name: "DB4", slot: -0.5 },
    { name: "DB5", slot: 0.5 },
    { name: "DB6", slot: 1.5 },
    { name: "DB7", slot: 2.5 },
    { name: "S", slot: 3.5 },
  ],
  right: [
    { name: "CB4", slot: -4.5, kind: "output" },
    { name: "CB3", slot: -3.5, kind: "output" },
    { name: "CB2", slot: -2.5, kind: "output" },
    { name: "CB1", slot: -1.5, kind: "output" },
    { name: "CB0", slot: -0.5, kind: "output" },
    { name: "SEF", slot: 0.5, kind: "output" },
    { name: "DEF", slot: 1.5, kind: "output" },
    { name: "OE", slot: 2.5 },
    { name: "GP", slot: 3.5 },
  ],
};

/** The stand-in, as it was: check bits by its own code behind an active-low OE, and flags that stay low. */
const SIMPLIFIED = defineDipDevice({
  displayName: "74LS636",
  description: "8-Bit Error Detection and Correction (20-pin DIP), simplified",
  category: "74xx-special",
  table: SIMPLIFIED_PIN_TABLE,
  sublabel: "8-bit ECC",

  compute: (context: DeviceContext): ComputeResults => {
    const oe = getSingleInput(context.input, "OE");

    const db: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      db.push(getSingleInput(context.input, `DB${i}`) === true);
    }

    const cb0 = db[0] !== db[1] !== db[3] !== db[4] !== db[6];
    const cb1 = db[0] !== db[2] !== db[3] !== db[5] !== db[6];
    const cb2 = db[1] !== db[2] !== db[3] !== db[7];
    const cb3 = db[4] !== db[5] !== db[6] !== db[7];

    let parity = false;
    for (const bit of db) {
      parity = parity !== bit;
    }
    const cb4 = parity !== cb0 !== cb1 !== cb2 !== cb3;

    const outputEnabled = oe !== true;

    return [{
      ticks: 0,
      output: {
        CB0: outputEnabled ? cb0 : null,
        CB1: outputEnabled ? cb1 : null,
        CB2: outputEnabled ? cb2 : null,
        CB3: outputEnabled ? cb3 : null,
        CB4: outputEnabled ? cb4 : null,
        SEF: outputEnabled ? false : null,
        DEF: outputEnabled ? false : null,
      },
    }];
  },

  // The device's cases and its showcase are the part's, above.
  testCases: {},
  showcaseSchematic: DATASHEET.showcaseSchematic!,
});

export const IC_74LS636_DEFINITION = withSimplifiedPinout(DATASHEET, SIMPLIFIED);
