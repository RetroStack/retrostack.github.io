"use client";

/**
 * 74LS595 - 8-Bit Shift Register with Output Latch
 * 16-pin DIP package (real IC pinout)
 * Serial-in, parallel-out with storage register
 *
 * Pinout:
 * 1: QB       16: VCC (not simulated)
 * 2: QC       15: QA
 * 3: QD       14: SER
 * 4: QE       13: OE
 * 5: QF       12: RCLK
 * 6: QG       11: SRCLK
 * 7: QH       10: SRCLR
 * 8: GND       9: QH'
 *
 * SER = Serial data input
 * SRCLK = Shift register clock (rising edge shifts)
 * RCLK = Storage register clock (rising edge latches)
 * SRCLR = Shift register clear (active-low)
 * OE = Output enable (active-low)
 * QH' = Serial output for cascading (the eighth stage, unlatched)
 *
 * SER enters at QA and moves toward QH. With SRCLK and RCLK tied together the
 * outputs are one clock pulse behind the shift register.
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isRisingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "QB", slot: -3.5, kind: "output" },
    { name: "QC", slot: -2.5, kind: "output" },
    { name: "QD", slot: -1.5, kind: "output" },
    { name: "QE", slot: -0.5, kind: "output" },
    { name: "QF", slot: 0.5, kind: "output" },
    { name: "QG", slot: 1.5, kind: "output" },
    { name: "QH", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "QA", slot: -3.5, kind: "output" },
    { name: "SER", slot: -2.5 },
    { name: "OE", slot: -1.5 },
    { name: "RCLK", slot: -0.5 },
    { name: "SRCLK", slot: 0.5 },
    { name: "SRCLR", slot: 1.5 },
    { name: "QHB", slot: 2.5, kind: "output" },
  ],
};

export const IC_74LS595_DEFINITION = defineDipDevice({
  displayName: "74LS595",
  description: "8-Bit Shift Register with Output Latch (16-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,

  getInitialState: () => ({
    shiftRegister: 0,
    storageRegister: 0,
    prevSrclk: false,
    prevRclk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let shiftReg = (context.state.get("shiftRegister") as number) ?? 0;
    let storageReg = (context.state.get("storageRegister") as number) ?? 0;
    const prevSrclk = context.state.get("prevSrclk") as LogicValue;
    const prevRclk = context.state.get("prevRclk") as LogicValue;

    const srclr = getSingleInput(context.input, "SRCLR");
    const srclk = getSingleInput(context.input, "SRCLK");
    const rclk = getSingleInput(context.input, "RCLK");
    const ser = getSingleInput(context.input, "SER");
    const oe = getSingleInput(context.input, "OE");

    // Active-low shift register clear
    if (srclr === false) {
      shiftReg = 0;
    }
    // What the storage register takes on an RCLK edge: the shift register as
    // it stands before this edge shifts it. With the two clocks tied together
    // the shift register is therefore one pulse ahead of the outputs; the
    // shifted value was latched, so they showed the same byte.
    const beforeShift = shiftReg;
    if (srclr !== false && isRisingEdge(prevSrclk, srclk)) {
      // Shift in serial data: SER enters the first stage (QA), bit 0
      const serialIn = ser === true ? 0x01 : 0;
      shiftReg = ((shiftReg << 1) | serialIn) & 0xFF;
    }

    // Latch to storage register on RCLK rising edge
    if (isRisingEdge(prevRclk, rclk)) {
      storageReg = beforeShift;
    }

    // Output depends on OE (active-low)
    const output: Record<string, LogicValue> = {};
    const outputNames = ["QA", "QB", "QC", "QD", "QE", "QF", "QG", "QH"];

    if (oe === true) {
      // High impedance when OE is high
      for (const name of outputNames) {
        output[name] = null;
      }
    } else {
      // Normal outputs from storage register: QA is the first stage (bit 0,
      // the newest bit) and QH the eighth (bit 7), the stage QH' repeats.
      // They were drawn the other way round, so a 1 clocked in lit QH.
      for (let i = 0; i < 8; i++) {
        output[outputNames[i]] = (storageReg & (1 << i)) !== 0;
      }
    }

    // QH' always outputs bit 7 of shift register (for cascading)
    output["QHB"] = (shiftReg & 0x80) !== 0;

    return [{
      ticks: 0,
      output,
      state: {
        shiftRegister: shiftReg,
        storageRegister: storageReg,
        prevSrclk: srclk,
        prevRclk: rclk,
      },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Clear shift register (SRCLR=L): QH' falls; the latched outputs keep their byte",
        initialState: { shiftRegister: 0xFF, storageRegister: 0x05, prevSrclk: false, prevRclk: false },
        steps: [
          { tick: 0, inputs: { SRCLR: false, SRCLK: false, RCLK: false, SER: false, OE: false }, expectedOutputs: { QHB: false, QA: true, QB: false, QC: true, QD: false, QH: false } },
        ],
      },
      {
        description: "SER shifts into QA: one 1 clocked in and latched lights QA",
        initialState: { shiftRegister: 0, storageRegister: 0, prevSrclk: false, prevRclk: false },
        steps: [
          { tick: 0, inputs: { SRCLR: true, SRCLK: false, RCLK: false, SER: true, OE: false } },
          { tick: 1, inputs: { SRCLR: true, SRCLK: true, RCLK: false, SER: true, OE: false } },
          { tick: 2, inputs: { SRCLR: true, SRCLK: false, RCLK: true, SER: true, OE: false }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false, QE: false, QF: false, QG: false, QH: false } },
        ],
      },
      {
        description: "QH and QH' are the same stage: a 1 in the eighth stage shows on both once latched",
        initialState: { shiftRegister: 0x40, storageRegister: 0, prevSrclk: false, prevRclk: false },
        steps: [
          { tick: 0, inputs: { SRCLR: true, SRCLK: true, RCLK: false, SER: false, OE: false }, expectedOutputs: { QHB: true, QH: false } },
          { tick: 1, inputs: { SRCLR: true, SRCLK: false, RCLK: true, SER: false, OE: false }, expectedOutputs: { QHB: true, QH: true, QG: false, QA: false } },
        ],
      },
      {
        description: "Clocks tied together: the outputs are one pulse behind the shift register",
        initialState: { shiftRegister: 0, storageRegister: 0, prevSrclk: false, prevRclk: false },
        steps: [
          { tick: 0, inputs: { SRCLR: true, SRCLK: true, RCLK: true, SER: true, OE: false }, expectedOutputs: { QA: false, QB: false } },
          { tick: 1, inputs: { SRCLR: true, SRCLK: false, RCLK: false, SER: false, OE: false } },
          { tick: 2, inputs: { SRCLR: true, SRCLK: true, RCLK: true, SER: false, OE: false }, expectedOutputs: { QA: true, QB: false } },
          { tick: 3, inputs: { SRCLR: true, SRCLK: false, RCLK: false, SER: false, OE: false } },
          { tick: 4, inputs: { SRCLR: true, SRCLK: true, RCLK: true, SER: false, OE: false }, expectedOutputs: { QA: false, QB: true } },
        ],
      },
      {
        description: "OE high puts outputs in high-Z",
        initialState: { shiftRegister: 0xFF, storageRegister: 0xFF, prevSrclk: true, prevRclk: true },
        steps: [
          { tick: 0, inputs: { SRCLR: true, SRCLK: true, RCLK: true, SER: false, OE: true }, expectedOutputs: { QA: null, QB: null, QC: null, QD: null, QHB: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS595 Demo",
    description: "Serial-in parallel-out shift register with latch. SRCLK shifts, RCLK latches.",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 11,
      devices: [
        { id: "D0", type: "VCC", x: 340, y: 150 },
        { id: "D1", type: "GND", x: 340, y: 190 },
        { id: "D2", type: "FREE_CLOCK", x: 340, y: 230, config: { period: 10 } },
        { id: "D3", type: "PUSH_BUTTON", x: 340, y: 260 },
        { id: "D4", type: "74LS595", x: 200, y: 200 },
        { id: "D5", type: "LED", x: 100, y: 100 },
        { id: "D6", type: "LED", x: 100, y: 140 },
        { id: "D7", type: "LED", x: 100, y: 180 },
        { id: "D8", type: "LED", x: 100, y: 220 },
        // An open switch drives nothing, and a TTL input left open reads HIGH. With
        // ground on the switch's other side, closing it takes the input LOW.
        { id: "D10", type: "GND", x: 310, y: 330 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "SRCLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "SER" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "OE" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "SRCLK" } },
        { from: { deviceId: "D3", pinName: "B" }, to: { deviceId: "D4", pinName: "RCLK" } },
        { from: { deviceId: "D4", pinName: "QA" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QB" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QC" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QD" }, to: { deviceId: "D8", pinName: "IN" } },
        { from: { deviceId: "D10", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A" } },
      ],
    },
  },

  renderBody: ({ mode, context }) => {
    // Show register values
    const shiftReg = context.state.get("shiftRegister") as number ?? 0;
    const storageReg = context.state.get("storageRegister") as number ?? 0;
    return (
      mode === "run" && (
        <>
          <text x={BODY_WIDTH / 2} y={2} fill="#22c55e" fontSize={8} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
            S:{shiftReg.toString(16).toUpperCase().padStart(2, '0')}
          </text>
          <text x={BODY_WIDTH / 2} y={14} fill="#3b82f6" fontSize={8} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
            L:{storageReg.toString(16).toUpperCase().padStart(2, '0')}
          </text>
        </>
      )
    );
  },
});
