import type { Token, ASTNode, Operand, SyntaxProfile, DirectiveArg, AssemblerError } from "@/tools/ide/lib/types/assembler";

/** The directives the parser knows, without any prefix a syntax puts before them. */
export const DIRECTIVE_NAMES: readonly string[] = [
  "ORG", "EQU", "EQ", "DB", "DW", "DS", "DEFB", "DEFW", "DEFS", "DEFM",
  "BYTE", "WORD", "FILL", "INCLUDE", "END", "IF", "ENDIF", "ELSE",
  "MACRO", "ENDM", "ALIGN", "SECTION", "GLOBAL", "EXTERN",
  // Motorola 6800 data directives. The converter's emitter already knew these
  // (emitter.ts DIRECTIVE_NAMES) — the parser and codegen simply never learned them,
  // so `FCB $48,$45` was reported as an unknown instruction.
  "FCB", "FDB", "FCC", "RMB",
  // 6502 assemblers (DASM, Merlin) spell DB as DFB.
  "DFB",
];

/**
 * The directive that gives a name a value it may be given again, in the
 * syntaxes that have one: SET in Intel's 8080 and 8085 assemblers, DEFL in the
 * Z80's. Not in the list above, which is every syntax's: on a Z80 SET is an
 * instruction, a bit set.
 */
const REDEFINING: Partial<Record<SyntaxProfile["cpu"], string>> = { i8080: "SET", i8085: "SET", z80: "DEFL" };
/** Whether a directive is one of those two, whichever the syntax. */
export const redefines = (directive: string | undefined): boolean => directive === "SET" || directive === "DEFL";
/** How a CPU's syntaxes spell it; undefined for a CPU whose assemblers have none. */
export const redefiningDirective = (cpu: SyntaxProfile["cpu"]): string | undefined => REDEFINING[cpu];

export class Parser {
  /** What was left out of the program without stopping it: a line that is no statement, text after one. */
  readonly warnings: AssemblerError[] = [];
  private tokens: Token[];
  private pos = 0;
  private profile: SyntaxProfile;
  private registerNameSet: Set<string>;
  private isInstruction?: (name: string) => boolean;

  /**
   * `isInstruction` says whether a name is one of the CPU's instructions. With
   * it, the parser says so when it reads one as a label; it reads the source
   * the same with or without.
   */
  constructor(tokens: Token[], profile: SyntaxProfile, isInstruction?: (name: string) => boolean) {
    this.tokens = tokens;
    this.profile = profile;
    this.isInstruction = isInstruction;
    this.registerNameSet = new Set(profile.registerNames.map((n) => n.toUpperCase()));
  }

  parse(): ASTNode[] {
    const nodes: ASTNode[] = [];
    this.pos = 0;

    while (this.pos < this.tokens.length) {
      const token = this.current();
      if (!token || token.type === "eof") break;

      if (token.type === "newline") {
        this.pos++;
        continue;
      }

      if (token.type === "comment") {
        nodes.push({ type: "comment", comment: token.value, line: token.line });
        this.pos++;
        continue;
      }

      const lineStart = this.pos;
      const node = this.parseLine();
      if (node) {
        nodes.push(node);
      }

      // Consume remaining tokens until newline
      const restStart = this.pos;
      while (this.pos < this.tokens.length && this.current()?.type !== "newline" && this.current()?.type !== "eof") {
        if (this.current()?.type === "comment") {
          if (node) node.comment = this.current()!.value;
          this.pos++;
        } else {
          this.pos++;
        }
      }
      // What that loop passed over was dropped without a word: a whole line
      // that is no statement, or whatever followed one.
      const written = (from: number) =>
        this.tokens
          .slice(from, this.pos)
          .filter((skipped) => skipped.type !== "comment")
          .map((skipped) => skipped.value)
          .join(" ");
      if (!node) {
        this.warnings.push({ message: `This line was not understood and was left out: ${written(lineStart)}`, line: token.line, severity: "warning" });
      } else if (written(restStart)) {
        this.warnings.push({ message: `The rest of this line was left out: ${written(restStart)}`, line: token.line, severity: "warning" });
      }
      if (this.current()?.type === "newline") this.pos++;
    }

    return nodes;
  }

