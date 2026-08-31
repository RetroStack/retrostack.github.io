# Files — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
The filesystem underneath has its own plan: [core-vfs.md](core-vfs.md).

## 1. What this covers

`/tools/files` — a browser over the virtual filesystem every tool saves into.
Source root `src/tools/files/`. Four source files, one of which is the page.

Two modes: **browse** (folder tree + file list + details rail) and **search**
(flat list across every folder, triggered by any query or type filter).

## 2. How to work on this

```bash
npx jest src/tools/files                                # 1 suite, 20 tests
npx jest src/core/vfs                                   # the filesystem itself
npx playwright test e2e/pages.spec.ts --project=chromium
```

The page accepts an injected `fs` prop specifically so tests can supply a
`MemoryBackend` filesystem. Use it rather than mocking.

## 3. Coverage baseline

Measured 2026-08-30. **86.5 % statements** across 4 files — one of the
best-covered tools, largely because it is small and its page test is thorough.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/tools/files` | 4 | 0 | 86.5 | 79.3 | 84.6 | 89.0 |

`views/Page.tsx` has 20 tests. `views/components/FileDetails.tsx`,
`FilesSearchBar.tsx` and `NameModal.tsx` have no direct tests of their own,
though they are reached through the page.

## 4. Feature inventory

| Feature | Where | Layer | Covered? |
|---|---|---|---|
| Browse mode: folder tree + breadcrumbs + file list | `VfsBrowserPanes` (core) | unit | partial |
| Lazy folder-tree expansion per branch | `FolderTree` (core) | unit | covered (core — 11) |
| A folder with nothing in it shows no disclosure arrow | same | unit | partial |
| Search mode triggered by query or type filter | `FilesSearchBar.tsx` | unit | partial |
| Flat search across every folder, `updatedAt` desc, limit 200 | `views/Page.tsx` | unit | partial |
| "N matches across every folder" header, `showPath` on rows | same | unit | **none** |
| New folder | `NameModal.tsx` | unit | partial |
| Rename (disabled on built-ins) | same | unit | partial |
| Delete, recursive for folders with distinct copy | `ConfirmDialog` | unit | partial |
| Open — disabled with a tooltip when no tool opens the type | `FileDetails.tsx` | unit | **none** |
| Download | same | unit | **none** |
| Pin / unpin | same | unit | **none** |
| Lock / unlock (disabled on built-ins: "already protected") | same | unit | **none** |
| Details rows: Kind, Size, Modified, Source, Locked | same | unit | **none** |
| Storage meter: exact VFS bytes *and* origin estimate, separately labelled | `StorageMeter` (core) | unit | covered (core — 18) |
| Meter degrades where `navigator.storage.estimate()` is absent | same | unit | covered (core) |
| Double-click / Enter activates: folder navigates, file opens in its tool | `views/Page.tsx` | unit | partial |
| No tool for the type → info toast | same | unit | **none** |
| Filesystem-open failure replaces the page with an error + Try again | same | unit | **none** |

**Deliberately absent:** no multi-select, no drag-to-move, no copy/duplicate.
`FileSystem.move` and `.copy` exist but the page does not expose them. Rows
rather than cards, because a preview needs `meta` and `list()` does not return
it.

## 5. Gaps by layer

### Unit

**The three untested components.** `FileDetails.tsx` carries every per-file
action and all of its disabled states — the built-in protections especially,
where Lock and Rename and Delete must each be refused with the right reason.
That is the densest untested logic in the tool.

**The error state.** A filesystem that cannot open replaces the whole page,
including the "Private browsing and blocked site data both prevent the app from
storing files" line and a Try again button. Untested, and it is the path a user
in a private window actually hits.

**The no-tool-for-this-type toast**, and the Open button's disabled tooltip —
both driven by the file type registry, which is well tested on its own (32
tests) but never asserted through this UI.

**Search-mode transitions.** Entering search from a type filter alone, from a
query alone, and leaving it, with the result header and `showPath` behaviour.

### End-to-end

The tool has no dedicated spec. Worth adding a new `e2e/files.spec.ts`: create a
folder, save a document from another tool into it, find it in the browser,
rename it, open it back into its tool, and confirm a built-in refuses deletion.
That last one is the integration between this tool and every other one.

### Visual

None. Low priority — the page is two panes and a rail. If added, the error
state is the more valuable baseline than the populated one.

## 6. Blockers

None. Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

None recorded for this tool. The risk is in the filesystem underneath — see
[core-vfs.md](core-vfs.md), particularly the journal size ceiling, which means
a large ROM saved from another tool is **not crash-safe** and this page is
where the consequence would show.

## 8. Done when

- [ ] `FileDetails`, `FilesSearchBar` and `NameModal` have direct tests.
- [ ] Every built-in protection is asserted with its disabled reason.
- [ ] The filesystem-open error state is covered.
- [ ] Search-mode entry and exit are covered.
- [ ] `e2e/files.spec.ts` (new) covers a save-from-another-tool round trip.
- [ ] The tool stays above 85 % statements.
- [ ] `npm run typecheck && npm run lint` clean.
