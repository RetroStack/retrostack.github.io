/**
 * GAL COMPILER - MAIN ENTRY POINT
 * ================================
 *
 * This is the main entry point for the GAL compiler. It orchestrates the
 * entire compilation pipeline:
 *
 *   Source Code → Lexer → Parser → Analyzer → Generator → JEDEC
 *
 * COMPILATION PIPELINE
 * --------------------
 *
 * 1. LEXER (lexer.ts)
 *    Converts source text into tokens
 *    "Y = A * B" → [IDENTIFIER, EQUALS, IDENTIFIER, AND, IDENTIFIER]
 *
 * 2. PARSER (parser.ts)
 *    Builds Abstract Syntax Tree from tokens
 *    Validates syntax structure
 *    Produces CompilerIR (Intermediate Representation)
 *
 * 3. ANALYZER (analyzer.ts) - Pass 1
 *    Determines OLMC configurations
 *    Selects operating mode (GAL16V8/GAL20V8)
 *    Validates semantic rules
 *
 * 4. GENERATOR (generator.ts) - Pass 2
 *    Generates fuse matrix
 *    Sets control bits (XOR, AC1, SYN, AC0, etc.)
 *    Produces JedecData structure
 *
 * 5. JEDEC FORMATTER (jedec.ts)
 *    Formats output for device programmers
 *    Calculates checksums
 *    Produces final JEDEC text
 *
 * USAGE
 * -----
 * import { compile } from '@/tools/gal/lib/compiler/index';
 *
 * const result = compile(sourceCode);
 * if (result.success) {
 *   console.log(result.jedecText);
 * } else {
 *   console.error(result.errors);
 * }
 */

import type {
  CompilationResult,
  CompileResult,
  CompileFailure,
  CompilerError,
  PinInfo,
  GalType,
  Token,
} from './types';
import { createError } from './errors';
import { tokenize } from './lexer';
import { parse } from './parser';
import { analyze } from './analyzer';
import { generate } from './generator';
import { formatJedec } from './jedec';
import { getChipConfig } from './constants';

export type { CompilationResult, CompileResult, CompileFailure, GalType };
export * from './types';

/**
 * Compile GAL source code to JEDEC format.
 *
 * @param source - The GAL source code to compile
 * @returns CompilationResult - either success with JEDEC data or failure with errors
 */
/**
 * The "type of GAL expected" error, when the tokens do not open with one.
 *
 * Lexer errors end the pipeline, so a first line of gibberish never reached
 * `parseGalType` and the reader got a list of "Unexpected character" notes
 * without ever being told the one thing that was actually wrong: line 1 has to
 * name the device. Returns an empty list when line 1 does declare a type, so an
 * illegal character further down still reports only itself.
 */
function missingGalTypeError(tokens: Token[]): CompilerError[] {
  const first = tokens.find((token) => token.type !== 'NEWLINE');
  if (first === undefined || first.type === 'GAL_TYPE') return [];
  return [createError(1, first.line, first.column)];
}

export function compile(source: string): CompilationResult {
  // Stage 1: Lexical Analysis (Tokenization)
  const { tokens, errors: lexerErrors } = tokenize(source);

  if (lexerErrors.length > 0) {
    return {
      success: false,
      errors: [...missingGalTypeError(tokens), ...lexerErrors],
    };
  }

  // Stage 2: Parsing (Syntax Analysis)
  const { ir, errors: parserErrors } = parse(tokens);

  if (parserErrors.length > 0 || !ir) {
    return {
      success: false,
      errors: parserErrors,
    };
  }

  // Stage 3: Semantic Analysis (Pass 1)
  const { olmcConfigs, mode, errors: analyzerErrors } = analyze(ir);

  if (analyzerErrors.length > 0) {
    return {
      success: false,
      errors: analyzerErrors,
    };
  }

  // Stage 4: Code Generation (Pass 2)
  const { jedec, errors: generatorErrors } = generate(ir, olmcConfigs, mode);

  if (generatorErrors.length > 0) {
    return {
      success: false,
      errors: generatorErrors,
    };
  }

  // Stage 5: JEDEC Formatting
  const { text: jedecText, fuseChecksum, fileChecksum } = formatJedec(
    ir.galType,
    jedec,
    false // security fuse off by default
  );

  // Build pin information for visualization
  const pinInfo = buildPinInfo(ir.galType, ir.pins, olmcConfigs, mode);

  return {
    success: true,
    galType: ir.galType,
    mode,
    jedec,
    jedecText,
    pinInfo,
    olmcConfigs,
    fuseChecksum,
    fileChecksum,
  };
}