  private parseLine(): ASTNode | null {
    const token = this.current();
    if (!token) return null;

    // Directive
    if (token.type === "directive") {
      return this.parseDirective();
    }

    // Identifier could be label, mnemonic, or directive without prefix
    if (token.type === "identifier") {
      // Check if followed by colon → label
      if (this.peek()?.type === "colon") {
        const label = token.value;
        this.pos += 2; // skip identifier and colon

        // Check if there's an instruction on the same line
        if (this.current()?.type === "identifier") {
          const inner = this.parseMnemonicOrDirective();
          if (inner) {
            inner.label = label;
            inner.line = token.line;
            return inner;
          }
        }
        if (this.current()?.type === "directive") {
          const inner = this.parseDirective();
          if (inner) {
            inner.label = label;
            inner.line = token.line;
            return inner;
          }
        }
        return { type: "label", label, line: token.line };
      }

      // `NAME EQU value` and `NAME = value` define a name in every syntax, with
      // or without the colon its labels need and wherever on the line it starts:
      // it is how each of these assemblers' manuals writes an equate. Where
      // labels need a colon the name was taken for an instruction, and "=" was
      // never read at all. An equate has a value, which is what tells it from
      // an instruction whose operand is a label called EQ.
      const equate = this.equateAfterName();
      if (equate) {
        const label = token.value;
        this.pos += 2; // the name, and EQU or "="
        const inner = this.parseDirectiveInner(equate, token.line);
        inner.label = label;
        return inner;
      }

      // An identifier at line start followed by a directive is unambiguously a label,
      // even in a profile that requires colons: no mnemonic is ever followed by a
      // directive. This is how `SCREEN  .EQ 0x3C00` is written in the shipped TRS-80
      // examples, which use EDTASM-style label syntax under the Zilog profile.
      if (this.profile.labelRequiresColon && token.col === 1 && this.peek()?.type === "directive") {
        const label = token.value;
        this.pos++;
        const inner = this.parseDirective();
        if (inner) {
          inner.label = label;
          inner.line = token.line;
          return inner;
        }
      }

      // Label without colon (if profile doesn't require it and identifier is at line start)
      if (!this.profile.labelRequiresColon && token.col === 1) {
        // Check if next token looks like a mnemonic/directive
        const next = this.peek();
        if (next && (next.type === "identifier" || next.type === "directive" || next.type === "newline" || next.type === "eof" || next.type === "comment")) {
          const label = token.value;
          // RTS at the left edge is a label called RTS: no byte is assembled
          // for it, and the routine runs on into what follows. It was not said.
          if (this.isInstruction?.(label)) {
            this.warnings.push({
              message: `"${label}" starts in column 1, so it is read as a label and not as the instruction. Indent it to assemble it.`,
              line: token.line,
              severity: "warning",
            });
          }
          this.pos++;
          if (this.current()?.type === "identifier") {
            const inner = this.parseMnemonicOrDirective();
            if (inner) {
              inner.label = label;
              inner.line = token.line;
              return inner;
            }
          }
          if (this.current()?.type === "directive") {
            const inner = this.parseDirective();
            if (inner) {
              inner.label = label;
              inner.line = token.line;
              return inner;
            }
          }
          return { type: "label", label, line: token.line };
        }
      }

      return this.parseMnemonicOrDirective();
    }

    // `* = expr` sets the origin in DASM and Merlin sources. This used to consume the star
    // and let the caller drop the rest of the line without a word.
    if (token.type === "star") {
      this.pos++;
      const next = this.current();
      if (next?.type === "operator" && next.value === "=") {
        this.pos++;
        return this.parseDirectiveInner("ORG", token.line);
      }
      return null;
    }

    return null;
  }

  /** The directive a name at the current token is being equated with, when what follows it is `EQU value`, `EQ value` or `= value`. */
  private equateAfterName(): string | null {
    const next = this.peek();
    const value = this.tokens[this.pos + 2];
    if (!next || !value || ["newline", "eof", "comment", "comma"].includes(value.type)) return null;
    if (next.type === "operator" && next.value === "=") return "EQU";
    if (next.type === "identifier" && /^EQU?$/i.test(next.value)) return next.value.toUpperCase();
    // `NAME SET value`, where SET is the syntax's directive and not an instruction.
    if (next.type === "identifier" && next.value.toUpperCase() === REDEFINING[this.profile.cpu]) return next.value.toUpperCase();
    return null;
  }

