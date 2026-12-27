/**
 * GAL COMPILER TYPE DEFINITIONS
 * =============================
 *
 * This file defines all the TypeScript types and interfaces used throughout
 * the GAL compiler. GAL (Generic Array Logic) devices are programmable logic
 * chips that implement boolean functions in hardware.
 *
 * The compiler takes a text description of logic equations and converts them
 * into a JEDEC file format that can be used by a device programmer to program
 * the physical GAL chip.
 */

/**
 * Supported GAL chip types.
 *
 * Each chip type has different characteristics:
 * - GAL16V8: 20 pins, 8 Output Logic Macro Cells (OLMCs), 2048 fuses
 * - GAL20V8: 24 pins, 8 OLMCs, 2560 fuses
 * - GAL22V10: 24 pins, 10 OLMCs with variable product terms, 5808 fuses
 * - GAL20RA10: 24 pins, 10 OLMCs with asynchronous controls, 3200 fuses
 */
export const GAL_TYPES = ['GAL16V8', 'GAL20V8', 'GAL22V10', 'GAL20RA10'] as const;
export type GalType = (typeof GAL_TYPES)[number];

/**
 * Token types recognized by the lexer.
 *
 * The lexer breaks the source code into these atomic units:
 * - GAL_TYPE: The chip declaration (e.g., "GAL16V8")
 * - IDENTIFIER: Pin names and signal names
 * - NC: "Not Connected" - unused pin marker
 * - GND: Ground pin (0V reference)
 * - VCC: Supply voltage pin (+5V)
 * - Operators: EQUALS (=), AND (*, &), OR (+, #), NOT (/, !)
 * - DOT: Period before suffix
 * - SUFFIX: Output modifiers (.T, .R, .E, .CLK, .ARST, .APRST)
 * - NEWLINE: Line separator (important for structure)
 * - DESCRIPTION: Marks start of comment section
 * - COMMENT: Comment text (after semicolon)
 * - AR: Asynchronous Reset (GAL22V10 only)
 * - SP: Synchronous Preset (GAL22V10 only)
 * - EOF: End of input
 */
export type TokenType =
  | 'GAL_TYPE'
  | 'SIGNATURE'
  | 'IDENTIFIER'
  | 'NC'
  | 'GND'
  | 'VCC'
  | 'EQUALS'
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'DOT'
  | 'SUFFIX'
  | 'NEWLINE'
  | 'DESCRIPTION'
  | 'AR'
  | 'SP'
  | 'EOF';

/**
 * A token is the smallest meaningful unit in the source code.
 * Each token tracks its position (line and column) for error reporting.
 */
export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
}

/**
 * Suffix types that can be applied to output pins.
 *
 * Suffixes modify how an OLMC behaves:
 * - T: Tristate output - can be high-impedance (disconnected)
 * - R: Registered output - value stored on clock edge
 * - E: Enable control - defines when tristate is enabled
 * - CLK: Clock signal for registered outputs (GAL20RA10)
 * - ARST: Asynchronous reset (GAL20RA10)
 * - APRST: Asynchronous preset (GAL20RA10)
 */
export type Suffix = 'T' | 'R' | 'E' | 'CLK' | 'ARST' | 'APRST';

/**
 * Pin declaration from the source file header.
 * The source file declares pins in order around the chip.
 */
export interface PinDeclaration {
  name: string;
  pinNumber: number;
  isNegated: boolean;  // true if declared with leading /
  /**
   * Where the name was written.
   *
   * A pin's number is not its line — the declarations sit two to a row — so
   * anything reporting a problem with a pin needs this to point at it. Errors 7
   * and 8 used to pass the pin number in as the line, which put "Line 20:" on an
   * eight-line file and sent the Monaco marker off the end of the document.
   */
  line: number;
  column: number;
}

/**
 * Reference to a pin in an equation.
 * Includes whether the pin is negated (inverted) in this usage.
 */
export interface PinReference {
  name: string;
  pinNumber: number;
  isNegated: boolean;
}

/**
 * AST node representing a product term (AND of signals).
 * In Boolean algebra: A * B * C (all must be true)
 */
export interface ProductTerm {
  type: 'product_term';
  factors: PinReference[];
}

/**
 * AST node representing a sum of product terms (OR of ANDs).
 * In Boolean algebra: (A * B) + (C * D)
 * This is the Sum-of-Products (SOP) form used by GAL chips.
 */
export interface SumOfProducts {
  type: 'sum_of_products';
  terms: ProductTerm[];
}

