/**
 * The Disassembler page's agent tools, bound to its state.
 *
 * Each tool calls what the page's controls call, then reads back what the
 * page shows: its own disassembly, listed and exported through the same
 * functions as the page's.
 *
 * @module tools/ide/views/disassembler/useDisassemblerAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { pageText, readFileArgument, textOutput } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { DISASM_SPECS } from "@/tools/ide/lib/agent/disasm/specs";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import { ADDRESS_SPACE, asmFileName, exportAsm, formatListing, parseAddress } from "@/tools/ide/lib/disassembler/disassembly";
import { hexWord } from "@/tools/ide/lib/hex";
import type { ContainerKind } from "@/tools/ide/lib/disassembler/containers";
import type { SyntaxProfile, SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import type { CpuDefinition, DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";
import { useLatest } from "@/core/hooks/useLatest";

export interface DisassemblerAgentState {
  binary: Uint8Array | null;
  fileName: string;
  cpu: CpuDefinition;
  profile: SyntaxProfile;
  /** The address field's hex text. */
  address: string;
  /** What kind of file the binary came out of, and where that file said it starts. */
  container: ContainerKind;
  entry: number | null;
  /** Why the last file could not be opened, as the page shows it. */
  loadError: string | null;
  /** The addresses given labels, while Labels is on. */
  labels: ReadonlySet<number> | undefined;
  /** The page's disassembly of the binary. */
  instructions: DisassembledInstruction[];
  /** Open a file as what it is. Returns why it could not be read; the page is then as it was. */
  openBinary(name: string, bytes: Uint8Array): string | null;
  /** Choose a CPU, which starts on its default syntax. */
  changeCpu(id: string): void;
  changeSyntax(variant: SyntaxVariant): void;
  changeAddress(hex: string): void;
  /** Turn Labels on or off. */
  changeLabels(on: boolean): void;
}

export function useDisassemblerAgentTools(state: DisassemblerAgentState): void {
  const latest = useLatest(state);

  /** What the option strip and the status bar show. */
  const summary = () => {
    const { binary, cpu, profile, address, instructions, container, entry, labels } = latest.current;
    return {
      loaded: binary !== null,
      // What kind of file it came out of, and where that file said the program starts.
      container,
      entry: entry === null ? null : hexWord(entry),
      // The program's bytes, out of their wrapping.
      size: binary?.length ?? 0,
      cpu: cpu.id,
      syntax: profile.variant,
      address: hexWord(parseAddress(address)),
      // Whether the places the listing jumps to are given names.
      labels: labels !== undefined,
      instructions: instructions.length,
      // The file is longer than an address reaches, and is listed as far as one does.
      capped: (binary?.length ?? 0) > ADDRESS_SPACE,
    };
  };

  useAgentTools(DISASM_SPECS, {
    disasm_open_file: async ({ file }, ctx) => {
      const { name, bytes } = await readFileArgument(file);
      // A file that is damaged is refused in the page's words, and nothing is loaded.
      const problem = ctx.commit(() => latest.current.openBinary(name, bytes));
      if (problem) throw new AgentToolError("invalid-input", problem);
      return summary();
    },
    disasm_set_options: ({ cpu, syntax, address, labels }, ctx) => {
      const target = cpu ? getCpu(cpu) : latest.current.cpu;
      // Checked first, so a refused call leaves the page as it was.
      if (syntax && !target.syntaxProfiles.some((profile) => profile.variant === syntax)) {
        const own = target.syntaxProfiles.map((profile) => profile.variant).join(", ");
        throw new AgentToolError("invalid-input", `The ${target.name} has no ${syntax} syntax; it has ${own}.`);
      }
      ctx.commit(() => {
        if (cpu) latest.current.changeCpu(cpu);
        if (syntax) latest.current.changeSyntax(syntax as SyntaxVariant);
        if (address !== undefined) latest.current.changeAddress(address);
        if (labels !== undefined) latest.current.changeLabels(labels);
      });
      return summary();
    },
    disasm_get_listing: ({ offset, limit }) => {
      const { binary, fileName, cpu, profile, instructions, labels } = latest.current;
      return {
        name: binary ? fileName || "unnamed" : null,
        ...summary(),
        syntaxes: cpu.syntaxProfiles.map((own) => ({ syntax: own.variant, label: own.label })),
        listing: pageText(formatListing(instructions, profile, labels), { offset, limit }),
      };
    },
    disasm_export_asm: ({ download, offset, limit }) => {
      const { binary, fileName, cpu, profile, address, instructions, labels } = latest.current;
      if (instructions.length === 0) {
        throw new AgentToolError("conflict", binary ? "The binary is empty, so there is nothing to export." : "No binary is loaded; load one with disasm_open_file first.");
      }
      const text = exportAsm({ instructions, profile, address: parseAddress(address), fileName, cpuName: cpu.name, labels });
      return textOutput(text, { name: asmFileName(fileName), type: "text/plain", download, offset, limit });
    },
  });
}
