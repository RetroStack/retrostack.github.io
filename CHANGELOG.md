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
