/**
 * Z80 Assembly Syntax Profiles
 *
 * Defines four syntax variants for Z80 assembly language:
 * - Zilog: Standard Zilog mnemonics (LD, JP, CALL) with (HL) indirect syntax
 * - Modern: Zilog mnemonics with [HL] bracket syntax and // comments
 * - EDTASM: Radio Shack EDTASM+ compatible (no directive prefix, * comments)
 * - TDL: Technical Design Labs Z80 assembler compatible
 *
 * Each profile configures the lexer for number formats, comment styles,
 * label rules, and indirect addressing syntax.
 */

import type { SyntaxProfile } from "@/tools/ide/lib/types/assembler";

/** All Z80 register names recognized by the assembler. */
const Z80_REGISTERS = [
  "A", "B", "C", "D", "E", "H", "L", "F",
  "AF", "BC", "DE", "HL", "SP", "IX", "IY", "I", "R",
  // The halves of IX and IY: undocumented, and what the core runs and the disassembler prints.
  "IXH", "IXL", "IYH", "IYL",
  // Condition codes (used as operands to JP, CALL, RET, JR)
  "NZ", "Z", "NC", "PO", "PE", "P", "M",
];

export const z80ZilogProfile: SyntaxProfile = {
  variant: "z80-zilog",
  label: "Zilog",
  cpu: "z80",
  commentPrefixes: [";"],
  directivePrefix: ".",
  hexFormats: [
    { suffix: "h" },     // FFh
    { prefix: "0x" },    // 0xFF
    { prefix: "$" },     // $FF
  ],
  binFormats: [
    { suffix: "b" },     // 10101010b
    { prefix: "%" },     // %10101010
    { prefix: "0b" },    // 0b10101010
  ],
  labelRequiresColon: true,
  indirectSyntax: "parens",
  registerNames: Z80_REGISTERS,
};

export const z80ModernProfile: SyntaxProfile = {
  variant: "z80-modern",
  label: "Modern",
  cpu: "z80",
  commentPrefixes: [";", "//"],
  directivePrefix: ".",
  hexFormats: [
    { prefix: "0x" },
    { prefix: "$" },
    { suffix: "h" },
  ],
  binFormats: [
    { prefix: "0b" },
    { prefix: "%" },
  ],
  labelRequiresColon: true,
  indirectSyntax: "brackets",  // [HL] instead of (HL)
  registerNames: Z80_REGISTERS,
};

export const z80EdtasmProfile: SyntaxProfile = {
  variant: "z80-edtasm",
  label: "EDTASM",
  cpu: "z80",
  commentPrefixes: [";", "*"],
  directivePrefix: "",
  hexFormats: [{ suffix: "H" }],
  binFormats: [{ suffix: "B" }],
  labelRequiresColon: false,
  indirectSyntax: "parens",
  registerNames: Z80_REGISTERS,
};

export const z80TdlProfile: SyntaxProfile = {
  variant: "z80-tdl",
  label: "TDL",
  cpu: "z80",
  commentPrefixes: [";"],
  directivePrefix: "",
  hexFormats: [{ suffix: "H" }],
  binFormats: [{ suffix: "B" }],
  labelRequiresColon: false,
  indirectSyntax: "parens",
  registerNames: Z80_REGISTERS,
};

export const z80SjasmProfile: SyntaxProfile = {
  variant: "z80-sjasm",
  label: "SjASMPlus",
  cpu: "z80",
  commentPrefixes: [";", "//"],
  directivePrefix: ".",
  hexFormats: [
    { prefix: "$" },     // $FF
    { prefix: "0x" },    // 0xFF
    { suffix: "h" },     // FFh
  ],
  binFormats: [
    { prefix: "%" },
    { prefix: "0b" },
  ],
  labelRequiresColon: true,
  indirectSyntax: "parens",
  registerNames: Z80_REGISTERS,
};

export const z80TasmProfile: SyntaxProfile = {
  variant: "z80-tasm",
  label: "TASM",
  cpu: "z80",
  commentPrefixes: [";"],
  directivePrefix: ".",
  hexFormats: [
    { prefix: "$" },     // $FF
    { suffix: "h" },     // FFh
  ],
  binFormats: [
    { prefix: "%" },
    { suffix: "b" },
  ],
  labelRequiresColon: true,
  indirectSyntax: "parens",
  registerNames: Z80_REGISTERS,
};
