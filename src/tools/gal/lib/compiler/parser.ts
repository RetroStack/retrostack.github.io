/**
 * GAL COMPILER PARSER
 * ===================
 *
 * The parser is the second stage of the compilation pipeline. It takes the
 * sequence of tokens produced by the lexer and builds an Abstract Syntax Tree
 * (AST) that represents the logical structure of the program.
 *
 * WHAT IS PARSING?
 * ----------------
 * Parsing (or syntactic analysis) is the process of analyzing a sequence of
 * tokens to determine their grammatical structure. The parser checks that the
 * tokens appear in a valid order according to the language grammar.
 *
 * GAL SOURCE FILE STRUCTURE
 * -------------------------
 * A GAL source file has a specific structure:
 *
 *   Line 1:    GAL type declaration (GAL16V8, GAL20V8, etc.)
 *   Line 2:    Signature (up to 8 characters, stored in chip)
 *   Lines 3-4: Pin declarations (10-12 pins per line)
 *   Lines 5+:  Boolean equations
 *   Optional:  DESCRIPTION section (ignored by compiler)
 *
 * Example:
 *   GAL16V8
 *   Bsp.1
 *   B  C   D   E   F  G  H  I  J  GND
 *   K  NC  NC  NC  Z  Y  X  W  A  VCC
 *
 *   W = A * B * C
 *   Y = F + G
 *
 *   DESCRIPTION:
 *   This is a comment section.
 *
 * PARSING TECHNIQUE: RECURSIVE DESCENT
 * ------------------------------------
 * This parser uses recursive descent, where each grammar rule is implemented
 * as a function that may call other grammar functions. This approach is
 * intuitive and maps directly to the grammar structure.
 */

import type {
  Token,
  TokenType,
  GalType,
  PinDeclaration,
  PinReference,
  Equation,
  Expression,
  ProductTerm,
  SumOfProducts,
  Suffix,
  CompilerError,
  CompilerIR,
} from './types';
import { getChipConfig, NC_PIN, DUMMY_OLMC_AR, DUMMY_OLMC_SP } from './constants';
import { createError } from './errors';

/**
 * The Parser class transforms tokens into a structured representation.
 */
export class Parser {
  private tokens: Token[];
  private current: number = 0;
  private errors: CompilerError[] = [];
  private pins: PinDeclaration[] = [];
  private pinMap: Map<string, number> = new Map();

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  /**
   * Parse the token stream into a CompilerIR structure.
   */
  parse(): { ir: CompilerIR | null; errors: CompilerError[] } {
    try {
      const ir = this.parseProgram();
      return { ir: this.errors.length === 0 ? ir : null, errors: this.errors };
    } catch {
      return { ir: null, errors: this.errors };
    }
  }

  /**
   * Parse the entire program.
   *
   * program = galType NEWLINE signature NEWLINE pinDeclarations equations
   */
  private parseProgram(): CompilerIR {
    // Skip any leading newlines
    this.skipNewlines();

    // Line 1: GAL type
    const galType = this.parseGalType();

    // Line 2: Signature
    const signature = this.parseSignature();

    // Lines 3-4: Pin declarations
    this.parsePinDeclarations(galType);

    // Remaining lines: Equations
    const equations = this.parseEquations(galType);

    // Separate the AR/SP equations on chips that have them
    let arEquation: Equation | undefined;
    let spEquation: Equation | undefined;

    if (getChipConfig(galType).pseudoOlmcs !== null) {
      for (const eq of equations) {
        if (eq.output.name === 'AR') {
          arEquation = eq;
        } else if (eq.output.name === 'SP') {
          spEquation = eq;
        }
      }
    }

    // Filter out AR/SP from main equations
    const mainEquations = equations.filter(
      (eq) => eq.output.name !== 'AR' && eq.output.name !== 'SP'
    );

    return {
      galType,
      signature,
      pins: this.pins,
      equations: mainEquations,
      arEquation,
      spEquation,
    };
  }

  /**
   * Parse the GAL type declaration (line 1).
   */
  private parseGalType(): GalType {
    const token = this.peek();

    if (token.type !== 'GAL_TYPE') {
      this.error(1, token.line, token.column);
      throw new Error('Parse error');
    }

    this.advance();
    this.expectNewline();

    return token.value as GalType;
  }

  /**
   * Parse the signature (line 2).
   *
   * The signature can be any text up to 8 characters.
   * It's stored as a 64-bit identifier in the chip.
   */
  private parseSignature(): string {
    let signature = '';
    const startLine = this.peek().line;

    // Collect all tokens on this line as the signature
    while (!this.isAtEnd() && this.peek().type !== 'NEWLINE' && this.peek().line === startLine) {
      const token = this.advance();
      signature += token.value;
    }

    // Skip the newline
    if (this.peek().type === 'NEWLINE') {
      this.advance();
    }

    // Signature is limited to 8 characters
    return signature.substring(0, 8);
  }

