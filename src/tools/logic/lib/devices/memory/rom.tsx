"use client";

/**
 * ROM (Read-Only Memory) device definition
 * Configurable address width and data width
 * Contents set via configuration (hex string)
 * Async read output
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
import { getRawInput, getSingleInput } from "@/tools/logic/lib/utils";

const PIN_LENGTH = 20;
/**
 * The data width where the config names none. One value for the drawing, the
 * layout and compute: the first two fell back to 8 and the last to 4.
 */
const DEFAULT_DATA_BITS = 4;
const PIN_SPACING = 16;
const BODY_WIDTH = 70;
const MIN_HEIGHT = 100;

function calculateHeight(addrBits: number, dataBits: number): number {
  const addrHeight = addrBits * PIN_SPACING;
  const dataHeight = dataBits * PIN_SPACING;
  const needed = Math.max(addrHeight, dataHeight) + PIN_SPACING * 2;
  return Math.max(MIN_HEIGHT, needed);
}

/**
 * Parse hex string to memory contents
 * Format: "00 01 02 03..." or "00,01,02,03..." or "00010203..."
 *
 * Separated values are one to an address, each kept to the data width's low
 * bits. Only a string with no separator in it is cut into pieces of the data
 * width. The separators used to be stripped first and everything cut, so
 * "0 1 2 3" at 8 data bits read 0x01 at address 0 and 0x23 at address 1.
 */
function parseHexContents(hexString: string, dataBits: number): number[] {
  // Space or a comma around the whole is not a separator between values
  const text = (hexString ?? "").replace(/^[,\s]+|[,\s]+$/g, "");
  if (!text) return [];

  const charsPerValue = Math.ceil(dataBits / 4);
  const mask = (1 << dataBits) - 1;
  const pieces = /[,\s]/.test(text) ? text.split(/[,\s]+/) : (text.match(new RegExp(`.{1,${charsPerValue}}`, "g")) ?? []);

  const result: number[] = [];
  for (const piece of pieces) {
    const value = parseInt(piece, 16);
    if (!isNaN(value)) {
      result.push(value & mask);
    }
  }

  return result;
}

