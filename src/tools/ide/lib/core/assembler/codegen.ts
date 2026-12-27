import type {
  ASTNode,
  AssemblerResult,
  AssemblerError,
  SourceMapEntry,
  SyntaxProfile,
} from "@/tools/ide/lib/types/assembler";
import type { OpcodeTable, OpcodeEntry } from "./opcodes/types";
import { processDirective } from "./directives";
import { redefines } from "./parser";
import { cutWarning } from "./value-range";
import { parseNum } from "@/tools/ide/lib/parse-num";

/**
 * How often the first pass may run. A symbol defined from ones that come
 * later needs one more run for each step of the chain; symbols that still
 * change after this many are defined from each other.
 */
const MAX_FIRST_PASSES = 8;

export class CodeGenerator {
  private nodes: ASTNode[];
  private opcodeTable: OpcodeTable;
  private profile: SyntaxProfile;
  private symbols = new Map<string, number>();
  /** The line each symbol was last given a value on. */
  private definedAt = new Map<string, number>();
  private errors: AssemblerError[] = [];
  private output: number[] = [];
  private sourceMap: SourceMapEntry[] = [];
  /** The first ORG, which is where a program that assembles to nothing still says it starts. */
  private firstOrg: number | undefined;
  /** Every stretch of bytes that an ORG, or the start of the source, opened. */
  private segments: { address: number; bytes: number[] }[] = [];
  /** The segment being written; none until a byte follows the last ORG. */
  private segment: { address: number; bytes: number[] } | null = null;
  private address = 0;
  /** The section being assembled ("" before any is named), and where each one that has been left had got to. */
  private section = "";
  private sectionAt = new Map<string, number>();
  /** Labels the last run of pass 1 found defined on two lines. */
  private duplicates: { name: string; first: number; line: number }[] = [];
  /** What `$` evaluates to: the start address of the instruction or directive being processed. */
  private exprPc = 0;
  /**
   * Whether a star in a value's place is that address too. It is in the
   * syntaxes whose comment lines open with a star: Motorola's and Merlin's
   * write the current address as `*`, and EDTASM is given the same reading.
   */
  private get starIsAddress(): boolean {
    return this.profile.commentPrefixes.includes("*");
  }

  constructor(nodes: ASTNode[], opcodeTable: OpcodeTable, profile: SyntaxProfile) {
    this.nodes = nodes;
    this.opcodeTable = opcodeTable;
    this.profile = profile;
  }

  generate(): AssemblerResult {
    // Pass 1: collect labels and calculate addresses. A symbol used before the
    // line that defines it counts as zero the first time through, which is a
    // guess: `COUNT: EQU TEND-TABLE` above its table, a `DS SIZE` above SIZE.
    // The pass used to run once, so the guess stood - in the symbol's value,
    // and in the address of everything after a reserved size. It now runs
    // again, with what the run before learned, until nothing changes.
    let unsettled: string[] = [];
    for (let run = 0; run < MAX_FIRST_PASSES; run++) {
      const before = new Map(this.symbols);
      this.pass1();
      unsettled = [...this.symbols].filter(([name, value]) => before.get(name) !== value).map(([name]) => name);
      if (unsettled.length === 0) break;
    }
    if (unsettled.length > 0) {
      unsettled.sort((a, b) => this.definedAt.get(a)! - this.definedAt.get(b)!);
      this.errors.push({
        message: `These symbols never settle, because each is defined from another that changes with it: ${unsettled.join(", ")}`,
        line: this.definedAt.get(unsettled[0])!,
        severity: "error",
      });
    }

    // A label defined twice was the later definition wherever it was used,
    // the lines above the second included, and nothing said there were two.
    for (const { name, first, line } of this.duplicates) {
      this.errors.push({ message: `${name} is defined twice, on line ${first} and here. The later one is used.`, line, severity: "warning" });
    }

    // Pass 2: emit bytes
    this.output = [];
    this.sourceMap = [];
    this.pass2();

    const segments = this.segments.map((segment) => ({ address: segment.address, bytes: new Uint8Array(segment.bytes) }));
    return {
      success: this.errors.filter((e) => e.severity === "error").length === 0,
      binary: new Uint8Array(this.output),
      origin: segments[0]?.address ?? this.firstOrg ?? 0,
      segments,
      sourceMap: this.sourceMap,
      symbols: new Map(this.symbols),
      errors: [...this.errors],
      cpu: this.profile.cpu,
    };
  }