  /**
   * Parse pin declarations.
   *
   * Pins are declared in two rows:
   * - First row: pins 1 to (numPins/2), ending with GND
   * - Second row: pins (numPins/2+1) to numPins, ending with VCC
   */
  private parsePinDeclarations(galType: GalType): void {
    const config = getChipConfig(galType);
    const numPins = config.numPins;
    const gndPin = numPins / 2;

    // Skip any blank lines
    this.skipNewlines();

    // Parse all pins
    for (let i = 0; i < numPins; i++) {
      this.skipNewlines();

      // Stop at the end of the file rather than reporting every pin that is not
      // there. `GAL16V8` on its own used to produce 23 copies of "Illegal
      // character in pin declaration" — one per remaining pin — because the
      // default branch below neither consumed a token nor bailed.
      if (this.isAtEnd()) {
        this.error(2, this.peek().line, this.peek().column);
        throw new Error('Parse error');
      }

      const pin = this.parsePinDeclaration(i + 1, numPins, gndPin, galType);
      this.pins.push(pin);

      // Build pin name lookup map (without negation prefix)
      const name = pin.name.startsWith('/') ? pin.name.substring(1) : pin.name;
      if (name !== 'NC' && name !== 'GND' && name !== 'VCC') {
        // Check for duplicate names
        if (this.pinMap.has(name)) {
          this.error(9, this.peek().line, this.peek().column);
        }
        this.pinMap.set(name, pin.pinNumber);
      }
    }

    // Verify GND and VCC positions
    const gndIdx = gndPin - 1;
    const vccIdx = numPins - 1;

    // Report these where the pin was actually written. Passing `pinNumber` as
    // the line put "Line 10:" and "Line 20:" on an eight-line file, and the
    // Monaco marker landed past the end of the document, so the squiggle never
    // reached the declaration it was complaining about.
    if (this.pins[gndIdx].name !== 'GND') {
      this.error(8, this.pins[gndIdx].line, this.pins[gndIdx].column);
    }
    if (this.pins[vccIdx].name !== 'VCC') {
      this.error(7, this.pins[vccIdx].line, this.pins[vccIdx].column);
    }
  }

  /**
   * Parse a single pin declaration.
   */
  private parsePinDeclaration(
    pinNumber: number,
    numPins: number,
    gndPin: number,
    galType: GalType
  ): PinDeclaration {
    const token = this.peek();
    let name = '';
    let isNegated = false;

    switch (token.type) {
      case 'IDENTIFIER':
        name = token.value;
        isNegated = name.startsWith('/');
        // The slash is the negation, not part of the name. Keeping it in both
        // places meant every view that draws `isNegated` as a leading "/" drew
        // it twice: a pin declared `/OE` rendered as `//OE` in the Pin Table,
        // the Chip Diagram and the Internals tooltip alike.
        if (isNegated) name = name.slice(1);
        this.advance();
        break;

      case 'NC':
        name = 'NC';
        this.advance();
        break;

      case 'GND':
        if (pinNumber !== gndPin) {
          this.error(6, token.line, token.column);
        }
        name = 'GND';
        this.advance();
        break;

      case 'VCC':
        if (pinNumber !== numPins) {
          this.error(6, token.line, token.column);
        }
        name = 'VCC';
        this.advance();
        break;

      case 'AR':
      case 'SP':
        // AR and SP are reserved keywords on chips with AR/SP terms
        if (getChipConfig(galType).pseudoOlmcs !== null) {
          this.error(18, token.line, token.column);
        }
        name = token.value;
        this.advance();
        break;

      default:
        this.error(5, token.line, token.column);
        name = 'NC';
        // Consume it. Without this the same token was re-read for every
        // remaining pin, turning one bad character into one error per pin.
        this.advance();
        break;
    }

    return { name, pinNumber, isNegated, line: token.line, column: token.column };
  }

