# Follow-ups

Work identified during the codebase review and its remediation that was
deliberately **not** done. Each entry says what the issue is, the evidence, and
why it was left.

Nothing here is a guess: every item was verified against the code at the time of
writing.

---

## 1. Dead code (~7,800 LOC)

Confirmed zero production consumers by repo-wide search, excluding each module's
own definition and its own tests. Left in place under the standing
"notice dead code → mention, don't delete" rule; several look like unfinished
migrations rather than obsolete code, and deleting an in-progress migration is
worse than keeping it.

### Superseded — safe to delete
| Module | LOC | Tests | Note |
|---|---:|---:|---|
| `tools/binary-editor/hooks/useBinaryEdits.ts` | 483 | 725 | A third history implementation alongside `useBinaryHistory`. No importers. |
| `tools/binary-editor/components/toolbar/EditorToolbar.tsx` | 277 | 0 | No importers. |
| `tools/binary-editor/components/toolbar/ViewModeSelector.tsx` | 319 | 0 | Imported only by the dead `EditorToolbar`. |
| `tools/binary-editor/components/toolbar/SaveButtons.tsx` | 146 | 0 | Imported only by the dead `EditorToolbar`. |
| `core/lib/keyboardShortcuts/` (3 files) | 275 | 0 | Entire subsystem unreferenced; both tools use `useKeyboardShortcutsBase`. |
| `core/editor/components/EditorToolbar.tsx` | 274 | 733 | Referenced only by its own test and the `core/editor` README. |

### Possibly unfinished — decide before deleting
| Module | LOC | Note |
|---|---:|---|
| `core/lib/storage/storageFactory.ts` | 215 | Zero references. Sole importer of `LocalStorageEntityStorage`. |
| `core/lib/storage/localStorageEntityStorage.ts` | 323 | Reachable only from the two dead modules here. |
| `tools/character-editor/lib/storage/localStorageCharacterSetStorage.ts` | 390 | Instantiated only by `createCharacterSetStorage`, which has no callers. |
| `core/components/SnapshotsModal/` (4 files) | 668 | No external importers; both tools ship their own modal. See item 4. |
| `core/hooks/useSimplifiedMode.tsx` | 130 | Test-only. |
| `core/lib/filters/{filterHelpers,searchUtils}.ts` | 283 | Test-only. |
| `tools/character-editor/lib/storage/autosave.ts` | 224 | All 11 exports unreferenced; live auto-save runs through `useAutoSaveBase`. |
| `tools/character-editor/lib/defaults.ts` — `getDefaultCharacterSets`, `isBuiltInCharacterSet` | — | Zero non-test consumers. |

---

## 2. Architectural coupling

### `rom-export` depends on `character-editor` view internals
All 12 files in `src/tools/rom-export/` import from `@/tools/character-editor/`,
and `BinaryOptionsPanel.tsx` reaches into `views/export-multi/components/` —
another tool's **view-private** directory. `rom-export`'s own `components/`,
`hooks/` and `lib/` directories are empty.

The fix is to promote the shared pieces into `core/`: `wizardTypes.ts` (413 LOC,
pure), `multiTypes.ts` (489, pure), `useExportWizard.ts` (891), the eight
multi-ROM option panels (2,699) and the five `*OptionsPanel` components (1,156).

**Ordering matters:** the five `*OptionsPanel` files currently live inside
`rom-export` and import *out of* `character-editor`. Wiring
`character-editor/views/export/Page.tsx` to them directly — which looks like the
obvious de-duplication — would create a tool→tool import cycle. They must reach
`core/` first.

### `core/` depends on a tool
`core/hooks/useOnboarding.ts:22` imports
`CHARACTER_EDITOR_STORAGE_KEY_ONBOARDING` from
`@/tools/character-editor/lib/storage/keys`. The binary editor's equivalent
content correctly lives in the tool. Also `core/hooks/useSimplifiedMode.tsx:20`
hardcodes a `retrostack-character-editor-*` key, and
`core/components/dialogs/DatabaseCorruptionDialog.tsx` branches on
`toolName === "Character ROM Editor"` by string equality.

