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
  GalType,
  PinDeclaration,
  PinReference,
  Equation,
  Expression,
  ProductTerm,
  Suffix,
  CompilerError,
  CompilerIR,
} from './types';
import { getChipConfig, NC_PIN, DUMMY_OLMC_AR, DUMMY_OLMC_SP } from './constants';
import { createError, describeError } from './errors';
import { errorMessage } from '@/core/lib/errors';
import { createLogger } from '@/core/lib/log';

const log = createLogger('gal');

/**
 * The parser giving up on what it is reading, having recorded why. It is the
 * only thing the parser throws on purpose: anything else is a fault in it.
 */
class ParseAbort extends Error {
  constructor() {
    super('Parse error');
    this.name = 'ParseAbort';
  }
}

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
    } catch (caught) {
      // A refusal records its error and throws a ParseAbort. Anything else
      // that is thrown is a fault in the parser, and is said to be one and
      // logged, whatever else the source was refused for: the page showed a
      // failed compile with nothing under it. A ParseAbort with nothing
      // recorded is the same fault, by another road.
      const fault = !(caught instanceof ParseAbort);
      if (fault) log.error('the parser failed:', caught);
      if (fault || this.errors.length === 0) {
        const at = this.tokens[Math.min(this.current, this.tokens.length - 1)];
        const detail = errorMessage(caught);
        this.error(50, at?.line ?? 1, at?.column ?? 1, `Internal compiler error: ${detail}`);
      }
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

    // AR and SP are words of the language only on a chip that has the two
    // terms. On any other they are names like any other: read as the words
    // everywhere, a pin could be named SP on a GAL16V8, but its equation was
    // set aside as the SP term of a chip that has none, and never burned.
    const hasArSp = getChipConfig(galType).pseudoOlmcs !== null;
    if (!hasArSp) {
      this.tokens = this.tokens.map((token) =>
        token.type === 'AR' || token.type === 'SP' ? { ...token, type: 'IDENTIFIER' } : token
      );
    }

    // Line 2: Signature
    const signature = this.parseSignature();

    // Lines 3-4: Pin declarations
    this.parsePinDeclarations(galType);

    // Remaining lines: Equations
    const equations = this.parseEquations(galType);

    // Separate the AR/SP equations on chips that have them
    let arEquation: Equation | undefined;
    let spEquation: Equation | undefined;

    if (hasArSp) {
      for (const eq of equations) {
        // One equation each: a second used to replace the first without a word.
        if (eq.output.name === 'AR') {
          if (arEquation) this.error(40, eq.line, eq.column, undefined, eq.length);
          else arEquation = eq;
        } else if (eq.output.name === 'SP') {
          if (spEquation) this.error(40, eq.line, eq.column, undefined, eq.length);
          else spEquation = eq;
        }
      }
    }

    // Filter out AR/SP from main equations, where they are the two terms
    const mainEquations = hasArSp
      ? equations.filter((eq) => eq.output.name !== 'AR' && eq.output.name !== 'SP')
      : equations;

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
      throw new ParseAbort();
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
    // The lexer hands the line over whole; a file that ends with its first line has none.
    if (this.peek().type !== 'SIGNATURE') {
      return '';
    }
    const line = this.advance().value;

    // Skip the newline
    if (this.peek().type === 'NEWLINE') {
      this.advance();
    }

    // The chip stores eight bytes: printable ASCII only, without the space
    // around the text, and with no space left dangling where it is cut.
    return line.replace(/[^\x20-\x7e]/g, '').trim().substring(0, 8).trimEnd();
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
        throw new ParseAbort();
      }

      const pin = this.parsePinDeclaration(i + 1, numPins, gndPin);
      this.pins.push(pin);

      // Build pin name lookup map (without negation prefix)
      const name = pin.name.startsWith('/') ? pin.name.substring(1) : pin.name;
      if (name !== 'NC' && name !== 'GND' && name !== 'VCC') {
        // Check for duplicate names, at the second of them (it was reported at the pin after it)
        const firstPin = this.pinMap.get(name);
        if (firstPin !== undefined) {
          // Over the whole of the name as written, a leading "/" included
          this.error(9, pin.line, pin.column, describeError.pinDefinedTwice(name, firstPin), pin.name.length);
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
    gndPin: number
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
        // A negated name with no space before it is a "/" in the middle of
        // this one ("A/B"). It was read as a pin of its own, which pushed
        // every pin after it along by one and reported each of those.
        while (
          this.peek().type === 'IDENTIFIER' &&
          this.peek().value.startsWith('/') &&
          this.peek().line === token.line &&
          this.peek().column === this.tokens[this.current - 1].column + this.tokens[this.current - 1].value.length
        ) {
          this.error(10, this.peek().line, this.peek().column);
          this.advance();
        }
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

      case 'NOT':
        // A "/" with no name after it. What follows is the pin it was written
        // for, and is read as that pin: one slip is one error, and the pins
        // after it keep their numbers.
        this.error(3, token.line, token.column);
        this.advance();
        if (this.peek().type === 'IDENTIFIER' && this.peek().line === token.line) {
          const pin = this.parsePinDeclaration(pinNumber, numPins, gndPin);
          return { ...pin, isNegated: !pin.isNegated };
        }
        name = 'NC';
        break;

      case 'AR':
      case 'SP':
        // Reserved words here: on a chip without AR/SP terms they arrive as identifiers
        this.error(token.value.startsWith('/') ? 32 : 18, token.line, token.column);
        name = token.type;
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
      } catch (caught) {
        // Only the parser's own refusal is recovered from. A fault in reading
        // the equation is not: carried on from, the design compiled without
        // that equation and with no error to say so.
        if (!(caught instanceof ParseAbort)) throw caught;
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
    } else if (this.peek().type === 'DOT') {
      // A "." with nothing after it: it was reported as a missing "="
      this.error(13, this.peek().line, this.peek().column, 'Suffix expected after "." (valid suffixes: .T, .R, .E, .CLK, .ARST, .APRST)');
      throw new ParseAbort();
    }

    // Expect '='
    if (this.peek().type !== 'EQUALS') {
      this.error(14, this.peek().line, this.peek().column);
      throw new ParseAbort();
    }
    this.advance();

    // Parse expression
    const expression = this.parseExpression(galType);

    return {
      output,
      suffix,
      expression,
      line: startToken.line,
      column: startToken.column,
      length: startToken.value.length,
    };
  }

  /**
   * Parse an output pin reference (left side of equation).
   */
  private parseOutputPin(galType: GalType): PinReference {
    const token = this.peek();
    let isNegated = false;

    // Handle AR and SP for GAL22V10
    if ((token.type === 'AR' || token.type === 'SP') && token.value.startsWith('/')) {
      this.error(32, token.line, token.column);
    }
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
      this.error(token.type === 'NOT' ? 3 : 11, token.line, token.column);
      throw new ParseAbort();
    }

    const name = token.value;
    isNegated = name.startsWith('/');
    const baseName = isNegated ? name.substring(1) : name;

    // Look up pin number
    const foundPin = this.pinMap.get(baseName);
    if (foundPin === undefined) {
      this.error(11, token.line, token.column, describeError.unknownPin(baseName), token.value.length);
      throw new ParseAbort();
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
    const written = this.peek();
    const factor = this.readFactor(galType);
    this.expectOperatorOrEnd(written);
    return factor;
  }

  /**
   * What may follow a pin in an equation: an operator, the end of the line,
   * or the next equation. Anything else on the line was taken for the next
   * equation's output and reported as a missing "=" at the end of the line.
   * A negated name with no space before it is a "/" in the middle of a name.
   */
  private expectOperatorOrEnd(written: Token): void {
    const next = this.peek();
    if (next.line !== written.line || ['AND', 'OR', 'NEWLINE', 'EOF', 'DESCRIPTION'].includes(next.type)) {
      return;
    }
    // Another equation may begin on the same line: an output, then "=" or its suffix
    const after = this.tokens[this.current + 1];
    if (['IDENTIFIER', 'AR', 'SP'].includes(next.type) && ['EQUALS', 'SUFFIX', 'DOT'].includes(after.type)) {
      return;
    }
    const glued =
      next.type === 'IDENTIFIER' &&
      next.value.startsWith('/') &&
      next.column === written.column + written.value.length;
    this.error(glued ? 10 : 49, next.line, next.column);
    throw new ParseAbort();
  }

  /** The pin, GND or VCC a factor names. */
  private readFactor(galType: GalType): PinReference {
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
      this.error(token.value.startsWith('/') ? 32 : 31, token.line, token.column);
      this.advance();
      return { name: token.type, pinNumber: 0, isNegated: false };
    }

    // Regular identifier (pin reference)
    if (token.type !== 'IDENTIFIER') {
      this.error(token.type === 'NOT' ? 3 : 11, token.line, token.column);
      throw new ParseAbort();
    }

    let isNegated = token.value.startsWith('/');
    const baseName = isNegated ? token.value.substring(1) : token.value;

    // Look up pin number
    const foundPin = this.pinMap.get(baseName);
    if (foundPin === undefined) {
      this.error(11, token.line, token.column, describeError.unknownPin(baseName), token.value.length);
      throw new ParseAbort();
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
  private error(code: number, line: number, column: number, customMessage?: string, length?: number): void {
    this.errors.push(createError(code, line, column, length, customMessage));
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
