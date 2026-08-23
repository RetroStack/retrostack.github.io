/**
 * Intel 8080 Assembly Syntax Profile
 *
 * Defines the standard Intel 8080 assembly syntax with H-suffix hex numbers,
 * colon-terminated labels, and semicolon comments. Used by both 8080 and 8085 targets.
 */

import type { SyntaxProfile } from "@/tools/ide/lib/types/assembler";

const I8080_REGISTERS = [
  "A", "B", "C", "D", "E", "H", "L", "M",
  "BC", "DE", "HL", "SP", "PSW",
];

export const i8080IntelProfile: SyntaxProfile = {
  variant: "i8080-intel",
  label: "Intel",
  cpu: "i8080",
  commentPrefixes: [";"],
  directivePrefix: "",
  hexFormats: [{ suffix: "H" }],
  binFormats: [{ suffix: "B" }],
  labelRequiresColon: true,
  indirectSyntax: "parens",
  registerNames: I8080_REGISTERS,
};
