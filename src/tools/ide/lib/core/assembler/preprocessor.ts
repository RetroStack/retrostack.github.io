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
  body: string[];
}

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

  // Phase 1: Resolve INCLUDEs (recursive with circular detection)
  const includeStack = new Set<string>();
  /**
   * Included content has no line in the parent file, so every line it contributes maps
   * back to the INCLUDE directive itself — the nearest position that means anything to
   * someone reading the file they wrote.
   */
  function resolveIncludes(src: string, depth: number, ownerIndex: number | null): PhaseResult {
    const lines = src.split("\n");
    if (depth > 10) {
      errors.push({ message: "INCLUDE nesting too deep (max 10)", line: 0, severity: "error" });
      return { lines, srcIndex: lines.map((_, i) => (ownerIndex ?? i)) };
    }
    const result: string[] = [];
    const srcIndex: number[] = [];
    const attribute = (i: number) => (ownerIndex ?? i);
    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(/^\s*(?:INCLUDE|\.INCLUDE|#INCLUDE)\s+["']([^"']+)["']/i);
      if (match && fileResolver) {
        const filename = match[1];
        if (includeStack.has(filename)) {
          errors.push({ message: `Circular INCLUDE: ${filename}`, line: i + 1, severity: "error" });
          continue;
        }
        const content = fileResolver(filename);
        if (content === null) {
          errors.push({ message: `File not found: ${filename}`, line: i + 1, severity: "error" });
          continue;
        }
        includeStack.add(filename);
        result.push(`; --- INCLUDE "${filename}" ---`);
        srcIndex.push(attribute(i));
        const inner = resolveIncludes(content, depth + 1, attribute(i));
        for (const line of inner.lines) {
          result.push(line);
          srcIndex.push(attribute(i));
        }
        result.push(`; --- END INCLUDE "${filename}" ---`);
        srcIndex.push(attribute(i));
        includeStack.delete(filename);
      } else {
        result.push(lines[i]);
        srcIndex.push(attribute(i));
      }
    }
    return { lines: result, srcIndex };
  }

  const includePhase = resolveIncludes(source, 0, null);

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
      // Without its comment: one on the MACRO line was part of the last
      // parameter's name, which then matched nothing in the body.
      const header = withoutComment(lines[i]);
      const macroMatch = header.match(/^\s*(\w+)\s+MACRO\s*(.*)/i) ??
                         header.match(/^\s*MACRO\s+(\w+)\s*(.*)/i);
      if (macroMatch) {
        const name = macroMatch[1].toUpperCase();
        const params: string[] = [];
        for (const param of splitAtCommas(macroMatch[2]).filter(Boolean)) {
          // Each becomes a pattern to find in the body. One that is no name found nothing, or threw.
          if (/^\w+$/.test(param)) params.push(param);
          else errors.push({ message: `${name} MACRO: "${param}" cannot be the name of a parameter. A name is letters, digits and underscores.`, line: writtenAt(i), severity: "error" });
        }
        const body: string[] = [];
        i++;
        while (i < lines.length) {
          if (/^\s*ENDM\b/i.test(lines[i])) { i++; break; }
          body.push(lines[i]);
          i++;
        }
        macros.set(name, { name, params, body });
        continue;
      }
      output.push(lines[i]);
      outputIndex.push(i);
      i++;
    }

    // Second pass: expand macro invocations
    const result: string[] = [];
    const srcIndex: number[] = [];
    for (let oi = 0; oi < output.length; oi++) {
      const line = output[oi];
      const origin = outputIndex[oi];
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
        // The label is a line of its own, ahead of the expansion. It used to
        // go with the call: `START: PUSHALL` left START undefined.
        if (call[1].trim()) {
          result.push(call[1]);
          srcIndex.push(origin);
        }
        const args = splitAtCommas(call[3].trim());
        if (args.length !== macro.params.length) {
          // One not given used to be a "0", and one too many was dropped.
          const takes = macro.params.length === 0 ? "no arguments" : `${macro.params.length} argument${macro.params.length === 1 ? "" : "s"} (${macro.params.join(", ")})`;
          errors.push({ message: `${macro.name} takes ${takes}. This call has ${args.length || "none"}.`, line: writtenAt(origin), severity: "error" });
          continue;
        }
        macroCounter++;
        const localPrefix = `__M${macroCounter}_`;

        // Expand macro body with parameter substitution
        // Sort parameters by length descending to prevent shorter names
        // from matching inside longer ones (e.g., "A" matching in "AB")
        const sortedParamIndices = macro.params
          .map((_, idx) => idx)
          .sort((a, b) => macro.params[b].length - macro.params[a].length);

        // Every expanded line reports at the invocation site, which is where the user
        // can actually act on the error.
        const locals = localLabels(macro.body);
        result.push(`; --- MACRO ${macro.name} ---`);
        srcIndex.push(origin);
        for (const bodyLine of macro.body) {
          let expanded = bodyLine;
          // Replace parameters (longest first to avoid partial matches)
          for (const p of sortedParamIndices) {
            const re = new RegExp(`\\b${macro.params[p]}\\b`, "gi");
            expanded = expanded.replace(re, () => args[p]);
          }
          // Replace local labels (@@label or .label → unique). Only the
          // dotted names the macro defines as labels, and nothing inside
          // quotes: every dotted word not on a short list of directives used
          // to be renamed, which turned .FCB into an unknown instruction and
          // "a.txt" into other text.
          expanded = outsideQuotes(expanded, (text) =>
            text.replace(/@@(\w+)/g, `${localPrefix}$1`).replace(/\.([A-Za-z_]\w*)/g, (m, name: string) => (locals.has(name) ? `${localPrefix}${name}` : m)),
          );
          result.push(expanded);
          srcIndex.push(origin);
        }
        result.push(`; --- END MACRO ---`);
        srcIndex.push(origin);
      } else {
        result.push(line);
        srcIndex.push(origin);
      }
    }

    return { lines: result, srcIndex };
  }

  const macroPhase = collectAndExpandMacros(includePhase.lines);

  // Phase 3: Process conditional assembly (IF/IFDEF/IFNDEF/ELSE/ENDIF)
  function processConditionals(lines: string[]): PhaseResult {
    const output: string[] = [];
    // Dead branches are dropped, shifting every line after them.
    const srcIndex: number[] = [];
    const stack: { active: boolean; elseSeen: boolean }[] = [];

    const isActive = () => stack.length === 0 || stack.every((s) => s.active);

    // What a condition can see: the machine's own symbols, and what the
    // program has defined above the line being read. Names are not case
    // sensitive, as in the assembler. Only the machine's own were looked at:
    // `DEBUG EQU 1` and then `IF DEBUG` left the block out without a word.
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
    /** The line the user wrote that line `i` of this phase came from. */
    const originalLine = (i: number) => (includePhase.srcIndex[macroPhase.srcIndex[i] ?? i] ?? i) + 1;

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trimStart().toUpperCase();

      // IF expr (evaluate as truthy: non-zero = true)
      const ifMatch = lines[i].match(/^\s*IF\s+(.+)/i);
      if (ifMatch && !trimmed.startsWith(";")) {
        // A number or one name, with any comment after it left off.
        const expr = ifMatch[1].split(/;|\/\//)[0].trim();
        let val = false;
        if (isActive()) {
          const value = valueOf(expr);
          val = value !== undefined && value !== 0;
          if (value === undefined) {
            const why = /^[A-Za-z_@?][\w']*$/.test(expr)
              ? `${expr} has no value here. A condition sees the constants defined with EQU above it`
              : "Only a number or one name can be tested here";
            errors.push({ message: `IF ${expr}: ${why}, so the block is left out.`, line: originalLine(i), severity: "warning" });
          }
        }
        stack.push({ active: isActive() && val, elseSeen: false });
        continue;
      }

      // IFDEF symbol
      const ifdefMatch = lines[i].match(/^\s*IFDEF\s+(\w+)/i);
      if (ifdefMatch && !trimmed.startsWith(";")) {
        const sym = ifdefMatch[1];
        stack.push({ active: isActive() && defined.has(sym.toUpperCase()), elseSeen: false });
        continue;
      }

      // IFNDEF symbol
      const ifndefMatch = lines[i].match(/^\s*IFNDEF\s+(\w+)/i);
      if (ifndefMatch && !trimmed.startsWith(";")) {
        const sym = ifndefMatch[1];
        stack.push({ active: isActive() && !defined.has(sym.toUpperCase()), elseSeen: false });
        continue;
      }

      // ELSE
      if (/^\s*ELSE\b/i.test(lines[i]) && !trimmed.startsWith(";")) {
        if (stack.length > 0) {
          const top = stack[stack.length - 1];
          if (!top.elseSeen) {
            // Check if parent is active
            const parentActive = stack.length <= 1 || stack.slice(0, -1).every((s) => s.active);
            top.active = parentActive && !top.active;
            top.elseSeen = true;
          }
        }
        continue;
      }

      // ENDIF
      if (/^\s*ENDIF\b/i.test(lines[i]) && !trimmed.startsWith(";")) {
        if (stack.length > 0) {
          stack.pop();
        } else {
          errors.push({ message: "ENDIF without matching IF", line: i + 1, severity: "error" });
        }
        continue;
      }

      // Regular line — only emit if active
      if (isActive()) {
        // A constant or a label it defines is one the conditions below can see.
        const constant = /^\s*([A-Za-z_@?][\w']*)\s*:?\s*\.?EQU?\s+([^;]+)/i.exec(lines[i]);
        const label = constant ?? /^\s*([A-Za-z_@?][\w']*):/.exec(lines[i]);
        if (label) defined.add(label[1].toUpperCase());
        if (constant) {
          const value = valueOf(constant[2].trim());
          if (value !== undefined) constants.set(constant[1].toUpperCase(), value);
          else constants.delete(constant[1].toUpperCase());
        }
        output.push(lines[i]);
        srcIndex.push(i);
      }
    }

    if (stack.length > 0) {
      errors.push({ message: `${stack.length} unclosed IF/IFDEF block(s)`, line: 0, severity: "error" });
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