function ROMComponent({ x, y, mode, context }: DeviceComponentProps) {
  const addrBits = (context.config.get("addrBits") ?? 4) as number;
  const dataBits = (context.config.get("dataBits") ?? DEFAULT_DATA_BITS) as number;
  const height = calculateHeight(addrBits, dataBits);

  const addrStartY = -((addrBits - 1) * PIN_SPACING) / 2;
  const dataStartY = -((dataBits - 1) * PIN_SPACING) / 2;

  // OE pin
  const oeValue = getRawInput(context.input, context.pinConfig, "OE");
  const oeOpts = context.pinConfig.get("OE") ?? {};

  // Address pins
  const addrPins = [];
  for (let i = 0; i < addrBits; i++) {
    const pinY = addrStartY + i * PIN_SPACING;
    const value = getRawInput(context.input, context.pinConfig, `A${i}`);
    const opts = context.pinConfig.get(`A${i}`) ?? {};
    addrPins.push({ index: i, pinY, value, opts });
  }

  // Data output pins
  const doutPins = [];
  for (let i = 0; i < dataBits; i++) {
    const pinY = dataStartY + i * PIN_SPACING;
    const value = context.output.get(`Q${i}`);
    const opts = context.pinConfig.get(`Q${i}`) ?? {};
    doutPins.push({ index: i, pinY, value, opts });
  }

  const isActive = mode === "run" && oeValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.05)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* OE pin (top) */}
      <InputPinLine wireX={BODY_WIDTH / 2} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={oeOpts.inverted ?? false} terminated={oeOpts.terminated ?? false} value={oeValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 8} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">OE</text>

      {/* Address pins (left side) */}
      {addrPins.map(({ index, pinY, value, opts }) => (
        <g key={`A${index}`}>
          <InputPinLine wireX={-PIN_LENGTH} wireY={pinY} orientation="left" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={4} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">A{index}</text>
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
        ROM
      </text>
      <text x={BODY_WIDTH / 2} y={height / 2 - 22} fill="white" fontSize={7} fontFamily="monospace" textAnchor="middle" opacity={0.7}>
        {Math.pow(2, addrBits)}×{dataBits}
      </text>
    </g>
  );
}

export const ROM_DEFINITION: DeviceDefinition = {
  displayName: "ROM",
  description: "Read-Only Memory with configurable contents",
  isBasic: false,
  category: "memory",

  getLayout: (config) => {
    const addrBits = (config.get("addrBits") as number | undefined) ?? 4;
    const dataBits = (config.get("dataBits") as number | undefined) ?? DEFAULT_DATA_BITS;
    const height = calculateHeight(addrBits, dataBits);
    const addrStartY = -((addrBits - 1) * PIN_SPACING) / 2;
    const dataStartY = -((dataBits - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {
      OE: { x: BODY_WIDTH / 2, y: -height / 2 - PIN_LENGTH, direction: "input" },
    };

    // Address pins
    for (let i = 0; i < addrBits; i++) {
      pins[`A${i}`] = { x: -PIN_LENGTH, y: addrStartY + i * PIN_SPACING, direction: "input" };
    }

    // Data output pins
    for (let i = 0; i < dataBits; i++) {
      pins[`Q${i}`] = { x: BODY_WIDTH + PIN_LENGTH, y: dataStartY + i * PIN_SPACING, direction: "output", initiator: false };
    }

    return { width: BODY_WIDTH, height, pins };
  },

  getInitialConfig: () => ({
    addrBits: 4,  // 16 addresses
    dataBits: DEFAULT_DATA_BITS,
    contents: "0 1 2 3 4 5 6 7 8 9 A B C D E F",  // Default: address = data
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    addrBits: { type: "integer", min: 2, max: 6, label: "Address Bits", description: "2^N memory locations" },
    dataBits: { type: "integer", min: 1, max: 8, label: "Data Bits" },
    contents: { type: "string", label: "Contents (hex)", description: "Space or comma separated hex values" },
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const addrBits = (context.config.get("addrBits") ?? 4) as number;
    const dataBits = (context.config.get("dataBits") ?? DEFAULT_DATA_BITS) as number;
    const contents = (context.config.get("contents") ?? "") as string;
    const oe = getSingleInput(context.input, "OE");

    // Parse ROM contents
    const memory = parseHexContents(contents, dataBits);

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

    // Read output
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
      const data = addr < memory.length ? memory[addr] : 0;
      for (let i = 0; i < dataBits; i++) {
        output[`Q${i}`] = ((data >> i) & 1) === 1;
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: ROMComponent,

  testCases: {
    sequences: [
      {
        description: "Read address 0 returns first value",
        config: { addrBits: 2, dataBits: 4, contents: "5 A 3 F" },
        steps: [
          { tick: 0, inputs: { OE: true, A0: false, A1: false }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "Read address 1 returns second value",
        config: { addrBits: 2, dataBits: 4, contents: "5 A 3 F" },
        steps: [
          { tick: 0, inputs: { OE: true, A0: true, A1: false }, expectedOutputs: { Q0: false, Q1: true, Q2: false, Q3: true } },
        ],
      },
      {
        description: "OE=LOW produces high-Z outputs",
        config: { addrBits: 2, dataBits: 4, contents: "5 A 3 F" },
        steps: [
          { tick: 0, inputs: { OE: false, A0: false, A1: false }, expectedOutputs: { Q0: null, Q1: null, Q2: null, Q3: null } },
        ],
      },
      {
        description: "Separated values are one to an address at any data width",
        config: { addrBits: 2, dataBits: 8, contents: "0 1 2 3" },
        steps: [
          { tick: 0, inputs: { OE: true, A0: true, A1: false }, expectedOutputs: { Q0: true, Q1: false, Q2: false, Q3: false, Q4: false, Q5: false, Q6: false, Q7: false } },
        ],
      },
      {
        description: "Address beyond contents reads as zero",
        config: { addrBits: 2, dataBits: 4, contents: "5" },
        steps: [
          { tick: 0, inputs: { OE: true, A0: true, A1: true }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "ROM Demo",
    description: "16×4 ROM with contents 0-F. Address selects which value appears on output.",
    width: 350,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 60, y: 100, config: { switchCount: 4 } },
        { id: "D1", type: "VCC", x: 180, y: 40 },
        { id: "D2", type: "ROM", x: 170, y: 150, config: { addrBits: 4, dataBits: 4, contents: "0 1 2 3 4 5 6 7 8 9 A B C D E F" } },
        { id: "D3", type: "LED", x: 290, y: 100 },
        { id: "D4", type: "LED", x: 290, y: 140 },
        { id: "D5", type: "LED", x: 290, y: 180 },
        { id: "D6", type: "LED", x: 290, y: 220 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D2", pinName: "A0" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D2", pinName: "A1" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D2", pinName: "A2" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D2", pinName: "A3" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "OE" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
