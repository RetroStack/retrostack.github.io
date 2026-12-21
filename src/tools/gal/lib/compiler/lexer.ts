/**
 * GAL COMPILER LEXER (TOKENIZER)
 * ==============================
 *
 * The lexer is the first stage of the compilation pipeline. It takes raw
 * source code text and breaks it into a sequence of tokens - the smallest
 * meaningful units of the language.
 *
 * WHAT IS TOKENIZATION?
 * ---------------------
 * Tokenization (or lexical analysis) is the process of converting a string
 * of characters into a sequence of tokens. Each token represents a logical
 * unit such as:
 * - Keywords (GAL16V8, DESCRIPTION)
 * - Identifiers (pin names like Clock, Data, Q0)
 * - Operators (=, *, +, /)
 * - Special symbols (., NC, GND, VCC)
 *
 * WHY TRACK LINE AND COLUMN?
 * --------------------------
 * We track the line and column position of each token so that error messages
 * can point to the exact location of problems in the source code. This makes
 * debugging much easier for users.
 *
 * Example:
 *   "Y = A * B" becomes these tokens:
 *   [IDENTIFIER:"Y" line:1 col:1]
 *   [EQUALS:"=" line:1 col:3]
 *   [IDENTIFIER:"A" line:1 col:5]
 *   [AND:"*" line:1 col:7]
 *   [IDENTIFIER:"B" line:1 col:9]
 */

import type { Token, TokenType, CompilerError } from './types';
import { createError } from './errors';

/**
 * The Lexer class performs tokenization of GAL source code.
 *
 * Usage:
 *   const lexer = new Lexer(sourceCode);
 *   const tokens = lexer.tokenize();
 */
export class Lexer {
  private source: string;
  private pos: number = 0;
  private line: number = 1;
  private column: number = 1;
  private tokens: Token[] = [];
  private errors: CompilerError[] = [];

  /**
   * GAL type keywords that can appear on the first line.
   */
  private static readonly GAL_TYPES = ['GAL16V8', 'GAL20V8', 'GAL22V10', 'GAL20RA10'];

  /**
   * Suffix keywords that can follow a dot after a pin name.
   */
  private static readonly SUFFIXES = ['T', 'R', 'E', 'CLK', 'ARST', 'APRST'];

  /** Set by the type that opens the file: the next line is the signature. */
  private signatureNext = false;

  /**
   * Spaces that are not the ASCII one, and the byte-order mark: a no-break
   * space comes along with text copied from a web page, and is still a space.
   */
  private static readonly OTHER_SPACE = /[\u00a0\u1680\u2000-\u200b\u2028\u2029\u202f\u205f\u3000\ufeff]/;

  constructor(source: string) {
    // Normalize line endings to LF only
    this.source = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }

  /**
   * Tokenize the entire source code.
   *
   * @returns Object containing tokens and any lexer errors
   */
  tokenize(): { tokens: Token[]; errors: CompilerError[] } {
    while (!this.isAtEnd()) {
      this.scanToken();
    }

    // Add EOF token
    this.addToken('EOF', '');

    return { tokens: this.tokens, errors: this.errors };
  }

  /**
   * Check if we've reached the end of the source.
   */
  private isAtEnd(): boolean {
    return this.pos >= this.source.length;
  }

  /**
   * Get the current character without advancing.
   */
  private peek(): string {
    if (this.isAtEnd()) return '\0';
    return this.source[this.pos];
  }

  /**
   * Get the next character without advancing.
   */
  private peekNext(): string {
    if (this.pos + 1 >= this.source.length) return '\0';
    return this.source[this.pos + 1];
  }

  /**
   * Consume and return the current character, advancing position.
   */
  private advance(): string {
    const char = this.source[this.pos];
    this.pos++;
    if (char === '\n') {
      this.line++;
      this.column = 1;
    } else {
      this.column++;
    }
    return char;
  }

