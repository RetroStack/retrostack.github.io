import type { Token, TokenType, SyntaxProfile, AssemblerError } from "@/tools/ide/lib/types/assembler";

export class Lexer {
  private source: string;
  private pos = 0;
  private line = 1;
  private col = 1;
  private profile: SyntaxProfile;
  private tokens: Token[] = [];
  /** What was read as something other than was written: a string with no end, a character of no use. */
  readonly warnings: AssemblerError[] = [];

  constructor(source: string, profile: SyntaxProfile) {
    this.source = source;
    this.profile = profile;
  }

  tokenize(): Token[] {
    this.tokens = [];
    this.pos = 0;
    this.line = 1;
    this.col = 1;

    while (this.pos < this.source.length) {
      this.skipWhitespace();
      if (this.pos >= this.source.length) break;

      const ch = this.source[this.pos];

      // Newline
      if (ch === "\n") {
        this.emit("newline", "\n");
        this.pos++;
        this.line++;
        this.col = 1;
        continue;
      }
      if (ch === "\r") {
        this.pos++;
        if (this.pos < this.source.length && this.source[this.pos] === "\n") {
          this.pos++;
        }
        this.emit("newline", "\n");
        this.line++;
        this.col = 1;
        continue;
      }

      // Comments
      if (this.isCommentStart(ch)) {
        this.readComment();
        continue;
      }

      // Strings
      if (ch === '"' || ch === "'") {
        this.readString(ch);
        continue;
      }

      // Numbers
      if (this.isNumberStart()) {
        this.readNumber();
        continue;
      }

      // Operators and punctuation
      if (ch === ",") { this.emit("comma", ","); this.advance(); continue; }
      if (ch === "(") { this.emit("lparen", "("); this.advance(); continue; }
      if (ch === ")") { this.emit("rparen", ")"); this.advance(); continue; }
      if (ch === "[") { this.emit("lbracket", "["); this.advance(); continue; }
      if (ch === "]") { this.emit("rbracket", "]"); this.advance(); continue; }
      if (ch === ":") { this.emit("colon", ":"); this.advance(); continue; }
      if (ch === "#") { this.emit("hash", "#"); this.advance(); continue; }
      if (ch === "+") { this.emit("plus", "+"); this.advance(); continue; }
      if (ch === "-") { this.emit("minus", "-"); this.advance(); continue; }
      if (ch === "*") { this.emit("star", "*"); this.advance(); continue; }
      if (ch === "=") { this.emit("operator", "="); this.advance(); continue; }

      // Remaining expression operators. These used to fall through to the
      // unknown-character branch below and were emitted as identifiers, so
      // `SCREEN >> 8` reached the parser as four separate tokens.
      if (ch === "<" || ch === ">") {
        // << and >> are single operators.
        if (this.source[this.pos + 1] === ch) {
          this.emit("operator", ch + ch);
          this.advance();
          this.advance();
        } else {
          this.emit("operator", ch);
          this.advance();
        }
        continue;
      }
      if (ch === "/" || ch === "&" || ch === "|" || ch === "^" || ch === "~") {
        this.emit("operator", ch);
        this.advance();
        continue;
      }

      // Directives (starting with . or without prefix)
      if (ch === "." && this.profile.directivePrefix === ".") {
        this.readDirective();
        continue;
      }

      // Identifiers (labels, mnemonics, registers, directives without prefix)
      if (this.isIdentStart(ch)) {
        this.readIdentifier();
        continue;
      }

      // Dollar sign (6502 hex prefix or current PC)
      if (ch === "$") {
        if (this.pos + 1 < this.source.length && this.isHexDigit(this.source[this.pos + 1])) {
          this.readNumber();
          continue;
        }
        this.emit("dollar", "$");
        this.advance();
        continue;
      }

      // Unknown character: handed on as a name of its own, which no statement has room for.
      this.warnings.push({ message: `"${ch}" is not a character of this assembly language.`, line: this.line, severity: "warning" });
      this.tokens.push({ type: "identifier", value: ch, line: this.line, col: this.col });
      this.advance();
    }

    this.emit("eof", "");
    return this.tokens;
  }

  private skipWhitespace(): void {
    while (this.pos < this.source.length) {
      const ch = this.source[this.pos];
      if (ch === " " || ch === "\t") {
        this.pos++;
        this.col++;
      } else {
        break;
      }
    }
  }

  private isCommentStart(ch: string): boolean {
    // A star opens a comment only as the first thing on its line. After
    // anything else it multiplies, or stands for the current address: taken
    // for a comment there, `LDAA #4*8` assembled as `LDAA #4`.
    if (ch === "*" && !this.atLineStart()) return false;
    return this.profile.commentPrefixes.includes(ch);
  }

  /** Whether only blanks stand between the start of the line and here. */
  private atLineStart(): boolean {
    for (let i = this.pos - 1; i >= 0; i--) {
      const before = this.source[i];
      if (before === "\n" || before === "\r") return true;
      if (before !== " " && before !== "\t") return false;
    }
    return true;
  }

  private readComment(): void {
    const startCol = this.col;
    let value = "";
    while (this.pos < this.source.length && this.source[this.pos] !== "\n" && this.source[this.pos] !== "\r") {
      value += this.source[this.pos];
      this.pos++;
      this.col++;
    }
    this.tokens.push({ type: "comment", value, line: this.line, col: startCol });
  }