  private parseMnemonicOrDirective(): ASTNode {
    const token = this.current()!;
    const upper = token.value.toUpperCase();

    // Check if it's a directive without prefix
    if (this.isDirective(upper)) {
      // Consume the directive name. The dot-prefixed path in parseDirective() does this
      // too; omitting it here folded the directive's own name into its first argument, so
      // `ORG 2000H` parsed as the single expression "ORG8192" and `DEFB 1,2,3` emitted the
      // ASCII of "DEFB1" followed by 2 and 3.
      this.pos++;
      return this.parseDirectiveInner(upper, token.line);
    }

    // It's a mnemonic
    this.pos++;
    const operands = this.parseOperands();
    return {
      type: "instruction",
      mnemonic: upper,
      operands,
      line: token.line,
    };
  }

  private parseDirective(): ASTNode {
    const token = this.current()!;
    this.pos++;
    return this.parseDirectiveInner(token.value.replace(/^\./, "").toUpperCase(), token.line);
  }

  private parseDirectiveInner(name: string, line: number): ASTNode {
    const args: DirectiveArg[] = [];
    const ends = (t: Token | undefined): t is undefined => !t || t.type === "newline" || t.type === "eof" || t.type === "comment";
    const isOperator = (t: Token | undefined) => !!t && Parser.EXPR_OPERATORS.has(t.type);

    // Read directive arguments until newline. The tokens between two commas
    // are one expression, handed on as text: "1+2", "label*4".
    while (this.pos < this.tokens.length) {
      const t = this.current();
      if (ends(t)) break;

      if (t.type === "comma") {
        this.pos++;
        continue;
      }

      // A string is an argument of its own, unless it is one character with
      // an operator after it: that is the character's code in an expression,
      // as it is in an operand. `"O"+80H` used to be two bytes, 4FH and 80H.
      if (t.type === "string" && !(t.value.length === 1 && isOperator(this.peek()))) {
        args.push({ kind: "string", value: t.value });
        this.pos++;
        continue;
      }

      const start = this.pos;
      const parts: string[] = [];
      // Whether a value is what comes next: at the start, and after an operator or an opening bracket.
      let expectsValue = true;
      let last: Token | undefined;
      let problem: string | undefined;
      while (this.pos < this.tokens.length) {
        const cur = this.current();
        if (ends(cur) || cur.type === "comma") break;
        if (cur.type === "string" && !(cur.value.length === 1 && (isOperator(this.peek()) || (expectsValue && last)))) break;

        // A star multiplies after a value, and is the current address where a value is expected.
        const operator: boolean = cur.type === "star" ? !expectsValue : isOperator(cur) || cur.type === "hash";
        const closes = cur.type === "rparen" || cur.type === "rbracket";
        if (!operator && !closes && !expectsValue && last) {
          // Two values and nothing between them. They used to be run together:
          // `DEFB 10 20` was the one number 1020, cut to FCH.
          problem ??= `These have nothing between them: ${last.value} ${cur.value}. Separate two values with a comma, or join them with an operator.`;
          parts.push(" ");
        }

        if (cur.type === "number") parts.push(this.numericText(cur.value));
        else if (cur.type === "string") parts.push(String(cur.value.charCodeAt(0)));
        else parts.push(cur.value);
        expectsValue = operator || cur.type === "lparen" || cur.type === "lbracket";
        last = cur;
        this.pos++;
      }

      // A number alone is its value. Read with Number(), which takes an
      // exponent, `ORG 8E00` was 8; one that is no number goes on as written,
      // for the code generator to name.
      const alone = parts.length === 1 && this.tokens[start].type === "number" ? this.parseNumericValue(this.tokens[start].value) : NaN;
      args.push({ kind: "expr", value: Number.isNaN(alone) ? parts.join("") : alone, ...(problem ? { problem } : {}) });
    }

    return { type: "directive", directive: name, directiveArgs: args, line };
  }