/**
 * Expression types that can appear on the right side of an equation.
 * Can be a single term or a sum of terms.
 */
export type Expression = ProductTerm | SumOfProducts;

/**
 * A complete equation assigning logic to an output pin.
 *
 * Example: Y.R = A * B + C * D
 * - output: Y
 * - suffix: R (registered)
 * - expression: (A AND B) OR (C AND D)
 */
export interface Equation {
  output: PinReference;
  suffix: Suffix | null;
  expression: Expression;
  line: number;
  /**
   * Where the equation starts on its line, and how long its output is as
   * written ("/Y" is two). An error about the equation as a whole is put
   * there: it was put at column 1, wherever the equation began.
   */
  column: number;
  length: number;
}

/**
 * Output polarity - whether the output is active-high or active-low.
 *
 * Active-low outputs are inverted: when the logic is "true",
 * the physical pin goes LOW instead of HIGH.
 */
export type OutputPolarity = 'LOW' | 'HIGH';

/**
 * Pin types for OLMC configuration.
 *
 * Each OLMC can be configured as:
 * - NOTUSED: Pin not referenced in any equation
 * - INPUT: Pin used only as an input
 * - COMOUT: Combinational output (direct logic, always driven)
 * - TRIOUT: Tristate output (can be high-impedance)
 * - REGOUT: Registered output (value latched on clock)
 * - COM_TRI_OUT: Undetermined - could be combinational or tristate
 */
export type OLMCPinType = 'NOTUSED' | 'INPUT' | 'COMOUT' | 'TRIOUT' | 'REGOUT' | 'COM_TRI_OUT';

/**
 * Tristate control types.
 *
 * Determines how the output enable is controlled:
 * - NONE: No tristate control defined
 * - DEFINED: User provided .E equation
 * - VCC: Always enabled (permanently driven)
 * - GND: Always disabled (permanent high-impedance)
 * - PRODUCT_TERM: Controlled by a product term
 */
export type TristateControl = 'NONE' | 'DEFINED' | 'VCC' | 'GND' | 'PRODUCT_TERM';

/**
 * Configuration for an Output Logic Macro Cell (OLMC).
 *
 * Each OLMC is a configurable logic block that can implement
 * different output types. The configuration determines how
 * the fuse matrix is programmed.
 */
export interface OLMCConfig {
  active: OutputPolarity;      // Output polarity (XOR bit)
  pinType: OLMCPinType;        // How the pin is used
  triCon: TristateControl;     // Tristate control mode
  hasClock: boolean;           // Has .CLK equation (GAL20RA10)
  hasARST: boolean;            // Has .ARST equation (GAL20RA10)
  hasAPRST: boolean;           // Has .APRST equation (GAL20RA10)
  hasFeedback: boolean;        // Output is used as input in equations
}

/**
 * Operating modes for GAL16V8 and GAL20V8.
 *
 * These chips can operate in three modes, determined by
 * the SYN and AC0 bits:
 *
 * - MODE1 (Simple): All outputs are combinational, no feedback
 *   SYN=1, AC0=0
 *
 * - MODE2 (Complex): Supports tristate outputs with enable
 *   SYN=1, AC0=1
 *
 * - MODE3 (Registered): Supports registered (flip-flop) outputs
 *   SYN=0, AC0=1
 *   Pin 1 becomes dedicated clock input
 *   Pin 11/13 becomes dedicated /OE
 */
export type OperatingMode = 'MODE1' | 'MODE2' | 'MODE3';

/**
 * Compiler error with location information.
 *
 * Provides detailed error messages with source location
 * for helpful error display in the editor.
 */
export interface CompilerError {
  code: number;
  message: string;
  line: number;
  column: number;
  length?: number;
}

/**
 * Intermediate representation used between parsing and code generation.
 *
 * After parsing, the IR contains all the information needed to
 * determine OLMC configurations and generate the fuse matrix.
 */
export interface CompilerIR {
  galType: GalType;
  signature: string;
  pins: PinDeclaration[];
  equations: Equation[];
  arEquation?: Equation;  // Asynchronous Reset (GAL22V10)
  spEquation?: Equation;  // Synchronous Preset (GAL22V10)
}

/**
 * JEDEC data structure containing all programmable fuses.
 *
 * The JEDEC format is the industry standard for representing
 * programmable logic device configurations.
 */
export interface JedecData {
  /** Main fuse array, as JEDEC writes it - 0 = intact (connection exists), 1 = blown */
  fuseMatrix: number[];

  /** XOR bits - control output polarity for each OLMC */
  xorBits: number[];