  private readString(quote: string): void {
    const startCol = this.col;
    this.pos++; // skip opening quote
    this.col++;
    let value = "";
    while (this.pos < this.source.length && this.source[this.pos] !== quote && this.source[this.pos] !== "\n") {
      if (this.source[this.pos] === "\\" && this.pos + 1 < this.source.length) {
        this.pos++;
        this.col++;
        const esc = this.source[this.pos];
        if (esc === "n") value += "\n";
        else if (esc === "r") value += "\r";
        else if (esc === "t") value += "\t";
        else if (esc === "0") value += "\0";
        else value += esc;
      } else {
        value += this.source[this.pos];
      }
      this.pos++;
      this.col++;
    }
    if (this.pos < this.source.length && this.source[this.pos] === quote) {
      this.pos++; // skip closing quote
      this.col++;
    } else {
      // The line ended first. The string is what there was of it, as before.
      this.warnings.push({ message: `This string is not closed: ${quote}${value}`, line: this.line, severity: "warning" });
    }
    this.tokens.push({ type: "string", value, line: this.line, col: startCol });
  }

  private isNumberStart(): boolean {
    const ch = this.source[this.pos];
    // Decimal digit
    if (ch >= "0" && ch <= "9") return true;
    // $ prefix for hex (6502/6800)
    if (ch === "$" && this.pos + 1 < this.source.length && this.isHexDigit(this.source[this.pos + 1])) return true;
    // % prefix for binary
    if (ch === "%" && this.pos + 1 < this.source.length && (this.source[this.pos + 1] === "0" || this.source[this.pos + 1] === "1")) return true;
    return false;
  }

  private readNumber(): void {
    const startCol = this.col;
    const startPos = this.pos;

    // $ prefix hex
    if (this.source[this.pos] === "$") {
      this.pos++;
      this.col++;
      while (this.pos < this.source.length && this.isHexDigit(this.source[this.pos])) {
        this.pos++;
        this.col++;
      }
      this.tokens.push({ type: "number", value: this.source.substring(startPos, this.pos), line: this.line, col: startCol });
      return;
    }

    // % prefix binary
    if (this.source[this.pos] === "%") {
      this.pos++;
      this.col++;
      while (this.pos < this.source.length && (this.source[this.pos] === "0" || this.source[this.pos] === "1")) {
        this.pos++;
        this.col++;
      }
      this.tokens.push({ type: "number", value: this.source.substring(startPos, this.pos), line: this.line, col: startCol });
      return;
    }

    // 0x prefix hex
    if (this.source[this.pos] === "0" && this.pos + 1 < this.source.length &&
      (this.source[this.pos + 1] === "x" || this.source[this.pos + 1] === "X")) {
      this.pos += 2;
      this.col += 2;
      while (this.pos < this.source.length && this.isHexDigit(this.source[this.pos])) {
        this.pos++;
        this.col++;
      }
      this.tokens.push({ type: "number", value: this.source.substring(startPos, this.pos), line: this.line, col: startCol });
      return;
    }

    // 0b prefix binary
    if (this.source[this.pos] === "0" && this.pos + 1 < this.source.length &&
      (this.source[this.pos + 1] === "b" || this.source[this.pos + 1] === "B")) {
      this.pos += 2;
      this.col += 2;
      while (this.pos < this.source.length && (this.source[this.pos] === "0" || this.source[this.pos] === "1")) {
        this.pos++;
        this.col++;
      }
      this.tokens.push({ type: "number", value: this.source.substring(startPos, this.pos), line: this.line, col: startCol });
      return;
    }

    // Decimal or hex with H suffix
    while (this.pos < this.source.length && this.isHexDigit(this.source[this.pos])) {
      this.pos++;
      this.col++;
    }
    // Check for H suffix (Z80/8080 style hex)
    if (this.pos < this.source.length && (this.source[this.pos] === "h" || this.source[this.pos] === "H")) {
      this.pos++;
      this.col++;
    }
    // Check for B suffix (binary)
    else if (this.pos < this.source.length && (this.source[this.pos] === "b" || this.source[this.pos] === "B")) {
      const numStr = this.source.substring(startPos, this.pos);
      if (/^[01]+$/.test(numStr)) {
        this.pos++;
        this.col++;
      }
    }

    this.tokens.push({ type: "number", value: this.source.substring(startPos, this.pos), line: this.line, col: startCol });
  }

  private readDirective(): void {
    const startCol = this.col;
    this.pos++; // skip .
    this.col++;
    let name = ".";
    while (this.pos < this.source.length && this.isIdentChar(this.source[this.pos])) {
      name += this.source[this.pos];
      this.pos++;
      this.col++;
    }
    this.tokens.push({ type: "directive", value: name.toUpperCase(), line: this.line, col: startCol });
  }

  private readIdentifier(): void {
    const startCol = this.col;
    let name = "";
    while (this.pos < this.source.length && this.isIdentChar(this.source[this.pos])) {
      name += this.source[this.pos];
      this.pos++;
      this.col++;
    }
    this.tokens.push({ type: "identifier", value: name, line: this.line, col: startCol });
  }

  private isIdentStart(ch: string): boolean {
    return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_" || ch === "@" || ch === "?";
  }

  private isIdentChar(ch: string): boolean {
    return this.isIdentStart(ch) || (ch >= "0" && ch <= "9") || ch === "'";
  }

  private isHexDigit(ch: string): boolean {
    return (ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f") || (ch >= "A" && ch <= "F");
  }

  private emit(type: TokenType, value: string): void {
    this.tokens.push({ type, value, line: this.line, col: this.col });
  }

  private advance(): void {
    this.pos++;
    this.col++;
  }
}
