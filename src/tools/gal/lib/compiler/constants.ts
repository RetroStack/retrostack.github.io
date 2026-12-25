/**
 * GAL COMPILER CONSTANTS
 * ======================
 *
 * This file contains all the fixed constants and lookup tables needed
 * for GAL compilation. These values define the physical characteristics
 * of each GAL chip type and how pins map to the fuse matrix.
 *
 * UNDERSTANDING THE FUSE MATRIX
 * -----------------------------
 * A GAL chip contains a programmable AND-OR array implemented as a
 * matrix of fuses. Each fuse can be intact (1) or blown (0).
 *
 * - Rows represent product terms (AND gates)
 * - Columns represent input signals and their complements
 * - An intact fuse means that input is part of the product term
 * - A blown fuse means that input is not used in that term
 *
 * Example: A product term A * /B would have:
 * - Intact fuse at column for "A"
 * - Intact fuse at column for "/B" (complement of B)
 * - Blown fuses at all other columns in that row
 */

import type { GalType, GalChipConfig, OLMCConfig, OLMCPinType, OperatingMode, PinInfo, TristateControl } from './types';

// ============================================================================
// What the views print for the compiler's values
// ============================================================================
// The pin table, the tooltips and the hover panel read from these: they
// printed the values as the compiler spells them ("Mode: MODE3", "Type:
// REGOUT"). Agents are still given the values themselves.

export const MODE_LABELS: Readonly<Record<OperatingMode, string>> = {
  MODE1: 'Mode 1 (Simple)',
  MODE2: 'Mode 2 (Complex)',
  MODE3: 'Mode 3 (Registered)',
};

/** What a macrocell is configured as. */
export const PIN_TYPE_LABELS: Readonly<Record<OLMCPinType, string>> = {
  NOTUSED: 'Not used',
  INPUT: 'Input',
  COMOUT: 'Combinational output',
  TRIOUT: 'Tristate output',
  REGOUT: 'Registered output',
  COM_TRI_OUT: 'Combinational or tristate output',
};

/** How a macrocell's output is enabled. */
export const TRICON_LABELS: Readonly<Record<TristateControl, string>> = {
  NONE: 'None',
  DEFINED: 'Enable equation (.E)',
  VCC: 'Always enabled',
  GND: 'Always disabled',
  PRODUCT_TERM: 'Product term',
};

/** What a pin of the package is, as the pin table, the chip diagram and its legend call it. */
export const PIN_KIND_LABELS: Readonly<Record<PinInfo['type'], string>> = {
  INPUT: 'Input',
  OUTPUT: 'Output',
  CLOCK: 'Clock',
  OE: '/OE',
  GND: 'GND',
  VCC: 'VCC',
  NC: 'NC',
};

/**
 * GAL16V8 FUSE LOCATIONS
 * ----------------------
 * The GAL16V8 has 2194 total fuses:
 * - Fuses 0-2047: AND-OR matrix (64 rows x 32 columns)
 * - Fuses 2048-2055: XOR bits (output polarity)
 * - Fuses 2056-2119: Signature (64 bits)
 * - Fuses 2120-2127: AC1 bits (architecture control)
 * - Fuses 2128-2191: PT bits (product term disable)
 * - Fuse 2192: SYN bit (mode selection)
 * - Fuse 2193: AC0 bit (mode selection)
 */
export const XOR16 = 2048;
export const SIG16 = 2056;
export const AC116 = 2120;
export const PT16 = 2128;
export const SYN16 = 2192;
export const AC016 = 2193;
export const NUMOFFUSES16 = 2194;

/**
 * GAL20V8 FUSE LOCATIONS
 * Similar layout to GAL16V8 but with more fuses for extra pins.
 */
export const XOR20 = 2560;
export const SIG20 = 2568;
export const AC120 = 2632;
export const PT20 = 2640;
export const SYN20 = 2704;
export const AC020 = 2705;
export const NUMOFFUSES20 = 2706;

/**
 * GAL22V10 FUSE LOCATIONS
 * The 22V10 has a different architecture with variable-size OLMCs.
 */
export const LOGIC22V10_SIZE = 5808;
export const XOR22V10 = 5808;
export const SIG22V10 = 5828;
export const NUMOFFUSES22V10 = 5892;

/**
 * GAL20RA10 FUSE LOCATIONS
 * Similar to 22V10 but with per-OLMC clock control.
 */
export const LOGIC20RA10_SIZE = 3200;
export const XOR20RA10 = 3200;
export const SIG20RA10 = 3210;
export const NUMOFFUSES20RA10 = 3274;