  /**
   * Parse all boolean equations.
   *
   * equation = output [suffix] '=' expression
   */
  private parseEquations(galType: GalType): Equation[] {
    const equations: Equation[] = [];

    this.skipNewlines();

    // Must have at least one equation
    if (this.isAtEnd() || this.peek().type === 'DESCRIPTION' || this.peek().type === 'EOF') {
      this.error(33, this.peek().line, this.peek().column);
      return equations;
    }

    while (!this.isAtEnd() && this.peek().type !== 'DESCRIPTION' && this.peek().type !== 'EOF') {
      this.skipNewlines();

      if (this.isAtEnd() || this.peek().type === 'DESCRIPTION' || this.peek().type === 'EOF') {
        break;
      }

      const before = this.current;
      try {
        equations.push(this.parseEquation(galType));
      } catch {
        // Skip to next newline and try to continue parsing
        this.synchronize();
      }

      // Every iteration must consume at least one token, or the loop spins
      // forever on the same line while the error list grows without bound.
      // parseEquation throws on every failure path today; this guard keeps
      // a future non-throwing failure from reintroducing the hang.
      if (this.current === before) {
        this.synchronize();
      }
    }

    return equations;
  }

  /**
   * Parse a single equation.
   */
  private parseEquation(galType: GalType): Equation {
    const startToken = this.peek();

    // Parse output pin (may be negated); throws on a malformed or unknown pin
    const output = this.parseOutputPin(galType);

    // Check for suffix (.T, .R, .E, .CLK, .ARST, .APRST)
    let suffix: Suffix | null = null;
    if (this.peek().type === 'SUFFIX') {
      suffix = this.parseSuffix(galType, output);
    }

    // Expect '='
    if (this.peek().type !== 'EQUALS') {
      this.error(14, this.peek().line, this.peek().column);
      throw new Error('Parse error');
    }
    this.advance();

    // Parse expression
    const expression = this.parseExpression(galType);

    return {
      output,
      suffix,
      expression,
      line: startToken.line,
    };
  }

  /**
   * Parse an output pin reference (left side of equation).
   */
  private parseOutputPin(galType: GalType): PinReference {
    const token = this.peek();
    let isNegated = false;

    // Handle AR and SP for GAL22V10
    if (token.type === 'AR') {
      this.advance();
      return {
        name: 'AR',
        pinNumber: DUMMY_OLMC_AR + 14, // Internal pin number
        isNegated: false,
      };
    }
    if (token.type === 'SP') {
      this.advance();
      return {
        name: 'SP',
        pinNumber: DUMMY_OLMC_SP + 14, // Internal pin number
        isNegated: false,
      };
    }

    if (token.type !== 'IDENTIFIER') {
      // Throw rather than return null: the caller's recovery (synchronize)
      // only runs on a throw, and returning without consuming the token
      // would leave parseEquations looping on this line forever.
      this.error(11, token.line, token.column);
      throw new Error('Parse error');
    }

    const name = token.value;
    isNegated = name.startsWith('/');
    const baseName = isNegated ? name.substring(1) : name;

    // Look up pin number
    const foundPin = this.pinMap.get(baseName);
    if (foundPin === undefined) {
      this.error(11, token.line, token.column);
      throw new Error('Parse error');
    }
    const pinNumber = foundPin;

    // Check if pin declaration was negated (affects polarity)
    const pinDecl = this.pins.find((p) => p.pinNumber === pinNumber);
    if (pinDecl?.isNegated) {
      isNegated = !isNegated;
    }

    this.advance();

    return { name: baseName, pinNumber, isNegated };
  }

  /**
   * Parse a suffix after the output pin.
   */
  private parseSuffix(galType: GalType, output: PinReference): Suffix | null {
    const token = this.peek();
    const suffix = token.value as Suffix;

    // .CLK/.ARST/.APRST only exist on chips with per-OLMC control rows
    if (!getChipConfig(galType).perOlmcAsyncControls) {
      if (suffix === 'CLK') {
        this.error(34, token.line, token.column);
        this.advance();
        return null;
      }
      if (suffix === 'ARST') {
        this.error(35, token.line, token.column);
        this.advance();
        return null;
      }
      if (suffix === 'APRST') {
        this.error(36, token.line, token.column);
        this.advance();
        return null;
      }
    }

    // Check for negation on control suffixes
    if (['E', 'CLK', 'ARST', 'APRST'].includes(suffix) && output.isNegated) {
      this.error(19, token.line, token.column);
    }

    this.advance();
    return suffix;
  }

  /**
   * Parse a boolean expression (sum of products).
   *
   * expression = productTerm (OR productTerm)*
   *
   * Multi-line equations are supported:
   *   Y = A * B
   *     + C * D
   */
  private parseExpression(galType: GalType): Expression {
    const terms: ProductTerm[] = [];

    // Skip any leading newlines (allows newline after '=')
    this.skipNewlines();

    // Parse first product term
    terms.push(this.parseProductTerm(galType));

    // Parse additional OR'd terms (skip newlines to handle multi-line equations)
    this.skipNewlines();
    while (this.peek().type === 'OR') {
      this.advance(); // consume OR
      this.skipNewlines(); // allow newline after operator
      terms.push(this.parseProductTerm(galType));
      this.skipNewlines(); // allow newline after product term
    }

    if (terms.length === 1) {
      return terms[0];
    }

    return {
      type: 'sum_of_products',
      terms,
    };
  }

