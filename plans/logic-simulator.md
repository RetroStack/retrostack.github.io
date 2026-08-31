# Logic Simulator — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
The device registry has its own plan: [logic-devices.md](logic-devices.md).

## 1. What this covers

`/tools/logic` — draw a digital logic schematic and simulate it. Source root
`src/tools/logic/`. Three modes: **edit** (place, wire, configure), **run**
(simulate, interactive inputs), **debug** (step, sniffers, tick log, truth
table, sheet tests).

This tool has the sharpest coverage split in the repo. `lib/` — the simulation
runtime, wire routing, multi-driver resolution, decorations, save/load — is at
79.3 % across 282 files with **zero files at 0 %**. `views/` is at 0.0 % and
48 of 64 component files have never been rendered.

`src/tools/logic/README.md` and `src/tools/logic/lib/devices/README.md`
(1,392 lines, the device authoring contract) are the reference sources.

## 2. How to work on this

```bash
npx jest src/tools/logic                                # 40 suites, 1,875 tests
npx jest src/tools/logic --coverage
npm run test:devices:report                             # allowlist drift gate
npx playwright test e2e/logic.spec.ts e2e/logic-end-to-end.spec.ts \
  e2e/logic-layout.spec.ts e2e/logic-dropdowns.spec.ts \
  e2e/logic-papercuts.spec.ts --project=chromium
npx playwright test e2e/visual-logic.spec.ts --project=chromium
```

Existing specs to **extend, not duplicate**:

| File | Covers |
|---|---|
| `e2e/logic.spec.ts` | 8: undo/redo of a placed device, Ctrl+Z / Ctrl+Shift+Z, redo-stack clearing, copy/cut/paste, showcase read-only toolbar |
| `e2e/logic-end-to-end.spec.ts` | 6: wire a source to an indicator and run, move/align re-routes wires, showcase devices, signal propagation. `test.setTimeout(300_000)` |
| `e2e/logic-layout.spec.ts` | 8: canvas has real width on a phone, properties panel reachable/dismissible, tablet/desktop, 44 px touch targets |
| `e2e/logic-dropdowns.spec.ts` | 7: showcase picker, export modal scale/page size, decoration dropdowns |
| `e2e/logic-papercuts.spec.ts` | 5: shape reaches cursor, selection persists after draw, no empty image URL request, no style conflict, notice outliving its wire |
| `e2e/visual-logic.spec.ts` | 3 baselines: editor dark/light, device showcase |

Fixtures at `src/tools/logic/__tests__/fixtures/{half-adder,sr-latch}.json` are
the established way to express a circuit in a test.

**There is no zustand here.** State is React context (`lib/SchematicContext.tsx`,
eight slice hooks) plus one hand-rolled external store
(`lib/runtime-status-store.ts`) deliberately kept outside React so a tick does
not re-render every consumer. Test the slices through `hooks/useSchematicState.ts`.

## 3. Coverage baseline

