/**
 * GAL COMPILER ANALYZER (PASS 1)
 * ==============================
 *
 * The analyzer is the third stage of the compilation pipeline. It performs
 * semantic analysis on the parsed AST to determine how each OLMC should be
 * configured and which operating mode the chip should use.
 *
 * WHAT IS SEMANTIC ANALYSIS?
 * --------------------------
 * Semantic analysis checks that the program is meaningful beyond just syntax.
 * For GAL compilation, this includes:
 *
 * 1. OLMC CONFIGURATION
 *    For each output pin, determine if it should be:
 *    - Combinational (COMOUT): Direct logic output
 *    - Tristate (TRIOUT): Can be high-impedance
 *    - Registered (REGOUT): D flip-flop output
 *
 * 2. MODE SELECTION (GAL16V8/GAL20V8 only)
 *    The chip can operate in three modes:
 *    - Mode 1: Simple - all combinational, no feedback
 *    - Mode 2: Complex - supports tristate with enable
 *    - Mode 3: Registered - supports flip-flop outputs
 *
 * 3. FEEDBACK DETECTION
 *    When an output pin is used as an input in equations, it needs
 *    feedback routing. This affects mode selection.
 *
 * WHY TWO PASSES?
 * ---------------
 * The compiler uses two passes because:
 * - Pass 1 (Analyzer): Determines OLMC types and selects the operating mode
 * - Pass 2 (Generator): Uses the mode to generate the correct fuse matrix
 *
 * We can't do this in one pass because the pin-to-fuse mapping depends on
 * the mode, but the mode depends on analyzing all equations first.
 */

import type {
  CompilerIR,
  GalType,
  Equation,
  Expression,
  ProductTerm,
  PinReference,
  OLMCConfig,
  OLMCPinType,
  OperatingMode,
  CompilerError,
} from './types';
import {
  getChipConfig,
  createInitialOLMCConfigs,
  DUMMY_OLMC_AR,
  DUMMY_OLMC_SP,
} from './constants';
import { createError } from './errors';

/**
 * Result of the analysis phase.
 */
export interface AnalysisResult {
  olmcConfigs: OLMCConfig[];
  mode?: OperatingMode;  // Only for GAL16V8/GAL20V8
  errors: CompilerError[];
}

/**
 * Analyze the IR and determine OLMC configurations.
 */
export function analyze(ir: CompilerIR): AnalysisResult {
  const analyzer = new Analyzer(ir);
  return analyzer.analyze();
}

/**
 * The Analyzer class performs semantic analysis on the parsed IR.
 */
class Analyzer {
  private ir: CompilerIR;
  private config: ReturnType<typeof getChipConfig>;
  private olmcConfigs: OLMCConfig[];
  private errors: CompilerError[] = [];
  private mode?: OperatingMode;

  constructor(ir: CompilerIR) {
    this.ir = ir;
    this.config = getChipConfig(ir.galType);
    // The AR/SP pseudo-OLMCs take the two slots after the real OLMCs
    this.olmcConfigs = createInitialOLMCConfigs(
      this.config.numOLMCs + (this.config.pseudoOlmcs !== null ? 2 : 0)
    );
  }

  /**
   * Perform analysis and return the result.
   */
  analyze(): AnalysisResult {
    // Pass 1: Analyze all equations to determine OLMC configurations
    this.analyzeEquations();

    // Determine operating mode (only chips with architecture-control bits have one)
    if (this.config.archBits !== null) {
      this.determineMode();
    }

    // Finalize OLMC configurations based on mode
    this.finalizeConfigurations();

    return {
      olmcConfigs: this.olmcConfigs,
      mode: this.mode,
      errors: this.errors,
    };
  }

  /**
   * Analyze all equations to determine OLMC types.
   */
  private analyzeEquations(): void {
    // First pass: Determine output types from equations
    for (const eq of this.ir.equations) {
      this.analyzeOutputEquation(eq);
    }

    // Analyze AR/SP equations for GAL22V10
    if (this.ir.arEquation) {
      this.analyzeAREquation(this.ir.arEquation);
    }
    if (this.ir.spEquation) {
      this.analyzeSPEquation(this.ir.spEquation);
    }

    // Second pass: Detect feedback usage
    for (const eq of this.ir.equations) {
      this.detectFeedback(eq);
    }
    if (this.ir.arEquation) {
      this.detectFeedback(this.ir.arEquation);
    }
    if (this.ir.spEquation) {
      this.detectFeedback(this.ir.spEquation);
    }
  }

