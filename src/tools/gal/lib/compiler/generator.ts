/**
 * GAL COMPILER GENERATOR (PASS 2)
 * ================================
 *
 * The generator is the fourth stage of the compilation pipeline. It takes the
 * analyzed IR with OLMC configurations and generates the actual fuse matrix
 * that will be programmed into the GAL chip.
 *
 * UNDERSTANDING THE FUSE MATRIX
 * -----------------------------
 * A GAL chip contains a programmable AND-OR array:
 *
 * 1. INPUTS enter the array and are available as both TRUE and COMPLEMENT forms
 *    - Each input signal has 2 columns: one for TRUE, one for COMPLEMENT
 *
 * 2. PRODUCT TERMS (rows) compute AND of selected inputs
 *    - Each row has one fuse per input column
 *    - Intact fuse (0) = input is included in the AND
 *    - Blown fuse (1) = input is excluded (doesn't affect output)
 *    - A row with all fuses intact outputs 0: it ANDs every signal with its complement
 *    - A row with all fuses blown outputs 1 (always true)
 *
 * 3. OUTPUT is OR of all product terms for that OLMC
 *
 * Example: To implement Y = A * /B + C
 *   Row 1: A=0, /A=1, B=1, /B=0, C=1, /C=1 -> A AND /B
 *   Row 2: A=1, /A=1, B=1, /B=1, C=0, /C=1 -> C
 *   Y = (Row 1) OR (Row 2)
 *
 * FUSE PROGRAMMING CONVENTION
 * ---------------------------
 * - Fuse = 0 (intact): Connection exists
 * - Fuse = 1 (blown): Connection removed
 *
 * To exclude a signal from a product term, blow BOTH its fuses (true and complement).
 * This is because: A AND /A = 0, which would always make the term 0.
 * With both blown: 1 AND 1 = 1, so the term's value depends on other signals.
 */

import type {
  CompilerIR,
  Equation,
  ProductTerm,
  PinReference,
  OLMCConfig,
  OperatingMode,
  JedecData,
  CompilerError,
  PseudoOlmcs,
  Suffix,
} from './types';
import {
  controlRows,
  CONTROL_ROW_OFFSETS,
  getChipConfig,
  getPinToFuseMapping,
  hasEnableRow,
  OUTPUT_ROW_OFFSET,
  SIG_SIZE,
  AC1_SIZE,
  PT_SIZE,
  type ControlSuffix,
} from './constants';
import { describeError, equationError } from './errors';

function isControlSuffix(suffix: Suffix | null): suffix is ControlSuffix {
  return suffix !== null && suffix in CONTROL_ROW_OFFSETS;
}

/**
 * Result of the generation phase.
 */
export interface GenerationResult {
  jedec: JedecData;
  errors: CompilerError[];
}

/**
 * Generate the JEDEC fuse data from the analyzed IR.
 */
export function generate(
  ir: CompilerIR,
  olmcConfigs: OLMCConfig[],
  mode?: OperatingMode
): GenerationResult {
  const generator = new Generator(ir, olmcConfigs, mode);
  return generator.generate();
}

/**
 * The Generator class produces the fuse matrix from analyzed IR.
 */
class Generator {
  private ir: CompilerIR;
  private olmcConfigs: OLMCConfig[];
  private mode?: OperatingMode;
  private config: ReturnType<typeof getChipConfig>;
  private errors: CompilerError[] = [];
  private pinToFuse: readonly number[];

  // JEDEC data being built
  private fuseMatrix: number[];
  private xorBits: number[];
  private signature: number[];
  private ac1Bits: number[];
  private ptBits: number[];
  private synBit: number = 0;
  private ac0Bit: number = 0;
  private s1Bits: number[];

  constructor(ir: CompilerIR, olmcConfigs: OLMCConfig[], mode?: OperatingMode) {
    this.ir = ir;
    this.olmcConfigs = olmcConfigs;
    this.mode = mode;
    this.config = getChipConfig(ir.galType);
    this.pinToFuse = getPinToFuseMapping(ir.galType, mode);

    // Initialize arrays
    this.fuseMatrix = new Array(this.config.logicSize).fill(1); // Start with every fuse blown
    this.xorBits = new Array(10).fill(0);
    this.signature = new Array(SIG_SIZE).fill(0);
    this.ac1Bits = new Array(AC1_SIZE).fill(0);
    this.ptBits = new Array(PT_SIZE).fill(1); // PT bits default to 1
    this.s1Bits = new Array(10).fill(0);
  }

