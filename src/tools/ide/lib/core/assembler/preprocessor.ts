/**
 * Assembly preprocessor — handles INCLUDE, MACRO/ENDM, and IF/IFDEF/ENDIF
 * directives BEFORE the main lexer/parser/codegen pipeline.
 *
 * The preprocessor operates on raw source text and produces expanded source text.
 */

import { parseNum } from "@/tools/ide/lib/parse-num";
import { DIRECTIVE_NAMES } from "./parser";

/** A dotted word at the start of a line that is a directive, and so no label of a macro's. */
const DOTTED_DIRECTIVES = new Set([...DIRECTIVE_NAMES, "IFDEF", "IFNDEF"]);

/** `rewrite` applied to the parts of a line that are not inside quotes. */
function outsideQuotes(line: string, rewrite: (text: string) => string): string {
  return line.replace(/("[^"]*"?|'[^']*'?)|([^"']+)/g, (_all, quoted: string | undefined, plain: string | undefined) => quoted ?? rewrite(plain ?? ""));
}

/**
 * The dotted names a macro body defines as labels: a dotted word that opens a
 * line, with a colon after it or else not a directive. Those, and nothing
 * else with a dot in it, are the macro's own in each expansion.
 */
function localLabels(body: string[]): Set<string> {
  const names = new Set<string>();
  for (const line of body) {
    const match = /^\s*\.([A-Za-z_]\w*)\s*(:?)/.exec(line);
    if (match && (match[2] === ":" || !DOTTED_DIRECTIVES.has(match[1].toUpperCase()))) names.add(match[1]);
  }
  return names;
}

/** A line without its comment: what comes before a semicolon that is not inside quotes. */
function withoutComment(line: string): string {
  let quote = "";
  for (let at = 0; at < line.length; at++) {
    const ch = line[at];
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ";") return line.slice(0, at);
  }
  return line;
}

/**
 * A call's arguments, or a macro's parameters: the text cut at its commas,
 * but not at one inside quotes or brackets. `"A,B"` and `($20,X)` are one
 * argument each.
 */
function splitAtCommas(text: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let quote = "";
  for (const ch of text) {
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim() || parts.length > 0) parts.push(current.trim());
  return parts;
}

/** A number as it is written in a source, in any of the ways one is; undefined for anything else. */
function literal(text: string): number | undefined {
  const binary = /^%([01]+)$/.exec(text) ?? /^0b([01]+)$/i.exec(text) ?? /^([01]+)b$/i.exec(text);
  if (binary) return parseInt(binary[1], 2);
  const n = parseNum(text);
  return Number.isNaN(n) ? undefined : n;
}

/** The line that opens a macro's definition, as `NAME MACRO params` or `MACRO NAME params`: its name and its parameters. */
function macroHeader(line: string): RegExpMatchArray | null {
  // Without its comment: one on the MACRO line was part of the last
  // parameter's name, which then matched nothing in the body.
  const header = withoutComment(line);
  return header.match(/^\s*(\w+)\s+\.?MACRO\s*(.*)/i) ?? header.match(/^\s*\.?MACRO\s+(\w+)\s*(.*)/i);
}

/** The line that closes a macro's definition. With a dot or without, as each of the directives here is read. */
const closesMacro = (line: string) => /^\s*\.?ENDM\b/i.test(line);

/** A line of conditional assembly: which directive it is, and for the three that test something, what. */
type Conditional = { kind: "if" | "ifdef" | "ifndef"; operand: string } | { kind: "else" } | { kind: "endif" };

