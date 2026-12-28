/**
 * Assembler service — assembles source code for a given CPU/syntax.
 *
 * Wires the shared assembler framework (lexer, parser, codegen) to
 * CPU-specific opcode tables and syntax profiles via the CPU registry.
 */
import type { AssemblerResult, SyntaxProfile, SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import { Lexer } from "@/tools/ide/lib/core/assembler/lexer";
import { Parser } from "@/tools/ide/lib/core/assembler/parser";
import { CodeGenerator } from "@/tools/ide/lib/core/assembler/codegen";
import { preprocess } from "@/tools/ide/lib/core/assembler/preprocessor";
import type { FileResolver } from "@/tools/ide/lib/core/assembler/preprocessor";
import { getCpu, getAllCpus } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import type { AssemblerResult as AsmResult } from "@/tools/ide/lib/types/assembler";

function generateListing(originalSource: string, result: AsmResult): string {
  const lines = originalSource.split("\n");
  // Where each entry's bytes are in `binary`, which holds them in the order
  // they were written: the entries are in that order too. An address says
  // nothing about that once a second ORG has moved it.
  const lineToMap = new Map<number, { address: number; size: number; offset: number }>();
  let written = 0;
  for (const entry of result.sourceMap) {
    if (!lineToMap.has(entry.line)) {
      lineToMap.set(entry.line, { address: entry.address, size: entry.size, offset: written });
    }
    written += entry.size;
  }

  const output: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const entry = lineToMap.get(lineNum);
    if (entry) {
      // Get this line's bytes
      const bytes: string[] = [];
      for (let j = 0; j < Math.min(entry.size, 4); j++) {
        if (entry.offset + j < result.binary.length) {
          bytes.push(result.binary[entry.offset + j].toString(16).toUpperCase().padStart(2, "0"));
        }
      }
      const addrStr = entry.address.toString(16).toUpperCase().padStart(4, "0");
      const bytesStr = bytes.join(" ").padEnd(11);
      const more = entry.size > 4 ? "+" : " ";
      output.push(`${addrStr}  ${bytesStr}${more} ${lines[i]}`);
    } else {
      output.push(`                ${lines[i]}`);
    }
  }
  return output.join("\n");
}

/** Build a variant → profile lookup from all registered CPUs */
function getProfiles(): Record<string, SyntaxProfile> {
  const profiles: Record<string, SyntaxProfile> = {};
  for (const cpu of getAllCpus()) {
    for (const profile of cpu.syntaxProfiles) {
      profiles[profile.variant] = profile;
    }
  }
  return profiles;
}

export function assemble(
  source: string,
  variant: SyntaxVariant,
  options?: {
    fileResolver?: FileResolver;
    defines?: Record<string, string | number>;
  }
): AssemblerResult {
  registerAllCpus();
  const profiles = getProfiles();
  const profile = profiles[variant];
  if (!profile) {
    return {
      success: false,
      binary: new Uint8Array(0),
      origin: 0,
      segments: [],
      sourceMap: [],
      symbols: new Map(),
      errors: [{ message: `Unknown syntax variant: ${variant}`, line: 0, severity: "error" }],
      cpu: "z80",
    };
  }

  // Run preprocessor (INCLUDE, MACRO, IF/IFDEF)
  const ppResult = preprocess(source, options?.defines ?? {}, options?.fileResolver, !profile.labelRequiresColon);
  if (ppResult.errors.length > 0) {
    const ppErrors = ppResult.errors.map((e) => ({
      message: e.message,
      line: e.line,
      severity: e.severity as "error" | "warning",
    }));
    // If there are fatal preprocessor errors, return early
    if (ppErrors.some((e) => e.severity === "error")) {
      return {
        success: false,
        binary: new Uint8Array(0),
        origin: 0,
        segments: [],
        sourceMap: [],
        symbols: new Map(),
        errors: ppErrors,
        cpu: profile.cpu,
      };
    }
  }

  const lexer = new Lexer(ppResult.source, profile);
  const tokens = lexer.tokenize();
  const cpuDef = getCpu(profile.cpu);
  const opcodeTable = cpuDef.createOpcodeTable();
  const parser = new Parser(tokens, profile, (name) => opcodeTable.knowsMnemonic(name));
  const nodes = parser.parse();

  const codegen = new CodeGenerator(nodes, opcodeTable, profile);
  const result = codegen.generate();
  // What the lexer and the parser read otherwise than it was written, ahead of what the code generator found.
  result.errors.unshift(...lexer.warnings, ...parser.warnings);

  // Translate positions from expanded text back to the source the user actually wrote.
  // INCLUDE, MACRO and IF all shift line numbers, so without this every editor marker
  // and every listing row is wrong from the first macro onwards.
  const toOriginal = (line: number) => ppResult.lineMap[line] ?? line;
  for (const err of result.errors) err.line = toOriginal(err.line);
  for (const entry of result.sourceMap) entry.line = toOriginal(entry.line);

  // Merge preprocessor warnings into result
  if (ppResult.errors.length > 0) {
    result.errors.push(...ppResult.errors.map((e) => ({
      message: e.message,
      line: e.line,
      severity: e.severity as "error" | "warning",
    })));
  }

  // Generate listing file
  if (result.success) {
    result.listing = generateListing(source, result);
  }

  return result;
}
