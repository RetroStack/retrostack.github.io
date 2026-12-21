import type { SyntaxVariant, CpuType } from "@/tools/ide/lib/types/assembler";

interface DetectionResult {
  cpu: CpuType;
  variant: SyntaxVariant;
  confidence: number;
}

/**
 * Auto-detect CPU and syntax variant from source code.
 * Scans for CPU-identifying patterns.
 */
export function detectSyntax(source: string): DetectionResult {
  const upper = source.toUpperCase();
  const scores: Record<string, number> = {
    "z80-zilog": 0,
    "i8080-intel": 0,
    "m6502-standard": 0,
    "m6800-motorola": 0,
  };

  // Z80-specific patterns
  if (/\b(IX|IY|EXX|DJNZ|LDIR|LDDR|CPIR|CPDR)\b/.test(upper)) scores["z80-zilog"] += 10;
  if (/\b(IXH|IXL|IYH|IYL)\b/.test(upper)) scores["z80-zilog"] += 5;
  // No boundary after the apostrophe: there is one only when a letter follows
  // it, and none does. And no quote before the name: 'HL' is two letters in quotes.
  if (/(?<!')\b(AF|BC|DE|HL)'/.test(upper)) scores["z80-zilog"] += 5;
  if (/\bLD\s+[A-Z],/.test(upper)) scores["z80-zilog"] += 3;
  if (/\b(JR|DJNZ)\b/.test(upper)) scores["z80-zilog"] += 5;

  // 8080-specific (Intel mnemonics)
  if (/\b(MOV|MVI|LDA|STA|LDAX|STAX|LHLD|SHLD)\b/.test(upper)) scores["i8080-intel"] += 10;
  if (/\b(INR|DCR|DAD|ANA|ORA|XRA|CMA|STC|CMC)\b/.test(upper)) scores["i8080-intel"] += 5;
  if (/\b(RAL|RAR|RLC|RRC)\b/.test(upper) && !/\bRL\s/.test(upper)) scores["i8080-intel"] += 3;

  // 6502-specific
  if (/\b(LDA|LDX|LDY|STA|STX|STY)\b/.test(upper) && /#\$/.test(source)) scores["m6502-standard"] += 10;
  if (/\b(TAX|TAY|TXA|TYA|TSX|TXS)\b/.test(upper)) scores["m6502-standard"] += 5;
  if (/\b(BCC|BCS|BEQ|BNE|BMI|BPL|BVC|BVS)\b/.test(upper)) scores["m6502-standard"] += 3;
  if (/\b(PHA|PLA|PHP|PLP)\b/.test(upper)) scores["m6502-standard"] += 3;
  if (/\b(JSR|RTS|RTI|BRK)\b/.test(upper)) scores["m6502-standard"] += 2;
  if (/\$[0-9A-F]{2,4}\b/.test(upper)) scores["m6502-standard"] += 2;

  // 6800-specific (dual accumulator mnemonics)
  if (/\b(LDAA|LDAB|STAA|STAB|ADDA|ADDB)\b/.test(upper)) scores["m6800-motorola"] += 15;
  if (/\b(CMPA|CMPB|SUBA|SUBB|ANDA|ANDB)\b/.test(upper)) scores["m6800-motorola"] += 10;
  if (/\b(PSHA|PSHB|PULA|PULB|TAB|TBA)\b/.test(upper)) scores["m6800-motorola"] += 10;
  if (/\b(ORAA|ORAB|EORA|EORB)\b/.test(upper)) scores["m6800-motorola"] += 10;
  if (/\b(BSR|WAI|SWI)\b/.test(upper)) scores["m6800-motorola"] += 3;

  // Find the highest score
  let best: SyntaxVariant = "z80-zilog";
  let bestScore = 0;
  for (const [variant, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      best = variant as SyntaxVariant;
    }
  }

  const cpuMap: Record<SyntaxVariant, CpuType> = {
    "z80-zilog": "z80",
    "z80-edtasm": "z80",
    "z80-tdl": "z80",
    "z80-modern": "z80",
    "z80-sjasm": "z80",
    "z80-tasm": "z80",
    "i8080-intel": "i8080",
    "i8085-intel": "i8085",
    "m6502-standard": "m6502",
    "m6502-ca65": "m6502",
    "m6502-dasm": "m6502",
    "m6502-merlin": "m6502",
    "m6800-motorola": "m6800",
    "m6800-as": "m6800",
  };

  return {
    cpu: cpuMap[best] ?? "z80",
    variant: best,
    confidence: bestScore > 0 ? Math.min(bestScore / 15, 1) : 0,
  };
}
