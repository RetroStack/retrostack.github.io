/**
 * Disassemble → reassemble, over every opcode each CPU decodes.
 *
 * This is the coverage the suite structurally lacked. Every opcode-table test builds
 * operands by hand and calls table.lookup() directly, so none of them touch the lexer or
 * parser — which is exactly why `OUT (0x82),A` could fail in a real program while its
 * unit test passed. This drives the whole pipeline.
 *
 * There is no tolerance list. Aliases are named explicitly and asserted, so a genuine
 * regression cannot hide inside a blanket allowance.
 */
import {
  roundTripAll,
  describeFailures,
  type OpcodeLayout,
  type RoundTripFailure,
} from "./helpers/roundtrip";
import type { CpuType } from "@/tools/ide/lib/core/debugger/disassembler";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

function check(cpu: CpuType, variant: SyntaxVariant): RoundTripFailure[] {
  return roundTripAll(cpu, variant);
}

function expectNoFailures(failures: RoundTripFailure[]) {
  expect(failures.length).toBe(0); // `\n${describeFailures(failures)}\n`
}

describe("round-trip: 6502", () => {
  it("re-assembles every decoded opcode to identical bytes", () => {
    expectNoFailures(check("m6502", "m6502-standard"));
  });
});

describe("round-trip: Z80", () => {
  const hex2 = (n: number) => n.toString(16).padStart(2, "0");

  // Every prefix family the disassembler decodes. DDCB/FDCB put the displacement before
  // the opcode, so they get their own layout; their baseline is the unindexed CB form.
  const PREFIXES = [[], [0xcb], [0xed], [0xdd], [0xfd]];
  const LAYOUTS: OpcodeLayout[] = [
    { bytes: (op) => [0xdd, 0xcb, 0x12, op], baseline: (op) => [0xcb, op] },
    { bytes: (op) => [0xfd, 0xcb, 0x12, op], baseline: (op) => [0xcb, op] },
  ];

  /**
   * Encodings that legitimately re-assemble to different bytes because the hardware has
   * more than one encoding for the same instruction and the assembler emits the canonical
   * one. Every entry is a documented alias (research/z80-undocumented-opcodes.md).
   */
  const ALIASES: Record<string, string> = {
    // ED duplicates of NEG, RETN and IM n.
    "ed 4c": "ed 44", "ed 54": "ed 44", "ed 5c": "ed 44", "ed 64": "ed 44",
    "ed 6c": "ed 44", "ed 74": "ed 44", "ed 7c": "ed 44",
    "ed 55": "ed 45", "ed 5d": "ed 45", "ed 65": "ed 45", "ed 6d": "ed 45",
    "ed 75": "ed 45", "ed 7d": "ed 45",
    "ed 4e": "ed 46", "ed 66": "ed 46", "ed 6e": "ed 46",
    "ed 76": "ed 56",
    "ed 7e": "ed 5e",
    // ED 77 / ED 7F execute as NOP.
    "ed 77": "00", "ed 7f": "00",
    // ED 63 / ED 6B are four-byte duplicates of the three-byte LD (nn),HL / LD HL,(nn).
    "ed 63": "22", "ed 6b": "2a",
  };
  // An inert DD/FD in front of a relative jump: the disassembled target differs from the
  // baseline only because the prefix byte moved the instruction end, so the inert-prefix
  // skip cannot see it. The canonical encoding simply drops the prefix.
  for (const p of ["dd", "fd"]) {
    for (const op of [0x10, 0x18, 0x20, 0x28, 0x30, 0x38]) ALIASES[`${p} ${hex2(op)}`] = hex2(op);
  }
  // DDCB BIT with a register field other than 6 behaves exactly like the (IX+d) form — BIT
  // writes nothing, so there is no copy — and the assembler emits field 6.
  for (const p of ["dd", "fd"]) {
    for (let op = 0x40; op < 0x80; op++) {
      if ((op & 7) !== 6) ALIASES[`${p} cb 12 ${hex2(op)}`] = `${p} cb 12 ${hex2((op & 0xf8) | 6)}`;
    }
  }

  /**
   * Forms the disassembler renders that the assembler cannot encode yet. These are real
   * gaps, kept visible and counted exactly so they can only shrink: when the assembler
   * learns one, the count here must go down.
   */
  const UNASSEMBLABLE = {
    // The undocumented IXH/IXL/IYH/IYL register halves: LD, INC, DEC and the eight ALU ops.
    indexHalves: { pattern: /\bI[XY][HL]\b/, count: 92 },
    // Undocumented ED forms with no assembler syntax.
    ed: { "ed 70": "IN (C)", "ed 71": "OUT (C),0" } as Record<string, string>,
  };

  function sweep() {
    return roundTripAll("z80", "z80-zilog", PREFIXES, LAYOUTS);
  }

  it("re-assembles every decoded opcode in every prefix family, modulo documented aliases and known gaps", () => {
    const failures = sweep();

    const unexpected = failures.filter((f) => {
      if (UNASSEMBLABLE.indexHalves.pattern.test(f.text)) return false;
      if (f.opcode in UNASSEMBLABLE.ed) return false;
      const canonical = ALIASES[f.opcode];
      if (!canonical) return true;
      // The alias must produce exactly the canonical encoding, with the same operands.
      return !f.actual.startsWith(canonical) || f.errors.length > 0;
    });

    expectNoFailures(unexpected);
  });

  it("still reports every alias, so the list cannot silently grow stale", () => {
    const seen = new Set(sweep().map((f) => f.opcode));
    for (const opcode of Object.keys(ALIASES)) {
      expect(seen.has(opcode)).toBe(true); // `alias ${opcode} no longer differs — remove it`
    }
  });

  it("still reports every known assembler gap, so the counts can only shrink", () => {
    const failures = sweep();
    const indexHalves = failures.filter((f) => UNASSEMBLABLE.indexHalves.pattern.test(f.text));
    expect(indexHalves.length).toBe(UNASSEMBLABLE.indexHalves.count); // "the assembler learned some IXH/IXL forms — lower UNASSEMBLABLE.indexHalves.count"
    const seen = new Map(failures.map((f) => [f.opcode, f.text]));
    for (const [opcode, text] of Object.entries(UNASSEMBLABLE.ed)) {
      expect(seen.get(opcode)).toBe(text); // `${opcode} (${text}) now assembles — remove it from the gap list`
    }
  });
});