function conditional(line: string): Conditional | null {
  // IF takes a number or one name, with any comment after it left off.
  const test = /^\s*\.?IF\s+(.+)/i.exec(line);
  if (test) return { kind: "if", operand: test[1].split(/;|\/\//)[0].trim() };
  const whether = /^\s*\.?(IFDEF|IFNDEF)\s+(\w+)/i.exec(line);
  if (whether) return { kind: whether[1].toLowerCase() as "ifdef" | "ifndef", operand: whether[2] };
  if (/^\s*\.?ELSE\b/i.test(line)) return { kind: "else" };
  if (/^\s*\.?ENDIF\b/i.test(line)) return { kind: "endif" };
  return null;
}

/**
 * What a condition can see: the machine's own symbols, and what the program
 * has defined above the line being read. Names are not case sensitive, as in
 * the assembler. Only the machine's own were looked at: `DEBUG EQU 1` and
 * then `IF DEBUG` left the block out without a word.
 */
function conditionScope(symbols: Record<string, string | number>) {
  const defines = new Map(Object.entries(symbols).map(([name, value]) => [name.toUpperCase(), value]));
  const defined = new Set(defines.keys());
  const constants = new Map<string, number>();
  const valueOf = (operand: string): number | undefined => {
    const written = literal(operand);
    if (written !== undefined) return written;
    const name = operand.toUpperCase();
    if (constants.has(name)) return constants.get(name);
    if (!defines.has(name)) return undefined;
    const value = defines.get(name)!;
    return (typeof value === "number" ? value : literal(value)) ?? (value ? 1 : 0);
  };
  return {
    valueOf,
    isDefined: (name: string) => defined.has(name.toUpperCase()),
    /** A constant or a label a line defines is one the conditions below it can see. */
    learn(line: string): void {
      const constant = /^\s*([A-Za-z_@?][\w']*)\s*:?\s*\.?EQU?\s+([^;]+)/i.exec(line);
      const label = constant ?? /^\s*([A-Za-z_@?][\w']*):/.exec(line);
      if (label) defined.add(label[1].toUpperCase());
      if (constant) {
        const value = valueOf(constant[2].trim());
        if (value !== undefined) constants.set(constant[1].toUpperCase(), value);
        else constants.delete(constant[1].toUpperCase());
      }
    },
  };
}

export interface PreprocessorResult {
  source: string;
  errors: { message: string; line: number; severity: "error" | "warning" }[];
  /**
   * 1-based original line for each 1-based line of `source`, so diagnostics raised
   * against expanded text can be reported where the user actually typed it.
   * `lineMap[n]` is the original line for expanded line n; index 0 is unused.
   *
   * Without this, INCLUDE (which adds 2 lines per file), MACRO (2 per expansion, minus
   * the definition) and IF (which removes dead branches) each shift every subsequent
   * line, so every editor marker after the first macro pointed at the wrong row.
   */
  lineMap: number[];
}

/** One preprocessing phase: output lines plus, for each, the input index it came from. */
interface PhaseResult {
  lines: string[];
  /** srcIndex[i] is the 0-based index in this phase's INPUT that output line i came from. */
  srcIndex: number[];
}

/** Compose phase maps back to original line numbers (1-based, index 0 unused). */
function composeLineMap(phases: PhaseResult[]): number[] {
  const last = phases[phases.length - 1];
  const map = new Array<number>(last.lines.length + 1).fill(0);
  for (let i = 0; i < last.lines.length; i++) {
    let idx = i;
    for (let p = phases.length - 1; p >= 0; p--) {
      idx = phases[p].srcIndex[idx] ?? idx;
    }
    map[i + 1] = idx + 1;
  }
  return map;
}

export type FileResolver = (filename: string) => string | null;

interface MacroDef {
  name: string;
  params: string[];
  /** The parameters' names as a message lists them, cut where there are a great many. */
  named: string;
  body: string[];
  /** Where each parameter's argument is in a call, by the parameter's name in capitals. The first of two with one name. */
  argumentAt: Map<string, number>;
  /** The labels the body defines with a dot, which each call makes its own. */
  locals: ReturnType<typeof localLabels>;
}

/**
 * What a program's INCLUDEs may bring in between them, and what its macros
 * may then write out. A program for a 64K machine is nowhere near any of it.
 */
const MAX_INCLUDED_FILES = 1_000;
const MAX_ADDED_LINES = 200_000;
const MAX_ADDED_CHARACTERS = 4_000_000;
/** The INCLUDEs that could not be read are listed this far. The Problems panel is a list someone reads. */
const MAX_INCLUDE_ERRORS = 100;
/** How deep one macro's calls of another may go. Past any program's need, and short of a runaway. */
const MAX_MACRO_DEPTH = 16;
/** The calls that are wrong are listed this far, as the INCLUDEs that cannot be read are. */
const MAX_MACRO_ERRORS = 100;
/** A macro's parameters are named in a message for this many characters. */
const MAX_NAMED_PARAMETERS = 120;
/** A macro's name where a message lists several: the first 32 characters of a long one. */
const brief = (name: string) => (name.length > 32 ? `${name.slice(0, 32)}…` : name);

/**
 * Preprocess assembly source: expand INCLUDEs, macros, and conditionals.
 */
export function preprocess(
  source: string,
  symbols: Record<string, string | number>,
  fileResolver?: FileResolver,
  /** Whether the syntax takes a word in the first column for a label, with no colon after it. */
  labelsWithoutColon = false,
): PreprocessorResult {
  const errors: PreprocessorResult["errors"] = [];
  const macros = new Map<string, MacroDef>();
  let macroCounter = 0;

  // Phase 1: Resolve INCLUDEs (recursive with circular detection), and leave
  // out the MACRO definitions in branches that are not assembled.
  //
  // The conditionals are read here, in step with the lines, for those two
  // things only. Every INCLUDE used to be read and every MACRO collected
  // before any IF was looked at: a definition in a branch that is left out
  // was a definition all the same, the second of two in an IF and its ELSE
  // always won, and an INCLUDE that was never to be assembled stopped the
  // build when its file was not there. The branches themselves are still
  // dropped in phase 3, after the macros are expanded, where a condition
  // can also be one a macro's own lines made.
  const includeStack = new Set<string>();
  const includePhase: PhaseResult = { lines: [], srcIndex: [] };
  /**
   * What the INCLUDEs have brought in so far, in the whole program. A file
   * included several times is read each time, so files that each include the
   * next a few times multiply at every level: the depth alone bounds nothing.
   */
  const brought = { files: 0, lines: 0, characters: 0, errors: 0 };
  /**
   * Set by the INCLUDE that brought in too much, or the macro call that wrote
   * out too much. Nothing is read or kept after it, and nothing of the
   * program goes on to the assembler.
   */
  let overrun = false;
  const rejected = (): PreprocessorResult => ({ source: "", errors, lineMap: [0] });
  const overran = (what: string, line: number, from: string) => {
    overrun = true;
    errors.push({ message: `INCLUDE ${what}${from}`, line, severity: "error" });
  };
  /** An INCLUDE that cannot be read. Each is listed, up to a hundred of them. */
  const unread = (message: string, line: number, from: string) => {
    errors.push({ message: `${message}${from}`, line, severity: "error" });
    if (++brought.errors === MAX_INCLUDE_ERRORS) overran("has more than 100 errors. The rest are not listed.", line, from);
  };
  const reading = conditionScope(symbols);
  /** The IFs open at the line being read: whether each one's branch, and its ELSE, is assembled. */
  const branches: { then: boolean; otherwise: boolean; inElse: boolean }[] = [];
  const assembled = () => branches.every((branch) => (branch.inElse ? branch.otherwise : branch.then));
  /** Inside a MACRO's definition, which is kept whole or left out whole: its lines are read when it is called. */
  let definition: "kept" | "dropped" | null = null;

  /**
   * Included content has no line in the parent file, so every line it contributes maps
   * back to the INCLUDE directive itself — the nearest position that means anything to
   * someone reading the file they wrote.
   */
  function resolveIncludes(src: string, depth: number, ownerIndex: number | null, inFile: string | null): void {
    const lines = src.split("\n");
    const tooDeep = depth > 10;
    // An error in an included file is reported where its lines are: at the
    // INCLUDE the user wrote. The file's own line numbers are no line of theirs.
    if (tooDeep) unread("INCLUDE nesting too deep (max 10)", (ownerIndex ?? 0) + 1, "");
    const from = inFile === null ? "" : ` (included from ${inFile})`;

    for (let i = 0; i < lines.length && !overrun; i++) {
      const origin = ownerIndex ?? i;
      // A line of an included file is counted as it is read, kept or not: one
      // that includes its own file is an error and nothing kept, and the body
      // of a macro in a branch that is left out is passed over. The program's
      // own lines are the user's to write as many of as they like.
      if (ownerIndex !== null && ++brought.lines > MAX_ADDED_LINES) {
        overran("brings in more than 200,000 lines.", origin + 1, from);
        break;
      }
      const keep = (text: string) => {
        if (overrun) return;
        includePhase.lines.push(text);
        includePhase.srcIndex.push(origin);
      };
      const include = fileResolver && !tooDeep ? lines[i].match(/^\s*(?:INCLUDE|\.INCLUDE|#INCLUDE)\s+["']([^"']+)["']/i) : null;
      const included = () => {
        const filename = include![1];
        if (includeStack.has(filename)) {
          unread(`Circular INCLUDE: ${filename}`, origin + 1, from);
          return;
        }
        if (brought.files === MAX_INCLUDED_FILES) {
          overran("reads more than 1,000 files. A file included several times is read each time.", origin + 1, from);
          return;
        }
        brought.files++;
        const content = fileResolver!(filename);
        if (content === null) {
          unread(`File not found: ${filename}`, origin + 1, from);
          return;
        }
        // Counted as it is read, before it is split into lines.
        brought.characters += content.length;
        if (brought.characters > MAX_ADDED_CHARACTERS) {
          overran("brings in more than 4,000,000 characters.", origin + 1, from);
          return;
        }
        includeStack.add(filename);
        keep(`; --- INCLUDE "${filename}" ---`);
        resolveIncludes(content, depth + 1, origin, filename);
        keep(`; --- END INCLUDE "${filename}" ---`);
        includeStack.delete(filename);
      };

      if (definition) {
        if (definition === "kept") {
          if (include) included();
          else keep(lines[i]);
        }
        if (closesMacro(lines[i])) definition = null;
        continue;
      }

      const directive = conditional(lines[i]);
      if (directive) {
        if (directive.kind === "else") {
          if (branches.length > 0) branches[branches.length - 1].inElse = true;
        } else if (directive.kind === "endif") {
          branches.pop();
        } else if (!assembled()) {
          branches.push({ then: false, otherwise: false, inElse: false });
        } else {
          // A condition that cannot be told yet, one a macro's lines will
          // settle, leaves both branches as they were before this was read.
          const value = directive.kind === "if" ? reading.valueOf(directive.operand) : Number(reading.isDefined(directive.operand) === (directive.kind === "ifdef"));
          branches.push({ then: value === undefined || value !== 0, otherwise: value === undefined || value === 0, inElse: false });
        }
        keep(lines[i]);
        continue;
      }

      if (!assembled()) {
        // The definition goes with its branch. Any other line is dropped in
        // phase 3; an INCLUDE among them is not read.
        if (macroHeader(lines[i])) definition = "dropped";
        else keep(lines[i]);
        continue;
      }

      if (include) {
        included();
      } else if (macroHeader(lines[i])) {
        definition = "kept";
        keep(lines[i]);
      } else {
        reading.learn(lines[i]);
        keep(lines[i]);
      }
    }
  }

  resolveIncludes(source, 0, null, null);
  if (overrun) return rejected();

  // Phase 2: Collect MACRO definitions and expand invocations
  function collectAndExpandMacros(lines: string[]): PhaseResult {
    const output: string[] = [];
    // Definitions are removed entirely, so track where each surviving line came from.
    const outputIndex: number[] = [];
    let i = 0;
    /** The line the user wrote that line `index` of this phase came from. */
    const writtenAt = (index: number) => (includePhase.srcIndex[index] ?? index) + 1;

    // First pass: collect macro definitions
    while (i < lines.length) {
      const macroMatch = macroHeader(lines[i]);
      if (macroMatch) {
        const name = macroMatch[1].toUpperCase();
        const params: string[] = [];
        for (const param of splitAtCommas(macroMatch[2]).filter(Boolean)) {
          // Each becomes a pattern to find in the body. One that is no name found nothing, or threw.
          if (/^\w+$/.test(param)) params.push(param);
          else errors.push({ message: `${name} MACRO: "${param}" cannot be the name of a parameter. A name is letters, digits and underscores.`, line: writtenAt(i), severity: "error" });
        }
        const body: string[] = [];
        const opened = i;
        let closed = false;
        i++;
        while (i < lines.length) {
          if (closesMacro(lines[i])) { i++; closed = true; break; }
          // Another definition opens: this one was never closed, and the lines from here on are not its body.
          if (macroHeader(lines[i])) break;
          body.push(lines[i]);
          i++;
        }
        if (!closed) {
          // Every line to the end of the file used to be its body: the rest
          // of the program was gone, and what was left assembled without a word.
          errors.push({ message: `${name} MACRO has no ENDM.`, line: writtenAt(opened), severity: "error" });
          continue;
        }
        const argumentAt = new Map<string, number>();
        params.forEach((param, index) => {
          if (!argumentAt.has(param.toUpperCase())) argumentAt.set(param.toUpperCase(), index);
        });
        const names = params.join(", ");
        const named = names.length > MAX_NAMED_PARAMETERS ? `${names.slice(0, MAX_NAMED_PARAMETERS)}…` : names;
        macros.set(name, { name, params, named, body, argumentAt, locals: localLabels(body) });
        continue;
      }
      output.push(lines[i]);
      outputIndex.push(i);
      i++;
    }

    // Second pass: expand macro invocations
    const result: string[] = [];
    const srcIndex: number[] = [];
    /**
     * What the calls have written out. Each writes its macro's body again
     * with the call's arguments in it, so a long body called often, or a long
     * argument used often, is many times what was written.
     */
    const written = { lines: 0, characters: 0 };
    const wroteTooMuch = (macro: MacroDef, what: string, origin: number) => {
      overrun = true;
      errors.push({ message: `${macro.name} MACRO: the program's macros write out more than ${what}.`, line: writtenAt(origin), severity: "error" });
    };
    /** One line counted against what the calls may write, by its length. False once they have written too much. */
    const count = (macro: MacroDef, length: number, origin: number): boolean => {
      if (overrun) return false;
      written.characters += length;
      if (++written.lines > MAX_ADDED_LINES) wroteTooMuch(macro, "200,000 lines", origin);
      else if (written.characters > MAX_ADDED_CHARACTERS) wroteTooMuch(macro, "4,000,000 characters", origin);
      return !overrun;
    };
    /**
     * One line of a call's expansion, counted. Not kept once the calls have
     * written too much. A line is counted for what was read to make it as well
     * as for what it is: a long line read to write a short one is not free.
     */
    const write = (macro: MacroDef, text: string, origin: number, read = 0) => {
      if (!count(macro, Math.max(text.length, read), origin)) return;
      result.push(text);
      srcIndex.push(origin);
    };
    /** What is wrong with the calls is listed this far: a call inside a macro is wrong again each time that macro is called. */
    let wrongCalls = 0;
    const wrongCall = (message: string, origin: number) => {
      errors.push({ message, line: writtenAt(origin), severity: "error" });
      if (++wrongCalls < MAX_MACRO_ERRORS) return;
      overrun = true;
      errors.push({ message: "The program's macro calls have more than 100 errors. The rest are not listed.", line: writtenAt(origin), severity: "error" });
    };
    /**
     * Write a line out, or, where it calls a macro, that macro's body in its
     * place, each line of which may call another. `chain` is the macros being
     * expanded, outermost first, and `owner` the one whose body the line is
     * from. A call inside a body used to be passed on as an instruction.
     */
    const emit = (line: string, origin: number, chain: readonly string[], owner?: MacroDef, read = 0): void => {
      if (overrun) return;
      // A line of a macro's body is counted as it is read, whatever becomes of
      // it. One that is a call may write next to nothing: it is refused, or it
      // keeps a label, or it hands an argument to a macro that does not use
      // it. It is still read once for every call of the macro it is in.
      if (owner && !count(owner, Math.max(line.length, read), origin)) return;
      // A call is a macro's name where an instruction's would be: after a
      // label and its colon, first on the line, or, where a label needs no
      // colon, after a word in the first column. Each is the label, the name
      // and what follows it. The comment is no part of the arguments.
      const code = withoutComment(line);
      const call = [
        /^(\s*[^\s:;"']+:)\s*(\w+)(.*)$/.exec(code),
        // Not a word with a colon after it: that is a label, whatever its name.
        /^(\s*)(\w+)(?!\w|\s*:)(.*)$/.exec(code),
        labelsWithoutColon ? /^([^\s:;"']+)\s+(\w+)(?!\w|\s*:)(.*)$/.exec(code) : null,
      ].find((match) => match && macros.has(match[2].toUpperCase()));

      const macro = call ? macros.get(call[2].toUpperCase()) : undefined;
      if (call && macro) {
        // A macro that comes back to itself would be expanded until the limits on what is written out stopped it.
        if (chain.includes(macro.name)) {
          // The way round is named in brief: its names are not on this line, and it is said for each such call.
          wrongCall(`${macro.name} MACRO calls itself (${[...chain, macro.name].map(brief).join(" > ")}).`, origin);
          return;
        }
        if (chain.length === MAX_MACRO_DEPTH) {
          wrongCall(`Macros are nested more than ${MAX_MACRO_DEPTH} deep at ${macro.name}.`, origin);
          return;
        }
        // The label is a line of its own, ahead of the expansion. It used to
        // go with the call: `START: PUSHALL` left START undefined.
        if (call[1].trim()) {
          result.push(call[1]);
          srcIndex.push(origin);
        }
        const args = splitAtCommas(call[3].trim());
        if (args.length !== macro.params.length) {
          // One not given used to be a "0", and one too many was dropped.
          const takes = macro.params.length === 0 ? "no arguments" : `${macro.params.length} argument${macro.params.length === 1 ? "" : "s"} (${macro.named})`;
          wrongCall(`${macro.name} takes ${takes}. This call has ${args.length || "none"}.`, origin);
          return;
        }
        macroCounter++;
        const localPrefix = `__M${macroCounter}_`;

        // Every expanded line reports at the invocation site, which is where the user
        // can actually act on the error.
        write(macro, `; --- MACRO ${macro.name} ---`, origin);
        for (const bodyLine of macro.body) {
          if (overrun) break;
          // One pass over the line, each word looked up among the parameters.
          // Each parameter used to be a pass of its own, over what the ones
          // before it had left: the work grew with the parameters whatever
          // was written, and an argument that is another parameter's name was
          // replaced a second time, by that parameter's argument.
          let expanded = "";
          let from = 0;
          for (const word of bodyLine.matchAll(/\w+/g)) {
            const argument = macro.argumentAt.get(word[0].toUpperCase());
            if (argument === undefined) continue;
            expanded += bodyLine.slice(from, word.index) + args[argument];
            from = word.index + word[0].length;
            // Counted as the line is made: an argument used a thousand times is a thousand copies of it.
            if (written.characters + expanded.length > MAX_ADDED_CHARACTERS) {
              wroteTooMuch(macro, "4,000,000 characters", origin);
              break;
            }
          }
          if (overrun) break;
          expanded += bodyLine.slice(from);
          // Replace local labels (@@label or .label → unique). Only the
          // dotted names the macro defines as labels, and nothing inside
          // quotes: every dotted word not on a short list of directives used
          // to be renamed, which turned .FCB into an unknown instruction and
          // "a.txt" into other text.
          expanded = outsideQuotes(expanded, (text) =>
            text.replace(/@@(\w+)/g, `${localPrefix}$1`).replace(/\.([A-Za-z_]\w*)/g, (m, name: string) => (macro.locals.has(name) ? `${localPrefix}${name}` : m)),
          );
          // The line as this call wrote it, which may itself be a call.
          emit(expanded, origin, [...chain, macro.name], macro, bodyLine.length);
        }
        write(macro, `; --- END MACRO ---`, origin);
      } else {
        result.push(line);
        srcIndex.push(origin);
      }
    };
    for (let oi = 0; oi < output.length && !overrun; oi++) emit(output[oi], outputIndex[oi], []);

    return { lines: result, srcIndex };
  }

  const macroPhase = collectAndExpandMacros(includePhase.lines);
  if (overrun) return rejected();

  // Phase 3: Process conditional assembly (IF/IFDEF/IFNDEF/ELSE/ENDIF)
  function processConditionals(lines: string[]): PhaseResult {
    const output: string[] = [];
    // Dead branches are dropped, shifting every line after them.
    const srcIndex: number[] = [];
    /** The IFs open at the line being read, each with the word and the line it was written as, to name it by. */
    const stack: { active: boolean; elseSeen: boolean; word: string; line: number }[] = [];

    const isActive = () => stack.length === 0 || stack.every((s) => s.active);

    const scope = conditionScope(symbols);
    /** The line the user wrote that line `i` of this phase came from. */
    const originalLine = (i: number) => (includePhase.srcIndex[macroPhase.srcIndex[i] ?? i] ?? i) + 1;

    for (let i = 0; i < lines.length; i++) {
      const directive = conditional(lines[i]);

      // IF expr (evaluate as truthy: non-zero = true)
      if (directive?.kind === "if") {
        const expr = directive.operand;
        let val = false;
        if (isActive()) {
          const value = scope.valueOf(expr);
          val = value !== undefined && value !== 0;
          if (value === undefined) {
            const why = /^[A-Za-z_@?][\w']*$/.test(expr)
              ? `${expr} has no value here. A condition sees the constants defined with EQU above it`
              : "Only a number or one name can be tested here";
            errors.push({ message: `IF ${expr}: ${why}, so the block is left out.`, line: originalLine(i), severity: "warning" });
          }
        }
        stack.push({ active: isActive() && val, elseSeen: false, word: "IF", line: originalLine(i) });
        continue;
      }

      // IFDEF symbol, IFNDEF symbol
      if (directive?.kind === "ifdef" || directive?.kind === "ifndef") {
        stack.push({ active: isActive() && scope.isDefined(directive.operand) === (directive.kind === "ifdef"), elseSeen: false, word: directive.kind.toUpperCase(), line: originalLine(i) });
        continue;
      }

      // ELSE
      if (directive?.kind === "else") {
        // One that belongs to no IF, or is an IF's second, changes nothing, as before; it is said now.
        const top = stack[stack.length - 1];
        if (!top) {
          errors.push({ message: "ELSE without matching IF; it was ignored.", line: originalLine(i), severity: "warning" });
        } else if (top.elseSeen) {
          errors.push({ message: `The ${top.word} on line ${top.line} already has an ELSE; this one was ignored.`, line: originalLine(i), severity: "warning" });
        } else {
          // Check if parent is active
          const parentActive = stack.length <= 1 || stack.slice(0, -1).every((s) => s.active);
          top.active = parentActive && !top.active;
          top.elseSeen = true;
        }
        continue;
      }

      // ENDIF
      if (directive?.kind === "endif") {
        if (stack.length > 0) {
          stack.pop();
        } else {
          // By the line it was written on: `i` counts the text after the INCLUDEs and macros are expanded.
          errors.push({ message: "ENDIF without matching IF", line: originalLine(i), severity: "error" });
        }
        continue;
      }

      // Regular line — only emit if active
      if (isActive()) {
        scope.learn(lines[i]);
        output.push(lines[i]);
        srcIndex.push(i);
      }
    }

    // Each on its own line, by name: a count on line 0 said neither which nor where.
    for (const open of stack) {
      errors.push({ message: `${open.word} on line ${open.line} has no ENDIF`, line: open.line, severity: "error" });
    }

    return { lines: output, srcIndex };
  }

  const conditionalPhase = processConditionals(macroPhase.lines);

  return {
    source: conditionalPhase.lines.join("\n"),
    errors,
    lineMap: composeLineMap([includePhase, macroPhase, conditionalPhase]),
  };
}
