# Assembly IDE — test plan

Read [README.md](README.md) first for the shared conventions and blockers.

## 1. What this covers

`/tools/ide` — a multi-CPU assembly IDE with a Monaco editor, an assembler, a
cycle-accurate emulator running in a Web Worker, and a full debugger. Source
root `src/tools/ide/`. Its four satellite tools live in the same tree and have
their own plans: [assembly-converter](assembly-converter.md),
[disassembler](disassembler.md), [tape-converter](tape-converter.md),
[disk-converter](disk-converter.md).

Six CPU cores, 15 machines, 13 assembly syntax variants, 24 dockable panels,
15 zustand stores. `src/tools/ide/README.md` (542 lines) is the authoritative
narrative source and worth reading before touching anything.

## 2. How to work on this

```bash
npx jest src/tools/ide                                  # 79 suites, 1,735 tests
npx jest src/tools/ide --coverage
npx playwright test e2e/ide-end-to-end.spec.ts e2e/ide-layout.spec.ts \
  e2e/ide-panel-dropdowns.spec.ts e2e/ide-small-screen.spec.ts --project=chromium
npx playwright test e2e/visual-ide.spec.ts --project=chromium
```

Existing specs to **extend, not duplicate**:

| File | Covers |
|---|---|
| `e2e/ide-end-to-end.spec.ts` | 7: toolbar assemble, Ctrl+B, error on the right line, Build & Run, breakpoint halt/resume, machine switching, pasted share links |
| `e2e/ide-layout.spec.ts` | 2: every toolbar control on screen at every width; emulator screen fits its panel |
| `e2e/ide-panel-dropdowns.spec.ts` | 6: 12 debugger/settings/config dropdowns off native `<select>`; memory-region jump; watchpoint order |
| `e2e/ide-small-screen.spec.ts` | 4: editor full width below `lg`; one panel at a time; desktop dock unaffected |
| `e2e/imported-tools.spec.ts` | smoke — each route renders its landmark |
| `e2e/visual-ide.spec.ts` | 6 baselines: IDE dark/light + the 4 satellites |

Two test harnesses already exist and should be reused rather than reinvented:
`src/tools/ide/__tests__/helpers/{apple1,machine,trs80}-harness.ts` for boot
tests, and `src/tools/ide/__tests__/dom/` (with its own `setup.ts`) for
anything needing a DOM.

**The worker bundle guard is a lint error, not a convention.**
`src/tools/ide/lib/{core,cpu,types}` must not import React, components, stores
or `@/app`, nor touch `window`/`document`/`localStorage`. A test that pulls a
component into one of those modules will fail lint, not just look wrong.

## 3. Coverage baseline