describe("round-trip: 6800", () => {
  it("re-assembles every decoded opcode to identical bytes", () => {
    expectNoFailures(check("m6800", "m6800-motorola"));
  });
});

describe("round-trip: 8080", () => {
  /**
   * Encodings that legitimately re-assemble to a different byte, because the CPU has more
   * than one encoding for the same instruction and the assembler emits the canonical one.
   * These are documented hardware aliases, not defects.
   */
  const ALIASES: Record<string, string> = {
    // Undocumented NOPs — all assemble to the canonical 0x00.
    "08": "00", "10": "00", "18": "00", "20": "00", "28": "00", "30": "00", "38": "00",
    // Undocumented RET, canonical 0xC9.
    d9: "c9",
    // Undocumented CALLs, canonical 0xCD.
    dd: "cd", ed: "cd", fd: "cd",
    // Undocumented JMP, canonical 0xC3.
    cb: "c3",
  };

  it("re-assembles every decoded opcode, modulo documented aliases", () => {
    const failures = check("i8080", "i8080-intel");

    const unexpected = failures.filter((f) => {
      const canonical = ALIASES[f.opcode];
      if (!canonical) return true;
      // The alias must produce exactly the canonical encoding, with the same operands.
      return !f.actual.startsWith(canonical) || f.errors.length > 0;
    });

    expectNoFailures(unexpected);
  });

  it("still reports every alias, so the list cannot silently grow stale", () => {
    // If a future change makes one of these assemble to its own byte, this fails and the
    // entry should be removed — the list may only shrink.
    const failures = check("i8080", "i8080-intel");
    const seen = new Set(failures.map((f) => f.opcode));
    for (const opcode of Object.keys(ALIASES)) {
      expect(seen.has(opcode)).toBe(true); // `alias ${opcode} no longer differs — remove it`
    }
  });
});
