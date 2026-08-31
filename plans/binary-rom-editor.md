# Binary ROM Editor — test plan

Read [README.md](README.md) first for the shared conventions and blockers.

## 1. What this covers

`/tools/binary-rom-editor` — a hex editor for ROM files, with search,
checksums, a data inspector, bookmarks, character-ROM detection and a two-file
diff. Source root `src/tools/binary-editor/`. Five import formats, five export
formats.

## 2. How to work on this

```bash
npx jest src/tools/binary-editor                        # 36 suites, 607 tests
npx jest src/tools/binary-editor --coverage
npx playwright test e2e/binary-editor.spec.ts e2e/compare-layout.spec.ts \
  e2e/library-layout.spec.ts --project=chromium
npx playwright test e2e/visual-binary-editor.spec.ts --project=chromium
```

Existing specs to **extend, not duplicate**:

| File | Covers |
|---|---|
| `e2e/binary-editor.spec.ts` | 16: landing, edit view, hex cell selection, keyboard navigation, virtual scrolling, mobile |
| `e2e/compare-layout.spec.ts` | 1: the compare view fills its width |
| `e2e/visual-binary-editor.spec.ts` | 10 baselines incl. compare |

Fixture: `lib/__tests__/testUtils.ts`.

## 3. Coverage baseline

Measured 2026-08-30. Overall **55.4 % statements** across 80 files.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/tools/binary-editor/components` | 15 | 4 | 23.9 | 16.4 | 12.4 | 25.1 |
| `src/tools/binary-editor/views` | 20 | 5 | 28.6 | 22.6 | 17.1 | 29.7 |
| `src/tools/binary-editor/hooks` | 11 | **0** | 70.6 | 53.1 | 61.0 | 72.9 |
| `src/tools/binary-editor/lib` | 34 | 5 | 70.7 | 61.6 | 61.2 | 71.9 |

The best-balanced tool in the repo — no hook is untested, and the split between
`lib/` and the UI is less extreme than elsewhere.

## 4. Feature inventory

### Editing and display

| Feature | Where | Covered? |
|---|---|---|
| Display modes: hex / binary / decimal / octal | `lib/formatting.ts` | covered — 44 |
| ASCII sidebar toggle, configurable bytes-per-row | view | **none** |
| Nibble-by-nibble hex entry | `HexCell.tsx` | partial |
| Selection: click, shift-range, select all | `hooks/useBinarySelection.ts` | covered — 42 |
| Cut / copy / paste / paste-and-insert / delete | `lib/utils/clipboard.ts` | covered — 34 |
| Virtualised grid, 5-row overscan | `hooks/useVirtualScroll.ts` | covered — 29 |
| Undo/redo over `useHistoryBase` | `hooks/useBinaryHistory.ts` | covered — 30 |
| Autosave 30 s, flush on unload | `hooks/useBinaryEditor.ts` | covered — 6 |
| Snapshots, max 10 | `hooks/useBinarySnapshots.ts` | partial — 4 |

### Analysis

| Feature | Where | Covered? |
|---|---|---|
| Hex pattern search | `lib/search/hexSearch.ts` | covered — 40 |
| ASCII text search | `textSearch.ts` | covered — 33 |
| Wildcard search | `wildcard.ts` | covered — 39 |
| Search history (max 20) | `hooks/useBinarySearch.ts` | **none** |
| Bookmarks: add/remove, next/prev | `hooks/useBookmarks.ts` | **none** |
| Data inspector: 18 numeric types, both endians, ASCII, UTF-8 | `hooks/useDataInspector.ts` | partial — 4 |
| Checksums: CRC-32, MD5, SHA-1/256/384/512, sum, XOR | `lib/analysis/checksum.ts` | covered — 42 |
| Checksum whole-file, region, verify-against-expected | `hooks/useChecksum.ts` | **none** |
| WebCrypto absence fallback | `isCryptoAvailable` | partial |
| Character-ROM detection: entropy, patterns, confidence | `lib/analysis/characterRom.ts` | covered — 32 |
| Cross-navigation to the character editor | `lib/utils/crossNavigation.ts` | covered — 3 |

### Import / export

| Format | Import | Export |
|---|---|---|
| Binary | auto-detect covered (7) | **`lib/export/formats.ts` untested** |
| Intel HEX | covered — 3 | covered — 4 |
| S-record (S19/S28/S37) | **none** — see §7 | **none** |
| C array | covered — 7 | covered — 6 |
| Assembly | covered — 2 | **none** |

Export page options — array name, data type (5 choices), element byte order,
assembly syntax, Intel-HEX record options, S-record variant, live preview,
copy-to-clipboard — are all untested; `views/export/Page.tsx` is at zero.

### Views

| View | Covered? |
|---|---|
| Library (filters: size ranges, date ranges, origin, tags, chip, locale, pinned) | `LibraryGrid` 4; filters **none** |
| Edit | 2 tests |
| Add wizard (3 steps, size presets, 5 fill patterns) | **none** |
| Import | **none** |
| Export | **none** |
| Compare (diff view, navigator, stats, two drop zones, swap) | 2 tests; `lib/diff/compare.ts` covered — 56 |
| Shared (`#` payload) | **none** |
| Character-ROM listing as pseudo-documents | covered — 8 |
| 5 built-in ROM templates | **none** |

