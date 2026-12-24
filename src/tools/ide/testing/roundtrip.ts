/**
 * Disassemble → reassemble harness.
 *
 * Every opcode-table test in this suite builds operands by hand and calls table.lookup()
 * directly, so none of them exercise the lexer or parser. That is structurally why a
 * regression could break five shipped programs while the suite stayed green. This drives
 * the *whole* pipeline over every opcode a CPU decodes and checks the bytes come back.
 *
 * Design decisions that make it deterministic:
 *
 * 1. Drive from the disassembler, not the decoder. Anything rendered as raw data (DB) is
 *    undefined or unofficial and is skipped automatically.
 * 2. Synthesize unambiguous operand bytes rather than sweeping values: 0x34,0x12 for
 *    16-bit operands (>= 256, so ABS/EXT never narrows to ZP/DIR) and 0x12 for 8-bit.
 *    This removes the one genuine ambiguity — `LDAA $00FF` is legitimately both DIR and
 *    EXT — without weakening anything else.
 * 3. Assemble at the address it was disassembled from, so relative branches round-trip to
 *    the identical displacement byte.
 */
import { disassemble } from "@/tools/ide/lib/core/debugger/disassembler";
import type { CpuType } from "@/tools/ide/lib/types/machine-config";
import { assemble } from "@/tools/ide/lib/assembler-service";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

/** Where round-trip programs are assembled. Arbitrary, but must be >= 256. */
export const BASE_ADDRESS = 0x1000;

export interface RoundTripFailure {
  opcode: string;
  text: string;
  expected: string;
  actual: string;
  errors: string[];
}

const hex = (bytes: number[] | Uint8Array) =>
  [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(" ");

/**
 * Filler for the bytes following an opcode. Chosen so that every addressing mode decodes
 * to something unambiguous and re-encodes to the same width.
 */
function fillerFor(offset: number): number {
  // Little-endian 0x1234 for 16-bit operands; 0x12 for a lone 8-bit one. Both are >= 256
  // when taken as a 16-bit value and non-zero as an 8-bit one.
  return offset === 1 ? 0x34 : offset === 2 ? 0x12 : 0x12;
}

/** Build a memory reader that serves `prefix` bytes then deterministic filler. */
function memoryFrom(prefix: number[], base: number) {
  return (addr: number): number => {
    const i = addr - base;
    if (i < 0) return 0;
    if (i < prefix.length) return prefix[i];
    return fillerFor(i - prefix.length + 1);
  };
}

/**
 * How the 256 opcodes of one family are laid out in memory. The default family puts the
 * opcode last (`[...prefix, op]`); DDCB/FDCB put the displacement before it
 * (`DD CB d op`), so they need their own layout. `baseline` is the encoding the family
 * shadows: when a prefixed opcode disassembles to the same text as its baseline, the
 * prefix was inert and there is nothing distinct to reassemble.
 */
export interface OpcodeLayout {
  bytes: (op: number) => number[];
  baseline?: (op: number) => number[];
}

/** The conventional layout for a prefix family: prefix bytes, then the opcode. */
export function prefixLayout(prefix: number[]): OpcodeLayout {
  return {
    bytes: (op) => [...prefix, op],
    baseline: prefix.length > 0 ? (op) => [op] : undefined,
  };
}

/**
 * Round-trip every single-byte-opcode instruction a CPU decodes.
 *
 * @param prefixes leading bytes to try, e.g. [[], [0xCB], [0xED]] for the Z80.
 * @param layouts extra families whose opcode is not the last byte (DDCB/FDCB).
 */
export function roundTripAll(
  cpu: CpuType,
  variant: SyntaxVariant,
  prefixes: number[][] = [[]],
  layouts: OpcodeLayout[] = [],
): RoundTripFailure[] {
  const failures: RoundTripFailure[] = [];
  const families = [...prefixes.map(prefixLayout), ...layouts];

  for (const family of families) {
    for (let op = 0; op <= 0xff; op++) {
      const bytes = family.bytes(op);
      const read = memoryFrom(bytes, BASE_ADDRESS);
      const [insn] = disassemble(cpu, BASE_ADDRESS, 1, read);
      if (!insn) continue;

      // Undefined / unofficial encodings render as data — nothing to reassemble.
      const mnemonic = insn.mnemonic.toUpperCase();
      if (!mnemonic || mnemonic === "DB" || mnemonic === "DEFB" || mnemonic === "???") continue;

      // A prefix that decoded to the same text as its baseline encoding was inert.
      if (family.baseline) {
        const [plain] = disassemble(cpu, BASE_ADDRESS, 1, memoryFrom(family.baseline(op), BASE_ADDRESS));
        if (plain && plain.mnemonic === insn.mnemonic && plain.operands === insn.operands) continue;
      }

      const text = insn.operands ? `${insn.mnemonic} ${insn.operands}` : insn.mnemonic;
      // Prefix-less ORG: seven of the thirteen profiles use directivePrefix "", and the
      // parser accepts the bare form for all of them.
      const source = `    ORG ${BASE_ADDRESS}\n    ${text}\n`;
      const result = assemble(source, variant);
      const errors = result.errors.filter((e) => e.severity === "error").map((e) => e.message);

      const expected = insn.bytes.slice(0, insn.size);
      const actual = [...result.binary];

      if (errors.length > 0 || hex(actual) !== hex(expected)) {
        failures.push({
          opcode: hex(bytes),
          text,
          expected: hex(expected),
          actual: hex(actual),
          errors,
        });
      }
    }
  }

  return failures;
}

/** Render failures compactly enough to read in a test report. */
export function describeFailures(failures: RoundTripFailure[]): string {
  return failures
    .map(
      (f) =>
        `  ${f.opcode.padEnd(11)} ${f.text.padEnd(22)} expected [${f.expected}] got [${f.actual}]` +
        (f.errors.length ? ` — ${f.errors[0]}` : ""),
    )
    .join("\n");
}
