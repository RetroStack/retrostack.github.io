/**
 * The acceptance test for the assembler: every example program the app itself ships must
 * assemble cleanly.
 *
 * This exists because the unit tests structurally cannot catch this class of bug. Every
 * opcode-table test builds operands by hand and calls table.lookup() directly, bypassing
 * the lexer and parser entirely — which is why a regression that broke five shipped
 * programs slipped through a fully green suite.
 *
 * It is deliberately data-driven off src/machines/*.json rather than a hand-maintained
 * list, so a newly added machine is covered automatically.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { resolveLoadAddress } from "@/tools/ide/lib/load-address";
import type { MachineConfig, ExampleProgram } from "@/tools/ide/lib/types/machine-config";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

const MACHINES_DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");

interface Case {
  machine: string;
  title: string;
  source: string;
  syntax: SyntaxVariant;
  /** Where the machine loads a program: what its load address field starts as. */
  loadAddress: string;
}

function collectExamples(): Case[] {
  const cases: Case[] = [];
  for (const file of readdirSync(MACHINES_DIR).filter((f) => f.endsWith(".json")).sort()) {
    const config = JSON.parse(
      readFileSync(path.join(MACHINES_DIR, file), "utf8"),
    ) as MachineConfig;
    for (const example of config.examples ?? []) {
      cases.push({
        machine: config.id,
        title: example.title,
        // apple1.json uses the array-of-lines form; every other machine uses one string.
        source: Array.isArray(example.source) ? example.source.join("\n") : example.source,
        syntax: config.defaultSyntax,
        loadAddress: config.programLoad.address,
      });
    }
  }
  return cases;
}

const CASES = collectExamples();

/**
 * Examples that do not assemble yet, with the defect responsible.
 *
 * These use `it.failing`, not skip: Jest FAILS if one of them starts passing, so the
 * list cannot silently rot the way a hand-maintained allowlist would. Each entry is
 * deleted by the commit that fixes it, and the list must only ever shrink.
 */
const EXPECTED_FAILING = new Map<string, string>([
]);

const expectedToFail = (c: Case) => EXPECTED_FAILING.has(`${c.machine}|${c.title}`);

/** Convenience for readable failure output. */
function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(" ");
}

describe("shipped example programs assemble", () => {
  it("found examples to test", () => {
    expect(CASES.length).toBeGreaterThan(15);
  });

  for (const c of CASES) {
    const run = expectedToFail(c) ? it.failing : it;
    const note = expectedToFail(c) ? ` [known: ${EXPECTED_FAILING.get(`${c.machine}|${c.title}`)}]` : "";
    run(`${c.machine} — ${c.title} (${c.syntax})${note}`, () => {
      const result = assemble(c.source, c.syntax);
      const errors = result.errors.filter((e) => e.severity === "error");
      expect(errors.map((e) => `line ${e.line}: ${e.message}`)).toEqual([]); // `assembling produced errors; binary was ${hex(result.binary)}`
      expect(result.success).toBe(true);
      expect(result.binary.length).toBeGreaterThan(0);
    });
  }
});

describe("shipped example programs are assembled for where their machine loads them", () => {
  // A build loaded anywhere but at its origin is moved there whole, and says
  // so: its jumps still point where it was assembled for. No example the app
  // ships may be one of those.
  for (const c of CASES) {
    it(`${c.machine} — ${c.title}`, () => {
      const result = assemble(c.source, c.syntax);

      expect(resolveLoadAddress(c.loadAddress, result.origin)).toBe(result.origin);
    });
  }
});

/**
 * Exact encodings, computed by hand from the shipped sources against the CPU datasheets.
 * `success` alone would ratify whatever bytes the assembler happens to emit — including a
 * silent miscompile, which is precisely how `LDA MESSAGE,X` assembling as an immediate
 * went unnoticed.
 */