  /** One assembled byte: into the program, and into the segment for the address it is at. */
  private emit(byte: number): void {
    if (!this.segment) {
      this.segment = { address: this.address, bytes: [] };
      this.segments.push(this.segment);
    }
    this.segment.bytes.push(byte);
    this.output.push(byte);
    this.address++;
  }

  /**
   * Go on in a named section. Each has its own place in the program: the one
   * being left keeps where it had got to, and the one named goes on from
   * where it left off. One named for the first time starts where the program
   * is, until an ORG gives it an origin. True where the address moved.
   */
  private enterSection(name: string): boolean {
    this.sectionAt.set(this.section, this.address);
    this.section = name;
    const resume = this.sectionAt.get(name);
    if (resume === undefined || resume === this.address) return false;
    this.address = resume;
    return true;
  }

  private pass1(): void {
    // Both passes start from zero and move at each ORG. Pass 2 used to start
    // at the last ORG pass 1 had seen, and wrote one run of bytes from there.
    this.address = 0;
    this.section = "";
    this.sectionAt = new Map();
    this.firstOrg = undefined;
    // Found afresh on every run of this pass, so it is said once however many runs there are.
    this.duplicates = [];
    const firstAt = new Map<string, number>();
    for (const node of this.nodes) {
      if (node.type === "comment" || node.type === "blank") continue;

      // Register label at current address (case-insensitive)
      if (node.label) {
        const name = node.label.toUpperCase();
        const first = firstAt.get(name);
        if (first === undefined) firstAt.set(name, node.line);
        // A name given a value again by SET or DEFL is not defined twice: that is what they are for.
        else if (first !== node.line && !redefines(node.directive)) this.duplicates.push({ name, first, line: node.line });
        this.symbols.set(name, this.address);
        this.definedAt.set(name, node.line);
      }

      if (node.type === "directive") {
        this.exprPc = this.address;
        const result = processDirective(node, this.address, this.symbols, (expr) =>
          this.resolveExpression(expr, true, node.line),
          this.profile.endianness === "big"
        );
        if (result.org !== undefined) {
          this.firstOrg ??= result.org;
          this.address = result.org;
        }
        if (result.section !== undefined) this.enterSection(result.section);
        if (result.equ && node.label) {
          this.symbols.set(node.label.toUpperCase(), result.equ[1]);
        }
        if (result.bytes) {
          this.address += result.bytes.length;
        }
        if (result.reserve) {
          this.address += result.reserve.count;
        }
      } else if (node.type === "instruction") {
        this.exprPc = this.address;
        const size = this.estimateInstructionSize(node);
        this.address += size;
      }
    }
  }

  private pass2(): void {
    this.address = 0;
    this.section = "";
    this.sectionAt = new Map();

    for (const node of this.nodes) {
      if (node.type === "comment" || node.type === "blank") continue;

      if (node.type === "directive") {
        this.exprPc = this.address;
        const result = processDirective(node, this.address, this.symbols, (expr) =>
          this.resolveExpression(expr, false, node.line),
          this.profile.endianness === "big"
        );
        // Surface directive-level problems (unknown directive, bad arity) — these used to
        // return {} and vanish.
        for (const message of result.errors ?? []) {
          this.errors.push({ message, line: node.line, severity: "error" });
        }
        for (const message of result.warnings ?? []) {
          this.errors.push({ message, line: node.line, severity: "warning" });
        }
        if (result.org !== undefined) {
          this.address = result.org;
          // What follows goes to a segment of its own, at this address.
          this.segment = null;
        }
        // And so does what follows a section that goes on somewhere else.
        if (result.section !== undefined && this.enterSection(result.section)) this.segment = null;
        // A name SET or DEFL gives a value to has it from here down, until it is given another.
        if (result.equ && node.label && redefines(node.directive)) this.symbols.set(node.label.toUpperCase(), result.equ[1]);
        if (result.bytes) {
          const startAddr = this.address;
          for (const b of result.bytes) {
            this.emit(b & 0xff);
          }
          this.sourceMap.push({ line: node.line, address: startAddr, size: result.bytes.length });
        }
        if (result.reserve) {
          const startAddr = this.address;
          for (let i = 0; i < result.reserve.count; i++) {
            this.emit(result.reserve.fill & 0xff);
          }
          this.sourceMap.push({ line: node.line, address: startAddr, size: result.reserve.count });
        }
      } else if (node.type === "instruction") {
        this.emitInstruction(node);
      }
    }
  }