/**
 * Build pin information array for visualization.
 */
function buildPinInfo(
  galType: GalType,
  pins: { name: string; pinNumber: number; isNegated: boolean }[],
  olmcConfigs: ReturnType<typeof analyze>['olmcConfigs'],
  mode?: string
): PinInfo[] {
  const config = getChipConfig(galType);
  const gndPin = config.numPins / 2;
  const vccPin = config.numPins;

  return pins.map((pin) => {
    let type: PinInfo['type'];
    let olmcIndex: number | undefined;

    // Determine pin type
    if (pin.name === 'GND' || pin.pinNumber === gndPin) {
      type = 'GND';
    } else if (pin.name === 'VCC' || pin.pinNumber === vccPin) {
      type = 'VCC';
    } else if (pin.name === 'NC') {
      type = 'NC';
    } else if (isOLMCPin(galType, pin.pinNumber, config)) {
      olmcIndex = pin.pinNumber - config.firstOLMCPin;
      const olmc = olmcConfigs[olmcIndex];

      if (olmc.pinType === 'INPUT') {
        type = 'INPUT';
      } else if (olmc.pinType === 'NOTUSED') {
        type = 'NC';
      } else {
        type = 'OUTPUT';
      }
    } else {
      /*
       * Input-only pins, of which some are not inputs.
       *
       * Both tests were gated on `mode === 'MODE3'`, which only the GAL16V8 and
       * GAL20V8 have — the GAL22V10 and GAL20RA10 have no operating mode, so
       * `mode` is undefined for them and their control pins fell through as
       * plain `INPUT`. The Pin Table then listed the 22V10's clock and the
       * 20RA10's `/PL` and `/OE` as ordinary inputs.
       *
       * The devices that have no mode declare these pins in `reservedInputPins`
       * with mode `ALL`, which is the same list the compiler already uses to
       * refuse an equation on them — so the type is read from there rather than
       * from a second hard-coded copy.
       */
      const reserved = config.reservedInputPins.find(
        (r) => (r.mode === 'ALL' || r.mode === mode) && r.pins.includes(pin.pinNumber),
      );

      if (mode === 'MODE3' && pin.pinNumber === 1) {
        type = 'CLOCK';
      } else if (mode === 'MODE3' && pin.pinNumber === config.oePin) {
        type = 'OE';
      } else if (reserved) {
        // Error 38 is the output-enable pin; the rest are clocks or their
        // equivalents, which is as much as the type union can distinguish.
        type = reserved.errorCode === 38 ? 'OE' : 'CLOCK';
      } else if (config.oePin === null && galType === 'GAL22V10' && pin.pinNumber === 1) {
        // The 22V10 clocks every register from pin 1 and declares no reserved
        // pins, so it is the one case with nothing to read the type from.
        type = 'CLOCK';
      } else {
        type = 'INPUT';
      }
    }

    return {
      number: pin.pinNumber,
      name: pin.name,
      type,
      olmcIndex,
      isNegated: pin.isNegated,
    };
  });
}

/**
 * Check if a pin is an OLMC pin.
 */
function isOLMCPin(
  galType: GalType,
  pinNumber: number,
  config: ReturnType<typeof getChipConfig>
): boolean {
  const firstOLMC = config.firstOLMCPin;
  const lastOLMC = firstOLMC + config.numOLMCs - 1;
  return pinNumber >= firstOLMC && pinNumber <= lastOLMC;
}

/**
 * Validate source code without full compilation.
 * Useful for quick syntax checking.
 */
export function validate(source: string): CompilationResult {
  const { tokens, errors: lexerErrors } = tokenize(source);

  if (lexerErrors.length > 0) {
    return { success: false, errors: lexerErrors };
  }

  const { ir, errors: parserErrors } = parse(tokens);

  if (parserErrors.length > 0 || !ir) {
    return { success: false, errors: parserErrors };
  }

  const { errors: analyzerErrors } = analyze(ir);

  if (analyzerErrors.length > 0) {
    return { success: false, errors: analyzerErrors };
  }

  // Return a minimal success result for validation
  return compile(source);
}