describe("shipped examples produce the correct bytes", () => {
  function caseFor(machine: string, index = 0): Case {
    const found = CASES.filter((c) => c.machine === machine)[index];
    if (!found) throw new Error(`no example ${index} for ${machine}`);
    return found;
  }

  it("apple1 Hello World places MESSAGE at $030F and indexes it absolutely", () => {
    const c = caseFor("apple1", 0);
    const r = assemble(c.source, c.syntax);
    expect(r.origin).toBe(0x0300);
    // LDX #$00 ; LDA MESSAGE,X ; BEQ DONE ; JSR $FFEF ; INX ; JMP LOOP ; BRK
    expect([...r.binary.slice(0, 15)]).toEqual([
      0xa2, 0x00,
      0xbd, 0x0f, 0x03,
      0xf0, 0x07,
      0x20, 0xef, 0xff,
      0xe8,
      0x4c, 0x02, 0x03,
      0x00,
    ]);
    expect(r.symbols.get("MESSAGE")).toBe(0x030f);
  });

  it("c64 Screen Colors branches backwards with the right displacement", () => {
    const c = caseFor("c64", 0);
    const r = assemble(c.source, c.syntax);
    expect(r.origin).toBe(0xc000);
    // BNE LOOP near the end: relative, not immediate.
    expect([...r.binary.slice(-3)]).toEqual([0xd0, 0xe2, 0x60]);
  });

  it("kim1 LED Counter resolves JSR/JMP to absolute addresses", () => {
    const c = caseFor("kim1", 0);
    const r = assemble(c.source, c.syntax);
    expect(r.origin).toBe(0x0200);
    const at = (name: string) => r.symbols.get(name)!;
    const from = (address: number, length: number) => [...r.binary.slice(address - 0x0200, address - 0x0200 + length)];
    // LDA DIGITS,X / STA $1740 / JSR DELAY, from LOOP: the table and the subroutine by their addresses, low byte first.
    expect(from(at("LOOP"), 9)).toEqual([
      0xbd, at("DIGITS") & 0xff, at("DIGITS") >> 8,
      0x8d, 0x40, 0x17,
      0x20, at("DELAY") & 0xff, at("DELAY") >> 8,
    ]);
    // JMP LOOP, just above DELAY.
    expect(from(at("DELAY") - 3, 3)).toEqual([0x4c, at("LOOP") & 0xff, at("LOOP") >> 8]);
    // Counted by hand: 17 bytes of set-up, 17 of loop, 6 of delay.
    expect([at("LOOP"), at("DELAY"), at("DIGITS")]).toEqual([0x0211, 0x0222, 0x0228]);
  });

  it("sdk85 honours a prefix-less ORG", () => {
    const c = caseFor("sdk85", 0);
    const r = assemble(c.source, c.syntax);
    // Silently assembled at 0 before the directive fix.
    expect(r.origin).toBe(0x2000);
    // MVI A,90H ; STA 1900H ; LXI H,TEXT
    expect([...r.binary.slice(0, 8)]).toEqual([0x3e, 0x90, 0x32, 0x00, 0x19, 0x21, r.symbols.get("TEXT")! & 0xff, 0x20]);
    // H E L L O and a dark digit, as the 8279's display RAM takes them: a 0 lights a segment.
    expect([...r.binary.slice(-6)]).toEqual([0x98, 0x68, 0x7c, 0x7c, 0x0c, 0xff]);
  });

  it("sbc85 honours a prefix-less ORG and emits DB text correctly", () => {
    const c = caseFor("sbc85", 0);
    const r = assemble(c.source, c.syntax);
    expect(r.origin).toBe(0x8000);
    // The trailing message: "Hello, 8085!" CR LF NUL — and NOT the ASCII of "DB".
    expect([...r.binary.slice(-15)]).toEqual([
      0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x2c, 0x20, 0x38, 0x30, 0x38, 0x35, 0x21,
      0x0d, 0x0a, 0x00,
    ]);
  });

  it("swtpc6800 assembles FCB data and big-endian extended addressing", () => {
    const c = caseFor("swtpc6800", 0);
    const r = assemble(c.source, c.syntax);
    expect(r.origin).toBe(0x0100);
    // LDX #MSG — 16-bit immediate, big-endian.
    expect([...r.binary.slice(0, 3)]).toEqual([0xce, 0x01, 0x15]);
    // FCB "HELLO" then CR LF NUL.
    expect([...r.binary.slice(-8)]).toEqual([0x48, 0x45, 0x4c, 0x4c, 0x4f, 0x0d, 0x0a, 0x00]);
    expect(r.symbols.get("MSG")).toBe(0x0115);
  });

  it("mpf1 assembles an immediate-port OUT", () => {
    const c = caseFor("mpf1", 0);
    const r = assemble(c.source, c.syntax);
    expect(r.origin).toBe(0x1800);
    // LD A,0x90 ; OUT (0x03),A ; LD A,0x01 ; OUT (0x02),A
    expect([...r.binary.slice(0, 8)]).toEqual([0x3e, 0x90, 0xd3, 0x03, 0x3e, 0x01, 0xd3, 0x02]);
  });

  it("altair8800 honours a prefix-less ORG of zero", () => {
    const c = caseFor("altair8800", 0);
    const r = assemble(c.source, c.syntax);
    expect(r.origin).toBe(0x0000);
    // MVI B,01H ; MOV A,B ; OUT 0FFH ; RLC
    expect([...r.binary.slice(0, 6)]).toEqual([0x06, 0x01, 0x78, 0xd3, 0xff, 0x07]);
  });
});
