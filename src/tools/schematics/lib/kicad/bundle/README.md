# Project bundle format (version 1)

The importer (`npm run schematics:import`, see `scripts/schematics/README.md`) turns a KiCad project into plain JSON that the viewer loads. Everything under `generated/` is rewritten by each import; nothing else in the project folder is touched.

```
public/data/schematics/index.json                list of projects
public/data/schematics/<id>/generated/
  project.json                                   what was imported and how the files fit together
  lib-symbols.json                               library symbols of all sheets
  sheets/<slug>.json                             one file per .kicad_sch
  netlist.json                                   nets, and the net of every schematic item
  board.json                                     the board, when the project has one
  crossref.json                                  schematic nets against board nets
  import-report.json                             what was skipped or found wrong
public/data/schematics/<id>/annotations/         notes, captures and images (never written by the importer)
```

## Conventions

- **Units and axes.** Lengths are millimetres. Y points down, as in KiCad's files, and library symbols are already flipped to Y down. Angles are degrees as KiCad stores them.
- **Numbers.** Schematic files keep 4 decimals (KiCad's 100 nm schematic grid) and the board keeps 6 (1 nm). `-0` is written as `0`.
- **Layout.** Each top-level key sits on its own line. Top-level lists and maps of records print one record per line, so diffs stay readable.
- **Reproducibility.** The same sources always give the same bytes: LF line endings, a final newline, no timestamps. Provenance is the source (git repository and commit, or a directory name) plus a SHA-256 of every input file.
- **Version check.** Every file starts with `"formatVersion": 1` and a `"kind"`. The viewer refuses any other version and asks for a re-import.

The TypeScript types in `bundleFormat.ts` (next to this file) define each file exactly. The parsed models they carry are `SchematicFile` (`src/tools/schematics/lib/kicad/schematic/schematicTypes.ts`) and `Board` (`src/tools/schematics/lib/kicad/board/boardTypes.ts`).

## index.json

`public/data/schematics/index.json` lists the imported projects, sorted by id. Each entry has `id`, `name`, the root sheet's `title` and `revision`, `source` and `stats`, as in project.json. Each import adds or replaces its own entry.

## project.json

| Key | Content |
|---|---|
| `id`, `name` | Project id (folder name) and KiCad project name. |
| `source` | `{ "kind": "git", "repository", "commit", "path", "license" }` or `{ "kind": "directory", "name" }`. `license` is optional: the SPDX expression the repository gives the design under. A reader takes it through `licenseText`, which gives nothing for text that is not an expression. |
| `files` | Every input file: `path`, `sha256`, `kind` (project, schematic, board, drawing-sheet), and the file's format `version` and `generator` where it has them. |
| `settings` | The `.kicad_pro` values the viewer needs: text variables, schematic drawing settings, net classes, unit naming. `netClassPatterns` lists which nets a class is for, in the order they are tried, as far as the last entry that names a class other than Default; a project with no such entry has no list. |
| `drawingSheet` | The parsed drawing sheet (the project's `.kicad_wks`, else KiCad's default). |
| `sheets` | Each schematic file and the slug of its `sheets/<slug>.json`. |
| `instances` | Sheet instances in page order. Each has its KIID `path` (root uuid, then sheet uuids), `humanPath` (as in net names, e.g. `/Video/Video Latch/`), `name`, `file`, `page` and `depth`. A file used by two sheet symbols appears as two instances. |
| `board` | The board file name, when there is one. |
| `stats` | Counts of sheets, symbols, nets, footprints, tracks and so on. |

## lib-symbols.json and sheets/<slug>.json

`lib-symbols.json` holds `symbols`: library symbols by id. Identical copies from different sheets are stored once under the symbol's own name. Differing versions of the same name get `~2`, `~3` and so on.

Each `sheets/<slug>.json` is one parsed schematic file: placed symbols with their per-instance references and units, wires, buses, bus entries, junctions, no-connects, labels, texts, text boxes, tables (cells row by row with their spans, and which border and separator lines to draw), shapes, images (each a base64 PNG with its place and scale), sheet symbols, paper and title block. Its `libSymbols` maps the file's own symbol keys to ids in `lib-symbols.json`. `skipped` counts tokens the parser did not import, and an image that is no PNG with a size, which cannot be drawn.

## netlist.json

`nets` lists the schematic's nets as KiCad names them, sorted like KiCad's netlist. Unnamed nets for undriven wiring (a bare wire, pins of unannotated parts) come after them, so every drawn item can be highlighted.

| Net key | Content |
|---|---|
| `id` | Index into `nets`. |
| `name` | KiCad's net name, escaped as KiCad escapes it (`/` inside a name is `{slash}`). Empty for undriven wiring. |
| `nodes` | Pins as KiCad's board netlist lists them, without power symbols or parts off the board. Each node has `ref`, `pin`, `pinFunction` (when the pin has a name), `pinType` (with `+no_connect` where KiCad adds it), `unit`, `sheet` (instance path) and `symbol` (placed symbol uuid). |
| `sheets` | Instance paths the net appears on, in page order. |
| `members` | For buses only: ids of the member nets. |

`items` maps each sheet instance path to the net id of every item key on that instance. `busItems` lists, per instance, the keys of items that carry a bus. Keys:

| Key | Item |
|---|---|
| `w:<uuid>`, `b:<uuid>` | Wire, bus. |
| `be:<uuid>` | Bus entry. |
| `j:<uuid>`, `nc:<uuid>` | Junction, no-connect flag. |
| `l:<uuid>` | Label of any kind. |
| `sp:<uuid>` | Sheet pin. |
| `p:<symbol uuid>/<pin number>` | Symbol pin. |

An item without a uuid uses `#<index>` in place of the uuid, where the index is its position in its list in the file.

## board.json

The parsed board: layers, nets (index 0 is the unconnected net), footprints with pads, tracks, arcs, vias, zones with their filled polygons, graphics, texts and dimensions. Footprint children keep KiCad's convention: positions relative to the footprint, angles absolute. Back-side footprints are stored already flipped. Pads, tracks, vias and zones refer to nets by index into `nets`.

## crossref.json

| Key | Content |
|---|---|
| `pads` | `"REF:PIN"` → board net index of that pin's pad, or -1 when the footprint has no such pad. |
| `schToPcb` | Per schematic net id: board net indices on its pads, most shared pads first. 0 marks pads without a net. |
| `pcbToSch` | Per board net index: schematic net ids on its pads. |
| `issues` | `missing-footprint`, `extra-footprint`, `missing-pad`, `split` (a schematic net spread over several board nets) and `merge` (a board net joining several schematic nets). |

When a schematic net maps one to one onto a board net, the viewer shows the board's name. The two differ only where KiCad's own naming depends on internal order.

## import-report.json

`warnings` (text: a missing board or drawing sheet, a project file with no settings, a net class pattern written as a regular expression that matched no net), `skipped` (per source file, tokens not imported with counts), `hierarchy` (missing or recursive sheet files), `crossref` (the cross-reference issues) and, when the project has annotations, `annotations`: how many were checked and the `orphans`, anchors that no longer fit the design (`id`, `anchor`, `channel` for a capture, and the `reason`).

## Annotations

`public/data/schematics/<id>/annotations/` holds what is recorded about a project beyond its KiCad files. Imports never write it. They re-check its anchors and list the ones that no longer fit in the import report.

```
annotations/index.json        the notes, captures and images
annotations/captures/*.json   oscilloscope captures (see src/tools/schematics/lib/scope/README.md)
annotations/images/*          pictures such as scope screenshots
```

`index.json` has `"formatVersion": 1`, `"kind": "annotations"` and `items`. Every item has an `id` (lowercase letters, digits and dashes, unique in the project), a `kind`, a `title`, and optionally `text` and a `date` (YYYY-MM-DD).

| Kind | Further keys |
|---|---|
| `note` | `anchors` |
| `image` | `anchors`, `image` (path inside annotations/), `provenance` |
| `waveform` | `capture` (path inside annotations/), `provenance`, `channels`: each `{ "name": "C1", "anchor": … }` |

An **anchor** is a pin, `{ "ref": "Z40", "pin": "6" }`, or a net, `{ "net": "/CPU/ZCLK" }`. Pins are the better anchor: they survive renamed nets and net names that KiCad derives. A pin is looked up in the schematic, then on the board (for pads only the board has). A net name matches a schematic net, else a board net. A capture's anchors live on its channels only, so each probe says where it was.

`provenance` is `measured` for data from real hardware and `synthetic` for made-up examples. The viewer marks synthetic data on screen.