/**
 * Size constants for various bit fields.
 */
export const LOGIC16_SIZE = 2048;
export const LOGIC20_SIZE = 2560;
export const ROW_SIZE_16V8 = 64;    // 64 rows in the matrix
export const ROW_SIZE_20V8 = 64;
export const ROW_SIZE_22V10 = 132;  // Variable rows per OLMC, but 132 total
export const ROW_SIZE_20RA10 = 80;  // 80 rows total

export const SIG_SIZE = 64;         // Signature is always 64 bits
export const AC1_SIZE = 8;
export const PT_SIZE = 64;

/**
 * Maximum fuse column addresses (0-based, so add 1 for count).
 * Each column represents an input signal (true or complement).
 */
export const MAX_FUSE_ADR16 = 31;      // 32 columns
export const MAX_FUSE_ADR20 = 39;      // 40 columns
export const MAX_FUSE_ADR22V10 = 43;   // 44 columns
export const MAX_FUSE_ADR20RA10 = 39;  // 40 columns

/**
 * PIN-TO-FUSE MAPPING TABLES
 * ==========================
 *
 * These arrays map each physical pin to its column position in the fuse matrix.
 * The value is the column number for the TRUE form of the signal.
 * Add 1 to get the column for the COMPLEMENT (negated) form.
 *
 * A value of -1 means that pin cannot be used as an input in that mode
 * (e.g., power pins, or pins dedicated to other functions).
 *
 * GAL16V8 has three operating modes, each with different pin capabilities:
 */

/**
 * GAL16V8 Mode 1 (Simple Mode): All OLMCs are combinational outputs.
 *
 * Pin layout (20-pin DIP):
 *   Pin 1: Clock/Input    Pin 20: VCC
 *   Pin 2-9: Inputs       Pin 19-12: OLMC outputs
 *   Pin 10: GND           Pin 11: Input or /OE
 */
export const PIN_TO_FUSE_16V8_MODE1: number[] = [
  2,   // Pin 1:  input, columns 2-3
  0,   // Pin 2:  input, columns 0-1
  4,   // Pin 3:  input, columns 4-5
  8,   // Pin 4:  input, columns 8-9
  12,  // Pin 5:  input, columns 12-13
  16,  // Pin 6:  input, columns 16-17
  20,  // Pin 7:  input, columns 20-21
  24,  // Pin 8:  input, columns 24-25
  28,  // Pin 9:  input, columns 28-29
  -1,  // Pin 10: GND (not usable as input)
  30,  // Pin 11: input, columns 30-31
  26,  // Pin 12: OLMC, feedback columns 26-27
  22,  // Pin 13: OLMC, feedback columns 22-23
  18,  // Pin 14: OLMC, feedback columns 18-19
  -1,  // Pin 15: OLMC (no feedback in mode 1)
  -1,  // Pin 16: OLMC (no feedback in mode 1)
  14,  // Pin 17: OLMC, feedback columns 14-15
  10,  // Pin 18: OLMC, feedback columns 10-11
  6,   // Pin 19: OLMC, feedback columns 6-7
  -1,  // Pin 20: VCC (not usable as input)
];

/**
 * GAL16V8 Mode 2 (Complex Mode): Tristate outputs with individual enables.
 *
 * In this mode, pins 15 and 16 can be configured as inputs,
 * but pins 12 and 19 cannot (they're always outputs).
 */
export const PIN_TO_FUSE_16V8_MODE2: number[] = [
  2, 0, 4, 8, 12, 16, 20, 24, 28, -1,
  30, -1, 26, 22, 18, 14, 10, 6, -1, -1,
];

/**
 * GAL16V8 Mode 3 (Registered Mode): Supports D flip-flop outputs.
 *
 * In this mode:
 * - Pin 1 is dedicated clock input (cannot be used as general input)
 * - Pin 11 is dedicated /OE (output enable, active low)
 */
export const PIN_TO_FUSE_16V8_MODE3: number[] = [
  -1,  // Pin 1:  dedicated clock
  0, 4, 8, 12, 16, 20, 24, 28, -1,
  -1,  // Pin 11: dedicated /OE
  30, 26, 22, 18, 14, 10, 6, 2, -1,
];

/**
 * GAL20V8 Mode mappings (24-pin version of GAL16V8).
 */
export const PIN_TO_FUSE_20V8_MODE1: number[] = [
  2, 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, -1,
  38, 34, 30, 26, 22, -1, -1, 18, 14, 10, 6, -1,
];