### A stateful view in the routing layer
`src/app/tools/character-rom-editor/shared/page.tsx` is 241 lines with five
`useState` hooks, URL-hash decoding and save-to-library logic. CLAUDE.md declares
`src/app/` routing-only, its destination `views/shared/` exists and is empty, and
the binary editor's 18-line sibling already does it correctly.

---

## 3. Duplication that a single commit could remove

- **Import wizard state.** `useImportWizardState` (260 LOC) is used by 1 of 6
  import pages. The other five each re-declare the same 16 state entries and a
  49-line `handleSave` — byte-identical between `bdf` and `psf`, differing by
  2–5 lines elsewhere.
- **History slider.** `binary-editor/components/toolbar/BinaryHistorySlider.tsx`
  (285) differs from `core/editor/sections/EditorHistorySlider.tsx` (301) by 72
  lines, nearly all comments, a dropped generic and two dropped optional props.
- **Binary editor toolbar.** `views/edit/Page.tsx:492-638` hand-rolls 147 lines
  of toolbar items that `useEditorDocumentActions` generates. Action ids have
  already drifted (`save-as` vs `saveAs`).
- **Export options.** `character-editor/views/export/Page.tsx` is 1,689 lines
  with 610 lines of inline `format === "..."` branches that the extracted
  `*OptionsPanel` components already cover. Blocked on the move above.

---

## 4. Two incompatible `SnapshotBase` types

`core/lib/storage/snapshotInterfaces.ts:24` declares `createdAt: number`;
`core/components/SnapshotsModal/types.ts:20` declares `createdAt: string | Date`.
No snapshot can satisfy both, which is why the shared modal has zero consumers
and each tool ships its own. Unify on the storage-layer type, then either adopt
or delete the shared modal.

---

## 5. Test and CI gaps

- **Visual baselines are macOS-only.** All 345 committed snapshots under
  `e2e/*-snapshots/` carry a `-darwin` suffix, so the visual suite cannot run on
  `ubuntu-latest`. CI deliberately excludes it, with the reason recorded in
  `.github/workflows/ci.yml`. Generating Linux baselines would let it run.
- **`test:visual` now covers 24 tests it never did.** The glob was fixed, so
  `e2e/visual-character-editor.spec.ts` and its 241 baselines are reachable for
  the first time. Those baselines have never been verified by that script and
  may need regenerating on first run.
- **End-to-end tests never exercise the shipped artifact.**
  `playwright.config.ts:104` has a `webServer` block, but it runs `npm run dev`
  and `baseURL` points at `localhost:3000`, so every test runs against
  `next dev`. Production is a static export with `trailingSlash: true` and a
  service worker in front — none of which is covered.
- **No coverage threshold.** `collectCoverageFrom` is configured but
  `coverageThreshold` is not, so `npm run test:coverage` passes at any coverage
  level. CLAUDE.md states targets of >90% for pure functions, >80% for hooks and
  >70% for components. Set the threshold once actual coverage is measured, or CI
  breaks immediately.

---

## 6. Known defects not yet fixed

- **Transitive advisories remain after the dependency bump.** Round two bumped
  `jspdf` to 4.2.1, which cleared its own direct critical finding. `npm audit`
  now reports 10 advisories, all in transitive dependencies: the only one that
  reaches production is `dompurify` (moderate), pulled in by `jspdf`; the rest
  — including a `handlebars` critical — are dev-tooling transitives (`ws`,
  `minimatch`, `brace-expansion`, `js-yaml`, `ajv`, `flatted`, `picomatch`,
  `@babel/core`). `npm audit fix` clears several without a breaking change but
  was left for its own verification pass.
- **The ROM handoff cannot carry files as large as advertised.**
  `MAX_FILE_SIZE` is 16 MB, but the landing page transfers ROMs to the editor by
  base64-encoding into `sessionStorage`, whose quota is roughly 5 MB. The
  encoding crash is fixed and the error message is now accurate, but the real
  ceiling (`SESSION_TRANSFER_LIMIT`, 3 MB) is below what the UI implies. Routing
  the handoff through IndexedDB would lift it — that changes a contract four
  end-to-end tests depend on (`e2e/binary-editor.spec.ts` seeds `sessionStorage`
  directly at lines 96, 126, 148 and 179).
