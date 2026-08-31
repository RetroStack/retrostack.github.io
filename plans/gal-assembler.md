# GAL Assembler — test plan

Read [README.md](README.md) first for the shared conventions and blockers.

## 1. What this covers

`/tools/gal` — a compiler for GAL (Generic Array Logic) programmable logic
devices. You write logic equations in a `.pld` source file, it produces a JEDEC
fuse map you can burn to a chip. Source root `src/tools/gal/`.

One view, split into a Monaco editor on the left and a five-tab output panel on
the right. There is no Compile button: compilation is automatic and debounced
at 300 ms. Four devices are supported — GAL16V8, GAL20V8, GAL22V10, GAL20RA10.

## 2. How to work on this

```bash
npx jest src/tools/gal                                   # 4 suites, 47 tests
npx jest src/tools/gal --coverage
npx playwright test e2e/gal.spec.ts e2e/gal-end-to-end.spec.ts \
  e2e/gal-layout.spec.ts e2e/gal-ide-papercuts.spec.ts --project=chromium
npx playwright test e2e/visual-gal.spec.ts --project=chromium
```

Existing specs to **extend, not duplicate**:

| File | Covers |
|---|---|
| `e2e/gal-end-to-end.spec.ts` | 9 tests: compile to golden JEDEC, recompile on change, pin naming, fuse-map equations, intact/blown ratio, error reporting with line numbers, crash resistance |
| `e2e/gal.spec.ts` | 4 tests: Monaco Enter vs Tab suggestion acceptance, source persistence across reload, opening a `.pld` |
| `e2e/gal-layout.spec.ts` | 7 tests: output tab strip scrollable on a phone, single compile status, stacked panes, no horizontal overflow |
| `e2e/gal-ide-papercuts.spec.ts` | 5 tests: double-slashed negated pin, JEDEC download filename, in-app Save prompt, no native `prompt()` |
| `e2e/accessibility.spec.ts` | GAL tab strip as a real ARIA tablist with arrow-key navigation |
| `e2e/visual-gal.spec.ts` | 6 baselines: dark/light, pin table, fuse table, chip diagram, chip internals |

The golden-file suite is the pattern to follow for compiler work:
`src/tools/gal/__tests__/compiler/golden.test.ts` drives 10 `.pld`/`.jed`
fixture pairs and re-records with `UPDATE_GOLDENS=1`. Add a fixture pair rather
than a hand-written expectation whenever the assertion is "the output bytes are
exactly this".

## 3. Coverage baseline

