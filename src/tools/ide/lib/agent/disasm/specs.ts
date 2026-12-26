/**
 * The Disassembler's agent tools.
 *
 * The page keeps no document: it lists a binary the user loaded and saves
 * nothing. Loading another binary, or choosing another CPU, replaces the
 * listing without asking, so its tools are edits, not destructive.
 *
 * @module tools/ide/lib/agent/disasm/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getAllCpus } from "@/tools/ide/lib/cpu/registry";

registerAllCpus();

export const DISASM_CPUS = getAllCpus().map((cpu) => cpu.id) as [string, ...string[]];

/** Every CPU's syntaxes, once each; a call checks the one it names belongs to its CPU. */
export const DISASM_SYNTAXES = [...new Set(getAllCpus().flatMap((cpu) => cpu.syntaxProfiles.map((profile) => profile.variant as string)))] as [
  string,
  ...string[],
];

export const disasmOpenFile = defineAgentTool({
  name: "disasm_open_file",
  title: "Load a binary",
  description:
    "Load a binary to disassemble, as Load Binary does; it replaces the one shown. Returns the instruction count; read the listing with disasm_get_listing. An Intel HEX or S-record file, a .prg, a .com and a TRS-80 .cmd are read as what they are: container says which, address is where the file loads, entry where it starts.",
  inputSchema: s.object({ file: fileArgument("The binary: a ROM, a program, an Intel HEX or S-record file, a PRG, a COM or a TRS-80 CMD") }, { required: ["file"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const disasmSetOptions = defineAgentTool({
  name: "disasm_set_options",
  title: "Choose CPU, syntax and address",
  description:
    "Choose the CPU, the syntax, the load address and whether to show labels, as the page's controls do. Fields left out keep what the page has; a new CPU starts on its default syntax.",
  inputSchema: s.object({
    cpu: s.enumOf(DISASM_CPUS, { description: "The CPU the binary is for" }),
    syntax: s.enumOf(DISASM_SYNTAXES, { description: "The assembler syntax for operands; one of the CPU's, as disasm_get_listing lists them" }),
    address: s.string({ pattern: "[0-9A-Fa-f]{1,4}", description: "Where the binary loads, in hex, such as C000" }),
    labels: s.boolean({ description: "Name the places within the listing that it jumps, calls and branches to (L and the address), in the listing and the export" }),
  }),
  effect: "edit",
  untrustedOutput: false,
});

export const disasmGetListing = defineAgentTool({
  name: "disasm_get_listing",
  title: "Read the listing",
  description:
    "Read the disassembly as the page lists it: address, bytes, mnemonic and operands, a page at a time. Also returns the file, the CPU, its syntaxes and the address.",
  inputSchema: s.object({ ...pageArguments }),
  effect: "read",
  untrustedOutput: true,
});

export const disasmExportAsm = defineAgentTool({
  name: "disasm_export_asm",
  title: "Export .asm",
  description:
    "Export the disassembly as .asm source in the chosen syntax, as Export .asm does. Returns it a page at a time; download: true saves the file.",
  inputSchema: s.object({ download: downloadArgument, ...pageArguments }),
  effect: "export",
  untrustedOutput: true,
});

export const DISASM_SPECS = [disasmOpenFile, disasmSetOptions, disasmGetListing, disasmExportAsm] as const;

export const AGENT_SURFACES = { "/tools/disassembler": DISASM_SPECS } satisfies AgentSurfaces;