  private parseOperands(): Operand[] {
    const operands: Operand[] = [];

    while (this.pos < this.tokens.length) {
      const t = this.current();
      if (!t || t.type === "newline" || t.type === "eof" || t.type === "comment") break;

      if (t.type === "comma") {
        this.pos++;
        continue;
      }

      const operand = this.parseExpressionOperand() ?? this.parseOperand();
      if (operand) operands.push(operand);
    }

    return operands;
  }

  /** Token types that make a run of tokens an arithmetic expression rather than one operand. */
  private static readonly EXPR_OPERATORS = new Set(["plus", "minus", "star", "operator"]);

  /**
   * Collect a whole arithmetic expression as one operand.
   *
   * parseOperand consumes exactly one syntactic unit, so `LD A,5+3` produced three
   * operands and failed lookup, and `CP WIDTH-1` produced two. Only parseDirectiveInner
   * ever joined tokens, which is why the expression evaluator worked in `.DB 1<<3` but
   * never in an instruction operand.
   *
   * Returns null when the run is a single unit or starts with a structured form —
   * `(IX+5)`, `(HL)`, `($10),Y` and `#$10` must keep their existing handling.
   */
  private parseExpressionOperand(): Operand | null {
    const first = this.current();
    if (!first) return null;
    if (first.type === "lparen" || first.type === "lbracket") return null;

    // Look ahead to the end of this operand (a top-level comma, or end of line).
    let end = this.pos;
    let depth = 0;
    let sawOperator = false;
    let count = 0;
    const isHash = first.type === "hash";
    for (; end < this.tokens.length; end++) {
      const tok = this.tokens[end];
      if (tok.type === "newline" || tok.type === "eof" || tok.type === "comment") break;
      if (tok.type === "lparen" || tok.type === "lbracket") depth++;
      else if (tok.type === "rparen" || tok.type === "rbracket") depth--;
      else if (depth === 0 && tok.type === "comma") break;
      if (depth === 0 && Parser.EXPR_OPERATORS.has(tok.type)) sawOperator = true;
      count++;
    }

    // A lone token, or `#` plus a lone token, is not an expression.
    if (!sawOperator || count < 2 || (isHash && count < 3)) return null;

    const tokens: Token[] = [];
    const parts: string[] = [];
    for (let j = this.pos; j < end; j++) {
      const tok = this.tokens[j];
      tokens.push(tok);
      if (tok.type === "hash") continue; // the marker, not part of the expression
      if (tok.type === "number") parts.push(this.numericText(tok.value));
      else if (tok.type === "dollar") parts.push("$");
      else if (tok.type === "string") parts.push(String(tok.value.charCodeAt(0)));
      else parts.push(tok.value);
    }
    this.pos = end;

    // `#EXPR` is an immediate whose value happens to be computed; a bare EXPR is an address.
    return { type: isHash ? "immediate" : "expression", value: parts.join(""), tokens };
  }

