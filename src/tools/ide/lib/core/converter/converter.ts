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
import { getCpu, getAllCpus } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { ASTEmitter } from "./emitter";
import { mapNodes } from "./mnemonic-mapper";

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
  /** Conversion errors and warnings */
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
    return { output: "", errors: [`Unknown source variant: ${fromVariant}`], nodeCount: 0 };
  }

  const targetProfile = profiles[toVariant];
  if (!targetProfile) {
    return { output: "", errors: [`Unknown target variant: ${toVariant}`], nodeCount: 0 };
  }

  // Check cross-CPU compatibility
  if (!isCrossCpuSupported(sourceProfile.cpu, targetProfile.cpu)) {
    return {
      output: "",
      errors: [`Cannot convert between ${sourceProfile.cpu} and ${targetProfile.cpu} — incompatible instruction sets`],
      nodeCount: 0,
    };
  }

  // Step 1: Parse source
  let tokens;
  try {
    const lexer = new Lexer(source, sourceProfile);
    tokens = lexer.tokenize();
  } catch (e) {
    return { output: "", errors: [`Lexer error: ${e instanceof Error ? e.message : String(e)}`], nodeCount: 0 };
  }

  let nodes;
  try {
    const parser = new Parser(tokens, sourceProfile);
    nodes = parser.parse();
  } catch (e) {
    return { output: "", errors: [`Parser error: ${e instanceof Error ? e.message : String(e)}`], nodeCount: 0 };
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
