"use client";

/**
 * RAM (Random Access Memory) device definition
 * Configurable address width and data width
 * Async read, sync write on WE rising edge
 * OE controls output (high-Z when disabled)
 */

import type {
  DeviceContext,
  PinConfiguration,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { isRisingEdge, getRawInput, getSingleInput } from "@/tools/logic/lib/utils";

const PIN_LENGTH = 20;
/**
 * The data width where the config names none. One value for the drawing, the
 * layout and compute: the first two fell back to 8 and the last to 4.
 */
const DEFAULT_DATA_BITS = 4;
const PIN_SPACING = 16;
const BODY_WIDTH = 70;
const MIN_HEIGHT = 120;

/**
 * Where the pins are. The left side is one column on one pitch: the address
 * inputs, a slot left free, the data inputs.
 *
 * The two blocks were each centred on the body with the data inputs pushed
 * down a quarter of its height, so they ran through each other: at the size a
 * RAM is placed with, D0 and D1 lay two pixels from A2 and A3. A click finds
 * the first pin within reach, so those data inputs could not be wired by hand.
 */
function geometry(addrBits: number, dataBits: number) {
  const leftSlots = addrBits + 1 + dataBits;
  const height = Math.max(MIN_HEIGHT, leftSlots * PIN_SPACING + PIN_SPACING * 3);
  // Ten up from the middle, which leaves the name and the size their room at the bottom
  const leftStartY = -((leftSlots - 1) * PIN_SPACING) / 2 - 10;
  const outStartY = -((dataBits - 1) * PIN_SPACING) / 2 - 10;
  return {
    height,
    addrY: (i: number) => leftStartY + i * PIN_SPACING,
    dataInY: (i: number) => leftStartY + (addrBits + 1 + i) * PIN_SPACING,
    dataOutY: (i: number) => outStartY + i * PIN_SPACING,
  };
}

function RAMComponent({ x, y, mode, context }: DeviceComponentProps) {
  const addrBits = (context.config.get("addrBits") ?? 4) as number;
  const dataBits = (context.config.get("dataBits") ?? DEFAULT_DATA_BITS) as number;
  const { height, addrY, dataInY, dataOutY } = geometry(addrBits, dataBits);

  // Control pins
  const weValue = getRawInput(context.input, context.pinConfig, "WE");
  const oeValue = getRawInput(context.input, context.pinConfig, "OE");
  const weOpts = context.pinConfig.get("WE") ?? {};
  const oeOpts = context.pinConfig.get("OE") ?? {};

  // Address pins
  const addrPins = [];
  for (let i = 0; i < addrBits; i++) {
    const pinY = addrY(i);
    const value = getRawInput(context.input, context.pinConfig, `A${i}`);
    const opts = context.pinConfig.get(`A${i}`) ?? {};
    addrPins.push({ index: i, pinY, value, opts });
  }

  // Data input pins
  const dinPins = [];
  for (let i = 0; i < dataBits; i++) {
    const pinY = dataInY(i);
    const value = getRawInput(context.input, context.pinConfig, `D${i}`);
    const opts = context.pinConfig.get(`D${i}`) ?? {};
    dinPins.push({ index: i, pinY, value, opts });
  }

  // Data output pins
  const doutPins = [];
  for (let i = 0; i < dataBits; i++) {
    const pinY = dataOutY(i);
    const value = context.output.get(`Q${i}`);
    const opts = context.pinConfig.get(`Q${i}`) ?? {};
    doutPins.push({ index: i, pinY, value, opts });
  }

  const isActive = mode === "run" && oeValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.05)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Control pins (top) */}
      <InputPinLine wireX={BODY_WIDTH / 2 - 12} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={weOpts.inverted ?? false} terminated={weOpts.terminated ?? false} value={weValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 18} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">WE</text>

      <InputPinLine wireX={BODY_WIDTH / 2 + 12} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={oeOpts.inverted ?? false} terminated={oeOpts.terminated ?? false} value={oeValue} mode={mode} />
      <text x={BODY_WIDTH / 2 + 6} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">OE</text>

      {/* Address pins (left side, top) */}
      {addrPins.map(({ index, pinY, value, opts }) => (
        <g key={`A${index}`}>
          <InputPinLine wireX={-PIN_LENGTH} wireY={pinY} orientation="left" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={4} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">A{index}</text>
        </g>
      ))}

      {/* Data input pins (left side, bottom) */}
      {dinPins.map(({ index, pinY, value, opts }) => (
        <g key={`D${index}`}>
          <InputPinLine wireX={-PIN_LENGTH} wireY={pinY} orientation="left" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={4} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">D{index}</text>
        </g>
      ))}

      {/* Data output pins (right side) */}
      {doutPins.map(({ index, pinY, value, opts }) => (
        <g key={`Q${index}`}>
          <OutputPinLine bodyX={BODY_WIDTH} bodyY={pinY} orientation="right" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} openCollector={opts.openCollector ?? false}
            terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={BODY_WIDTH - 14} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">Q{index}</text>
        </g>
      ))}

      {/* Body */}
      <rect x={0} y={-height / 2} width={BODY_WIDTH} height={height}
        fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={height / 2 - 10} fill="white" fontSize={10} fontFamily="monospace" textAnchor="middle">
        RAM
      </text>
      <text x={BODY_WIDTH / 2} y={height / 2 - 22} fill="white" fontSize={7} fontFamily="monospace" textAnchor="middle" opacity={0.7}>
        {Math.pow(2, addrBits)}×{dataBits}
      </text>
    </g>
  );
}