Measured 2026-08-30. Overall **56.2 % statements** across 373 files.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/tools/logic/views` | 2 | **2** | 0.0 | 0.0 | 0.0 | 0.0 |
| `src/tools/logic/components` | 64 | **48** | 9.2 | 6.2 | 6.0 | 9.8 |
| `src/tools/logic/hooks` | 25 | 6 | 27.8 | 10.6 | 30.1 | 29.1 |
| `src/tools/logic/lib` | 282 | **0** | 79.3 | 61.1 | 76.7 | 79.9 |

Read that bottom row twice: 282 library files and not one of them is
completely untested. The simulation engine is in good shape. Everything a user
touches is not.

`components/interaction/` (5 files) is imported by **zero** tests.

## 4. Feature inventory

### Runtime and simulation

| Feature | Where | Layer | Covered? |
|---|---|---|---|
| Tick-driven evaluation, event queue | `lib/LogicRuntime.ts` | unit | covered |
| Headless runtime (for tests) | `lib/HeadlessLogicRuntime.ts` | unit | covered — 13 |
| Multi-driver resolution: High-Z abstains, agreement wins, conflict → Invalid | `lib/` | unit | covered — 9 |
| Weak drivers (pull-up/pull-down) consulted last | same | unit | covered |
| High-Z semantics | same | unit | covered — 4 |
| Fanout warnings past a device's limit | same | unit | covered — 4 |
| TTL floating inputs read HIGH | same | unit | covered — 6 |
| Compute faults | same | unit | covered — 7 |
| Loop drain | same | unit | covered — 4 |
| Bus pins, width, `BUS_MAKER`/`BUS_SPLITTER`, mixed-bus colour | `lib/` | unit | partial |
| Reference points — named distribution without wires | `lib/` | unit | partial |
| Sheet I/O and `SCHEMATIC` embedding (one internal tick per parent compute) | `lib/` | unit | covered — `sheet-nesting` 9 |
| Invalid embedded JSON → error state, all outputs undefined | same | unit | partial |
| Play/Pause/Step/Reset, 9 clock presets, 6 step sizes | `RuntimeControlPanel.tsx` | unit + e2e | **none** |
| Queue inspector, click-to-select device | same | unit | **none** |
| Diagnostics merge + `diagnosticsVersion` gating | `lib/diagnostics.ts` | unit | covered — 5 |

### Editing

| Feature | Where | Layer | Covered? |
|---|---|---|---|
| Wire drawing from pin or junction | `hooks/useWireDrawing.ts` | unit | partial |
| Connection refusal → NoticeBanner | `lib/notices.ts` | unit | covered — 5 |
| Wire segment dragging | `hooks/useWireSegmentDrag.ts` | unit | **none** |
| Junctions: create, add/remove wires | `lib/junction-utils.ts` | unit | covered — 5 |
| Auto-reattach on move | `lib/reattach-wires.ts` | unit | covered — 8 |
| Device drag, placement, grid snap | `hooks/useDeviceDrag.ts`, `useDevicePlacement.ts` | unit | **none** |
| Rectangle select (mouse + single touch) | `components/interaction/` | unit | **none** |
| 7 decoration tools (line, rect, circle, ellipse, text, bezier, image) | `hooks/useDecoration*.ts` | unit | geometry covered (28), interaction **none** |
| Bezier point add/remove/edit | `hooks/useBezierPointEditing.ts` | unit | **none** |
| Groups: create, ungroup, group-aware selection | `hooks/` | unit | **none** |
| Align (6), distribute (2), rotate, flip | `hooks/useAlignment.ts`, `useSelectionTransforms.ts` | unit | partial — `transform-utils` only |
| Layer order: to front/forward/backward/to back | `ActionToolbar.tsx` | unit | **none** |
| Lock/unlock decorations | same | unit | **none** |
| Copy/cut/paste | `hooks/useSchematicClipboard.ts` | e2e | e2e only |
| Undo/redo — an Open also lands on the stack | `hooks/useSchematicHistory.ts` | e2e | e2e only |
| Zoom/pan, wheel, drag, pinch, presets, fit-to-content | `useZoomPan`, `lib/content-bounds.ts` | unit | bounds covered — 8 |

### Panels and modals

| Component | Lines | Covered? |
|---|---|---|
| `SchematicCanvas.tsx` | 863 | **none** |
| `TabbedSidePanel.tsx` | 929 | **none** |
| `ItemListPanel.tsx` | 631 | **none** |
| `DigitalAnalyzer.tsx` | 636 | **none** |
| `WarningsPanel.tsx` | 561 | **none** |
| `RuntimeControlPanel.tsx` | 553 | **none** |
| `DeviceCatalogModal.tsx` | 545 | **none** |
| `SheetTestPanel.tsx` | 465 | `use-sheet-test` 3 (hook only) |
| `TickLogPanel.tsx` | 443 | **none** |
| `TruthTablePanel.tsx` | 409 | hook only |
| `ExportModal.tsx` | 339 | e2e dropdowns only |
| `PropertyPanel.tsx` + `property-panel/` (12 files) | — | 1 of 12 |
| `NoticeBanner.tsx` | — | covered — 3 |

### File and export

| Feature | Where | Covered? |
|---|---|---|
| Save format `webgal-schematic` v2, rejects non-schematic JSON | `lib/saved-schematic.ts` | covered — 25 |
| Rejects newer format versions | same | covered |
| Migrates v1 → v2, reports `migratedFrom` | same | covered |
| Snapshot save including runtime state | same | covered |
| Open with confirm, input reset so same file re-fires | `components/LogicSchematic.tsx` | **none** |
| Export PNG / SVG / PDF | `hooks/useSchematicExport.ts`, `lib/svg-export.ts` | 3 tests |
| Padding, scale 1x/2x/4x, page size A4/Letter/Fit | `ExportModal.tsx` | e2e dropdowns only |
| Strips interaction layer and selection handles | `lib/svg-export.ts` | partial |
| "There is nothing to export" | same | **none** |
| **No localStorage persistence** — leaving the page loses unsaved work | — | by design |

### Keyboard

`Delete`/`Backspace`, `Ctrl+S`, `Ctrl+Shift+S`, `Ctrl+O`, `Ctrl+Z`,
`Ctrl+Shift+Z`, `Ctrl+Y`, `Ctrl+C/X/V` — all gated on edit mode and suppressed
inside inputs. E2E covers undo/redo and clipboard; the rest are untested.

## 5. Gaps by layer

### Unit

**The interaction layer.** `components/interaction/` — 5 files, zero tests — is
where every pointer gesture in the tool is handled. Rectangle select, wire
drawing hit-testing and drag thresholds all live here, and all of it is
currently only exercised by e2e, which does not run in CI.

**The big panels.** Nine components over 400 lines each, none rendered. Highest
value in order: `RuntimeControlPanel` (clock presets, step sizes, queue
inspector — the controls that make the simulator usable), `WarningsPanel`
(merges validation and runtime diagnostics, filters, grouping by type or
device), `DeviceCatalogModal` (search, Simple/Advanced toggle, 32 category
rail), `PropertyPanel` and its 12 sub-files (config field types, batch pin
configuration with tri-state "mixed" values).

**Editing hooks.** 19 of 25 have no test. `useDeviceDrag`, `useDevicePlacement`,
`useWireSegmentDrag`, `useBezierPointEditing`, the alignment and group hooks.
These are pure-ish state machines over pointer events and test well without a
canvas.

**Bus and reference-point paths.** Both are documented features of the device
contract with only partial coverage — bus width validation, mixed-bus colour
selection, and reference-point net formation.

### End-to-end

- **A debug-mode workflow**: add a sniffer on a pin, run, read the Digital
  Analyzer, clear history, check the Tick Log. Debug mode is a third of the
  tool and has no e2e coverage at all.
- **Truth Table and Sheet Test panels** end to end, since both are driven by
  device presence (`TRUTH_TABLE_INPUT`, `SHEET_INPUT`) and only appear then.
- **Export**: actually produce a PNG, an SVG and a PDF and assert non-trivial
  output, plus the empty-schematic refusal.
- **Save → reload → open round trip**, including a v1 file to exercise the
  migration in a real browser.
- **Group, align and distribute** on a multi-selection.

### Visual

Three baselines. Worth adding: debug mode with the analyzer populated, the
Device Catalog modal open, the Properties panel with a device selected, and a
schematic with decorations of each of the 7 tool types.

## 6. Blockers

**Ten devices are allowlisted as failing** and CI enforces the allowlist in
both directions — fixing one turns its entry red until removed. Detail and the
list in [logic-devices.md](logic-devices.md).

`e2e/logic-end-to-end.spec.ts` sets `test.setTimeout(300_000)` and walks 200+
devices in a loop. It is the longest test in the repo; adding to it needs care.

Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

- The five papercuts already fixed in `e2e/logic-papercuts.spec.ts` are all
  guarded only by e2e, which does not run in CI. Each has a unit-testable core
  worth pulling down a layer — particularly "notice outliving its wire" and
  "no style conflict on format switch".
- `New Schematic` and `Open` use raw `window.confirm`, so neither is
  assertable without a dialog handler.
- `SCHEMATIC` sub-circuits run exactly one internal tick per parent compute, so
  deep hierarchies settle over multiple parent ticks. Correct, surprising, and
  worth a test that documents it.

## 8. Done when

- [ ] `components/interaction/` is no longer at zero.
- [ ] The nine 400-line panels each render in at least one test; `components/`
      is above 40 % statements (from 9.2 %).
- [ ] `views/Page.tsx` and `views/devices/Page.tsx` are no longer at 0 %.
- [ ] `hooks/` is above 60 % (from 27.8 %).
- [ ] `lib/` branch coverage is above 75 % (from 61.1 %).
- [ ] E2E covers a debug-mode workflow and a real export of each format.
- [ ] `npm run test:devices:report` still reports no drift.
- [ ] `npm run typecheck && npm run lint` clean.