Measured 2026-08-30. Overall **59.4 % statements** across 311 files — the
largest tool in the repo by source count.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/tools/ide/components` | 98 | **52** | 15.8 | 8.5 | 9.0 | 16.6 |
| `src/tools/ide/views` | 17 | **15** | 32.2 | 27.6 | 25.3 | 33.0 |
| `src/tools/ide/hooks` | 1 | 0 | 52.6 | 16.7 | 28.6 | 64.3 |
| `src/tools/ide/store` | 15 | 1 | 61.3 | 54.3 | 52.6 | 63.4 |
| `src/tools/ide/lib` | 180 | 3 | 72.8 | 63.4 | 71.2 | 74.7 |

The emulation core is genuinely well tested — 1,735 unit tests covering four
CPU cores at opcode level, machine boot end to end, the assembler,
preprocessor and macros, peripherals and bus, and the tape/disk converters.
**More than half the component files have never been rendered.**

## 4. Feature inventory

### CPU cores and assembly

| Feature | Where | Layer | Covered? | Notes |
|---|---|---|---|---|
| Z80 core | `lib/cpu/z80/` | unit | covered | 141 + 42 opcode + 33 IX tests |
| 6502 core | `lib/cpu/m6502/` | unit | covered | 102 + 46 opcode + 8 spec |
| 6510 (C64 variant, `$00/$01` banking) | `lib/cpu/m6502/index.ts` | unit | covered | 16 banking tests |
| 8080 core | `lib/cpu/i8080/` | unit | covered | 77 |
| 8085 core (RIM/SIM) | `lib/cpu/i8085/` | unit | partial | no dedicated suite; shares Intel syntax |
| 6800 core | `lib/cpu/m6800/` | unit | covered | 70 + 14 opcode + 7 spec |
| 13 syntax variants (6 Z80, 4 6502, 2 6800, 1 Intel) | each `syntax.ts` | unit | partial | detection covered (6 tests); not every variant round-trips |
| Syntax auto-detection + confidence | `lib/core/assembler/syntax/detect.ts` | unit | covered | |
| Lexer, parser, preprocessor, codegen | `lib/core/assembler/` | unit | covered | 14 / 21 / 6 |
| Directives: ORG, EQU, DB, DW, DS, DEFM, ALIGN, END, INCLUDE, IF/ELSE/ENDIF, MACRO | `lib/core/assembler/directives.ts` | unit | partial | not every alias exercised |
| `SECTION`/`GLOBAL`/`EXTERN` rejected with "not supported" | same, lines 145–148 | unit | **none** | declared-but-unimplemented; worth pinning |
| Macro expansion + injected load address | `lib/macro-expand.ts` | unit | covered | 13, **ROM-gated** |
| Symbol table, listing, source map | codegen | unit | covered | source map re-resolves breakpoints |

### Machines — the 15-machine matrix

ROM column is the blocker: only the two marked **no ROM** boot on a clean
checkout. See §6.

| Machine | CPU | Display | Input | ROM needed | Boot test |
|---|---|---|---|---|---|
| TRS-80 Model 1 | z80 | video-ram | matrix | `trs80-level2-basic.rom` | `trs80-e2e` |
| TRS-80 Model 1 (Level I) | z80 | video-ram | matrix | `trs80-level1-basic.rom` | partial |
| TRS-80 Model 1 (Expansion Interface) | z80 | video-ram | matrix | level2 | `trs80-ei` (60 tests) |
| TRS-80 Model 1 (EI + Double Density) | z80 | video-ram | matrix | level2 | partial |
| TRS-80 Model 1 (Diagnostics) | z80 | video-ram | matrix | `trs80-diagnostics.rom` | **none** — was once unreachable, see §7 |
| MicroProfessor MPF-1 | z80 | seven-segment | hex keypad | `mpf1.rom` | `machine-smoke` |
| **Altair 8800** | i8080 | front-panel | front-panel | **no ROM** | `machine-smoke` |
| **IMSAI 8080** | i8080 | front-panel | front-panel | **no ROM** | `machine-smoke` |
| Intel SDK-85 | i8085 | seven-segment | hex keypad | `sdk85.rom` | `machine-smoke` |
| Generic 8085 SBC | i8085 | terminal | serial | `sbc85.rom` | `machine-smoke` |
| Apple I | m6502 | terminal | pia | wozmon + aci | `apple1-e2e` (10) |
| KIM-1 | m6502 | seven-segment | hex keypad | `kim1.rom` | `machine-smoke` |
| Commodore 64 | m6510 | vic-ii | matrix | basic + kernal + charrom | partial |
| SWTPC 6800 | m6800 | terminal | serial | `swtbug.rom` | `machine-smoke` |
| Heathkit ET-3400 | m6800 | seven-segment | hex keypad | `et3400.rom` | `machine-smoke` |

Per-machine variance that needs its own assertions: `resetType` (`apple1` uses
`cpu-reset`, every other machine falls back to NMI), `memoryRegions`,
`programLoad.address`, serial presence driving whether the Terminal panel is
live, and `display.characterRomBank` for the TRS-80 alternate character sets.
`machine-config-contract.test.ts` (5 tests) guards the config shape.

### Display adapters

Five by type (`video-ram`, `vic-ii`, `seven-segment`, `front-panel`,
`terminal`) plus nine machine-specific overrides (`AltairPanel`, `ImsaiPanel`,
`Mpf1Display`, `Sdk85Display`, `Kim1Display`, `Et3400Display`,
`SwtpcTerminal`, `Apple1Screen`, `Trs80Screen`, `C64Screen`).
`display-registry` and `panel-registry` have 3 tests each; **the adapter
components themselves are almost entirely unrendered.**

### Debugger — 24 panels

| Panel | Capability | Covered? |
|---|---|---|
| Registers | inline hex editing, previous vs current | **none** |
| Disassembly | go-to-address, jump-to-PC, click-to-breakpoint, follow PC | **none** |
| Memory | hex dump, snapshot/diff, hex search, region jump, value inspector, paging, endianness | **none** |
| Breakpoints | address + line, enable/disable, conditions, hit count; separate watchpoints section | partial — e2e halt/resume only |
| Watch | expressions, previous value | `watch-eval` 6 unit tests |
| Stack / Call stack | symbol resolution | **none** |
| Execution log | filter, pagination, CSV export, clear | **none** |
| Profiler | top-N hotspots | **none** |
| Bus tracer | | `bus` 26, `peripheral-bus` 25 |
| Interrupt timeline | | **none** |
| BASIC debug / BASIC variables | line highlight, breakpoints, variable table | `basic-debugger` 15 |
| Instruction explorer | | 4 (dom) |

All 14 files in `components/debugger/` are imported by **zero** tests.

### Emulator, peripherals, media

| Feature | Where | Covered? |
|---|---|---|
| Worker lifecycle | `lib/use-emulator-worker.ts` | covered — 34 tests |
| Save screenshot (PNG from canvas) | `EmulatorControls.tsx` | **none** |
| Record screen (WebM via MediaRecorder) | same | **none** |
| Cassette deck: play/record/stop/eject, download recording | `CassetteDeckPanel.tsx` | store only (`cassette-store`) |
| Floppy: 4 drives, load/eject, drag-drop, create blank disk | `FloppyDrivePanel.tsx` | store only |
| VT52 terminal emulation | `lib/core/terminal/vt52.ts` | covered — 33 |
| Printer output panel | `PrinterOutputPanel.tsx` | `peripheral-output` 4 |
| 6 peripherals (Epson MX-80, screen printer, Votrax SC-01, joystick, Orchestra-85, stringy floppy) | `peripherals/register.ts` | covered — 34 + registry 8 |
| Peripheral enable/disable from ConfigPanel | `ConfigPanel.tsx` | **none** |
| Character-ROM bank selector, two modes | same | **none** |
| Per-component ROM replacement + upload | same | **none** |

### File I/O and persistence

| Feature | Where | Covered? |
|---|---|---|
| Share URL (`#share=`), `hashchange` re-apply | `lib/url-share.ts` | covered — 3 + e2e |
| Download source / binary / listing | `lib/persistence.ts` | 1 (dom `downloads`) |
| Save/load/list/delete named source | same | partial |
| Project export/import ZIP, manifest versioning | `lib/project-transfer.ts` | 7 (dom) |
| Savestates by slot name | Tools menu → worker | **none** |
| Auto-save, synchronous flush on `pagehide` | `lib/auto-save.ts` | partial |
| ROM persistence in IndexedDB, user vs fetch-cache keys | `lib/rom-loader.ts` | `rom-identity` 7, `rom-availability` 2 |
| Quota errors surfaced as toasts, buffer stays dirty | `lib/storage-report.ts` | `persistence-quota` 12 |
| Layout persistence, stale-version pruning | `lib/default-layout.ts` | `layout-store` 23 |

