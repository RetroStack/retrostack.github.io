/**
 * MOS 6502 Assembly Syntax Profile
 *
 * Defines the standard 6502 assembly syntax with $ prefix hex numbers,
 * % prefix binary, # for immediate values, and ; for comments.
 * Used by both 6502 and 6510 targets.
 */

import type { SyntaxProfile } from "@/tools/ide/lib/types/assembler";

const M6502_REGISTERS = ["A", "X", "Y", "S", "SP"];

export const m6502StandardProfile: SyntaxProfile = {
  variant: "m6502-standard",
  label: "Standard",
  cpu: "m6502",
  commentPrefixes: [";"],
  directivePrefix: ".",
  hexFormats: [
    { prefix: "$" },     // $FF (primary 6502 style)
    { prefix: "0x" },    // 0xFF
  ],
  binFormats: [
    { prefix: "%" },     // %10101010
    { prefix: "0b" },    // 0b10101010
  ],
  labelRequiresColon: false,
  indirectSyntax: "parens",  // (indirect)
  registerNames: M6502_REGISTERS,
};

export const m6502Ca65Profile: SyntaxProfile = {
  variant: "m6502-ca65",
  label: "CA65 (cc65)",
  cpu: "m6502",
  commentPrefixes: [";"],
  directivePrefix: ".",
  hexFormats: [
    { prefix: "$" },     // $FF
    { prefix: "0x" },    // 0xFF
  ],
  binFormats: [
    { prefix: "%" },     // %10101010
  ],
  labelRequiresColon: true,
  indirectSyntax: "parens",
  registerNames: M6502_REGISTERS,
};

export const m6502DasmProfile: SyntaxProfile = {
  variant: "m6502-dasm",
  label: "DASM",
  cpu: "m6502",
  commentPrefixes: [";"],
  directivePrefix: "",
  hexFormats: [
    { prefix: "$" },     // $FF
  ],
  binFormats: [
    { prefix: "%" },     // %10101010
  ],
  labelRequiresColon: false,
  indirectSyntax: "parens",
  registerNames: M6502_REGISTERS,
};

export const m6502MerlinProfile: SyntaxProfile = {
  variant: "m6502-merlin",
  label: "Merlin",
  cpu: "m6502",
  commentPrefixes: [";", "*"],
  directivePrefix: "",
  hexFormats: [
    { prefix: "$" },     // $FF
  ],
  binFormats: [
    { prefix: "%" },     // %10101010
  ],
  labelRequiresColon: false,
  indirectSyntax: "parens",
  registerNames: M6502_REGISTERS,
};
