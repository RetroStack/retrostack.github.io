# Core: editor shell, library shell and shared components — test plan

Read [README.md](README.md) first for the shared conventions and blockers.

## 1. What this covers

The shared machinery every tool is built from:

- `src/core/editor/` — the editor shell: responsive layout, document header,
  history slider, status bar, toolbar buttons, `useHistoryBase`.
- `src/core/library/` — the library shell: page layout, cards, filters, sort,
  pagination, selection mode.
- `src/core/components/` — 59 shared UI primitives.
- `src/core/hooks/` — 26 shared hooks.
- `src/core/lib/` — 41 shared utilities.

**A regression here is repo-wide.** Every tool renders these, so one broken
component breaks thirteen tools at once. That is the argument for treating this
area as higher priority than its coverage number alone suggests.

## 2. How to work on this

```bash
npx jest src/core/editor src/core/library src/core/components src/core/hooks src/core/lib
npx jest src/core --coverage
```

There is no dedicated e2e spec; these surfaces are exercised through every
tool's spec. A component regression will show up as a confusing failure in an
unrelated tool, which is precisely why unit coverage matters more here.

## 3. Coverage baseline

Measured 2026-08-30.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/core/editor` | 14 | 0 | **98.8** | 96.6 | 100.0 | 100.0 |
| `src/core/lib` | 41 | 1 | 88.2 | 84.9 | 78.4 | 88.2 |
| `src/core/hooks` | 26 | 1 | 84.5 | 84.4 | 82.6 | 86.0 |
| `src/core/library` | 15 | **10** | 68.4 | **23.8** | 56.5 | 69.6 |
| `src/core/components` | 59 | 15 | 55.7 | 40.6 | 41.2 | 56.7 |

The editor shell is the best-covered area in the repo. The library shell has
the **worst branch coverage anywhere at 23.8 %** — its hooks are tested and
its 10 presentational files are not. Shared components are the largest gap by
file count.

### Components at zero

`Card.tsx`, `MultiSelectDropdown.tsx`, `OnboardingTour.tsx`,
`PullUpDrawer.tsx`, `SelectionModeBar.tsx`, `Slider.tsx`, `TabbedPanel.tsx`,
`ToolPageWrapper.tsx`, and all 3 files of `SnapshotsModal/`.

### Components barely covered

`BottomSheet.tsx` 7.4 %, `wizard/` 16.7 %, `TagInput.tsx` 28.2 %,
`Tooltip.tsx` 35.6 %, `OverflowMenu.tsx` 51.6 %, `icons/` 68.4 % statements
but **14.3 % branches**.

## 4. Feature inventory

### Editor shell — `src/core/editor/`

| Feature | Covered? |
|---|---|
| `EditorPageLayout` routing to large/small at 1024 px | covered — 32 |
| `LargeScreenEditorLayout` (header, sidebars, slider, status bar) | covered — 44 |
| `SmallScreenEditorLayout` (compact header, bottom sheets, FAB) | covered — 45 |
| `EditorDocumentHeader` incl. unsaved-changes guard | covered — 46 |
| `EditorHistorySlider` — drag, tooltips, keyboard, counter, clear, compact | covered — 51 |
| `EditorStatusBar` three slots | covered — 7 |
| `ToolbarButton` — tooltip, shortcut hint, active state, 4 positions, rich preview | covered — 29 |
| `useHistoryBase` — undo/redo, jump, batching, `maxHistory` truncation | covered — 80 |
| `useEditorDocumentActions` — action catalogue, groups, overrides, hidden | covered — 24 |
| `documentActions` catalogue | covered — 60 |

Essentially complete. Guard it rather than extend it.

### Library shell — `src/core/library/`

| Feature | Where | Covered? |
|---|---|---|
| `useLibraryPageState` — view mode, selection mode, modal state | covered — 27 |
| `useLibraryItemActions` — delete, rename, metadata, pin, toasts | covered — 19 |
| `useLibrarySortPagination` — persisted sort/direction/page size, **page reset on filter change** | covered — 16 |
| `LibraryPageLayout` — header actions, owner-mode Export, drag-drop config | covered — 21 |
| `LibraryGridBase`, empty-results, error | **none** |
| `LibraryCardBase`, `LibraryCardCompactBase`, `LibraryCardEmptyBase` | **none** |
| `LibraryFiltersBase` | **none** |
| `SortControls`, `ViewModeToggle`, `PaginationControls`, `SelectionModeControls` | **none** |
| `DeleteConfirmModal`, `DeleteMultipleConfirmModal`, `RenameModal` | **none** |

Ten presentational files at zero is where the 23.8 % branch figure comes from.

### Shared hooks — `src/core/hooks/`

Well covered: `useKeyboardShortcuts` 90, `useGridKeyboardNavigation` 66,
`useKeyboardShortcutsBase` 66, `useAutoSaveBase` 55, `useTipsOverlay` 51,
`useFocusTrap` 42, `useDragSelect` 39, `useSnapshotsBase` 39, `useTheme` 36,
`useOwnerMode` 32, `useMediaQuery` 31, `useOutsideClick` 30.

**Untested:** `useEditorReturn.ts`, `useZoomPan.ts`, `useFileDrop.ts`.
`useZoomPan` is the notable one — it is used by the GAL chip-internals viewer
and the logic simulator canvas, both of which are themselves untested, so the
zoom/pan behaviour of two tools rests on nothing.

### Shared lib — `src/core/lib/`

Well covered: `drawing/algorithms` 116, `filters/utils` 95,
`storage/corruption` 74, `filters/searchUtils` 72, `grid/transforms` 73,
`pagination/paginationUtils` 73, `storage/sharingUtils` 69.

**Untested:** `constants.ts`, `reference/{systems,systemsData}.ts`,
`filters/filterOptions.ts`, `storage/{keys,entityStorageInterface,
localStorageEntityStorage,snapshotInterfaces,localStorageSnapshotStorage}.ts`,
`storage/migrations/characterSets.ts`, `rom/codec.ts`, `toolConfig/`.

`rom/codec.ts` is the shared ROM codec used by the character editor's import
and export paths — untested directly, though exercised through them.

### Cross-cutting behaviours

| Feature | Where | Covered? |
|---|---|---|
| Autosave: interval while dirty, save on unload, recovery on mount | `useAutoSaveBase` | covered — 55 |
| Snapshots: max 10, capacity refusal message, IndexedDB with localStorage fallback | `useSnapshotsBase`, `storage/snapshotUtils` | covered — 39 + 40 |
| Database corruption dialog — **no cancel, Escape and backdrop do not dismiss** | `dialogs/DatabaseCorruptionDialog.tsx` | covered — 4 |
| `triggerDownload` as the only download site, enforced by a grep test | `lib/download.ts` + `download-sites.test.ts` | covered |
| Share URL length status driving every ShareModal's "too long" state | `storage/sharingUtils.ts` | covered — 69 |
| Owner mode, cross-tab sync via `storage` event | `useOwnerMode` | covered — 32 |

## 5. Gaps by layer

### Unit

**The ten library presentational files.** They carry the worst branch coverage
in the repo and are rendered by three tools. Cards have empty, error,
compact and selected states; filters have expanded and collapsed; pagination
has first/last/single-page edges. All cheap, all currently unasserted.

**The eight components at zero.** Prioritise by blast radius:
`MultiSelectDropdown` (used across every library's filters),
`OnboardingTour` (13-step tours in two tools, and it auto-opens on a first
visit — which is why every e2e spec has to suppress it), `TabbedPanel`,
`SelectionModeBar`, `PullUpDrawer` and `BottomSheet` (7.4 %) which are the
entire small-screen strategy.

**`SnapshotsModal/` — all three files at zero, and zero consumers**, because of
the type collision in §7. Decide before writing tests: fix the collision and
adopt it, or delete it. Testing dead code is worse than either.

**`Tooltip.tsx` at 35.6 %** — it portals, positions in four directions and is
used everywhere.

**`icons/` at 14.3 % branches** — the branches are size and variant props.
Cheap to close.

**The three untested hooks**, `useZoomPan` first.

**`rom/codec.ts`** deserves direct tests rather than coverage borrowed from the
character editor.

### End-to-end

Nothing specific. These surfaces are covered incidentally by every tool's spec,
which is exactly the problem — a shared-component regression surfaces as an
unrelated tool's failure.

### Visual

Consider a single `e2e/visual-core-components.spec.ts` (new) rendering the shared
primitives in both themes, as a gallery. `src/dev/component-showcase/` already
exists for this and has **zero tests**; pointing a visual spec at it would give
broad shared-component coverage from one baseline set. Weigh that against the
macOS-only constraint before adding.

## 6. Blockers

None. Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

From `docs/follow-ups.md` §1 and §4:

- **Two incompatible `SnapshotBase` types.** `core/lib/storage/snapshotInterfaces.ts`
  declares `createdAt: number`; `core/components/SnapshotsModal/types.ts`
  declares `string | Date`. No snapshot satisfies both, so the shared modal has
  no consumers and each tool ships its own. Resolve before testing.
- **`createCharacterSetStorage`'s localStorage fallback is unreachable** from
  the live pages, which are VFS-backed. It is only reached from tests.
- Mention, do not delete, per the repo's convention on dead code.

## 8. Done when

- [ ] `src/core/library` branch coverage is above 60 % (from 23.8 %) and no
      file is at zero.
- [ ] No `src/core/components` file is at zero; the directory is above 75 %
      statements (from 55.7 %).
- [ ] `BottomSheet` and `PullUpDrawer` are properly covered — the small-screen
      strategy rests on them.
- [ ] `useZoomPan`, `useFileDrop` and `useEditorReturn` are covered.
- [ ] `rom/codec.ts` has direct tests.
- [ ] The `SnapshotBase` collision is resolved one way or the other.
- [ ] `src/core/editor` stays at or above 98 % — do not regress the best area
      in the repo.
- [ ] `npm run typecheck && npm run lint` clean.