  /**
   * Parse a product term (AND of factors).
   *
   * productTerm = factor (AND factor)*
   *
   * Multi-line product terms are supported:
   *   Y = A * B
   *       * C * D
   */
  private parseProductTerm(galType: GalType): ProductTerm {
    const factors: PinReference[] = [];

    // Parse first factor
    factors.push(this.parseFactor(galType));

    // Parse additional AND'd factors (skip newlines to handle multi-line)
    this.skipNewlines();
    while (this.peek().type === 'AND') {
      this.advance(); // consume AND
      this.skipNewlines(); // allow newline after operator
      factors.push(this.parseFactor(galType));
      this.skipNewlines(); // allow newline after factor
    }

    return {
      type: 'product_term',
      factors,
    };
  }

  /**
   * Parse a single factor (pin reference, possibly negated).
   *
   * factor = [NOT] pinReference
   */
  private parseFactor(galType: GalType): PinReference {
    const token = this.peek();

    // Handle GND (produces constant 0 - all fuses blown)
    if (token.type === 'GND') {
      this.advance();
      return {
        name: 'GND',
        pinNumber: getChipConfig(galType).numPins / 2,
        isNegated: false,
      };
    }

    // Handle VCC (produces constant 1 - no fuses blown)
    if (token.type === 'VCC') {
      this.advance();
      return {
        name: 'VCC',
        pinNumber: getChipConfig(galType).numPins,
        isNegated: false,
      };
    }

    // Handle NC
    if (token.type === 'NC') {
      this.error(12, token.line, token.column);
      this.advance();
      // Return a dummy reference
      return { name: 'NC', pinNumber: NC_PIN, isNegated: false };
    }

    // Handle AR/SP in equations (not allowed)
    if (token.type === 'AR' || token.type === 'SP') {
      this.error(31, token.line, token.column);
      this.advance();
      return { name: token.value, pinNumber: 0, isNegated: false };
    }

    // Regular identifier (pin reference)
    if (token.type !== 'IDENTIFIER') {
      this.error(11, token.line, token.column);
      throw new Error('Parse error');
    }

    let isNegated = token.value.startsWith('/');
    const baseName = isNegated ? token.value.substring(1) : token.value;

    // Look up pin number
    const foundPin = this.pinMap.get(baseName);
    if (foundPin === undefined) {
      this.error(11, token.line, token.column);
      throw new Error('Parse error');
    }

    // Check if pin declaration was negated
    const pinDecl = this.pins.find((p) => p.pinNumber === foundPin);
    if (pinDecl?.isNegated) {
      isNegated = !isNegated;
    }

    this.advance();

    return {
      name: baseName,
      pinNumber: foundPin,
      isNegated,
    };
  }

  // ==================== Helper Methods ====================

  /**
   * Get the current token without advancing.
   */
  private peek(): Token {
    return this.tokens[this.current];
  }

  /**
   * Advance to the next token and return the previous one.
   */
  private advance(): Token {
    if (!this.isAtEnd()) {
      this.current++;
    }
    return this.tokens[this.current - 1];
  }

  /**
   * Check if we've reached the end of the token stream.
   */
  private isAtEnd(): boolean {
    return this.peek().type === 'EOF';
  }

  /**
   * Skip over newline tokens.
   */
  private skipNewlines(): void {
    while (this.peek().type === 'NEWLINE') {
      this.advance();
    }
  }

  /**
   * Expect and consume a newline token.
   */
  private expectNewline(): void {
    if (this.peek().type === 'NEWLINE') {
      this.advance();
    }
    // Be lenient if no newline (file might have different line endings)
  }

  /**
   * Add an error to the error list.
   */
  private error(code: number, line: number, column: number, customMessage?: string): void {
    this.errors.push(createError(code, line, column, undefined, customMessage));
  }

  /**
   * Recover from an error by skipping to the next newline.
   */
  private synchronize(): void {
    this.advance();
    while (!this.isAtEnd()) {
      if (this.tokens[this.current - 1].type === 'NEWLINE') {
        return;
      }
      if (this.peek().type === 'DESCRIPTION') {
        return;
      }
      this.advance();
    }
  }
}

/**
 * Convenience function to parse tokens into IR.
 */
export function parse(tokens: Token[]): { ir: CompilerIR | null; errors: CompilerError[] } {
  const parser = new Parser(tokens);
  return parser.parse();
}