### Modals

`SnapshotsModal`, `ShareModal` (3), `MetadataEditModal`, `SaveAsModal`,
`SearchModal`, `GoToOffsetModal` (1), `KeyboardShortcutsHelp` (3),
`ChecksumModal` (**dead — rendered nowhere**). Five of seven live modals are
untested.

### Keyboard

25 shortcuts, `code`-based so layout-independent. Only covered through
`KeyboardShortcutsHelp` rendering; `hooks/useKeyboardShortcuts.ts` is untested.

## 5. Gaps by layer

### Unit

**S-record import and export.** The only format with no tests on either side,
and it carries a real defect (§7).

**`lib/export/formats.ts`.** The export dispatcher is untested while three of
the five individual writers are.

**Four untested hooks** — `useChecksum`, `useBinarySearch`, `useBookmarks`,
`useKeyboardShortcuts`. All are thin wrappers over well-tested pure functions,
so these are cheap.

**The data inspector.** Four tests for 18 numeric types across two endiannesses.
A table-driven test over every type × endianness against a known byte buffer
would be one short file.

**Five untested modals**, the add wizard, and the import/export views.

### End-to-end

- **Import each of the five formats** end to end — only auto-detection is
  covered.
- **Export each format** with its options, and the clipboard copy.
- **The compare view as a workflow**: load two files, navigate diffs, swap.
- **Character-ROM detection → cross-navigation** into the character editor,
  which is the one genuine integration between two tools.
- **The 3 MB session-transfer ceiling** (§7) — its failure message.

### Visual

Ten baselines already, including compare. Adequate.

## 6. Blockers

None. Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

From `docs/follow-ups.md`:

- **S-record address overflow.** `lib/import/sRecord.ts:122` uses
  `(address << 8) | …`, which coerces to int32 — S3/S7 addresses at or above
  `0x80000000` come out **negative**, and the checksum still validates, so the
  file looks fine. This is the highest-value regression test in this plan.
- **The 3 MB session-transfer ceiling behind a 16 MB promise.** `MAX_FILE_SIZE`
  is 16 MB, but the landing-page → editor handoff base64s through
  `sessionStorage` (~5 MB quota), so `SESSION_TRANSFER_LIMIT` is 3 MB. The UI
  implies 16.
- **`ChecksumModal.tsx` is dead code** — rendered nowhere. Mention, do not
  delete.
- Sidebar panels are desktop-only; there are no small-screen bottom sheets yet.

## 8. Done when

- [ ] S-record import/export is covered and the int32 overflow is pinned.
- [ ] The 3 MB transfer ceiling is asserted, with its message.
- [ ] `lib/export/formats.ts` is covered.
- [ ] The four untested hooks are covered; `hooks/` is above 85 %.
- [ ] The data inspector has a table-driven type × endianness test.
- [ ] Five untested modals and the add wizard render in tests.
- [ ] `views/` is above 50 % (from 28.6 %), `components/` above 50 % (from 23.9 %).
- [ ] `npm run typecheck && npm run lint` clean.
