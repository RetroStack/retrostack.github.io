/**
 * Code explainer — generates plain-English explanations for assembly code.
 * Uses instruction documentation to describe what each line does.
 */

import type { InstructionDoc } from "@/tools/ide/lib/types/cpu-definition";

export interface ExplanationLine {
  source: string;
  explanation: string;
}

/**
 * Explain a block of assembly code line by line.
 */
export function explainCode(
  source: string,
  instructionDocs: Record<string, InstructionDoc>
): ExplanationLine[] {
  const lines = source.split("\n");
  const results: ExplanationLine[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(";") || trimmed.startsWith("*")) {
      results.push({ source: line, explanation: "" });
      continue;
    }

    // Strip label if present
    let codePart = trimmed;
    if (codePart.includes(":")) {
      const colonIdx = codePart.indexOf(":");
      const label = codePart.substring(0, colonIdx).trim();
      codePart = codePart.substring(colonIdx + 1).trim();
      if (!codePart) {
        results.push({ source: line, explanation: `Define label "${label}"` });
        continue;
      }
    }

    // Strip comment
    let comment = "";
    const semicolonIdx = codePart.indexOf(";");
    if (semicolonIdx >= 0) {
      comment = codePart.substring(semicolonIdx + 1).trim();
      codePart = codePart.substring(0, semicolonIdx).trim();
    }

    // Parse mnemonic and operands
    const parts = codePart.split(/\s+/);
    const mnemonic = (parts[0] ?? "").toUpperCase();
    const operands = parts.slice(1).join(" ");

    // Check if it's a directive
    if (mnemonic.startsWith(".") || ["ORG", "DB", "DW", "DS", "EQU", "DEFB", "DEFW", "DEFS", "DEFM", "INCLUDE", "MACRO", "ENDM", "IF", "IFDEF", "IFNDEF", "ELSE", "ENDIF"].includes(mnemonic)) {
      const dirExplanations: Record<string, string> = {
        ORG: `Set assembly address to ${operands}`,
        EQU: `Define constant = ${operands}`,
        DB: `Store byte(s): ${operands}`,
        DEFB: `Store byte(s): ${operands}`,
        DW: `Store word(s): ${operands}`,
        DEFW: `Store word(s): ${operands}`,
        DS: `Reserve ${operands} bytes of space`,
        DEFS: `Reserve ${operands} bytes of space`,
        DEFM: `Store string: ${operands}`,
        INCLUDE: `Include file: ${operands}`,
        MACRO: `Begin macro definition`,
        ENDM: `End macro definition`,
        IF: `Conditional: assemble if ${operands}`,
        IFDEF: `Conditional: assemble if ${operands} is defined`,
        IFNDEF: `Conditional: assemble if ${operands} is NOT defined`,
        ELSE: `Otherwise (alternate branch)`,
        ENDIF: `End conditional block`,
      };
      results.push({ source: line, explanation: dirExplanations[mnemonic] ?? `Directive: ${mnemonic} ${operands}` });
      continue;
    }

    // Look up instruction doc
    const doc = instructionDocs[mnemonic];
    if (doc) {
      let explanation = doc.description;
      if (operands) explanation += ` — ${operands}`;
      if (doc.flags && doc.flags !== "None") explanation += ` [flags: ${doc.flags}]`;
      results.push({ source: line, explanation });
    } else {
      results.push({ source: line, explanation: `${mnemonic} ${operands}` });
    }
  }

  return results;
}