- **Undo entries still clone the whole editor state.**
  `useCharacterEditor.updateState` deep-clones every character on every edit —
  measured at roughly 37 ms per pointer-move and 2 MB retained per entry on the
  largest built-in set. History is now bounded, so this no longer grows without
  limit, but narrowing the clone means changing the updater contract every
  caller depends on.
- **`padShorter: false` does not do what the UI says.**
  `multiModes.ts:334` substitutes `0x00` rather than the configured filler byte,
  while `multiValidation.ts:200` tells the user "output may have gaps". The
  output length cannot shrink either way. Needs a product decision on the
  intended semantics before it is changed.
- **PSF and BDF importers hardcode `padding: "left"`.**
  `psfImport.ts:417` and `bdfImport.ts:279` set it unconditionally, and neither
  options type exposes the field. This disagrees with `createDefaultConfig` and
  the text importer, which both use `"right"`. Re-exporting an imported PSF of a
  width that is not a multiple of 8 shifts the bits. No tests exist for either
  importer.
- **S-record addresses overflow for S3 records.**
  `binary-editor/lib/import/sRecord.ts:122` builds the address with
  `(address << 8) | ...`, which coerces to int32. Any S3 or S7 address at or
  above `0x80000000` comes out negative. The checksum still validates, so the
  bad address propagates silently. No tests exist for this importer.
- **Import allocations are driven by untrusted headers.**
  `import/binary.ts:202` and `psfImport.ts:110/138/193` allocate directly from
  values read out of the file. The image importer caps file size but never
  decoded dimensions, so a small highly-compressible PNG can decode to an
  arbitrarily large bitmap.
- **A leaked object URL in the image importer.**
  `views/import/image/Page.tsx:220` calls `URL.createObjectURL` with no matching
  `revokeObjectURL` anywhere in the file. Every re-selection leaks the previous
  blob for the lifetime of the page. Every other object-URL site in the
  repository revokes correctly.

---

## 7. Library export has no importer

Two mutually incompatible export shapes exist and **neither has a reader**:

- `lib/exports/jsonExport.ts:16` — `version: string` (`"1.0"`)
- `views/export-all/Page.tsx:36` — `version: number` (`1`), plus `exportedAt`

The second dumps the internal `SerializedCharacterSet` shape, so any change to
that type silently invalidates existing backups. Adding an import route needs a
`format` discriminator so the two stop colliding on `version`.

---

## 8. Round 2 (remediation of the review findings)

The 2026-08-22 review's 45 findings and 28 leads were addressed in the
`Code review remediation II` stack. What that round deliberately did **not** do,
and what it recorded rather than changed:

- **Leads that were not real.** LD27 (old share links decoding differently):
  the v2 decoder is byte-identical to the pre-flag behaviour and is covered by
  tests. LD21 (`clean` leaves `out/`): `next build` already deletes `outDir`;
  `clean` gained `out/` only for symmetry.
- **A disputed lead was actioned anyway.** LD9 (movable `@v4` action tags): the
  repo's own comment scopes pinning to third-party actions, so one derivation
  called it "not real". The first-party actions were pinned to SHAs regardless,
  because the deploy job has `contents: write` and the pin is cheap.
- **`@types/opentype.js` is a major version behind its runtime.** `opentype.js`
  is 2.0 but `@types/opentype.js` is still `^1.3.10` (2.0 ships no bundled
  types). The API the code uses is covered by a Node parse test and a chromium
  e2e, so the skew is tolerated rather than papered over with `any`.
- **The build depends on the network in CI too.** `next/font/google` fetches
  the three display fonts at build time, so the new CI build step needs network
  access, exactly as the deploy job already did. Self-hosting via
  `next/font/local` would remove the dependency; not done here.
- **A pre-existing e2e test failed independent of this work — and the
  diagnosis first recorded here was wrong.** `e2e/binary-editor.spec.ts`
  "displays file size after loading" failed before the round-two changes
  (verified with them stashed) and was left alone. This entry originally said
  the test read the page before the async load had populated the size, and
  that the fix was to await the loaded state in the test rather than change
  the product. The actual cause was a product defect: the edit page reads the
  two sessionStorage handoff keys inside an effect and removes them in the same
  pass, and React's development StrictMode invokes effects twice, so the second
  pass found the keys gone and replaced the loaded file with
  `createEmptyDocument()`. Under `next dev` the load never completed at all;
  the production build runs effects once and was never affected. Fixed in
  `8fdee96` by caching the payload in a ref — the test now passes unchanged.
  Still deliberately undone: every fixture in that spec seeds the keys into an
  already-open edit page and then reloads, so any run of the load effect in
  between consumes them and the reloaded page shows "No file loaded" — the
  race `e2e/visual-binary-editor.spec.ts` was cured of by seeding through
  `addInitScript`. The spec passes today but is exposed under the full
  11-project matrix.
