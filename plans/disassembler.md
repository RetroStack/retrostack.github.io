# Disassembler — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
Lives in the Assembly IDE's tree; see [assembly-ide.md](assembly-ide.md).

## 1. What this covers

`/tools/disassembler` — load a binary and disassemble it for any of the six
CPUs, in any of that CPU's syntax variants. View at
`src/tools/ide/views/disassembler/Page.tsx` (403 lines); the disassemblers
themselves are per-CPU under `src/tools/ide/lib/cpu/*/disassembler.ts`.

Output is capped at **100,000 instructions**, with a status-bar warning.

## 2. How to work on this

```bash
npx jest src/tools/ide/__tests__/disassembler.test.ts \
  src/tools/ide/__tests__/table-disassembler.test.ts
npx playwright test e2e/converter-dropdowns.spec.ts --project=chromium
```

## 3. Coverage baseline

Part of `src/tools/ide` (59.4 %). Unit tests: `disassembler` 58,
`table-disassembler` 8 — **66 tests**, plus the per-CPU opcode suites
(`z80-opcodes` 42, `z80-ix-opcodes` 33, `m6502-opcodes` 46, `m6800-opcodes` 14)
which exercise the same tables from the assembler side. The view is one of the
15 at zero.

## 4. Feature inventory

| Feature | Where | Layer | Covered? |
|---|---|---|---|
| Z80 disassembly incl. IX/IY prefixes | `lib/cpu/z80/disassembler.ts` | unit | covered |
| 6502 / 6510 disassembly | `lib/cpu/m6502/` | unit | covered |
| 8080 / 8085 disassembly | `lib/cpu/i8080/`, `i8085/` | unit | partial |
| 6800 disassembly | `lib/cpu/m6800/` | unit | covered |
| Output re-formatted to the chosen syntax's hex format | view | unit | **none** |
| Bracket vs paren indirection per syntax | view | unit | **none** |
| Load binary (`.bin,.rom,.hex,.com,.sys,.prg,.o,.obj`) | view | e2e | **none** |
| Drag-and-drop onto the page with overlay | view | e2e | **none** |
| Hex-only 4-char start-address input | view | unit | **none** |
| Rows: address, bytes, mnemonic, operands | view | unit | **none** |
| Export `.asm` with header comments + `ORG` | view | unit | **none** |
| 100,000-instruction cap with warning | view | unit | **none** |
| Undefined/illegal opcode handling | per-CPU | unit | partial |

## 5. Gaps by layer

### Unit

**Assemble → disassemble round trip.** The assembler and disassembler share
opcode tables and both are well tested in isolation; nothing asserts they
agree. Assembling a reference program and disassembling the result back to
equivalent source is the strongest available test here and covers all six CPUs
at once. `src/tools/ide/__tests__/helpers/roundtrip.ts` already exists as a helper.

**Syntax re-formatting of disassembly output.** The view re-formats hex
literals and indirection per the chosen variant, and none of that is tested —
it duplicates logic the converter also has, which is exactly where the two can
drift.

**The 100,000-instruction cap.** Untested, and a silently truncated
disassembly is a bad failure.

**Illegal opcodes.** What each CPU emits for an undefined byte is
CPU-specific and mostly untested.

### End-to-end

No dedicated spec beyond the dropdown migration. Worth adding: load a binary,
switch CPU, switch syntax, export `.asm`, and drag-and-drop.

### Visual

One baseline inside `visual-ide.spec.ts`, empty. A disassembled listing would
be a better baseline.

## 6. Blockers

None. Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

None recorded. The round-trip gap above is the structural risk: two well-tested
components that have never been tested against each other.

## 8. Done when

- [ ] An assemble → disassemble round trip covers all six CPUs.
- [ ] Syntax re-formatting of output is tested and shown not to drift from the
      converter's implementation.
- [ ] The instruction cap is asserted.
- [ ] Illegal-opcode output is pinned per CPU.
- [ ] `e2e/disassembler.spec.ts` (new) exists.
- [ ] `npm run typecheck && npm run lint` clean.