export const RAM_DEFINITION: DeviceDefinition = {
  displayName: "RAM",
  description: "Random Access Memory with async read, sync write",
  isBasic: false,
  category: "memory",

  getLayout: (config) => {
    const addrBits = (config.get("addrBits") as number | undefined) ?? 4;
    const dataBits = (config.get("dataBits") as number | undefined) ?? DEFAULT_DATA_BITS;
    const { height, addrY, dataInY, dataOutY } = geometry(addrBits, dataBits);

    const pins: PinConfiguration = {
      WE: { x: BODY_WIDTH / 2 - 12, y: -height / 2 - PIN_LENGTH, direction: "input" },
      OE: { x: BODY_WIDTH / 2 + 12, y: -height / 2 - PIN_LENGTH, direction: "input" },
    };

    // Address pins
    for (let i = 0; i < addrBits; i++) {
      pins[`A${i}`] = { x: -PIN_LENGTH, y: addrY(i), direction: "input" };
    }

    // Data input pins
    for (let i = 0; i < dataBits; i++) {
      pins[`D${i}`] = { x: -PIN_LENGTH, y: dataInY(i), direction: "input" };
    }

    // Data output pins
    for (let i = 0; i < dataBits; i++) {
      pins[`Q${i}`] = { x: BODY_WIDTH + PIN_LENGTH, y: dataOutY(i), direction: "output", initiator: false };
    }

    return { width: BODY_WIDTH, height, pins };
  },

  getInitialConfig: () => ({
    addrBits: 4,  // 16 addresses
    dataBits: DEFAULT_DATA_BITS,
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    addrBits: { type: "integer", min: 2, max: 6, label: "Address Bits", description: "2^N memory locations" },
    dataBits: { type: "integer", min: 1, max: 8, label: "Data Bits" },
  }),

  getInitialState: () => ({
    memory: {} as Record<number, number>,
    prevWE: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const addrBits = (context.config.get("addrBits") ?? 4) as number;
    const dataBits = (context.config.get("dataBits") ?? DEFAULT_DATA_BITS) as number;
    const maxAddr = (1 << addrBits) - 1;
    const dataMask = (1 << dataBits) - 1;

    const we = getSingleInput(context.input, "WE");
    const oe = getSingleInput(context.input, "OE");
    const prevWE = context.state.get("prevWE") as LogicValue;
    const memory = { ...(context.state.get("memory") as Record<number, number> ?? {}) };

    // Calculate address
    let addr = 0;
    let addrValid = true;
    for (let i = 0; i < addrBits; i++) {
      const a = getSingleInput(context.input, `A${i}`);
      if (a === undefined || a === null) {
        addrValid = false;
        break;
      }
      if (a === true) addr |= 1 << i;
    }

    // Write on WE rising edge
    if (addrValid && isRisingEdge(prevWE, we)) {
      let data = 0;
      for (let i = 0; i < dataBits; i++) {
        const d = getSingleInput(context.input, `D${i}`);
        if (d === true) data |= 1 << i;
      }
      memory[addr] = data & dataMask;
    }

    // Read (async)
    const output: Record<string, LogicValue> = {};
    if (!addrValid) {
      for (let i = 0; i < dataBits; i++) {
        output[`Q${i}`] = undefined;
      }
    } else if (oe !== true) {
      // Output disabled - high-Z
      for (let i = 0; i < dataBits; i++) {
        output[`Q${i}`] = null;
      }
    } else {
      const data = memory[addr] ?? 0;
      for (let i = 0; i < dataBits; i++) {
        output[`Q${i}`] = ((data >> i) & 1) === 1;
      }
    }

    return [{ ticks: 0, output, state: { memory, prevWE: we } }];
  },

  Component: RAMComponent,

  testCases: {
    sequences: [
      {
        description: "Write and read back data",
        config: { addrBits: 2, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { WE: false, OE: true, A0: false, A1: false, D0: true, D1: true, D2: false, D3: false } },
          { tick: 1, inputs: { WE: true, OE: true, A0: false, A1: false, D0: true, D1: true, D2: false, D3: false } },
          { tick: 2, inputs: { WE: false, OE: true, A0: false, A1: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: true, Q2: false, Q3: false } },
        ],
      },
      {
        description: "OE=LOW produces high-Z outputs",
        config: { addrBits: 2, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { WE: false, OE: false, A0: false, A1: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: null, Q1: null, Q2: null, Q3: null } },
        ],
      },
      {
        description: "Write to different addresses",
        config: { addrBits: 2, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { WE: false, OE: true, A0: false, A1: false, D0: true, D1: false, D2: false, D3: false } },
          { tick: 1, inputs: { WE: true, OE: true, A0: false, A1: false, D0: true, D1: false, D2: false, D3: false } },
          { tick: 2, inputs: { WE: false, OE: true, A0: true, A1: false, D0: false, D1: true, D2: false, D3: false } },
          { tick: 3, inputs: { WE: true, OE: true, A0: true, A1: false, D0: false, D1: true, D2: false, D3: false } },
          { tick: 4, inputs: { WE: false, OE: true, A0: false, A1: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: false, Q3: false } },
          { tick: 5, inputs: { WE: false, OE: true, A0: true, A1: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: true, Q2: false, Q3: false } },
        ],
      },
      {
        description: "Unwritten address reads as zero",
        config: { addrBits: 2, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { WE: false, OE: true, A0: true, A1: true, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "RAM Demo",
    description: "16×4 RAM. Set the address on the upper switches and the word on the lower, and press the button to pulse WE and write it. OE is HIGH, so the word at the address shows on Q.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 30, y: 60, config: { switchCount: 4 } },
        { id: "D1", type: "DIP_SWITCH", x: 30, y: 250, config: { switchCount: 4 } },
        { id: "D2", type: "VCC", x: 130, y: 20 },
        { id: "D3", type: "VCC", x: 247, y: 12 },
        { id: "D4", type: "RAM", x: 200, y: 200, config: { addrBits: 4, dataBits: 4 } },
        { id: "D5", type: "LED", x: 340, y: 140 },
        { id: "D6", type: "LED", x: 340, y: 180 },
        // WE is pulsed by the button; released, the button drives nothing and the pull-down holds WE LOW
        { id: "D7", type: "PUSH_BUTTON", x: 140, y: 35 },
        { id: "D8", type: "PULL_DOWN_RESISTOR", x: 295, y: 50 },
      ],
      connections: [
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D7", pinName: "A" } },
        { from: { deviceId: "D7", pinName: "B" }, to: { deviceId: "D4", pinName: "WE" } },
        { from: { deviceId: "D8", pinName: "IO" }, to: { deviceId: "D4", pinName: "WE" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "OE" } },
        // The upper bank sets the address and the lower the word: they were on the sheet and wired to nothing
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D4", pinName: "A0" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D4", pinName: "A1" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D4", pinName: "A2" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D4", pinName: "A3" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D4", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D4", pinName: "D1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D4", pinName: "D2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D4", pinName: "D3" } },
        { from: { deviceId: "D4", pinName: "Q0" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "Q1" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
