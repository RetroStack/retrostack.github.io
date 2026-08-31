# Core: virtual filesystem — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
The browser UI on top of this has its own plan: [files.md](files.md).

## 1. What this covers

`src/core/vfs/` — the virtual filesystem every tool saves into. Folders, files,
facets, metadata, notes, a journal for crash safety, and two backends
(IndexedDB in production, memory in tests).

**This is the only directory in the repo with an enforced coverage threshold**
(`jest.config.js`: 90/85/90/90 statements/branches/functions/lines, aggregated
over the directory). It is also the best-covered area. The work here is not
raising a number; it is covering the specific failure modes a filesystem has
that a percentage does not express.

## 2. How to work on this

```bash
npx jest src/core/vfs                                   # 28 suites, 593 tests
npx jest src/core/vfs --coverage                        # must stay above the threshold
```

Two suites — `memoryFileSystem.test.ts` and `indexedDbFileSystem.test.ts` —
declare **no tests of their own**. Both delegate to the shared
`fileSystemConformance.ts` suite, which runs the same contract against both
backends (the IndexedDB one against real `fake-indexeddb`). **Add contract
tests there**, not to one backend, so the two cannot diverge.

## 3. Coverage baseline

Measured 2026-08-30. **96.8 % statements**, no file at zero.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/core/vfs/components` | 10 | 0 | 97.4 | 97.2 | 95.5 | 98.3 |
| `src/core/vfs/lib` | 15 | 0 | 97.1 | 89.7 | 97.8 | 98.2 |
| `src/core/vfs/hooks` | 4 | 0 | 94.5 | 79.0 | 96.1 | 98.3 |

The weakest number is hooks branch coverage at 79.0 %.

## 4. Feature inventory

### The three invariants

Stated in `lib/FileSystem.ts` and each is a testable property:

| Invariant | Covered? |
|---|---|
| **Reads are synchronous**, answered from the in-memory index — no list surface needs a loading state | covered |
| **Writes are journaled first.** `writeFileSync` returns before the commit and is safe from a `pagehide` handler; reads see pending writes | covered — `journal` 24, `FileSystem.recovery` 17 |
| **Commits are serialised** — two saves of one file land in order | partial |

### Model

| Feature | Where | Covered? |
|---|---|---|
| A node stores its parent, not its path; paths are derived | `lib/records.ts` | covered — 18 |
| Folder rename propagates to every descendant in one record write | `lib/FileSystem.ts` | partial |
| Facets are scalars only, max 16, indexed for set intersection | `assertValidFacets` | covered |
| Meta is bulky, read only on open | `readMeta` | covered |
| `typeId` is authoritative; the extension is a hint | `lib/fileTypes.ts` | covered — 32 |
| `readOnly` (bundled) vs `locked` (user's own guard) | `lib/FileSystem.ts` | partial |
| `setUserMeta` succeeds on read-only nodes; `setMeta` is refused | same | partial |
| Payload encodings: bytes / text / json, native, never an envelope | `lib/types.ts` | covered |
| Case-folded name collisions | `lib/path.ts` `foldKey` | covered — 24 |

### Operations

Reads (sync): `exists`, `stat`, `statById`, `pathOf`, `list`, `search`,
`extensionsInUse`, `typeIdsInUse`. Reads (async): `readMeta`, `readMetaMany`,
`readFile`, `readFileById`, `readFilesMany`. Writes: `writeFile`,
`writeFileSync`. Folders: `createFolder`, `ensureFolder`. Structure: `rename`,
`move`, `copy`, `remove`. Metadata: `setLocked`, `setMeta`, `setFacets`,
`setTypeId`, `setUserMeta`. Seeding: `seedBuiltin`, `seedBuiltins`. Plus
`space()` and `subscribe()`.

`VfsIndex` has 38 tests and `VfsIndex.scale` 14 — indexing and paging are well
covered.

### Seeding

| Rule | Covered? |
|---|---|
| Seven type folders created on a brand-new filesystem | covered — `seed` 9 |
| Gated on a **localStorage flag**, not on whether the folders exist — a user who deletes `/Songs` does not get it back | partial |
| A name already taken by a file is tolerated; Save falls back to root | partial |
| `seedBuiltins` reports written / updated / unchanged | partial |
| `builtinVersion` staleness | partial |

### Change events

`created` / `updated` / `removed` / `moved` (carrying `fromPath`), so open
views refresh without polling. Partially covered.

### Shared UI

`OpenFileDialog` 9, `SaveFileDialog` 14, `DocumentFileBar` 11, `FolderTree` 11,
`VfsFileList` 16, `StorageMeter` 18, `VfsBreadcrumbs` 7, `FileTypeSelect` 11 —
all covered. `FileTypeIcon.tsx` and `VfsBrowserPanes.tsx` have no direct test.

`lib/folderMemory.ts` (13 tests) resolves the Save dialog's initial folder in
four fallbacks: the open document's folder, the tool's last save folder, the
type's default folder, then root.

## 5. Gaps by layer

The percentage is high, so these are specific properties rather than files.

### Unit

**Commit serialisation.** Two saves of one file must land in order. The
invariant is documented; assert it directly by issuing overlapping writes
against the memory backend and checking final content and event order.

**Journal replay after a simulated crash.** `FileSystem.recovery` has 17 tests;
extend to the case that matters most — a write journaled, the process killed
before commit, and `initialize()` replaying it.

**The journal size ceiling.** Entries above `VFS_JOURNAL_MAX_ENTRY_BYTES` are
committed asynchronously **without** a journal record, so they are not
crash-safe. localStorage is ~5 MB and bytes must be base64'd (+33 %), so a
16 MB ROM cannot be journaled. This is honest, documented, and the single most
consequential untested behaviour in the module.

**Read-only enforcement across every mutating call.** One test per mutator, and
specifically that `setUserMeta` still succeeds on a read-only node while
`setMeta` is refused — an asymmetry that is easy to break.

**Folder rename propagation** to descendant derived paths in one record write.

**Backend parity.** The conformance suite exists; make sure every new contract
test goes into it rather than into one backend.

**Hooks branch coverage** at 79 % is the weakest number here — the error and
empty branches of `useVfsDocument`, `useFileSystem`, `useVfsBrowser`,
`useVfsSpace`.

### End-to-end

Covered indirectly through every tool that saves. The one worth adding
explicitly is in [files.md](files.md): save from one tool, find and open in
another.

### Visual

Not applicable.

## 6. Blockers

None. Repo-wide blockers in [README.md](README.md) apply.

**Do not let the threshold slip.** This directory has the only enforced gate in
the repo; a change that drops it below 90/85/90/90 fails the build, which is
the point.

## 7. Known defects worth a regression test

- **The journal cannot protect large files** (above). Not a bug — a documented
  limit — but a test that pins where the boundary is would stop it moving
  silently.
- **Two incompatible `SnapshotBase` types** exist repo-wide
  (`core/lib/storage/snapshotInterfaces.ts` says `createdAt: number`,
  `core/components/SnapshotsModal/types.ts` says `string | Date`), which is why
  the shared `SnapshotsModal` has zero consumers. Recorded in
  `docs/follow-ups.md` §4. Adjacent to this module rather than in it — see
  [core-editor-library.md](core-editor-library.md).

## 8. Done when

- [ ] Commit serialisation is asserted directly.
- [ ] Journal replay after a simulated crash is covered, and the size ceiling
      is pinned.
- [ ] Read-only enforcement is asserted for every mutator, including the
      `setUserMeta` / `setMeta` asymmetry.
- [ ] Folder rename propagation is covered.
- [ ] Every new contract test lives in `fileSystemConformance.ts`.
- [ ] Hooks branch coverage is above 85 % (from 79.0 %).
- [ ] The directory still passes its 90/85/90/90 threshold.