  /**
   * Add a token to the token list.
   */
  private addToken(type: TokenType, value: string, line?: number, column?: number): void {
    this.tokens.push({
      type,
      value,
      line: line ?? this.line,
      column: column ?? this.column,
    });
  }

  /**
   * Check if a character is alphabetic (a-z, A-Z).
   */
  private isAlpha(char: string): boolean {
    return /^[a-zA-Z]$/.test(char);
  }

  /**
   * Check if a character is a digit (0-9).
   */
  private isDigit(char: string): boolean {
    return /^[0-9]$/.test(char);
  }

  /**
   * Check if a character is alphanumeric.
   */
  private isAlphaNumeric(char: string): boolean {
    return this.isAlpha(char) || this.isDigit(char);
  }

  /**
   * Check if a character is a negation operator (/ or !).
   */
  private isNegation(char: string): boolean {
    return char === '/' || char === '!';
  }

  /**
   * Check if a character is an AND operator (* or &).
   */
  private isAnd(char: string): boolean {
    return char === '*' || char === '&';
  }

  /**
   * Check if a character is an OR operator (+ or #).
   */
  private isOr(char: string): boolean {
    return char === '+' || char === '#';
  }

  /**
   * Check if a character is whitespace (but not newline).
   */
  private isWhitespace(char: string): boolean {
    return char === ' ' || char === '\t';
  }

  /**
   * Scan the next token from the source.
   *
   * This is the main tokenization logic. It examines the current character
   * and decides what kind of token to create.
   */
  private scanToken(): void {
    const startLine = this.line;
    const startColumn = this.column;
    const char = this.advance();

    switch (char) {
      // Single-character tokens
      case '=':
        this.addToken('EQUALS', '=', startLine, startColumn);
        break;

      case '.':
        this.scanSuffix(startLine, startColumn);
        break;

      // Operators
      case '*':
      case '&':
        this.addToken('AND', char, startLine, startColumn);
        break;

      case '+':
      case '#':
        this.addToken('OR', char, startLine, startColumn);
        break;

      // Negation - could be operator or part of pin name
      case '/':
      case '!':
        // If followed by alphanumeric, it's a negated pin reference
        if (this.isAlpha(this.peek())) {
          this.scanIdentifier(true, startLine, startColumn);
        } else {
          this.addToken('NOT', char, startLine, startColumn);
        }
        break;

      // Comments - skip to end of line
      case ';':
        this.skipComment();
        break;

      // Newlines are significant for structure
      case '\n':
        this.addToken('NEWLINE', '\n', startLine, startColumn);
        if (this.signatureNext) {
          this.signatureNext = false;
          this.scanSignature();
        }
        break;

      // Skip whitespace
      case ' ':
      case '\t':
      case '\r':
        // Ignore
        break;

      default:
        // Identifiers and keywords
        if (this.isAlpha(char) || this.isDigit(char)) {
          // Back up to rescan the full identifier
          this.pos--;
          this.column--;
          this.scanIdentifier(false, startLine, startColumn);
        } else if (char.charCodeAt(0) > 31 && char.charCodeAt(0) < 127) {
          // Unexpected printable character
          this.errors.push(
            createError(5, startLine, startColumn, 1, `Unexpected character: '${char}'`)
          );
        } else if (char.charCodeAt(0) > 126 && !Lexer.OTHER_SPACE.test(char)) {
          // A letter or sign the language does not have. It was dropped, and
          // what was left compiled as some other design: "ÄB" was the pin B.
          // Named by its code point too, for the ones that cannot be seen.
          const codePoint = char.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0');
          this.errors.push(
            createError(5, startLine, startColumn, 1, `Unexpected character: '${char}' (U+${codePoint})`)
          );
        }
        // Control characters, and spaces of other kinds, are passed over
        break;
    }
  }