  /**
   * Analyze an output equation to determine OLMC type.
   */
  private analyzeOutputEquation(eq: Equation): void {
    const olmcIndex = this.pinToOLMCIndex(eq.output.pinNumber);
    if (olmcIndex < 0) {
      this.errors.push(createError(15, eq.line, 1));
      return;
    }

    const olmc = this.olmcConfigs[olmcIndex];

    // Check if this output is already defined
    if (olmc.pinType !== 'NOTUSED' && olmc.pinType !== 'INPUT') {
      // Allow .E, .CLK, .ARST, .APRST after output definition
      if (eq.suffix === 'E' || eq.suffix === 'CLK' ||
          eq.suffix === 'ARST' || eq.suffix === 'APRST') {
        // These are additional definitions, not duplicates
      } else {
        this.errors.push(createError(16, eq.line, 1));
        return;
      }
    }

    // Determine pin type based on suffix
    switch (eq.suffix) {
      case 'T':
        olmc.pinType = 'TRIOUT';
        olmc.active = eq.output.isNegated ? 'LOW' : 'HIGH';
        break;

      case 'R':
        olmc.pinType = 'REGOUT';
        olmc.active = eq.output.isNegated ? 'LOW' : 'HIGH';
        break;

      case 'E':
        // Enable equation - verify output was defined first
        if (olmc.pinType === 'NOTUSED' || olmc.pinType === 'INPUT') {
          this.errors.push(createError(17, eq.line, 1));
          return;
        }
        if (olmc.triCon !== 'NONE') {
          this.errors.push(createError(22, eq.line, 1));
          return;
        }
        // Check for .E on registered output (not allowed on chips with
        // operating modes: mode 3 enables registered outputs from the /OE pin)
        if (olmc.pinType === 'REGOUT' && this.config.archBits !== null) {
          this.errors.push(createError(23, eq.line, 1));
          return;
        }
        // .E requires .T suffix before it
        if (olmc.pinType !== 'TRIOUT' && olmc.pinType !== 'REGOUT') {
          this.errors.push(createError(24, eq.line, 1));
          return;
        }
        olmc.triCon = 'DEFINED';
        break;

      case 'CLK':
        // GAL20RA10 only - clock definition
        if (olmc.pinType === 'NOTUSED') {
          this.errors.push(createError(42, eq.line, 1));
          return;
        }
        if (olmc.hasClock) {
          this.errors.push(createError(45, eq.line, 1));
          return;
        }
        if (olmc.pinType !== 'REGOUT') {
          this.errors.push(createError(48, eq.line, 1));
          return;
        }
        olmc.hasClock = true;
        break;

      case 'ARST':
        // GAL20RA10 only - async reset definition
        if (olmc.pinType === 'NOTUSED') {
          this.errors.push(createError(43, eq.line, 1));
          return;
        }
        if (olmc.hasARST) {
          this.errors.push(createError(46, eq.line, 1));
          return;
        }
        if (olmc.pinType !== 'REGOUT') {
          this.errors.push(createError(48, eq.line, 1));
          return;
        }
        olmc.hasARST = true;
        break;

      case 'APRST':
        // GAL20RA10 only - async preset definition
        if (olmc.pinType === 'NOTUSED') {
          this.errors.push(createError(44, eq.line, 1));
          return;
        }
        if (olmc.hasAPRST) {
          this.errors.push(createError(47, eq.line, 1));
          return;
        }
        if (olmc.pinType !== 'REGOUT') {
          this.errors.push(createError(48, eq.line, 1));
          return;
        }
        olmc.hasAPRST = true;
        break;

      default:
        // No suffix - combinational or tristate (determined later)
        olmc.pinType = 'COM_TRI_OUT';
        olmc.active = eq.output.isNegated ? 'LOW' : 'HIGH';
        break;
    }
  }

  /**
   * Analyze AR (Asynchronous Reset) equation for GAL22V10.
   */
  private analyzeAREquation(eq: Equation): void {
    if (eq.suffix !== null) {
      this.errors.push(createError(39, eq.line, 1));
      return;
    }
    const olmc = this.olmcConfigs[DUMMY_OLMC_AR];
    if (olmc.pinType !== 'NOTUSED') {
      this.errors.push(createError(40, eq.line, 1));
      return;
    }
    olmc.pinType = 'COMOUT';
  }

  /**
   * Analyze SP (Synchronous Preset) equation for GAL22V10.
   */
  private analyzeSPEquation(eq: Equation): void {
    if (eq.suffix !== null) {
      this.errors.push(createError(39, eq.line, 1));
      return;
    }
    const olmc = this.olmcConfigs[DUMMY_OLMC_SP];
    if (olmc.pinType !== 'NOTUSED') {
      this.errors.push(createError(40, eq.line, 1));
      return;
    }
    olmc.pinType = 'COMOUT';
  }

