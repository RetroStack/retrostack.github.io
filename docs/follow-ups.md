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

- **Visual baselines are macOS-only.** All 99 committed snapshots under
  `e2e/*-snapshots/` carry a `-darwin` suffix, so the visual suite cannot run on
  `ubuntu-latest`. CI deliberately excludes it, with the reason recorded in
  `.github/workflows/ci.yml`. Generating Linux baselines would let it run.
- **`test:visual` now covers 24 tests it never did.** The glob was fixed, so
  `e2e/visual-character-editor.spec.ts` and its 44 baselines are reachable for
  the first time. Those baselines have never been verified by that script and
  may need regenerating on first run.
- **End-to-end tests never exercise the shipped artifact.**
  `playwright.config.ts` has no `webServer` block and `baseURL` points at
  `localhost:3000`, so every test runs against `next dev`. Production is a
  static export with `trailingSlash: true` and a service worker in front — none
  of which is covered.
- **No coverage threshold.** `collectCoverageFrom` is configured but
  `coverageThreshold` is not, so `npm run test:coverage` passes at any coverage
  level. CLAUDE.md states targets of >90% for pure functions, >80% for hooks and
  >70% for components. Set the threshold once actual coverage is measured, or CI
  breaks immediately.

---

## 6. Known defects not yet fixed

- **`jspdf` has a critical advisory.** `npm audit` reports 15 vulnerabilities;
  `jspdf` is a direct production dependency with a **critical** finding. Not
  upgraded here because it would change PDF export behaviour and needs its own
  verification. Fifteen advisories total predate this work.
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