### Shell

| Feature | Where | Covered? |
|---|---|---|
| 15 zustand stores | `store/` | 61.3 % — `layout`, `project`, `converter`, `tape-converter` have suites; others via `store-guards` (14) |
| FlexLayout dock: drag, resize, stack, maximize, close | `DockableLayout.tsx` | **none** |
| Small-screen dock, one panel at a time, never writes back to desktop layout | `SmallScreenDock.tsx` | e2e only |
| View menu: per-category panel checklist, save/delete/reset layout | `ToolbarViewMenu.tsx` | store only |
| Tools menu: 4 satellites, ZIP export/import, save/load state | `ToolbarToolsMenu.tsx` | **none** |
| 8 modals (Settings, Shortcuts, RomUpload, Load, Example, TextPrompt, MemoryEdit) | `components/ui/` | `rom-dialog-dismiss` 7 only |
| Monaco: per-CPU tokenizer, hover, completion, formatting, decorations | `components/editor/` | `editor-providers` 2, `decoration-gate` 4, `editor-lifecycle` 29 |
| Keyboard: Ctrl+B, Ctrl+Shift+B/S/E, F5, F10, F11, Shift+F11, `?` | `views/Page.tsx:438-502` | e2e Ctrl+B only |
| Machine keyboard forwarding, `releaseAllKeys` on blur/visibilitychange | same | **none** |
| Screensaver inhibited while running | `useScreensaverInhibit` | covered (core) |

## 5. Gaps by layer

