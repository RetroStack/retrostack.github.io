/**
 * Motorola 6800 Assembly Syntax Profile
 *
 * Defines Motorola 6800 assembly syntax with $-prefix hex numbers,
 * %-prefix binary, both ; and * for comments, and labels without
 * required colons (column 1 convention).
 */

import type { SyntaxProfile } from "@/tools/ide/lib/types/assembler";

const M6800_REGISTERS = ["A", "B", "X", "S", "SP"];

export const m6800MotorolaProfile: SyntaxProfile = {
  variant: "m6800-motorola",
  label: "Motorola",
  cpu: "m6800",
  commentPrefixes: [";", "*"],
  directivePrefix: "",
  hexFormats: [
    { prefix: "$" },     // $FF (Motorola style)
    { prefix: "0x" },    // 0xFF
  ],
  binFormats: [
    { prefix: "%" },     // %10101010
  ],
  labelRequiresColon: false,
  indirectSyntax: "parens",
  endianness: "big",
  registerNames: M6800_REGISTERS,
};

export const m6800AsProfile: SyntaxProfile = {
  variant: "m6800-as",
  label: "Motorola AS",
  cpu: "m6800",
  commentPrefixes: [";", "*"],
  directivePrefix: "",
  hexFormats: [
    { prefix: "$" },     // $FF (Motorola style)
  ],
  binFormats: [
    { prefix: "%" },
  ],
  labelRequiresColon: false,
  indirectSyntax: "parens",
  endianness: "big",
  registerNames: M6800_REGISTERS,
};