  /**
   * Scan a suffix after a dot (e.g., .T, .R, .E, .CLK).
   */
  private scanSuffix(startLine: number, startColumn: number): void {
    const suffixStart = this.pos;

    // Read all alpha characters
    while (this.isAlpha(this.peek())) {
      this.advance();
    }

    const suffix = this.source.substring(suffixStart, this.pos).toUpperCase();

    if (Lexer.SUFFIXES.includes(suffix)) {
      this.addToken('SUFFIX', suffix, startLine, startColumn);
    } else if (suffix.length > 0) {
      this.errors.push(
        createError(13, startLine, startColumn, suffix.length + 1)
      );
      // Still emit a DOT token so parsing can continue
      this.addToken('DOT', '.', startLine, startColumn);
    } else {
      // Just a dot with nothing after it
      this.addToken('DOT', '.', startLine, startColumn);
    }
  }

  /**
   * Scan an identifier (pin name, keyword, etc.).
   *
   * @param negated - Whether the identifier is preceded by a negation
   * @param startLine - Line where the identifier starts
   * @param startColumn - Column where the identifier starts
   */
  private scanIdentifier(negated: boolean, startLine: number, startColumn: number): void {
    const identStart = this.pos;

    // Read all alphanumeric characters
    while (this.isAlphaNumeric(this.peek())) {
      this.advance();
    }

    const value = this.source.substring(identStart, this.pos);
    const fullValue = negated ? '/' + value : value;

    // Check for keywords
    if (Lexer.GAL_TYPES.includes(value.toUpperCase())) {
      // The line after the type that opens the file is the signature.
      if (this.tokens.length === 0) {
        this.signatureNext = true;
      }
      this.addToken('GAL_TYPE', value.toUpperCase(), startLine, startColumn);
    } else if (value.toUpperCase() === 'DESCRIPTION') {
      this.addToken('DESCRIPTION', value, startLine, startColumn);
      // Skip rest of file after DESCRIPTION
      this.skipToEnd();
    } else if (value.toUpperCase() === 'NC') {
      this.addToken('NC', fullValue, startLine, startColumn);
    } else if (value.toUpperCase() === 'GND') {
      if (negated) {
        this.errors.push(createError(25, startLine, startColumn));
      }
      this.addToken('GND', value, startLine, startColumn);
    } else if (value.toUpperCase() === 'VCC') {
      if (negated) {
        this.errors.push(createError(25, startLine, startColumn));
      }
      this.addToken('VCC', value, startLine, startColumn);
    } else if (value.toUpperCase() === 'AR') {
      // The negation is kept for the parser, which knows the chip: only on one
      // with AR and SP terms are these two words, and a negated one an error.
      this.addToken('AR', fullValue, startLine, startColumn);
    } else if (value.toUpperCase() === 'SP') {
      this.addToken('SP', fullValue, startLine, startColumn);
    } else {
      // Regular identifier (pin name)
      if (value.length > 8) {
        this.errors.push(createError(4, startLine, startColumn, value.length));
      }
      this.addToken('IDENTIFIER', fullValue, startLine, startColumn);
    }
  }

  /**
   * Take the signature line whole, as one token. It is free text, not code:
   * read as code, a signature that was no legal pin name ("Counter16",
   * "4-bit") failed the compile with errors about pin names, a space was
   * dropped from one, and a semicolon cut it short.
   */
  private scanSignature(): void {
    const line = this.line;
    const column = this.column;
    const start = this.pos;
    while (!this.isAtEnd() && this.peek() !== '\n') {
      this.advance();
    }
    this.addToken('SIGNATURE', this.source.substring(start, this.pos), line, column);
  }

  /**
   * Skip a comment (everything after semicolon until end of line).
   */
  private skipComment(): void {
    while (this.peek() !== '\n' && !this.isAtEnd()) {
      this.advance();
    }
  }

  /**
   * Skip to end of file (used after DESCRIPTION keyword).
   */
  private skipToEnd(): void {
    while (!this.isAtEnd()) {
      this.advance();
    }
  }
}

/**
 * Convenience function to tokenize source code.
 */
export function tokenize(source: string): { tokens: Token[]; errors: CompilerError[] } {
  const lexer = new Lexer(source);
  return lexer.tokenize();
}