  /** Signature - 64-bit identifier stored in chip */
  signature: number[];

  /** AC1 bits - part of architecture control (GAL16V8/20V8) */
  ac1Bits: number[];

  /** PT bits - product term disable (GAL16V8/20V8) */
  ptBits: number[];

  /** SYN bit - part of mode selection (GAL16V8/20V8) */
  synBit: number;

  /** AC0 bit - part of mode selection (GAL16V8/20V8) */
  ac0Bit: number;

  /** S1 bits - OLMC configuration (GAL22V10) */
  s1Bits: number[];
}

/**
 * Complete compilation result.
 *
 * Contains all output data from a successful compilation,
 * plus information useful for visualization and debugging.
 */
export interface CompileResult {
  success: true;
  galType: GalType;
  mode?: OperatingMode;  // Only for GAL16V8/GAL20V8
  jedec: JedecData;
  jedecText: string;     // Formatted JEDEC file content
  pinInfo: PinInfo[];    // Pin assignments for display
  olmcConfigs: OLMCConfig[];
  fuseChecksum: number;
  fileChecksum: number;
}

/**
 * Compilation failure result.
 */
export interface CompileFailure {
  success: false;
  errors: CompilerError[];
}

/**
 * Union type for compilation result.
 */
export type CompilationResult = CompileResult | CompileFailure;

/**
 * Pin information for display and visualization.
 */
export interface PinInfo {
  number: number;
  name: string;
  type: 'INPUT' | 'OUTPUT' | 'CLOCK' | 'OE' | 'GND' | 'VCC' | 'NC';
  olmcIndex?: number;
  isNegated: boolean;
}

/**
 * Fuse addresses of the architecture-control fields (AC1, PT, SYN, AC0).
 * Only the GAL16V8/GAL20V8 - the chips with operating modes - have them.
 */
export interface ArchBitAddresses {
  ac1: number;
  pt: number;
  syn: number;
  ac0: number;
}

/**
 * OLMC indices of the AR/SP pseudo-OLMCs (GAL22V10). The asynchronous reset
 * and synchronous preset terms are handled as two extra OLMCs numbered after
 * the real ones, each with a single product-term row.
 */
export interface PseudoOlmcs {
  ar: number;
  sp: number;
}

/**
 * Pins an equation may not read in one operating mode ('ALL' for every
 * mode), and the error reported when one is used.
 */
export interface ReservedInputPinRule {
  mode: OperatingMode | 'ALL';
  pins: readonly number[];
  errorCode: number;
}

/**
 * Configuration for a specific GAL chip type.
 * Contains all the fixed parameters for that chip. The compiler stages read
 * chip geometry from here instead of branching on the chip type.
 */
export interface GalChipConfig {
  type: GalType;
  numPins: number;
  numOLMCs: number;
  firstOLMCPin: number;
  numFuses: number;
  numColumns: number;
  rowSize: number;
  /** Number of fuses in the AND-OR matrix (rowSize * numColumns) */
  logicSize: number;
  /** Fuse address of the first XOR (output polarity) bit */
  xorAddress: number;
  /** Fuse address of the first of the 64 signature bits */
  signatureAddress: number;
  /** Addresses of the AC1/PT/SYN/AC0 fields, or null on chips without them */
  archBits: ArchBitAddresses | null;
  /** Whether the OLMC S1 bits are interleaved with the XOR bits in the JEDEC file */
  interleavesS1: boolean;
  /** Indices of the AR/SP pseudo-OLMCs, or null on chips without AR/SP terms */
  pseudoOlmcs: PseudoOlmcs | null;
  /** Whether every OLMC has its own .CLK/.ARST/.APRST control rows */
  perOlmcAsyncControls: boolean;
  /** Pins an equation may not read in a given operating mode, with the error to report */
  reservedInputPins: readonly ReservedInputPinRule[];
  /** OLMC pins that force mode 2 when used as an input or with feedback */
  mode2ForcingPins: readonly number[];
  /** Pin that becomes the dedicated /OE in mode 3, or null on chips without modes */
  oePin: number | null;
  /** Pin-to-fuse-column table per operating mode (the same table under every mode on chips without modes) */
  pinToFuse: Readonly<Record<OperatingMode, readonly number[]>>;
  /** First fuse-matrix row of each OLMC, pseudo-OLMCs (AR/SP) included */
  olmcRows: readonly number[];
  /** Product-term rows of each OLMC, pseudo-OLMCs (AR/SP) included */
  olmcSizes: readonly number[];
}
