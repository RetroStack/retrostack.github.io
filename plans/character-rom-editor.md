# Character ROM Editor — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
The export wizard has its own plan: [rom-export.md](rom-export.md).

## 1. What this covers

`/tools/character-rom-editor` — design and edit character sets for vintage
display systems, and export them to ROM. Source root
`src/tools/character-editor/`. Eight import formats, six export formats, a
pixel editor with 7 drawing tools and 14 modals, and 117 built-in character
sets.

**This tool has the lowest coverage in the repository at 29.6 %**, despite
having 1,689 unit tests — the second-highest count of any tool. Those tests are
concentrated almost entirely in `lib/`; 52 of its 56 view files have never been
rendered. It is the clearest illustration of why test counts mislead.

## 2. How to work on this

```bash
npx jest src/tools/character-editor                     # 41 suites, 1,689 tests
npx jest src/tools/character-editor --coverage
npx playwright test e2e/character-editor.spec.ts e2e/import-export.spec.ts \
  e2e/font-import.spec.ts e2e/library-layout.spec.ts --project=chromium
npx playwright test e2e/visual-character-editor.spec.ts --project=chromium
```

Existing specs to **extend, not duplicate**:

| File | Covers |
|---|---|
| `e2e/character-editor.spec.ts` | **41 tests** — library, pagination + persisted page size, edit page, character navigation, keyboard, pixel drawing and drag, transforms, undo/redo, mobile/touch, responsive |
| `e2e/import-export.spec.ts` | 10: six `/import/*` routes, text and binary importers, ROM export wizard, PNG round trip, converter refusals |
| `e2e/font-import.spec.ts` | 2: TrueType upload through the opentype.js worker; rejects a non-font |
| `e2e/library-layout.spec.ts` | no horizontal scroll across three library pages |
| `e2e/visual-character-editor.spec.ts` | **24 tests / 241 baselines** — the largest visual suite |

Fixtures: `lib/__tests__/fixtures.ts`, `testUtils.ts`,
`lib/exports/__tests__/singleSetExport.ts`.

Any spec that clicks inside the editor must call `suppressFirstRunOverlays` —
the tips overlay and the 13-step onboarding tour both open on a first visit and
their backdrops intercept pointer events.

## 3. Coverage baseline