export const PIN_TO_FUSE_20V8_MODE2: number[] = [
  2, 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, -1,
  38, 34, -1, 30, 26, 22, 18, 14, 10, -1, 6, -1,
];

export const PIN_TO_FUSE_20V8_MODE3: number[] = [
  -1, 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, -1,
  -1, 38, 34, 30, 26, 22, 18, 14, 10, 6, 2, -1,
];

/**
 * GAL22V10 Pin-to-Fuse mapping.
 *
 * The 22V10 has a fixed architecture (no modes), with 10 OLMCs
 * having variable numbers of product terms (9 to 16 each).
 */
export const PIN_TO_FUSE_22V10: number[] = [
  0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, -1,
  42, 38, 34, 30, 26, 22, 18, 14, 10, 6, 2, -1,
];

/**
 * GAL20RA10 Pin-to-Fuse mapping.
 *
 * Similar to 22V10 but with per-OLMC clock, async reset, and preset.
 * Pins 1 and 13 are reserved for /PL (preload) and /OE.
 */
export const PIN_TO_FUSE_20RA10: number[] = [
  -1, 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, -1,
  -1, 38, 34, 30, 26, 22, 18, 14, 10, 6, 2, -1,
];

/**
 * OLMC ROW MAPPING TABLES
 * =======================
 *
 * These arrays map OLMC numbers to their starting row in the fuse matrix.
 * Each OLMC has a contiguous block of rows (product terms) assigned to it.
 */

/**
 * GAL16V8/GAL20V8: Each OLMC has 8 product terms.
 * OLMC 0 (pin 19/22) starts at row 56, OLMC 7 (pin 12/15) starts at row 0.
 * OLMCs are numbered in reverse order from pins.
 */
export const TO_OLMC_16V8_20V8: number[] = [56, 48, 40, 32, 24, 16, 8, 0];
const OLMC_SIZE_16V8_20V8: number[] = [8, 8, 8, 8, 8, 8, 8, 8];

/**
 * GAL22V10: Variable product terms per OLMC.
 *
 * The 22V10 has 10 OLMCs with different sizes:
 * - OLMCs 0,9: 9 product terms each
 * - OLMCs 1,8: 11 product terms each
 * - OLMCs 2,7: 13 product terms each
 * - OLMCs 3,6: 15 product terms each
 * - OLMCs 4,5: 16 product terms each
 *
 * Plus 2 "pseudo-OLMCs" for AR (async reset) and SP (sync preset):
 * - OLMC 10: AR (1 product term at row 0)
 * - OLMC 11: SP (1 product term at row 131)
 */
export const TO_OLMC_22V10: number[] = [
  122,  // OLMC 0: rows 122-130 (9 terms)
  111,  // OLMC 1: rows 111-121 (11 terms)
  98,   // OLMC 2: rows 98-110 (13 terms)
  83,   // OLMC 3: rows 83-97 (15 terms)
  66,   // OLMC 4: rows 66-82 (17 terms)
  49,   // OLMC 5: rows 49-65 (17 terms)
  34,   // OLMC 6: rows 34-48 (15 terms)
  21,   // OLMC 7: rows 21-33 (13 terms)
  10,   // OLMC 8: rows 10-20 (11 terms)
  1,    // OLMC 9: rows 1-9 (9 terms)
  0,    // OLMC 10 (AR): row 0 (1 term)
  131,  // OLMC 11 (SP): row 131 (1 term)
];

/**
 * GAL22V10 OLMC sizes (number of product terms).
 * Includes the pseudo-OLMCs for AR and SP.
 */
export const OLMC_SIZE_22V10: number[] = [
  9,   // OLMC 0
  11,  // OLMC 1
  13,  // OLMC 2
  15,  // OLMC 3
  17,  // OLMC 4
  17,  // OLMC 5
  15,  // OLMC 6
  13,  // OLMC 7
  11,  // OLMC 8
  9,   // OLMC 9
  1,   // OLMC 10 (AR)
  1,   // OLMC 11 (SP)
];

/**
 * GAL20RA10: Each OLMC has 8 rows, but organized differently.
 *
 * Each OLMC's 8 rows are divided:
 * - Row 0: Output enable (.E)
 * - Row 1: Clock (.CLK)
 * - Row 2: Async reset (.ARST)
 * - Row 3: Async preset (.APRST)
 * - Rows 4-7: Output equation (4 product terms)
 */
export const TO_OLMC_20RA10: number[] = [
  72, 64, 56, 48, 40, 32, 24, 16, 8, 0,
];
const OLMC_SIZE_20RA10: number[] = [8, 8, 8, 8, 8, 8, 8, 8, 8, 8];