  private emitInstruction(node: ASTNode): void {
    const mnemonic = node.mnemonic!;
    const operands = node.operands ?? [];
    const startAddr = this.address;
    // `$` in an operand is the address of this instruction. The opcode bytes are pushed
    // (and `this.address` advanced) before the operands are resolved, so the operands
    // must not read `this.address`.
    this.exprPc = startAddr;

    const entry = this.lookupOpcode(mnemonic, operands);
    if (!entry) {
      // A name the CPU does not have, or operands the instruction does not take: said as which.
      // An immediate keeps its #: `STA #1` is the mistake, and `STA 1` is none.
      const written = operands.map((o) => `${o.tokens?.[0]?.type === "hash" ? "#" : ""}${o.value}`).join(",");
      this.errors.push({
        message: !this.opcodeTable.knowsMnemonic(mnemonic)
          ? `Unknown instruction: ${mnemonic}`
          : operands.length === 0
            ? `${mnemonic} needs operands`
            : `Invalid operands for ${mnemonic}: ${written}`,
        line: node.line,
        severity: "error",
      });
      // Advance address by estimated size so subsequent labels resolve correctly
      const estSize = this.estimateInstructionSize(node);
      for (let i = 0; i < estSize; i++) {
        this.emit(0x00); // placeholder NOP
      }
      this.sourceMap.push({ line: node.line, address: startAddr, size: estSize });
      return;
    }

    // Emit opcode bytes. An indexed operand's displacement is one of them,
    // filled in here now that every symbol has its value.
    const bytes = [...entry.bytes];
    for (const immSpec of entry.immediateBytes ?? []) {
      if (immSpec.displacementAt !== undefined) bytes[immSpec.displacementAt] = this.resolveDisplacement(operands[immSpec.operandIndex], node.line);
    }
    for (const b of bytes) {
      this.emit(b);
    }

    // Emit operand bytes
    if (entry.immediateBytes) {
      for (const immSpec of entry.immediateBytes) {
        if (immSpec.displacementAt !== undefined) continue;
        const value = this.resolveOperandValue(operands, immSpec.operandIndex, node.line);
        if (immSpec.relative) {
          // Relative offset: target - (current address + bytes remaining)
          const offset = value - (this.address + 1);
          if (offset < -128 || offset > 127) {
            this.errors.push({
              message: `Branch target is ${offset} bytes away; relative branches reach -128..+127.`,
              line: node.line,
              severity: "error",
            });
          }
          this.emit(offset & 0xff);
        } else if (immSpec.size === 1) {
          this.warnIfCut(value, 8, node.line);
          this.emit(value & 0xff);
        } else if (immSpec.bigEndian) {
          // 16-bit big-endian (Motorola)
          this.warnIfCut(value, 16, node.line);
          this.emit((value >> 8) & 0xff);
          this.emit(value & 0xff);
        } else {
          // 16-bit little-endian (Intel/Zilog)
          this.warnIfCut(value, 16, node.line);
          this.emit(value & 0xff);
          this.emit((value >> 8) & 0xff);
        }
      }
    }

    const size = this.address - startAddr;
    this.sourceMap.push({ line: node.line, address: startAddr, size });
  }

  /** The byte for what is added to the register in `(IX+d)`. It is signed, and one byte. */
  private resolveDisplacement(operand: { displacement?: string | number } | undefined, line: number): number {
    const raw = operand?.displacement ?? 0;
    const value = typeof raw === "number" ? raw : this.resolveExpression(raw, false, line);
    if (value < -128 || value > 127) {
      this.errors.push({ message: `Displacement out of range: ${value}. An indexed operand reaches -128 to 127 from its register.`, line, severity: "error" });
    }
    return value & 0xff;
  }

