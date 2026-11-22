# Changelog

One entry per plan, newest first.

## 0.3.0 - 5 December 2026 - Test harness diagnosis links

- A KiCad Viewer link can colour every part by a diagnosis: suspect red, undecided orange,
  partly tested yellow, not tested outlined yellow, good green, not reached grey. A legend
  counts them and lists the suspects; a click shows one in both views.
- Marks travel in the viewer's own address as `mark=suspect:Z19,Z20`, survive every change of
  view, and agents set and read them with `kicad_set_view`.
- The TRS-80 Model I Expansion Interface Rev D is hosted in the KiCad Viewer and listed on the
  TRS-80 Model I page.
- https://retrostack.github.io/h/ is the harness's short link; without a diagnosis it opens the
  harness's user guide.

## 0.2.0 - 21 November 2026 - Codebase sweep

A twelve-dimension sweep of the whole repository: dead code, documentation,
messages, duplication, structure, bugs, logging, UI usability, inconsistencies,
support, partly built features and security. It lands phase by phase; each
phase adds its line here.

### Phase 1 - Data integrity: the file system, the shared database and recovery

- A save that could not be stored is now reported as failed. A write whose
  commit the browser refuses - a full disk, most often - rejects with the
  reason instead of resolving, and stays in the journal for the next start even
  when a later write succeeds.
- Saving a file or a character set keeps its notes. A note added or deleted
  while a set was open is no longer undone by the next save.
- Bundled content still seeds when a file of the user's holds one of its names;
  the taken paths are reported instead of stopping the rest.
- The character library still opens, and still lists the user's sets, when the
  bundled sets or the tool's folder could not be stored.