  /**
   * Generate the JEDEC structure.
   */
  generate(): GenerationResult {
    // Encode signature
    this.encodeSignature();

    // Set mode bits (GAL16V8/GAL20V8 only)
    this.setModeBits();

    // Set XOR and AC1/S1 bits based on OLMC configurations
    this.setControlBits();

    // Generate fuse matrix for each equation
    this.generateEquations();

    // Generate the AR/SP terms on chips that have them
    const pseudo = this.config.pseudoOlmcs;
    if (pseudo !== null) {
      this.generateARSP(pseudo);
    }

    // Clear unused OLMC rows
    this.clearUnusedRows();

    // Clear unused per-OLMC control rows on chips that have them
    if (this.config.perOlmcAsyncControls) {
      this.clearUnusedControlRows();
    }

    return {
      jedec: {
        fuseMatrix: this.fuseMatrix,
        xorBits: this.xorBits,
        signature: this.signature,
        ac1Bits: this.ac1Bits,
        ptBits: this.ptBits,
        synBit: this.synBit,
        ac0Bit: this.ac0Bit,
        s1Bits: this.s1Bits,
      },
      errors: this.errors,
    };
  }

  /**
   * Encode the signature into the JEDEC structure.
   * Each character is stored as 8 bits (MSB first).
   */
  private encodeSignature(): void {
    const sig = this.ir.signature.padEnd(8, '\0').substring(0, 8);
    for (let i = 0; i < 8; i++) {
      const charCode = sig.charCodeAt(i);
      for (let bit = 0; bit < 8; bit++) {
        this.signature[i * 8 + bit] = (charCode >> (7 - bit)) & 1;
      }
    }
  }

  /**
   * Set the SYN and AC0 mode bits for GAL16V8/GAL20V8.
   */
  private setModeBits(): void {
    if (this.config.archBits === null) {
      return;
    }

    switch (this.mode) {
      case 'MODE1':
        this.synBit = 1;
        this.ac0Bit = 0;
        break;
      case 'MODE2':
        this.synBit = 1;
        this.ac0Bit = 1;
        break;
      case 'MODE3':
        this.synBit = 0;
        this.ac0Bit = 1;
        break;
    }
  }

  /**
   * Set XOR (polarity) and AC1/S1 (architecture control) bits.
   */
  private setControlBits(): void {
    const numOLMCs = this.config.numOLMCs;

    for (let i = 0; i < numOLMCs; i++) {
      const olmc = this.olmcConfigs[i];
      const bitIndex = numOLMCs - 1 - i;

      // XOR bit: 1 = active high, 0 = active low
      if (
        (olmc.pinType === 'COMOUT' ||
          olmc.pinType === 'TRIOUT' ||
          olmc.pinType === 'REGOUT') &&
        olmc.active === 'HIGH'
      ) {
        this.xorBits[bitIndex] = 1;
      }

      // AC1 bit (chips with architecture-control bits): 1 = input or tristate
      if (this.config.archBits !== null) {
        if (olmc.pinType === 'INPUT' || olmc.pinType === 'TRIOUT') {
          this.ac1Bits[bitIndex] = 1;
        }
      }

      // S1 bit (chips that carry it with the XOR bits): 1 = input or tristate (combinational)
      if (this.config.interleavesS1) {
        if (olmc.pinType === 'INPUT' || olmc.pinType === 'TRIOUT') {
          this.s1Bits[bitIndex] = 1;
        }
      }
    }
  }

  /**
   * Generate fuse matrix for all equations.
   */
  private generateEquations(): void {
    for (const eq of this.ir.equations) {
      this.generateEquation(eq);
    }
  }