/**
 * Pseudo-OLMC numbers for AR and SP on GAL22V10.
 * These are used internally to treat AR/SP equations like regular OLMCs.
 */
export const DUMMY_OLMC_AR = 10;  // "Pin 24" internally
export const DUMMY_OLMC_SP = 11;  // "Pin 25" internally

/**
 * Special pin number for NC (Not Connected).
 */
export const NC_PIN = 30;

/**
 * Chips without operating modes have a single pin-to-fuse table; present it
 * under every mode so the lookup needs no special case.
 */
function sameForAllModes(
  table: readonly number[]
): Readonly<Record<OperatingMode, readonly number[]>> {
  return { MODE1: table, MODE2: table, MODE3: table };
}

/**
 * CHIP CONFIGURATIONS
 * ===================
 *
 * One entry per GAL type. Everything the compiler needs to know about a
 * chip's geometry lives here; the pipeline stages read these fields instead
 * of branching on the chip type.
 */
const CHIP_CONFIGS: Record<GalType, GalChipConfig> = {
  GAL16V8: {
    type: 'GAL16V8',
    numPins: 20,
    numOLMCs: 8,
    firstOLMCPin: 12,
    numFuses: NUMOFFUSES16,
    numColumns: MAX_FUSE_ADR16 + 1,
    rowSize: ROW_SIZE_16V8,
    logicSize: LOGIC16_SIZE,
    xorAddress: XOR16,
    signatureAddress: SIG16,
    archBits: { ac1: AC116, pt: PT16, syn: SYN16, ac0: AC016 },
    interleavesS1: false,
    pseudoOlmcs: null,
    perOlmcAsyncControls: false,
    olmcRows: TO_OLMC_16V8_20V8,
    olmcSizes: OLMC_SIZE_16V8_20V8,
    reservedInputPins: [
      { mode: 'MODE2', pins: [12, 19], errorCode: 20 },
      { mode: 'MODE3', pins: [1, 11], errorCode: 26 },
    ],
    mode2ForcingPins: [15, 16],
    oePin: 11,
    pinToFuse: {
      MODE1: PIN_TO_FUSE_16V8_MODE1,
      MODE2: PIN_TO_FUSE_16V8_MODE2,
      MODE3: PIN_TO_FUSE_16V8_MODE3,
    },
  },
  GAL20V8: {
    type: 'GAL20V8',
    numPins: 24,
    numOLMCs: 8,
    firstOLMCPin: 15,
    numFuses: NUMOFFUSES20,
    numColumns: MAX_FUSE_ADR20 + 1,
    rowSize: ROW_SIZE_20V8,
    logicSize: LOGIC20_SIZE,
    xorAddress: XOR20,
    signatureAddress: SIG20,
    archBits: { ac1: AC120, pt: PT20, syn: SYN20, ac0: AC020 },
    interleavesS1: false,
    pseudoOlmcs: null,
    perOlmcAsyncControls: false,
    olmcRows: TO_OLMC_16V8_20V8,
    olmcSizes: OLMC_SIZE_16V8_20V8,
    reservedInputPins: [
      { mode: 'MODE2', pins: [15, 22], errorCode: 21 },
      { mode: 'MODE3', pins: [1, 13], errorCode: 27 },
    ],
    mode2ForcingPins: [18, 19],
    oePin: 13,
    pinToFuse: {
      MODE1: PIN_TO_FUSE_20V8_MODE1,
      MODE2: PIN_TO_FUSE_20V8_MODE2,
      MODE3: PIN_TO_FUSE_20V8_MODE3,
    },
  },
  GAL22V10: {
    type: 'GAL22V10',
    numPins: 24,
    numOLMCs: 10,
    firstOLMCPin: 14,
    numFuses: NUMOFFUSES22V10,
    numColumns: MAX_FUSE_ADR22V10 + 1,
    rowSize: ROW_SIZE_22V10,
    logicSize: LOGIC22V10_SIZE,
    xorAddress: XOR22V10,
    signatureAddress: SIG22V10,
    archBits: null,
    interleavesS1: true,
    pseudoOlmcs: { ar: DUMMY_OLMC_AR, sp: DUMMY_OLMC_SP },
    perOlmcAsyncControls: false,
    olmcRows: TO_OLMC_22V10,
    olmcSizes: OLMC_SIZE_22V10,
    reservedInputPins: [],
    mode2ForcingPins: [],
    oePin: null,
    pinToFuse: sameForAllModes(PIN_TO_FUSE_22V10),
  },
  GAL20RA10: {
    type: 'GAL20RA10',
    numPins: 24,
    numOLMCs: 10,
    firstOLMCPin: 14,
    numFuses: NUMOFFUSES20RA10,
    numColumns: MAX_FUSE_ADR20RA10 + 1,
    rowSize: ROW_SIZE_20RA10,
    logicSize: LOGIC20RA10_SIZE,
    xorAddress: XOR20RA10,
    signatureAddress: SIG20RA10,
    archBits: null,
    interleavesS1: false,
    pseudoOlmcs: null,
    perOlmcAsyncControls: true,
    olmcRows: TO_OLMC_20RA10,
    olmcSizes: OLMC_SIZE_20RA10,
    reservedInputPins: [
      { mode: 'ALL', pins: [1], errorCode: 37 },
      { mode: 'ALL', pins: [13], errorCode: 38 },
    ],
    mode2ForcingPins: [],
    oePin: null,
    pinToFuse: sameForAllModes(PIN_TO_FUSE_20RA10),
  },
};

