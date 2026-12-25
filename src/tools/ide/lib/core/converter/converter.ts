/**
 * Assembly Syntax Converter — orchestrator module.
 *
 * Converts assembly source from one syntax variant to another by:
 * 1. Parsing source with the Lexer + Parser using the source SyntaxProfile
 * 2. Optionally transforming AST nodes for cross-CPU conversion (8080 ↔ Z80)
 * 3. Emitting formatted source text using the target SyntaxProfile
 */

import type { SyntaxProfile, SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import { Lexer } from "@/tools/ide/lib/core/assembler/lexer";
import { Parser } from "@/tools/ide/lib/core/assembler/parser";
import { getAllCpus } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { ASTEmitter } from "./emitter";
import { mapNodes } from "./mnemonic-mapper";
import { errorMessage } from "@/core/lib/errors";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ConvertOptions {
  source: string;
  fromVariant: SyntaxVariant;
  toVariant: SyntaxVariant;
}

export interface ConvertResult {
  /** Converted output text */
  output: string;
  /**
   * Why nothing was converted: a syntax that is not known, a pair of CPUs
   * with no conversion between them, source that could not be read. It was
   * one more entry of `errors`, where the page counted it as a warning.
   */
  error?: string;
  /** What was converted otherwise than written, each by its line: an instruction the target CPU does not have. */
  errors: string[];
  /** Number of AST nodes processed */
  nodeCount: number;
}

// ---------------------------------------------------------------------------
// Profile lookup
// ---------------------------------------------------------------------------

function getProfiles(): Record<string, SyntaxProfile> {
  const profiles: Record<string, SyntaxProfile> = {};
  for (const cpu of getAllCpus()) {
    for (const profile of cpu.syntaxProfiles) {
      profiles[profile.variant] = profile;
    }
  }
  return profiles;
}

/** Get all available syntax variants grouped by CPU */
export function getAvailableVariants(): { cpu: string; cpuName: string; variants: { variant: SyntaxVariant; label: string }[] }[] {
  registerAllCpus();
  const result: { cpu: string; cpuName: string; variants: { variant: SyntaxVariant; label: string }[] }[] = [];
  for (const cpu of getAllCpus()) {
    // Skip 6510 — same syntax as 6502
    if (cpu.id === "m6510") continue;
    // Skip 8085 — same syntax as 8080
    if (cpu.id === "i8085") continue;
    result.push({
      cpu: cpu.id,
      cpuName: cpu.name,
      variants: cpu.syntaxProfiles.map(p => ({ variant: p.variant, label: p.label })),
    });
  }
  return result;
}

/** Check if cross-CPU conversion is supported between two CPUs */
export function isCrossCpuSupported(fromCpu: string, toCpu: string): boolean {
  if (fromCpu === toCpu) return true;
  const compatible = new Set(["z80", "i8080", "i8085"]);
  return compatible.has(fromCpu) && compatible.has(toCpu);
}

// ---------------------------------------------------------------------------
// Convert
// ---------------------------------------------------------------------------

export function convert(options: ConvertOptions): ConvertResult {
  const { source, fromVariant, toVariant } = options;
  const errors: string[] = [];

  if (!source.trim()) {
    return { output: "", errors: [], nodeCount: 0 };
  }

  registerAllCpus();
  const profiles = getProfiles();

  const sourceProfile = profiles[fromVariant];
  if (!sourceProfile) {
    return { output: "", error: `Unknown source variant: ${fromVariant}`, errors: [], nodeCount: 0 };
  }

  const targetProfile = profiles[toVariant];
  if (!targetProfile) {
    return { output: "", error: `Unknown target variant: ${toVariant}`, errors: [], nodeCount: 0 };
  }

  // Check cross-CPU compatibility
  if (!isCrossCpuSupported(sourceProfile.cpu, targetProfile.cpu)) {
    // By the names the page's own menus give the two, not their ids ("m6502").
    const nameOf = (id: string) => getAllCpus().find((cpu) => cpu.id === id)?.name ?? id;
    return {
      output: "",
      error: `${nameOf(sourceProfile.cpu)} code cannot be converted to ${nameOf(targetProfile.cpu)}: the two have incompatible instruction sets.`,
      errors: [],
      nodeCount: 0,
    };
  }

  // Step 1: Parse source
  let tokens;
  try {
    const lexer = new Lexer(source, sourceProfile);
    tokens = lexer.tokenize();
  } catch (e) {
    return { output: "", error: `The source could not be read: ${errorMessage(e)}`, errors: [], nodeCount: 0 };
  }

  let nodes;
  try {
    const parser = new Parser(tokens, sourceProfile);
    nodes = parser.parse();
  } catch (e) {
    return { output: "", error: `The source could not be read: ${errorMessage(e)}`, errors: [], nodeCount: 0 };
  }

  // Step 2: Cross-CPU mnemonic mapping (if needed)
  if (sourceProfile.cpu !== targetProfile.cpu) {
    const mapResult = mapNodes(nodes, sourceProfile.cpu, targetProfile.cpu);
    nodes = mapResult.nodes;
    errors.push(...mapResult.errors);
  }

  // Step 3: Emit formatted output
  const emitter = new ASTEmitter(targetProfile);
  const output = emitter.emit(nodes);

  return { output, errors, nodeCount: nodes.length };
}
