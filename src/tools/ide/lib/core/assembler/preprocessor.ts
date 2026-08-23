/**
 * Assembly preprocessor — handles INCLUDE, MACRO/ENDM, and IF/IFDEF/ENDIF
 * directives BEFORE the main lexer/parser/codegen pipeline.
 *
 * The preprocessor operates on raw source text and produces expanded source text.
 */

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

    // First pass: collect macro definitions
    while (i < lines.length) {
      const macroMatch = lines[i].match(/^\s*(\w+)\s+MACRO\s*(.*)/i) ??
                         lines[i].match(/^\s*MACRO\s+(\w+)\s*(.*)/i);
      if (macroMatch) {
        const name = macroMatch[1].toUpperCase();
        const params = macroMatch[2]
          ? macroMatch[2].split(",").map((p) => p.trim()).filter(Boolean)
          : [];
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
      const trimmed = line.trimStart();
      // Extract potential mnemonic (first word, ignoring labels)
      let mnemonic = "";
      const parts = trimmed.split(/\s+/);
      if (parts[0] && parts[0].endsWith(":")) {
        mnemonic = (parts[1] ?? "").toUpperCase();
      } else {
        mnemonic = (parts[0] ?? "").toUpperCase();
      }

      const macro = macros.get(mnemonic);
      if (macro) {
        // Extract arguments
        const argStart = trimmed.toUpperCase().indexOf(mnemonic) + mnemonic.length;
        const argStr = trimmed.substring(argStart).trim();
        const args = argStr ? argStr.split(",").map((a) => a.trim()) : [];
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
        result.push(`; --- MACRO ${macro.name} ---`);
        srcIndex.push(origin);
        for (const bodyLine of macro.body) {
          let expanded = bodyLine;
          // Replace parameters (longest first to avoid partial matches)
          for (const p of sortedParamIndices) {
            const re = new RegExp(`\\b${macro.params[p]}\\b`, "gi");
            expanded = expanded.replace(re, args[p] ?? "0");
          }
          // Replace local labels (@@label or .label → unique)
          expanded = expanded.replace(/@@(\w+)/g, `${localPrefix}$1`);
          expanded = expanded.replace(/\.(\w+)/g, (m, name) => {
            // Only replace if it looks like a local label (not a directive)
            if (/^[a-zA-Z_]\w*$/.test(name) && !/^(ORG|DB|DW|DS|EQU|BYTE|WORD|DEFB|DEFW|DEFS|DEFM|ALIGN|END|INCLUDE|MACRO|ENDM|IF|IFDEF|IFNDEF|ELSE|ENDIF)$/i.test(name)) {
              return `${localPrefix}${name}`;
            }
            return m;
          });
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

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trimStart().toUpperCase();

      // IF expr (evaluate as truthy: non-zero = true)
      const ifMatch = lines[i].match(/^\s*IF\s+(.+)/i);
      if (ifMatch && !trimmed.startsWith(";")) {
        const expr = ifMatch[1].trim();
        let val = false;
        if (isActive()) {
          // Simple evaluation: check if symbol is defined and non-zero
          const num = parseInt(expr);
          if (!isNaN(num)) {
            val = num !== 0;
          } else if (expr in symbols) {
            val = !!symbols[expr];
          }
        }
        stack.push({ active: isActive() && val, elseSeen: false });
        continue;
      }

      // IFDEF symbol
      const ifdefMatch = lines[i].match(/^\s*IFDEF\s+(\w+)/i);
      if (ifdefMatch && !trimmed.startsWith(";")) {
        const sym = ifdefMatch[1];
        const defined = isActive() && sym in symbols;
        stack.push({ active: defined, elseSeen: false });
        continue;
      }

      // IFNDEF symbol
      const ifndefMatch = lines[i].match(/^\s*IFNDEF\s+(\w+)/i);
      if (ifndefMatch && !trimmed.startsWith(";")) {
        const sym = ifndefMatch[1];
        const notDefined = isActive() && !(sym in symbols);
        stack.push({ active: notDefined, elseSeen: false });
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