  private parseOperand(): Operand | null {
    const t = this.current();
    if (!t) return null;

    // Hash for immediate (6502/6800)
    if (t.type === "hash") {
      this.pos++;
      const valToken = this.current();
      if (!valToken) return null;

      if (valToken.type === "number") {
        // A malformed literal is handed on as written, so codegen reports it by name
        // instead of emitting NaN as 0.
        const n = this.parseNumericValue(valToken.value);
        const value = Number.isNaN(n) ? valToken.value : n;
        this.pos++;
        return { type: "immediate", value, tokens: [t, valToken] };
      }
      if (valToken.type === "dollar") {
        this.pos++;
        const numToken = this.current();
        if (numToken?.type === "number") {
          this.pos++;
          return { type: "immediate", value: this.parseNumericValue("$" + numToken.value), tokens: [t, valToken, numToken] };
        }
      }
      if (valToken.type === "identifier") {
        this.pos++;
        // Uppercased to match the bare-identifier arm below, so both symbolic operand
        // forms are byte-identical downstream and codegen resolves them the same way.
        return { type: "immediate", value: valToken.value.toUpperCase(), tokens: [t, valToken] };
      }
      return null;
    }

    // Character literal used as a value, e.g. LD (HL),'*'. The lexer emits these as
    // string tokens and parseOperand had no branch for them, so the operand was silently
    // dropped and the instruction then failed lookup with one operand missing.
    if (t.type === "string") {
      this.pos++;
      if (t.value.length === 1) {
        return { type: "immediate", value: t.value.charCodeAt(0), tokens: [t] };
      }
      return { type: "expression", value: t.value, tokens: [t] };
    }

    // Parenthesized (indirect/indexed)
    if (t.type === "lparen") {
      return this.parseIndirect();
    }

    // Bracketed (Z80 modern syntax)
    if (t.type === "lbracket") {
      return this.parseBracketedIndirect();
    }

    // Number. A malformed literal is handed on as written, so codegen names it in the
    // error instead of emitting NaN as 0.
    if (t.type === "number") {
      const n = this.parseNumericValue(t.value);
      this.pos++;
      return { type: "address", value: Number.isNaN(n) ? t.value : n, tokens: [t] };
    }

    // Dollar sign for hex (6502)
    if (t.type === "dollar") {
      this.pos++;
      const numToken = this.current();
      if (numToken?.type === "number") {
        this.pos++;
        return { type: "address", value: this.parseNumericValue("$" + numToken.value), tokens: [t, numToken] };
      }
      return { type: "expression", value: "$", tokens: [t] };
    }

    // A star alone is the current address, in the syntaxes that write it that way: `BRA *`.
    if (t.type === "star" && this.profile.commentPrefixes.includes("*")) {
      this.pos++;
      return { type: "expression", value: "*", tokens: [t] };
    }

    // Identifier (register, label, or expression)
    if (t.type === "identifier") {
      this.pos++;
      const upper = t.value.toUpperCase();
      // Registers vs labels/symbols. `registerNames` is required on SyntaxProfile, so a
      // profile that forgets it is a compile error rather than a runtime catastrophe in
      // which every identifier is tagged as a register.
      const isReg = this.registerNameSet.has(upper);
      return { type: isReg ? "register" : "expression", value: upper, tokens: [t] };
    }

    this.pos++;
    return null;
  }

  private parseIndirect(): Operand {
    const tokens: Token[] = [this.current()!];
    this.pos++; // skip (

    const parts: string[] = [];
    const innerTokens: Token[] = [];

    while (this.pos < this.tokens.length) {
      const t = this.current();
      if (!t || t.type === "rparen" || t.type === "newline" || t.type === "eof") break;
      innerTokens.push(t);
      parts.push(t.value);
      this.pos++;
    }

    if (this.current()?.type === "rparen") {
      tokens.push(this.current()!);
      this.pos++;
    }

    // Check for ,X or ,Y after ) for 6502-style (indirect),Y addressing
    if (this.current()?.type === "comma") {
      const commaToken = this.current()!;
      const nextToken = this.tokens[this.pos + 1];
      if (nextToken?.type === "identifier" && (nextToken.value.toUpperCase() === "X" || nextToken.value.toUpperCase() === "Y")) {
        this.pos++; // skip comma
        this.pos++; // skip index register
        return {
          type: "indirect",
          value: `(${parts.join("").toUpperCase()}),${nextToken.value.toUpperCase()}`,
          tokens: [...tokens, ...innerTokens, commaToken, nextToken],
        };
      }
    }

    return {
      type: "indirect",
      value: `(${parts.join("").toUpperCase()})`,
      inner: this.indirectInner(innerTokens),
      displacement: this.indirectDisplacement(innerTokens),
      tokens: [...tokens, ...innerTokens],
    };
  }