Measured 2026-08-30. Overall **50.2 % statements** — the fewest tests of any
tool (47 across 4 suites for 31 source files), though not the lowest coverage.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/tools/gal/components` | 13 | **13** | 0.0 | 0.0 | 0.0 | 0.0 |
| `src/tools/gal/views` | 1 | **1** | 0.0 | 0.0 | 0.0 | 0.0 |
| `src/tools/gal/hooks` | 2 | 1 | 72.2 | 93.3 | 60.0 | 71.4 |
| `src/tools/gal/lib` | 13 | 3 | 75.4 | 69.0 | 78.3 | 75.8 |

**Every one of the 14 component and view files is at zero.** The compiler at
75 % is respectable and is reached almost entirely *through* `compile()` — the
lexer, analyzer, generator, jedec formatter and errors modules have no direct
tests of their own, so a regression in any of them surfaces as a golden-file
diff rather than a pointed failure.

## 4. Feature inventory

### Compiler

| Feature | Where | Layer | Covered? | Notes |
|---|---|---|---|---|
| Lexing `.pld` source | `lib/compiler/lexer.ts` | unit | partial | only via `compile()` |
| Parsing pins, equations, suffixes | `lib/compiler/parser.ts` | unit | covered | 11 tests |
| OLMC configuration + mode selection (pass 1) | `lib/compiler/analyzer.ts` | unit | partial | only via `compile()` |
| Fuse matrix + control bits (pass 2) | `lib/compiler/generator.ts` | unit | partial | only via `compile()` |
| JEDEC formatting | `lib/compiler/jedec.ts` | unit | partial | golden files only |
| Fuse checksum + file checksum | `lib/compiler/jedec.ts` | unit | partial | asserted inside goldens |
| Numbered error codes | `lib/compiler/errors.ts` | unit | none | see §7 |
| GAL16V8 — MODE1/2/3, arch bits, 2194 fuses | `lib/compiler/constants.ts` | unit | partial | goldens cover 2 families |
| GAL20V8 — MODE1/2/3, `mode2ForcingPins` | same | unit | partial | |
| GAL22V10 — AR/SP pseudo-OLMCs, `interleavesS1` | same | unit | partial | |
| GAL20RA10 — `perOlmcAsyncControls` | same | unit | **none** | no golden fixture |
| Suffixes `.T .R .E .CLK .ARST .APRST` | `lib/compiler/types.ts` | unit | partial | |
| Tristate control NONE/DEFINED/VCC/GND/PRODUCT_TERM | same | unit | partial | |
| Output polarity LOW/HIGH | same | unit | partial | |

### Chip internals

| Feature | Where | Layer | Covered? |
|---|---|---|---|
| Fuse path tracing → Boolean expressions | `lib/chip-internals/fusePathTracer.ts` | unit | covered (8 tests) |
| OLMC equation formatting | same | unit | covered |
| Layout calculation | `lib/chip-internals/layoutCalculator.ts` | unit | **none** |
| `useChipLayout` | `hooks/chip-internals/useChipLayout.ts` | unit | **none** |
| AND-array rendering, 444 lines | `components/chip-internals/ANDArray.tsx` | unit + visual | **none** |
| OLMC block rendering, 560 lines | `components/chip-internals/OLMCBlock.tsx` | unit + visual | **none** |
| Chip package rendering | `components/chip-internals/ChipPackage.tsx` | unit + visual | **none** |
| Fuse cell | `components/chip-internals/FuseCell.tsx` | unit | **none** |
| Zoom in/out/reset/fit — 4 buttons | `components/chip-internals/ZoomControls.tsx` | unit + e2e | **none** |
| Fit-to-view once on mount (100 ms timer) | `ChipInternalsViewer.tsx` | unit | **none** |
| Level-of-detail switching by zoom | `getDetailLevel` | unit | **none** |
| Hover tooltip — fuse (index, row, column, signal, connected/blown) | `ChipInternalsViewer.tsx` | unit | **none** |
| Hover tooltip — product term (Boolean expression) | same | unit | **none** |

### Output panel

| Feature | Where | Layer | Covered? | Notes |
|---|---|---|---|---|
| JEDEC text + checksums | `components/Output/JedecViewer.tsx` | unit | **none** | |
| Copy to clipboard, "Copied" confirmation, `execCommand` fallback | same | unit | **none** | the fallback path especially |
| Download `.jed` named after the device | same | e2e | covered | `gal-ide-papercuts.spec.ts` |
| Fuse matrix view | `components/Output/FuseMatrixViewer.tsx` | unit + visual | visual only | |
| Pin table | `components/Output/PinTable.tsx` | unit + visual | visual only | |
| Chip diagram, pin hover, legend | `components/Visualizer/ChipVisualizer.tsx` | unit + visual | visual only | |
| Tab strip as ARIA tablist, roving tabindex | `components/Output/OutputPanel.tsx` | e2e | covered | `accessibility.spec.ts` |
| Left/Right/Home/End between tabs | same | e2e | covered | |
| Status pill — Compiling / Compiled / N errors, mutually exclusive | same | e2e | covered | `gal-layout.spec.ts` |
| Previous result stays on screen during recompile | same | unit | **none** | this is why the Internals viewer keeps its zoom |

### Editor and shell

| Feature | Where | Layer | Covered? | Notes |
|---|---|---|---|---|
| Monarch tokenizer for GAL | `lib/monaco-gal.ts` | unit | **none** | |
| Completion from last successful compile's pin names | same | unit | **none** | excludes GND/VCC/NC |
| Keyword completions with details | same | unit | **none** | |
| Hover provider | same | unit | **none** | |
| Error markers, owner `gal-compiler` | same | unit | **none** | |
| `acceptSuggestionOnEnter: 'off'` — Tab accepts, Enter newlines | `components/Editor/CodeEditor.tsx` | e2e | covered | `gal.spec.ts`; a deliberate fix, keep it pinned |
| Theme follows site theme in either mount order | same | unit | **none** | |
| Open `.pld` file picker, input reset so same file re-fires | `views/Page.tsx` | e2e | covered | `gal.spec.ts` |
| Unreadable file leaves the editor untouched | same | unit | **none** | |
| Examples dropdown — 5 entries | `components/Sidebar/Examples.tsx` | unit | **none** | |
| `EXAMPLES[0]` is the default document | `lib/examples.ts` | unit | **none** | |
| Source auto-saved to localStorage on every change | `views/Page.tsx` | e2e | covered | `gal.spec.ts` reload test |
| Blocked storage falls back to the default example silently | same | unit | **none** | |
| Debounced auto-compile, 300 ms | `hooks/useCompiler.ts` | unit | covered | 8 tests |
| Runs synchronously on the main thread | same | — | — | the Worker was removed as net-negative |

## 5. Gaps by layer

### Unit — highest value first

**Compiler internals, directly.** `lib/compiler/{lexer,analyzer,generator,jedec,errors}.ts`
have no direct tests. Right now a change that breaks mode selection shows up as
a golden-file byte diff with no indication of which stage went wrong. Target
`src/tools/gal/__tests__/compiler/`, one file per stage. The analyzer's mode
selection (MODE1/2/3 from pin usage, reserved-pin violations, the
`mode2ForcingPins` rule) is the densest logic in the tool and deserves its own
suite.

**Error codes.** `lib/compiler/errors.ts` is untested and the error paths are
where a user actually lives. Two behaviours are worth pinning specifically: a
first line that does not name a GAL type must produce error 1 ("type of GAL
expected") *ahead of* any lexer noise, and a compiler exception must become a
code-50 failure so the UI always has something to show.

**A GAL20RA10 golden fixture.** The other three families have goldens; this one
does not, and it is the odd device — per-OLMC async controls, reserved pins 1
and 13 with their own error codes.

**`layoutCalculator.ts` and `useChipLayout`.** Pure geometry feeding the most
complex rendering in the tool, and completely untested.

**Component rendering.** All 13 components are at zero. Start with
`OutputPanel` (tab switching, status pill exclusivity, previous-result
retention), then `JedecViewer` (copy, including the `execCommand` fallback),
then `PinTable` and `FuseMatrixViewer`. `ANDArray` and `OLMCBlock` are large
but mostly geometry — assert cell counts and positions against a known
compiled design rather than snapshotting a thousand rects.

**`lib/monaco-gal.ts`.** The completion provider derives its pin names from the
last successful compile; that is testable without Monaco by calling the
provider factory with a known result.

### End-to-end

The compile path is well covered. What is not:

- **The Chip Internals tab as an interactive surface.** Zoom in/out/reset/fit,
  pan, and the fuse and product-term tooltips. Currently only a static visual
  baseline exists, so a broken tooltip or a dead zoom button would not be
  caught.
- **Switching device families.** Compile a `.pld` for each of the four GAL
  types in turn and assert the pin table and fuse count change accordingly.
  GAL20RA10 has no coverage at any layer.
- **The Examples dropdown.** Selecting each of the 5 examples and confirming it
  compiles cleanly — a cheap guard against an example rotting.
- **Recovery from a compile error.** Type invalid source, see the error, fix
  it, and confirm the output panel returns rather than staying stuck.

### Visual

Six baselines exist and cover the main tabs. Worth adding: the Chip Internals
view at a **non-default zoom** (the current baseline captures only the
fit-on-mount state, so a level-of-detail regression is invisible), and the
error state with markers in the gutter.

## 6. Blockers

None specific to this tool. The repo-wide ones in [README.md](README.md) apply:
CI runs neither the e2e nor the visual suite, and visual baselines are
macOS-only.

Worth noting rather than blocking: Monaco is self-hosted from `/monaco/vs`,
staged by `scripts/copy-monaco.mjs` on `predev`/`prebuild` into a gitignored
directory. A broken copy step breaks both this tool and the Assembly IDE.
`src/tools/ide/__tests__/monaco-self-hosted.test.ts` guards it.

## 7. Known defects worth a regression test

- **No JEDEC import.** The tool is one-directional — `.pld` in, `.jed` out. Not
  a defect, but it means there is no round-trip property to test against, which
  is why the golden fixtures carry so much weight here.
- **No explicit Compile trigger in the UI.** Compilation is debounce-only. If
  the debounce ever fails to fire there is no manual fallback and the tool
  appears frozen; `hooks/useCompiler.ts` exposes `compile()` for a forced run
  but nothing calls it. Worth a test that the debounce always eventually fires.
- **`components/` is 100 % untested**, so any of the papercuts already fixed in
  `e2e/gal-ide-papercuts.spec.ts` could regress in a way only that one e2e file
  would catch — and it does not run in CI.

## 8. Done when

- [ ] Each compiler stage (`lexer`, `analyzer`, `generator`, `jedec`, `errors`)
      has a direct suite, not just golden coverage.
- [ ] A GAL20RA10 golden fixture pair exists.
- [ ] `lib/compiler` is above 90 % statements (pure functions target).
- [ ] `layoutCalculator.ts` and `useChipLayout` are covered.
- [ ] Every one of the 13 components renders in at least one test; `components/`
      is above 70 % statements.
- [ ] `views/Page.tsx` is no longer at 0 %.
- [ ] E2E covers the Chip Internals interactions and all four device families.
- [ ] `npx jest src/tools/gal --coverage` shows the tool above 80 % overall.
- [ ] `npm run typecheck && npm run lint` clean; no existing spec weakened.