/**
 * Get chip configuration for a given GAL type.
 */
export function getChipConfig(galType: GalType): GalChipConfig {
  return CHIP_CONFIGS[galType];
}

/**
 * Get the pin-to-fuse mapping array for a given GAL type and mode.
 */
export function getPinToFuseMapping(
  galType: GalType,
  mode?: OperatingMode
): readonly number[] {
  return getChipConfig(galType).pinToFuse[mode ?? 'MODE1'];
}

/**
 * Get the OLMC row mapping for a given GAL type.
 */
export function getOLMCRowMapping(galType: GalType): readonly number[] {
  return getChipConfig(galType).olmcRows;
}

/**
 * Get the number of product terms for an OLMC.
 */
export function getOLMCSize(galType: GalType, olmcIndex: number): number {
  return getChipConfig(galType).olmcSizes[olmcIndex];
}

/**
 * Row offsets inside an OLMC on chips with per-OLMC control rows: the four
 * control terms come first, the output terms start at OUTPUT_ROW_OFFSET.
 */
export type ControlSuffix = 'E' | 'CLK' | 'ARST' | 'APRST';
export const CONTROL_ROW_OFFSETS: Readonly<Record<ControlSuffix, number>> = {
  E: 0,
  CLK: 1,
  ARST: 2,
  APRST: 3,
};
export const OUTPUT_ROW_OFFSET = 4;

const PER_OLMC_CONTROL_ROWS: readonly ControlSuffix[] = ['E', 'CLK', 'ARST', 'APRST'];
const ENABLE_ROW: readonly ControlSuffix[] = ['E'];
const NO_CONTROL_ROWS: readonly ControlSuffix[] = [];

/**
 * Whether an OLMC's first row is its enable term rather than an output
 * term. It is not in mode 1 (outputs are always driven), not for a
 * registered output in mode 3 (enabled by the dedicated /OE pin), and not
 * for the AR/SP pseudo-OLMCs (a single product term each).
 */
export function hasEnableRow(
  galType: GalType,
  mode: OperatingMode | undefined,
  olmcIndex: number,
  pinType: OLMCPinType
): boolean {
  const pseudo = getChipConfig(galType).pseudoOlmcs;
  if (pseudo !== null && (olmcIndex === pseudo.ar || olmcIndex === pseudo.sp)) {
    return false;
  }
  if (mode === 'MODE1') {
    return false;
  }
  return !(mode === 'MODE3' && pinType === 'REGOUT');
}

/**
 * The control terms an OLMC's first rows hold, in row order; the rows after
 * them are the product terms of its output. The generator places equations
 * by this, and whatever reads a fuse matrix back has to tell the two kinds
 * of row apart by it: a control row is no term of the output.
 */
export function controlRows(
  galType: GalType,
  mode: OperatingMode | undefined,
  olmcIndex: number,
  pinType: OLMCPinType
): readonly ControlSuffix[] {
  if (getChipConfig(galType).perOlmcAsyncControls) {
    return PER_OLMC_CONTROL_ROWS;
  }
  return hasEnableRow(galType, mode, olmcIndex, pinType) ? ENABLE_ROW : NO_CONTROL_ROWS;
}

/**
 * Create initial OLMC configuration array.
 */
export function createInitialOLMCConfigs(numOLMCs: number): OLMCConfig[] {
  return Array.from({ length: numOLMCs }, (): OLMCConfig => ({
    active: 'LOW',
    pinType: 'NOTUSED',
    triCon: 'NONE',
    hasClock: false,
    hasARST: false,
    hasAPRST: false,
    hasFeedback: false,
  }));
}