  /** `LD A,300` assembled as `LD A,44`. It still does, and says so. */
  private warnIfCut(value: number, bits: 8 | 16, line: number): void {
    const message = cutWarning(value, bits);
    if (message) this.errors.push({ message, line, severity: "warning" });
  }

  private lookupOpcode(mnemonic: string, operands: { type: string; value: string | number }[]): OpcodeEntry | null {
    return this.opcodeTable.lookup(mnemonic, operands);
  }

  private estimateInstructionSize(node: ASTNode): number {
    const entry = this.lookupOpcode(node.mnemonic!, node.operands ?? []);
    if (!entry) return 1; // assume 1 byte for unknown
    let size = entry.bytes.length;
    if (entry.immediateBytes) {
      for (const imm of entry.immediateBytes) {
        size += imm.size;
      }
    }
    return size;
  }

  private resolveOperandValue(
    operands: { type: string; value: string | number; inner?: string | number }[],
    index: number,
    line: number
  ): number {
    if (index >= operands.length) return 0;
    const op = operands[index];
    // For `(nn)` the formatted string in `value` is not resolvable; `inner` carries the
    // address the parentheses contain.
    const raw = op.inner !== undefined ? op.inner : op.value;
    if (typeof raw === "number") return raw;
    return this.resolveExpression(raw, false, line);
  }