  /**
   * Generate fuse matrix for a single equation.
   */
  private generateEquation(eq: Equation): void {
    const olmcIndex = this.pinToOLMCIndex(eq.output.pinNumber);
    if (olmcIndex < 0) return;

    // Get starting row and max rows for this OLMC
    const { startRow, maxRows, rowOffset } = this.getOLMCRowInfo(olmcIndex, eq.suffix);

    // A control equation (.E, .CLK, .ARST, .APRST) is one row and touches no
    // other: the rows after it are the macrocell's other control rows and the
    // output's own terms. Clearing "the rest" from a control row, as an output
    // equation clears the rows behind its last term, burned every output that
    // had an enable equation as constant false.
    const control = isControlSuffix(eq.suffix);

    // Generate based on expression type
    if (eq.expression.type === 'product_term') {
      this.generateProductTerm(eq.expression, startRow + rowOffset, eq);
      // Clear remaining rows
      if (!control) this.clearRows(startRow + rowOffset + 1, startRow + maxRows);
    } else {
      const terms = eq.expression.terms;

      // A control equation is one term. Said first, and as that: behind the
      // count below it could not be reached, and "Y.E = A + B" was refused
      // as having too many terms for the output.
      if (control && terms.length > 1) {
        this.errors.push(equationError(29, eq));
        return;
      }

      // Check for too many product terms
      const maxTerms = this.getMaxProductTerms(olmcIndex, eq.suffix);
      if (terms.length > maxTerms) {
        this.errors.push(
          equationError(30, eq, describeError.tooManyTerms(eq.output.name, terms.length, eq.output.pinNumber, maxTerms, this.mode))
        );
        return;
      }

      // Generate each product term
      let currentRow = startRow + rowOffset;
      for (const term of terms) {
        this.generateProductTerm(term, currentRow, eq);
        currentRow++;
      }

      // Clear remaining rows
      if (!control) this.clearRows(currentRow, startRow + maxRows);
    }
  }

  /**
   * Get row information for an OLMC: its first row, its row count and the
   * offset of the row an equation with the given suffix starts at.
   */
  private getOLMCRowInfo(
    olmcIndex: number,
    suffix: Suffix | null
  ): { startRow: number; maxRows: number; rowOffset: number } {
    const startRow = this.config.olmcRows[olmcIndex];
    const maxRows = this.config.olmcSizes[olmcIndex];
    let rowOffset: number;

    if (this.config.perOlmcAsyncControls) {
      // Fixed allocation: E, CLK, ARST, APRST, then the output terms
      rowOffset = isControlSuffix(suffix) ? CONTROL_ROW_OFFSETS[suffix] : OUTPUT_ROW_OFFSET;
    } else if (suffix === 'E' || !this.hasEnableRow(olmcIndex)) {
      rowOffset = 0;
    } else {
      rowOffset = 1; // First row is the enable term
    }

    return { startRow, maxRows, rowOffset };
  }

  /** Whether an OLMC's first row is its enable term (the rule is `hasEnableRow` in constants.ts). */
  private hasEnableRow(olmcIndex: number): boolean {
    return hasEnableRow(this.ir.galType, this.mode, olmcIndex, this.olmcConfigs[olmcIndex].pinType);
  }

  /**
   * Get maximum product terms for an OLMC/suffix combination.
   */
  private getMaxProductTerms(olmcIndex: number, suffix: Suffix | null): number {
    if (isControlSuffix(suffix)) {
      return 1;
    }

    // Rows ahead of the output terms, by the rule that places them: the four
    // control rows on chips with per-OLMC controls, otherwise the enable row
    // where the macrocell has one. A registered output in mode 3 has none,
    // so all its rows are terms; it was counted as having one, and a design
    // that fits was refused.
    const reservedRows = controlRows(
      this.ir.galType,
      this.mode,
      olmcIndex,
      this.olmcConfigs[olmcIndex].pinType
    ).length;
    return this.config.olmcSizes[olmcIndex] - reservedRows;
  }

  /**
   * Generate a single product term (one row in the fuse matrix).
   */
  private generateProductTerm(term: ProductTerm, row: number, eq: Equation): void {
    // Handle special case: GND alone means row is 0 (all fuses intact)
    if (term.factors.length === 1 && term.factors[0].name === 'GND') {
      this.clearRow(row);
      return;
    }

    // Process each factor in the AND term
    for (const factor of term.factors) {
      this.setFuse(row, factor, eq);
    }
  }

  /**
   * Set a fuse for a single factor in a product term.
   */
  private setFuse(row: number, factor: PinReference, eq: Equation): void {
    // Skip GND and VCC in multi-factor terms
    if (factor.name === 'GND') {
      this.errors.push(equationError(28, eq));
      return;
    }
    if (factor.name === 'VCC') {
      // VCC in a term is ignored (doesn't affect the AND)
      return;
    }

    const pinNumber = factor.pinNumber;
    const column = this.pinToFuse[pinNumber - 1];

    if (column < 0) {
      // Pin cannot be used as input in this mode
      this.validatePinUsage(pinNumber, eq);
      return;
    }

    // Calculate fuse position
    // column is for TRUE form, column+1 is for COMPLEMENT form
    const fuseColumn = column + (factor.isNegated ? 1 : 0);
    const fuseIndex = row * this.config.numColumns + fuseColumn;

    // Keep this link intact: 0 is an intact fuse in JEDEC, so a literal that
    // takes part in the term is written as 0 and everything else stays 1.
    this.fuseMatrix[fuseIndex] = 0;
  }