  /**
   * Detect feedback usage in an equation.
   * If an OLMC pin is used on the right side of any equation,
   * that OLMC needs feedback.
   */
  private detectFeedback(eq: Equation): void {
    this.detectFeedbackInExpression(eq.expression);
  }

  private detectFeedbackInExpression(expr: Expression): void {
    if (expr.type === 'product_term') {
      for (const factor of expr.factors) {
        this.markFeedback(factor);
      }
    } else {
      for (const term of expr.terms) {
        for (const factor of term.factors) {
          this.markFeedback(factor);
        }
      }
    }
  }

  private markFeedback(pin: PinReference): void {
    const olmcIndex = this.pinToOLMCIndex(pin.pinNumber);
    if (olmcIndex >= 0 && olmcIndex < this.olmcConfigs.length) {
      const olmc = this.olmcConfigs[olmcIndex];
      // If this OLMC is used as input but not defined as output, mark as INPUT
      if (olmc.pinType === 'NOTUSED') {
        olmc.pinType = 'INPUT';
      }
      olmc.hasFeedback = true;
    }
  }

  /**
   * Determine the operating mode for GAL16V8/GAL20V8.
   *
   * Mode selection priority:
   * 1. If any OLMC uses .R suffix -> Mode 3 (registered)
   * 2. If any OLMC uses .T suffix -> Mode 2 (tristate)
   * 3. If mode 1 restrictions violated -> Mode 2
   * 4. Otherwise -> Mode 1 (simple)
   */
  private determineMode(): void {
    // Check for registered outputs (requires Mode 3)
    for (let i = 0; i < this.config.numOLMCs; i++) {
      if (this.olmcConfigs[i].pinType === 'REGOUT') {
        this.mode = 'MODE3';
        return;
      }
    }

    // Check for tristate outputs (requires at least Mode 2)
    for (let i = 0; i < this.config.numOLMCs; i++) {
      if (this.olmcConfigs[i].pinType === 'TRIOUT') {
        this.mode = 'MODE2';
        return;
      }
    }

    // Check for Mode 1 violations
    // In Mode 1, certain pins cannot be used as inputs
    for (let i = 0; i < this.config.numOLMCs; i++) {
      const pinNumber = i + this.config.firstOLMCPin;
      const olmc = this.olmcConfigs[i];

      // Pins that force Mode 2 when used as input or with feedback
      if (this.config.mode2ForcingPins.includes(pinNumber) &&
          (olmc.pinType === 'INPUT' ||
           (olmc.pinType === 'COM_TRI_OUT' && olmc.hasFeedback))) {
        this.mode = 'MODE2';
        return;
      }
    }

    // Default to Mode 1
    this.mode = 'MODE1';
  }

  /**
   * Finalize OLMC configurations based on the determined mode.
   */
  private finalizeConfigurations(): void {
    for (let i = 0; i < this.config.numOLMCs; i++) {
      const olmc = this.olmcConfigs[i];

      // Resolve COM_TRI_OUT to either COMOUT or TRIOUT
      if (olmc.pinType === 'COM_TRI_OUT') {
        if (this.mode === 'MODE1') {
          olmc.pinType = 'COMOUT';
        } else {
          olmc.pinType = 'TRIOUT';
          olmc.triCon = 'VCC'; // Always enabled
        }
      }
    }

    // Chips with per-OLMC clocks: verify all registered outputs define one
    if (this.config.perOlmcAsyncControls) {
      for (let i = 0; i < this.config.numOLMCs; i++) {
        const olmc = this.olmcConfigs[i];
        if (olmc.pinType === 'REGOUT' && !olmc.hasClock) {
          const pinNumber = i + this.config.firstOLMCPin;

          // Point at the equation that made this output registered. Reporting
          // line 0 gave "Line 0:" in the panel and a zero-width Monaco range
          // that clamped to the top of the file, so the message named a pin the
          // reader then had to go and find.
          const equation = this.ir.equations.find((eq) => eq.output.pinNumber === pinNumber);
          const pin = this.ir.pins.find((p) => p.pinNumber === pinNumber);
          const line = equation?.line ?? pin?.line ?? 1;
          const column = equation ? 1 : (pin?.column ?? 1);

          this.errors.push(createError(41, line, column, undefined,
            `Missing clock definition (.CLK) for registered output on pin ${pinNumber}`));
        }
      }
    }
  }

  /**
   * Convert a pin number to an OLMC index.
   * Returns -1 if the pin is not an OLMC pin.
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