### Unit

**The debugger panels.** Fourteen files, zero tests, and they are the reason
the tool exists. Start with `MemoryPanel` (the densest — snapshot/diff, hex
search, region jump, value inspector, endianness) and `DisassemblyPanel`
(follow-PC, click-to-breakpoint). These are DOM tests; use
`src/tools/ide/__tests__/dom/` and its existing `setup.ts`.

**Display adapters.** Ten components rendering hardware faithfully, essentially
unrendered in tests. A per-adapter test that feeds a known display buffer and
asserts the drawn output would catch the class of bug where a machine boots but
shows nothing. Note these are canvas-based — use a recording context, per
[README.md](README.md).

**The 8085 core.** The only CPU without its own suite. It shares Intel syntax
with the 8080 and its RIM/SIM instructions are unique to it.

**Unimplemented directives.** `SECTION`/`GLOBAL`/`EXTERN` must error rather
than silently assemble. One test, high value, currently absent.

**ConfigPanel.** Peripheral add/remove, ROM replacement and character-ROM bank
selection are all user-visible configuration with no coverage at all.

### End-to-end

- **Machine switching across all 15**, asserting the display adapter, keyboard
  type and memory regions change. Gate the ROM-needing ones on
  `hasRom`/`announceRomSkip` from `e2e/support/importedTools.ts`, which already
  exists for exactly this.
- **The debugger as a workflow**: set a breakpoint, run, inspect registers,
  step over, step into, step out, edit a memory byte, resume. Currently only
  halt/resume is covered.
- **Layout persistence**: rearrange the dock, save a named layout, reload,
  confirm it restored; then reset.
- **Cassette and floppy round trips**: load an image, run, record, download.
- **Savestates**: save to a slot, change state, load, assert restoration.

### Visual

Two baselines today (dark/light). Worth adding: each of the five display types
with a machine booted (front-panel, seven-segment, terminal, video-ram,
vic-ii), and the debugger with panels populated. All ROM-gated except the two
front-panel machines — which is exactly why those two are the right place to
start.

## 6. Blockers

**ROM gating is the big one.** `public/roms/` is gitignored and 13 of 15
machines cannot boot without user-supplied files. Five ROMs happen to be
present on the machine this baseline was measured on, so `apple1-e2e`,
`trs80-e2e`, `trs80-ei`, `machine-smoke` and `macro-expand` — roughly 110
tests — **pass here and skip on a clean checkout**. Treat their green as
provisional.

What to do about it: write every new machine test to skip loudly via the
existing `romsOnDisk` / `hasRom` / `announceRomSkip` helpers, and prefer
`altair8800` and `imsai8080` for anything that can be expressed on a
front-panel machine, since those two need no ROM and therefore run everywhere.

A ROM that returns an HTML error page or an empty body is reported as
*misconfigured* rather than missing — that distinction has no test and is easy
to break.

Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

- **`trs80-model1-diag` was once unreachable** — it carried a registered
  display adapter but was missing from the machine loader map, so
  `loadMachineConfig` returned null and the emulator page silently did nothing.
  Fixed, untested. A test that every id in the registry actually loads would
  pin it permanently.
- **TRS-80 UART parity error bit is always 0** (`trs80-uart.ts:29`).
- **TZX blocks `0x23` (Jump) and `0x24` (Loop Start) are not supported** in the
  linear parse — see [tape-converter.md](tape-converter.md).
- **The README oversells tutorials** — it describes tutorials for "each
  machine's architecture"; there are two, both Z80.
- `machine-examples.test.ts` has an `it.failing` allowlist (`EXPECTED_FAILING`)
  that is currently **empty**. Keep it that way; if it grows, each entry is a
  real broken example.

## 8. Done when

- [ ] All 14 `components/debugger/` files render in at least one test.
- [ ] `components/` is above 50 % statements (from 15.8 %) and no more than 10
      files sit at zero.
- [ ] Every display adapter has a render test against a known buffer.
- [ ] The 8085 core has its own opcode suite.
- [ ] Every machine id in the registry is asserted to load — the `-diag`
      regression test.
- [ ] Unimplemented directives are asserted to error.
- [ ] E2E covers a full debugger workflow and layout save/restore.
- [ ] Every new ROM-dependent test skips loudly rather than failing.
- [ ] `npm run typecheck && npm run lint` clean; the worker bundle guard still
      passes.