  private resolveExpression(expr: string | number, isPass1: boolean, line?: number): number {
    if (typeof expr === "number") return expr;

    // Simple identifier: symbol lookup or number (case-insensitive)
    if (/^[a-zA-Z_@?][a-zA-Z0-9_']*$/.test(expr)) {
      const upper = expr.toUpperCase();
      if (this.symbols.has(upper)) return this.symbols.get(upper)!;
      if (!isPass1 && line !== undefined) {
        this.errors.push({ message: `Undefined symbol: ${expr}`, line, severity: "error" });
      }
      return 0;
    }

    // $ = address of the current instruction or directive
    if (expr === "$") return this.exprPc;
    if (expr === "*" && this.starIsAddress) return this.exprPc;

    // Try parsing as plain number
    const num = parseInt(expr, 10);
    if (!isNaN(num) && String(num) === expr) return num;

    // Expression with operators: recursive descent parse
    if (/[+\-*/()&|^~<>]/.test(expr)) {
      try {
        return this.evalExpression(expr, isPass1, line);
      } catch (error) {
        if (!isPass1 && line !== undefined) {
          // What the evaluator found wrong, where it said; this said "Invalid expression" of all of it.
          this.errors.push({ message: error instanceof ExpressionError ? error.message : `Invalid expression: ${expr}`, line, severity: "error" });
        }
        return 0;
      }
    }

    // Fallback: try as number (hex, binary, decimal)
    const fallback = parseNum(expr);
    if (!isNaN(fallback)) return fallback;

    if (!isPass1 && line !== undefined) {
      // What begins as a number and is not one is a number mistyped, not a name: 1F for 1FH.
      this.errors.push({ message: `${/^[0-9$]/.test(expr) ? "Invalid number" : "Undefined symbol"}: ${expr}`, line, severity: "error" });
    }
    return 0;
  }

  /** Recursive descent expression evaluator: |, ^, &, <<, >>, +, -, *, /, ~, parentheses */
  private evalExpression(expr: string, isPass1: boolean, line?: number): number {
    let pos = 0;
    const s = expr.replace(/\s/g, "");

    const peek = (): string => s[pos] ?? "";
    const consume = (): string => s[pos++] ?? "";
    /** Something the evaluator went on past, said once: the second pass is the one that reports. */
    const warn = (message: string): void => {
      if (!isPass1 && line !== undefined) this.errors.push({ message, line, severity: "warning" });
    };

    const parseAtom = (): number => {
      // Parentheses
      if (peek() === "(") {
        consume();
        const val = parseBitOr();
        if (peek() === ")") consume();
        else warn(`Missing ")" in ${expr}.`);
        return val;
      }
      // Unary minus
      if (peek() === "-") {
        consume();
        return -parseAtom();
      }
      // Unary plus
      if (peek() === "+") {
        consume();
        return parseAtom();
      }
      // Unary bitwise NOT
      if (peek() === "~") {
        consume();
        return ~parseAtom();
      }
      // The 6502's byte operators: the low byte of the value that follows, and its high byte. They bind
      // as a minus sign does, as ca65 and DASM have it. Not on the 6800, where Motorola's assemblers
      // force an addressing mode with the same two signs.
      if (this.profile.cpu === "m6502" && (peek() === "<" || peek() === ">") && s[pos + 1] !== peek()) {
        const high = consume() === ">";
        const value = parseAtom();
        return high ? (value >> 8) & 0xff : value & 0xff;
      }
      // $ = address of the current instruction or directive
      if (peek() === "$" && (pos + 1 >= s.length || /[+\-*/()&|^~<>]/.test(s[pos + 1]))) {
        consume();
        return this.exprPc;
      }
      // So is a star where a value is expected, in the syntaxes that write it that way: `BRA *`, `FDB *+2`.
      if (peek() === "*" && this.starIsAddress) {
        consume();
        return this.exprPc;
      }
      // Number or symbol
      const start = pos;
      while (pos < s.length && /[a-zA-Z0-9_@?'$]/.test(s[pos])) {
        pos++;
      }
      const token = s.slice(start, pos);
      if (!token) throw new Error("Expected value");

      // Symbol lookup (case-insensitive)
      const upperToken = token.toUpperCase();
      if (this.symbols.has(upperToken)) return this.symbols.get(upperToken)!;
      // A number, which begins with a digit or with the $ of a hex one, as it
      // does for the lexer: 0xFF, 0FFh, $FF or decimal. (A binary one is the
      // lexer's, and is decimal by here.) A word that begins with a letter is
      // a name: FFH was 255 here and an undefined symbol everywhere else, and
      // a label never defined but spelled like hex was a number.
      const n = /^[0-9$]/.test(token) ? parseNum(token) : NaN;
      if (!isNaN(n)) return n;
      // Unknown symbol in pass 1 is ok
      if (isPass1) return 0;
      throw new ExpressionError(`${/^[0-9$]/.test(token) ? "Invalid number" : "Undefined symbol"}: ${token} (in ${expr})`);
    };

    const parseMulDiv = (): number => {
      let left = parseAtom();
      while (peek() === "*" || peek() === "/") {
        const op = consume();
        const right = parseAtom();
        if (op === "/" && right === 0) warn(`Division by zero in ${expr}; the value is 0.`);
        left = op === "*" ? (left * right) | 0 : (right !== 0 ? (left / right) | 0 : 0);
      }
      return left;
    };

    const parseAddSub = (): number => {
      let left = parseMulDiv();
      while (peek() === "+" || peek() === "-") {
        const op = consume();
        const right = parseMulDiv();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    };

    const parseShift = (): number => {
      let left = parseAddSub();
      while ((peek() === "<" && s[pos + 1] === "<") || (peek() === ">" && s[pos + 1] === ">")) {
        const op = consume();
        consume(); // consume second < or >
        const right = parseAddSub();
        left = op === "<" ? (left << right) : (left >> right);
      }
      return left;
    };

    const parseBitAnd = (): number => {
      let left = parseShift();
      while (peek() === "&") {
        consume();
        const right = parseShift();
        left = left & right;
      }
      return left;
    };

    const parseBitXor = (): number => {
      let left = parseBitAnd();
      while (peek() === "^") {
        consume();
        const right = parseBitAnd();
        left = left ^ right;
      }
      return left;
    };

    const parseBitOr = (): number => {
      let left = parseBitXor();
      while (peek() === "|") {
        consume();
        const right = parseBitXor();
        left = left | right;
      }
      return left;
    };

    const value = parseBitOr();
    if (pos < s.length) warn(`Unexpected "${s.slice(pos)}" at the end of ${expr}; it was ignored.`);
    return value;
  }
}

/** What the expression evaluator found wrong, in words for the Problems panel. */
class ExpressionError extends Error {}