Measured 2026-08-30. Overall **29.6 % statements** across 152 files — lowest in
the repo.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/tools/character-editor/views` | 56 | **52** | 4.8 | 3.0 | 2.8 | 5.0 |
| `src/tools/character-editor/components` | 32 | **28** | 7.7 | 6.0 | 4.8 | 8.2 |
| `src/tools/character-editor/hooks` | 14 | 4 | 20.1 | 13.7 | 19.4 | 20.7 |
| `src/tools/character-editor/lib` | 50 | 8 | 58.0 | 50.6 | 61.7 | 58.1 |

Even `lib/` is the weakest tool library in the repo at 58 %, with 8 files at
zero — the PNG, PDF and JSON exporters among them.

## 4. Feature inventory

### Import — 8 formats

| Format | Where | Layer | Covered? | Notes |
|---|---|---|---|---|
| Binary ROM dump | `lib/import/binary.ts` | unit | covered — 120 | width/height, padding, bit direction, byte order, count, offset |
| PNG / image grid, 8 reading orders | `lib/import/imageImport.ts` | unit | covered — 75 | reads grid metadata written by PNG export |
| TTF/OTF/WOFF via worker + fallback | `lib/import/fontImport.ts` | unit + e2e | covered — 119 | `fontImportWorker.ts` itself untested |
| BDF (X11) | `lib/import/bdfImport.ts` | unit | **partial — 3 tests** | see §7 padding defect |
| PSF1/PSF2 (Linux) | `lib/import/psfImport.ts` | unit | **partial — 3 tests** | same defect |
| Code/text paste, auto-detects hex/dec/binary | `lib/import/textImport.ts` | unit | covered — 65 | |
| Share link v2 (DEFLATE + base64url) | `lib/storage/sharing.ts` | unit | covered — 36 | |
| Hex paste in editor | `HexPasteModal` | unit | **none** | |
| Import wizard views (6 routes) | `views/import/**` | unit | **none** — 1 smoke test | |
| Shared import UI (drop zone, wizard layout, metadata step) | `components/import/` | unit | **none** — 4 files |

### Export — 6 formats

| Format | Where | Covered? |
|---|---|---|
| Binary ROM (`.bin`, `.zip` multi) | `lib/exports/multi.ts` | covered — 80 |
| C/C++ header, assembly include | `lib/exports/sourceCode.ts` | covered — 39 |
| Multi-set source code | `sourceCodeMulti.ts` | **none** |
| JSON | `jsonExport.ts` | **none** |
| PNG character sheet | `png.ts`, `pngMulti.ts` | **none** — metadata only (6) |
| Reference sheet PDF (jsPDF) | `referenceSheet.ts`, `referenceSheetMulti.ts` | **none** |
| Share URL | `lib/storage/sharing.ts` | covered — 36 |
| Bulk library JSON (owner mode) | `views/export-all/Page.tsx` | **none** |

### Editor

| Feature | Where | Covered? |
|---|---|---|
| 7 drawing tools (pencil, brush, line, rect, ellipse, fill, selection) | `lib/drawing.ts` | covered — 75 |
| Selection copy/cut/paste/delete/move | same | covered |
| Transforms: rotate, shift, resize with anchor, invert, flip, clear, fill, center, scale, batch | `lib/transforms.ts` | covered — 121 |
| Similar-characters finder | `lib/similarity.ts` | covered — 22 |
| Colour presets (9) | `lib/data/colorPresets.ts` | covered — 8 |
| CRT effects: scanlines, bloom, PAL/NTSC aspect | `lib/data/crtSettings.ts` | covered — 4; panel **none** |
| Overlay/compare: stretch, pixel, side-by-side | `views/edit/` | **none** |
| Pixel grid canvas | `components/editor/PixelGrid.tsx` | **none** |
| Editor canvas | `views/edit/components/EditorCanvas.tsx` | **none** |
| Drawing/transform toolbars | `views/edit/components/` | **none** |
| 14 editor modals | `views/edit/modals/` | 3 of 14 |
| Autosave 30 s + `beforeunload` + recovery | `hooks/useAutoSave.ts` | covered — 42 |
| Snapshots, max 10 | `hooks/useSnapshots.ts` | partial — 2 |
| Undo/redo, labelled history, jump-to-index, batching | `useCharacterEditor` | partial — 3 |
| 40+ keyboard shortcuts across 7 contexts | `hooks/useKeyboardShortcuts.ts` | partial — 3 |

The shortcut table has deliberate collisions resolved by context — `S` is
shift-down in the Editor context and the selection tool in the Drawing
context; `R`, `D`, `C`, `V`, `I`, `N` likewise. Three tests do not cover that.

### Library

| Feature | Where | Covered? |
|---|---|---|
| Filters: width, height, count, manufacturer, system, chip, locale, tags, source, pinned, origin | `lib/library/filters.ts` | covered — 150 |
| 13 sort fields + direction | same | covered |
| Pagination 20/50/100/all, persisted | `@/core/lib/pagination` | covered (core) |
| Selection mode, bulk delete | `hooks/useSelectionMode.ts` | covered — 38 |
| Grid/list, cards, filters chrome | `components/library/` | **none** — 4 files |
| 117 built-in sets, read-only | `lib/data/builtinCharsets.json` | partial |
| 13-step onboarding tour | `lib/onboarding/steps.ts` | **none** |
| Tips overlay | `lib/tips/content.ts` | **none** |
| Owner-mode Export All button | `LibraryPageLayout` | **none** |

### Storage

`memoryStorage` 119, `vfsCharacterSetStorage` 47, `sharing` 36, `vfsMapping`
27, `migrations` 9, `storage` 7 — **well covered**.
Untested: `localStorageCharacterSetStorage.ts`, `seedCharacterSets.ts`,
`snapshots.ts`. Note that `createCharacterSetStorage`'s localStorage fallback
is reachable only from tests — the live pages are VFS-backed.

## 5. Gaps by layer

### Unit

**The six untested exporters.** `png.ts`, `pngMulti.ts`, `referenceSheet.ts`,
`referenceSheetMulti.ts`, `jsonExport.ts`, `sourceCodeMulti.ts` are all at
zero, and they are pure functions producing deterministic bytes — the easiest
high-value tests in this plan. The PNG exporter embeds grid metadata that the
image importer reads back, so a **round-trip property test** (export → import →
identical character data) is both cheap and strong.

**BDF and PSF importers.** Three tests each for two real file formats, and both
carry a known padding defect (§7). Worth proper fixtures.

**Nine untested hooks.** `useCharacterCRUD`, `useCharacterSelection`,
`useCharacterTransforms`, `useDrawingTools`, `useEditorModals`,
`useExportWizard`, `useImportWizardState`, `useNotes`. `useExportWizard` is the
largest and drives the whole [rom-export](rom-export.md) wizard including its
URL state.

**The keyboard shortcut map.** 40+ bindings across 7 contexts with deliberate
collisions, covered by 3 tests. A table-driven test asserting each context
resolves each key correctly would be short and would pin the collisions.

**Components and views.** 80 files at zero. Order by user value: `PixelGrid`
and `EditorCanvas` first (the thing the tool *is*), then the drawing and
transform toolbars, then the 11 untested modals, then the library chrome, then
the import wizard steps.

### End-to-end

41 tests already, the most of any tool. Genuine remaining gaps:

- **BDF and PSF import** end to end — the two formats with the thinnest unit
  coverage and a known defect.
- **PDF reference sheet export** — never exercised anywhere.
- **The overlay/compare mode**, including side-by-side auto zoom-to-fit.
- **Owner-mode Export All.**
- **Snapshot capacity** — hitting the 10-snapshot cap and its refusal message.

### Visual

241 baselines across 24 tests is already the largest suite. Rather than adding,
consider whether it is *too* large: 23 distinct screenshots × 11 projects is a
lot of surface for a suite that cannot run in CI. Any addition should earn its
place. The genuine gaps are the CRT effects panel at non-default settings and
the overlay/compare modes.

## 6. Blockers

None specific. Repo-wide blockers in [README.md](README.md) apply — note that
this tool owns the largest visual baseline set, all macOS-only.

## 7. Known defects worth a regression test

From `docs/follow-ups.md`:

- **PSF and BDF importers hardcode `padding: "left"`**, disagreeing with
  `createDefaultConfig` and the text importer, which use `"right"`.
  Re-exporting a non-multiple-of-8-wide PSF shifts bits. A round-trip test
  would catch this and currently nothing does.
- **Import allocations are driven by untrusted headers.** The image importer
  caps file size but not decoded dimensions.
- **`views/import/image/Page.tsx:221` leaks an object URL** — no
  `revokeObjectURL`.
- **`useCharacterEditor.updateState` deep-clones the whole editor state per
  update** — roughly 37 ms per pointer-move and ~2 MB per history entry on the
  largest built-in set. A performance test would be unusual here, but a test
  asserting history entry count during a drag (batching) is not.
- **`multiValidation.ts:217` shows a wrong warning for `padShorter: false`** —
  "Output may have gaps" when the output is zero-filled.
- **The two JSON export shapes collide and neither has an importer** —
  `jsonExport.ts` writes `version: "1.0"`, `export-all` writes `version: 1`.
- `lib/data/externalSources.ts` ships an empty list; `getDefaultCharacterSets`
  and `isBuiltInCharacterSet` in `lib/defaults.ts` are dead.

## 8. Done when

- [ ] All six untested exporters have suites; `lib/exports/` is above 90 %.
- [ ] A PNG export → import round-trip property test exists.
- [ ] BDF and PSF have real fixtures, and the padding defect is pinned by a
      failing-or-fixed test rather than left implicit.
- [ ] The nine untested hooks are covered; `hooks/` is above 70 % (from 20.1 %).
- [ ] `PixelGrid` and `EditorCanvas` render in tests.
- [ ] `components/` is above 50 % (from 7.7 %) and `views/` above 30 % (from 4.8 %).
- [ ] The keyboard map is table-driven-tested including the context collisions.
- [ ] Tool overall is above 60 % statements (from 29.6 %).
- [ ] `npm run typecheck && npm run lint` clean.
