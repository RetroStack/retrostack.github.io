import type { ASTNode, DirectiveArg } from "@/tools/ide/lib/types/assembler";
import { hexWord } from "@/tools/ide/lib/hex";
import { cutWarning } from "./value-range";

export interface DirectiveResult {
  /** Output bytes */
  bytes?: number[];
  /** Set origin address */
  org?: number;
  /** Define symbol: [name, value] */
  equ?: [string, number];
  /** Reserve bytes (fill with value) */
  reserve?: { count: number; fill: number };
  /** Go on in the section of this name, where it left off. */
  section?: string;
  /** Problems worth reporting, e.g. a directive used with the wrong number of arguments. */
  errors?: string[];
  /** Things that assembled, and not as written: a value cut to fit its byte or word. */
  warnings?: string[];
}

/**
 * What a 16-bit address reaches, and so the most a directive may reserve. A
 * reserve is a byte of output for each byte of it: `DS 1000000000` hung the
 * page and then ran out of memory.
 */
const ADDRESS_SPACE = 0x10000;

/** Emit each character of a string literal. */
function stringBytes(value: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < value.length; i++) out.push(value.charCodeAt(i) & 0xff);
  return out;
}

export function processDirective(
  node: ASTNode,
  currentAddress: number,
  symbols: Map<string, number>,
  resolveExpr: (expr: string | number) => number,
  bigEndian?: boolean,
): DirectiveResult {
  const dir = node.directive!;
  const args: DirectiveArg[] = node.directiveArgs ?? [];

  /** Resolve an argument, treating a string literal as its first character's code. */
  const value = (arg: DirectiveArg | undefined): number => {
    if (!arg) return 0;
    return arg.kind === "string" ? (arg.value.charCodeAt(0) & 0xff) : resolveExpr(arg.value);
  };

  // An argument the parser could not read as one expression. Nothing is assembled from the others.
  const problems = args.flatMap((arg) => (arg.kind === "expr" && arg.problem ? [arg.problem] : []));
  if (problems.length > 0) return { errors: problems };

  const requireArgs = (n: number): string[] | null =>
    args.length < n ? [`${dir} expects ${n} argument${n === 1 ? "" : "s"}`] : null;

  const warnings: string[] = [];
  /** The value as it goes into a byte or a word, noting when that is not the value written. */
  const fitted = (v: number, bits: 8 | 16): number => {
    const warning = cutWarning(v, bits);
    if (warning) warnings.push(warning);
    return v;
  };
  const said = () => (warnings.length > 0 ? { warnings } : {});

  switch (dir) {
    case "ORG": {
      const missing = requireArgs(1);
      if (missing) return { errors: missing };
      return { org: value(args[0]) };
    }

    // `.EQ` is the EDTASM/TRS-80 spelling, used by the shipped Bouncing Character examples.
    case "EQU":
    case "EQ": {
      const missing = requireArgs(1);
      if (missing) return { errors: missing };
      return { equ: [node.label ?? "", value(args[0])] };
    }

    // A value the name may be given again further down: Intel's SET, the Z80's DEFL.
    case "SET":
    case "DEFL": {
      if (!node.label) return { errors: [`${dir} gives a name a value: write the name before it, as in COUNT ${dir} 5.`] };
      const missing = requireArgs(1);
      if (missing) return { errors: missing };
      return { equ: [node.label, value(args[0])] };
    }

    // 8-bit data. FCB is the Motorola spelling, DFB the DASM/Merlin one.
    case "DB":
    case "DEFB":
    case "BYTE":
    case "FCB":
    case "DFB": {
      const bytes: number[] = [];
      for (const arg of args) {
        // The tag is what makes `DB "A"` and `DB "A-B"` work. This used to guess from the
        // text — a one-character string fell through to expression resolution and emitted
        // 0x00, and a hyphenated one was parsed as subtraction.
        if (arg.kind === "string") bytes.push(...stringBytes(arg.value));
        else bytes.push(fitted(resolveExpr(arg.value), 8) & 0xff);
      }
      return { bytes, ...said() };
    }

    // 16-bit data. FDB is the Motorola spelling and is always big-endian, matching the CPU.
    case "DW":
    case "DEFW":
    case "WORD":
    case "FDB": {
      const bytes: number[] = [];
      const big = bigEndian || dir === "FDB";
      for (const arg of args) {
        const val = fitted(value(arg), 16);
        if (big) {
          bytes.push((val >> 8) & 0xff, val & 0xff);
        } else {
          bytes.push(val & 0xff, (val >> 8) & 0xff);
        }
      }
      return { bytes, ...said() };
    }

    // Reserve space. RMB is the Motorola spelling.
    case "DS":
    case "DEFS":
    case "FILL":
    case "RMB": {
      const missing = requireArgs(1);
      if (missing) return { errors: missing };
      const count = value(args[0]);
      const fill = args.length > 1 ? fitted(value(args[1]), 8) : 0;
      if (!Number.isFinite(count) || count < 0) {
        return { errors: [`${dir}: invalid count`] };
      }
      if (count > ADDRESS_SPACE) {
        return { errors: [`${dir} reserves ${ADDRESS_SPACE} bytes at most, which is all a 16-bit address reaches: ${count} is too many.`] };
      }
      if (currentAddress + count > ADDRESS_SPACE) {
        return { errors: [`${dir} of ${count} bytes at ${hexWord(currentAddress)}H runs past FFFFH, the last address there is.`] };
      }
      return { reserve: { count, fill }, ...said() };
    }

    // Character data. FCC is the Motorola spelling.
    case "DEFM":
    case "FCC": {
      const bytes: number[] = [];
      for (const arg of args) {
        if (arg.kind === "string") bytes.push(...stringBytes(arg.value));
        else bytes.push(fitted(resolveExpr(arg.value), 8) & 0xff);
      }
      return { bytes, ...said() };
    }

    case "ALIGN": {
      const missing = requireArgs(1);
      if (missing) return { errors: missing };
      const alignment = value(args[0]);
      if (alignment <= 0) return { errors: ["ALIGN: alignment must be positive"] };
      if (alignment > ADDRESS_SPACE) {
        return { errors: [`ALIGN takes ${ADDRESS_SPACE} at most, which is all a 16-bit address reaches: ${alignment} is too much.`] };
      }
      const remainder = currentAddress % alignment;
      if (remainder !== 0) {
        return { reserve: { count: alignment - remainder, fill: 0 } };
      }
      return {};
    }

    case "END":
      return {};

    // The preprocessor's, each of them. One that reaches here was written in
    // a way it does not take as its own, and the error says which way it does.
    case "INCLUDE":
      return { errors: ["INCLUDE was not read. It needs a file name in quotes, first on its line, and a project that holds the file."] };
    case "IF":
      if (args.length === 0) return { errors: ["IF needs a number or a name to test."] };
      return { errors: ["IF must be the first word on its line, with no label before it."] };
    case "ENDIF":
    case "ELSE":
      return { errors: [`${dir} must be the first word on its line, with no label before it.`] };
    case "MACRO":
      return { errors: ["MACRO needs a name, written NAME MACRO or MACRO NAME, with its parameters after."] };
    case "ENDM":
      return { errors: ["ENDM without a MACRO before it."] };

    // A section is a place of its own in the program: naming one goes on
    // where it left off, and an ORG inside it is its origin. The name is
    // not looked up: it is a section's, in quotes or bare.
    case "SECTION": {
      const missing = requireArgs(1);
      if (missing) return { errors: missing };
      return { section: String(args[0]!.value).toUpperCase() };
    }

    // What a linker is told of a name: that other files may use it, or that
    // another file defines it. There is one assembly here and no linker, so
    // every name is every file's already, and these say nothing new. A name
    // that is declared and never defined is unknown where it is used, as any is.
    case "GLOBAL":
    case "EXTERN": {
      const missing = requireArgs(1);
      if (missing) return { errors: missing };
      return {};
    }

    default:
      return { errors: [`Unknown directive: ${dir}`] };
  }
}