- **Dead modal UI in the binary editor.** `SearchModal`, `ChecksumModal`,
  `ExportModal` and `GoToOffsetModal` are defined under
  `binary-editor/components/modals/` but rendered by no page; `GoToOffsetModal`
  is wired to a toolbar button and Ctrl+G whose handler never opens it. Left in
  place under the dead-code rule (item 1).

## 9. Opportunity sweep (August 2026) — deliberate non-actions

The `Opportunity sweep` stack worked through the review appendix at the
"everything" level. What it deliberately did **not** do, and the adjustments it
made along the way:

- **DC7 — `Card` and `TabbedPanel` kept.** Their sole consumer is
  `src/dev/component-showcase/Page.tsx`; they are the showcase's subject
  matter, not dead code.
- **DU6 — imported-tool drop zones deferred.** `FileDropZone`/`useFileDrop`
  now back every character/binary-editor drop surface; the five sites in the
  imported tools (`ide` tape/disk-converter `DropZone.tsx`,
  `CassetteDeckPanel`, `FloppyDrivePanel`, the disassembler page) keep their
  own implementations until the visual-integration restyle (item 10) touches
  those trees.
- **DU10 — table-driven disassembler landed for 6502 and 6800 only.**
  `ide/lib/cpu/table-disassembler.ts` frames both; the other cores decode
  algorithmically (prefix bytes, octal operand fields) and gain nothing from
  a `byOpcode` map, so they keep their existing decoders.
- **OD3a — binary-editor auto-save left off `useAutoSaveBase` on purpose.**
  The binary editor persists the document itself on a debounce;
  `useAutoSaveBase` implements a recovery copy *beside* the document.
  Adopting it would change semantics, not remove duplication.
- **DC3 — fuse-path tracer wired, two components deleted.** `traceActivePaths`
  now drives per-term equations and OLMC tooltips in `ChipInternalsViewer`;
  `InputBuffers.tsx` and `ProductTermLine.tsx` were deleted rather than
  kept-dead — unreferenced duplicates of what `ANDArray` already draws,
  superseded rather than unfinished.
- **SE5 — CSP shipped, dompurify advisory unchanged.** The production
  meta-CSP carries no `unsafe-eval` (verified against the built export with
  Monaco live). The `dompurify` moderate advisory is transitive via `jspdf`
  and stays open in item 6.
- **Catalog — seed text preserved, corrections ride `howItWorks`.** The
  generated fields (`description`, category, `partNumbers`) reproduce
  `research/WebGAL/lists/unified_ic_catalog.json` verbatim so regeneration
  stays byte-stable; where the seed is wrong, the hand-authored `howItWorks`
  (which regeneration preserves) says so in the entry itself. Known seed
  errors carried this way: the 74LS682 described as a register (it is a
  magnitude comparator), the 74LS241 described as inverting (it is the
  non-inverting split-enable part; the inverting one is the '240), TMS2716
  listed among the 2716's part numbers (it is a three-rail 2708-style part —
  the dedicated `tms2716` entry wins index lookup because id/slug keys are
  written after part-number keys), and TC5565/TC55257 grouped as DRAMs (they
  are 8K×8 / 32K×8 SRAM-class parts). The durable fix is a confirmation pass
  (`scripts/confirm-component.ts`), which freezes corrected sections against
  regeneration.
- **Catalog — datasheet-link vetting keeps 403s.**
  `scripts/check-datasheet-links.mjs` flagged 472 URLs; 406 were HTTP 403
  from aggregators that block non-browser clients and resolve fine
  interactively — kept. Only the 66 hard 404/400 responses were pruned.

## 10. Imported tools (WebGAL and Z80, August 2026)