  /**
   * Validate that a pin can be used as input in the current mode.
   */
  private validatePinUsage(pinNumber: number, eq: Equation): void {
    for (const rule of this.config.reservedInputPins) {
      if ((rule.mode === 'ALL' || rule.mode === this.mode) && rule.pins.includes(pinNumber)) {
        this.errors.push(equationError(rule.errorCode, eq));
        return;
      }
    }
  }

  /**
   * Generate the AR and SP equations: one product term each, in the row of
   * their pseudo-OLMC.
   */
  private generateARSP(pseudo: PseudoOlmcs): void {
    const arRow = this.config.olmcRows[pseudo.ar];
    if (this.ir.arEquation) {
      if (this.ir.arEquation.expression.type === 'sum_of_products' &&
          this.ir.arEquation.expression.terms.length > 1) {
        this.errors.push(equationError(29, this.ir.arEquation));
      } else {
        const term = this.ir.arEquation.expression.type === 'product_term'
          ? this.ir.arEquation.expression
          : this.ir.arEquation.expression.terms[0];
        this.generateProductTerm(term, arRow, this.ir.arEquation);
      }
    } else {
      this.clearRow(arRow);
    }

    const spRow = this.config.olmcRows[pseudo.sp];
    if (this.ir.spEquation) {
      if (this.ir.spEquation.expression.type === 'sum_of_products' &&
          this.ir.spEquation.expression.terms.length > 1) {
        this.errors.push(equationError(29, this.ir.spEquation));
      } else {
        const term = this.ir.spEquation.expression.type === 'product_term'
          ? this.ir.spEquation.expression
          : this.ir.spEquation.expression.terms[0];
        this.generateProductTerm(term, spRow, this.ir.spEquation);
      }
    } else {
      this.clearRow(spRow);
    }
  }

  /**
   * Clear unused OLMC rows to 0.
   */
  private clearUnusedRows(): void {
    for (let i = 0; i < this.config.numOLMCs; i++) {
      const olmc = this.olmcConfigs[i];

      if (olmc.pinType === 'NOTUSED' || olmc.pinType === 'INPUT') {
        const { startRow, maxRows } = this.getOLMCRowInfo(i, null);
        this.clearRows(startRow, startRow + maxRows);
      }
    }
  }

  /**
   * Clear the control rows (.CLK, .ARST, .APRST) that a used OLMC did not
   * define, on chips where every OLMC has its own.
   */
  private clearUnusedControlRows(): void {
    for (let i = 0; i < this.config.numOLMCs; i++) {
      const olmc = this.olmcConfigs[i];
      const startRow = this.config.olmcRows[i];

      if (olmc.pinType !== 'NOTUSED') {
        // Clear unused control rows
        if (!olmc.hasClock) {
          this.clearRow(startRow + CONTROL_ROW_OFFSETS.CLK);
        }
        if (!olmc.hasARST) {
          this.clearRow(startRow + CONTROL_ROW_OFFSETS.ARST);
        }
        if (!olmc.hasAPRST) {
          this.clearRow(startRow + CONTROL_ROW_OFFSETS.APRST);
        }
      }
    }
  }

  /**
   * Clear a single row (set all fuses to 0, intact: the row is never true).
   */
  private clearRow(row: number): void {
    const start = row * this.config.numColumns;
    const end = start + this.config.numColumns;
    for (let i = start; i < end; i++) {
      this.fuseMatrix[i] = 0;
    }
  }

  /**
   * Clear a range of rows.
   */
  private clearRows(startRow: number, endRow: number): void {
    for (let row = startRow; row < endRow; row++) {
      this.clearRow(row);
    }
  }

  /**
   * Convert pin number to OLMC index.
   */
  private pinToOLMCIndex(pinNumber: number): number {
    const firstOLMC = this.config.firstOLMCPin;
    const lastOLMC = firstOLMC + this.config.numOLMCs - 1;

    if (pinNumber >= firstOLMC && pinNumber <= lastOLMC) {
      return pinNumber - firstOLMC;
    }

    // The AR/SP pseudo-OLMCs are addressed as firstOLMCPin + index as well
    const pseudo = this.config.pseudoOlmcs;
    if (pseudo !== null) {
      if (pinNumber === firstOLMC + pseudo.ar) return pseudo.ar;
      if (pinNumber === firstOLMC + pseudo.sp) return pseudo.sp;
    }

    return -1;
  }
}