  /**
   * What is added to the register in `(IX+d)`: everything after the register,
   * sign included. A number where it is written as one, in any of the ways a
   * number is written; otherwise an expression with its numbers in decimal, as
   * codegen reads them. Undefined for an operand of any other shape.
   */
  private indirectDisplacement(innerTokens: Token[]): string | number | undefined {
    const [base, sign, ...rest] = innerTokens;
    if (base?.type !== "identifier" || !this.registerNameSet.has(base.value.toUpperCase())) return undefined;
    if ((sign?.type !== "plus" && sign?.type !== "minus") || rest.length === 0) return undefined;
    const negative = sign.type === "minus";
    if (rest.length === 1 && rest[0].type === "number") {
      const n = this.parseNumericValue(rest[0].value);
      if (!Number.isNaN(n)) return negative ? -n : n;
    }
    const parts = rest.map((tok) => (tok.type === "number" ? this.numericText(tok.value) : tok.type === "dollar" ? "$" : tok.value));
    return (negative ? "-" : "") + parts.join("");
  }

  /**
   * The value inside `(...)` when it denotes an address rather than a register.
   *
   * Returns undefined when any token is a register name, so `(HL)`, `(C)`, `(IX+5)` and
   * `($10,X)` are left entirely to the existing string-matching paths.
   */
  private indirectInner(innerTokens: Token[]): string | number | undefined {
    if (innerTokens.length === 0) return undefined;
    for (const tok of innerTokens) {
      if (tok.type === "identifier" && this.registerNameSet.has(tok.value.toUpperCase())) {
        return undefined;
      }
    }

    if (innerTokens.length === 1) {
      const only = innerTokens[0];
      if (only.type === "number") {
        const n = this.parseNumericValue(only.value);
        return Number.isNaN(n) ? only.value : n;
      }
      if (only.type === "identifier") return only.value.toUpperCase();
      return undefined;
    }

    // Multi-token: build an expression string for codegen, e.g. "(BUF+1)".
    const parts: string[] = [];
    for (const tok of innerTokens) {
      if (tok.type === "number") parts.push(this.numericText(tok.value));
      else if (tok.type === "dollar") parts.push("$");
      else parts.push(tok.value);
    }
    return parts.join("");
  }

  private parseBracketedIndirect(): Operand {
    const tokens: Token[] = [this.current()!];
    this.pos++; // skip [

    const parts: string[] = [];
    while (this.pos < this.tokens.length) {
      const t = this.current();
      if (!t || t.type === "rbracket" || t.type === "newline" || t.type === "eof") break;
      parts.push(t.value);
      tokens.push(t);
      this.pos++;
    }

    if (this.current()?.type === "rbracket") {
      tokens.push(this.current()!);
      this.pos++;
    }

    return { type: "indirect", value: `[${parts.join("")}]`, tokens };
  }

  parseNumericValue(value: string): number {
    // $FF (6502/6800 hex)
    if (value.startsWith("$")) {
      return parseInt(value.substring(1), 16);
    }
    // 0xFF (C-style hex)
    if (/^0[xX]/.test(value)) {
      return /^0[xX][0-9A-Fa-f]+$/.test(value) ? parseInt(value.substring(2), 16) : NaN;
    }
    // FFh (Z80/8080 hex suffix). Asked before the 0b prefix: 0B0H is the hex
    // number B0, as its H says, and B is a hex digit.
    if (/^[0-9][0-9A-Fa-f]*[hH]$/.test(value)) {
      return parseInt(value.slice(0, -1), 16);
    }
    // 0b binary. Strict: parseInt read the longest valid prefix, so 0b12 was 1.
    if (/^0[bB][01]+$/.test(value)) {
      return parseInt(value.substring(2), 2);
    }
    // % binary (6502/6800)
    if (value.startsWith("%")) {
      return parseInt(value.substring(1), 2);
    }
    // Binary suffix
    if (/^[01]+[bB]$/.test(value)) {
      return parseInt(value.slice(0, -1), 2);
    }
    // Decimal. Strict: parseInt read the longest valid prefix, so `1F` was 1.
    if (/^[0-9]+$/.test(value)) return parseInt(value, 10);
    return NaN;
  }

  /** A number token for an expression string; a malformed one stays as written so the error names it. */
  private numericText(value: string): string {
    const n = this.parseNumericValue(value);
    return Number.isNaN(n) ? value : String(n);
  }

  private isDirective(name: string): boolean {
    return DIRECTIVE_NAMES.includes(name) || name === REDEFINING[this.profile.cpu];
  }

  private current(): Token | undefined {
    return this.tokens[this.pos];
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos + 1];
  }
}