The `Tool import` stack copied the WebGAL app (GAL assembler, logic simulator)
and the Z80 app (assembly IDE suite) into `src/tools/{gal,logic,ide}` as
reachable, lint-clean tools. Integration beyond "reachable and green" was
deliberately deferred:

- **Visual integration.** The three tools keep their own hard-coded dark chrome
  (Tailwind grays, inline hex colours, no site Header/Footer, no `--retro-*`
  tokens, no `PageLayout`/`ToolLayout`) behind a `force-dark` root class. The
  IDE and the schematic editor are desktop-only FlexLayout/SVG surfaces with
  no small-screen story; the Tools dropdown now lists nine entries.
- **Storage.** The IDE keeps IndexedDB `retro-asm-ide` and `retro-asm-ide:*`
  localStorage keys instead of `createStorageKey("ide", …)` and
  `SHARED_DB_CONFIG`; it also still carries a read-once migration shim for an
  unprefixed `display-settings` key that never existed on this origin
  (`src/tools/ide/store/display-store.ts`). No `ToolConfig`/`ToolPageWrapper`.
- **Lint warnings.** `npm run lint` reports 0 errors and ~330 warnings, of
  which ~280 are `no-unused-vars` in the imported code (the Z80 app's own
  ratchet noted several as latent bugs, e.g. an unused `handleToggle` in a
  panel and a computed-but-discarded `wasEiPending` in the 8080 core).
- **Dead code carried over (mention, don't delete).** WebGAL:
  `LogicSchematicEditor.tsx` (thin editor variant whose docblock
  `LogicSchematic.tsx` still points at), `LogicSchematicViewer.tsx`,
  `HeadlessRunnerPanel.tsx` — none referenced. The `rom-export` entry in
  `eslint.config.mjs`'s `TOOLS` list has had no folder since the fold-in.
- **Duplicated UI families** now in the tree: `ToggleSwitch` (core vs
  `logic/components/property-panel`), `ZoomControls` (core, `logic`,
  `gal/components/chip-internals`), `ToolbarSeparator` (core vs
  `logic/components/shared`, with opposite default orientation),
  `useDropdown` (core vs `ide/hooks`, incompatible APIs), two icon sets
  (`ide/components/ui/icons`, `logic/components/shared/ToolbarIcons`).
- **Monaco offline.** `/monaco/vs/*` is deliberately left to the browser's HTTP
  cache by `public/sw.js`; the site's offline story does not cover the editors.
  The bundle (16 MB) also ships in `out/` on every deploy.
- **ROM-dependent tests.** `research/Z80/rom_a_L2_v13.bin` backs
  `src/tools/ide/__tests__/trs80-basic-tokens.test.ts` (a tokenizer regression
  guard Z80 committed on purpose) but `research/` is gitignored here, so the
  suite skips — loudly — on every fresh clone and in CI. Un-ignoring that one
  8 KB file is a copyright call.
- **Coverage thresholds.** WebGAL enforced global floors (38/15/25/39); this
  repository has none (item 5), so they were not carried over.
- **Structure.** The five Z80 tools share one folder (`src/tools/ide`) because
  their module graph is one strongly connected component; splitting them into
  per-tool folders needs the emulation core promoted to `src/core/` first.
  The ESLint worker guard is one hop deep (`lib/core` may import `lib/*`).
- **Playwright** still runs only against `next dev` (item 5); the static export
  was verified by hand for the worker, Monaco and the schematic editor.
- Dependabot (Z80 had it) was not adopted.
- **Pre-existing e2e rot surfaced while adding the tools.** On the unchanged
  tree `e2e/pages.spec.ts` and `e2e/home.spec.ts` already fail 11 tests on
  Chromium: `toHaveURL('/systems')` and `/tools` predate `trailingSlash: true`;
  "What We Offer" no longer exists on the home page; `Systems`/`Computers` are
  `enabled: false` and never render; and `getByRole('link', { name: /Character
  ROM Editor/ })`, `getByAltText(/RetroStack/)` and `getByRole('heading', { name:
  /Tools/ })` hit strict-mode violations because the nav, the featured cards
  and the footer all render the same link/heading. Only the hub's "coming soon"
  test was rewritten in this stack; the rest need a pass of their own.
