# KiCad Viewer

A read-only viewer for KiCad projects: the schematic, with all its hierarchical
sheets, and the PCB side by side in KiCad's own style. Clicking a pin, wire,
label, pad or track lights its whole net in both views, and the inspector lists
every pin on the selection, to copy or print. Notes and oscilloscope captures
attached to pins are shown where they were measured.

The tool is a port of the standalone KiCad viewer, with its internal structure
kept so the two can be diffed. The importer that builds the hosted projects
lives in `scripts/schematics/`; its README covers importing, goldens, notes and
captures.

## Routes

| Route | What it shows |
| --- | --- |
| `/tools/schematics/` | The library: every project file in this browser's files |
| `/tools/schematics/<id>/` | A hosted project, one static page each |
| `/tools/schematics/view/?file=<id>` | A project file opened from Files. A hosted one redirects to its own page |
| `/tools/schematics/import/` | Import a project from a `.zip`, a folder, a `.kicad_sch` by itself (with its `.kicad_pcb`), or a `.kicad.json` |
| `/h/` | A TRS-80 Model I Test Harness link: its board with each part marked, or the harness's user guide (see "Test harness links") |

The ids `view` and `import` are reserved, so no hosted project can take them.

## Project files

A project is a `.kicad.json` file (type `kicad-project`) in `/KiCad Projects`,
and comes in two kinds.

**Hosted.** The file is a read-only link:
`{ formatVersion: 1, kind: "kicad-project", bundle: { location: "hosted", projectId } }`.
The library seeds one for every hosted project when it opens. A card's details
come from `public/data/schematics/index.json`, never from the file.

**Embedded.** An imported project carries its whole bundle,
`bundle: { location: "embedded", entry, files }`, where `files` holds each
bundle file's stable-JSON text by its path. The title, revision and counts are
also stored as facets, so the library never reads the payload. Imported
projects have no notes or captures, so an imported copy of a hosted board never
shows the hosted board's notes.

**What the import takes.** A `.zip` (a KiCad archive, or a repository as GitHub
packs it), a folder, or a `.kicad_sch` by itself, with the `.kicad_pcb` of the
same name if it has one. A schematic by itself has no project file, so
`readProjectFiles` makes one up with no settings, and the import notes say that
KiCad's defaults are used. A KiCad 5 project (`.pro` and `.sch`) is not read:
the page says to open and save it in KiCad 6 or later.

The code:
- `lib/storage/projectDocument.ts` checks a file at the boundary and gives the
  viewer a `ProjectReader` for it.
- `lib/storage/projectFiles.ts` seeds the hosted links and saves imports.

## Using the viewer

**Views.** The schematic and the PCB sit side by side, with the inspector
below. Below the `lg` breakpoint they stack.
- Close a pane with its ✕ and bring it back from the header. The last open
  pane cannot close.
- Drag the separators to resize.
- On the board, text too small to read at the current zoom appears as you zoom
  in: pad numbers, net names, silkscreen and fab text.
- A schematic's embedded pictures are drawn under the wiring, at the size KiCad
  gives them: the PNG's own resolution, or 300 pixels per inch, times the
  picture's scale. A picture shows as an outline until it is decoded, and stays
  one where the browser cannot decode it. A picture may declare up to 4096 by
  4096 pixels, and a sheet's pictures twice that together: past either, a
  picture is not drawn, and the import notes say so.
- A text box inside a symbol is drawn with the symbol: its frame and fill in
  the symbol's colours, and its text wrapped to the box, upright however the
  symbol is turned or mirrored. The lines of a text that wraps are centred on
  each other there.
- Text variables are written out as KiCad writes them. A text on a symbol
  knows the symbol first (`${REFERENCE}`, `${VALUE}`, `${FOOTPRINT}`,
  `${DATASHEET}`, `${UNIT}` and its fields by name), then the sheet: its name,
  path and page, its title block, `${PROJECTNAME}`, and the project's own.
  `${CURRENT_DATE}` is the day the page is drawn on, by this computer's clock.
  A net's name is read the same way, the date left out.
- A pin whose symbol chose one of its alternates is drawn as that alternate:
  its name, and its graphic style and type, so an inverted alternate has its
  bubble and one that is not connected has its cross.
- Knockout text on the board is a box filled on the text's layer with the
  letters on it in the board's background colour. KiCad cuts the letters out
  of the box, so whatever lies under them shows through; the import notes
  count the texts drawn this way.
- Beside a global label, the pages its name is on: KiCad's intersheet
  references, where the project shows them, with its own-page, short-form,
  prefix and suffix settings. A page is written as the sheet's own page number.
- A net's wires, bus entries and junctions take the colour, widths and line
  style of the net's class, where they say nothing of their own. The class is
  the one a netclass flag on the net's wires names, or else that of the first
  pattern the net's name matches. A pattern is read with `*` and `?` and is
  never run as a regular expression; the import notes name one that is written
  as an expression and matched no net.

**Selecting.**
- A click on a pin, wire, label, junction, pad, via, track or zone selects its
  net.
- A click on a bus selects all its member nets.
- A click on a symbol body or footprint selects the part. A power symbol stands
  for its net.
- Shift+click adds to the selection, and Ctrl+click (Cmd+click on a Mac) adds or
  removes.
- A click on empty space clears the selection.

**Cross-probing.** Whatever you select lights up in both views, and the other
view follows.
- The schematic switches to the sheet with the most pins of the net.
- A click on a pin or pad goes further, as in KiCad: the other view shows that
  very pin, and the schematic opens the pin's own sheet.
- Each pane's bar has two icon toggles in its centre:
  - **Follow** brings picks from the other view into view.
  - **Zoom to fit** zooms to those picks, rather than only centring them.
- Searches, links and notes always bring their selection into view.

**Inspector.** Each selected net lists its pins:
- the reference and unit, the pin and its name, the type, the sheet;
- the board net, or why the pin has none.

A selected part shows its value, footprint and sheets, and what its symbols
mark it as: Do not populate, Excluded from BOM, Not on the board. A part marked
as not on the board is not reported as missing from it.

Click a row to show that pin. The row of the pin last shown is outlined and
scrolled into view. A banner points out where the board and schematic disagree.
**Copy** puts the list on the clipboard as tab-separated text, and **Print**
prints a report of it.

With nothing selected, the inspector shows **Import notes** where the import
had something to say: what it did not draw, sheets it could not follow, and
where the schematic and the board disagree. They are the lines the import page
shows once, read from the bundle's `import-report.json`.

**Sheets and layers.**
- **Sheets** sits right after the sheet path and opens the hierarchy navigator.
  Double-click a sheet symbol to enter it.
- **Layers** sits by the PCB pane's close button, on the side its list opens.
- **View back** (the icon after "PCB · Front") flips the board, as pcbnew does.

**Search.** Type a net name, a reference (`Z40`) or a pin (`Z40:6` or `Z40 6`).
What only the board has is found as well, and selected on the board's side: a
part with no symbol (listed as "board only"), and a board net that is not one
schematic net and no more (listed as "PCB"), such as one the board splits off.

**Notes and captures.** Pins with something recorded on them carry a marker in
both views: coloured like the scope channel for captures, white for notes.
Select the net or part to read them.

### Mouse, touch and keyboard

| Input | Action |
| --- | --- |
| Wheel | Zoom at the pointer; the picture sharpens once the wheel rests |
| Pinch | Zoom about the point between two fingers, and pan as they move together |
| Zoom in and Zoom out buttons (lower right of each view) | Zoom in or out at the centre |
| Drag | Pan |
| Click, Shift+click, Ctrl/Cmd+click | Select, add, add or remove |
| Double-click a sheet symbol | Enter the sheet |
| Alt+Backspace | Leave the sheet (schematic focused) |
| Home, or the Fit view button | Fit the view |
| Esc | Clear the selection |

### Links

The address bar always holds the current view, and every part of it is
optional. A project file's address keeps its `file=<id>` first.

| Parameter | Meaning |
| --- | --- |
| `sheet=/CPU/` | Schematic sheet, by its path |
| `select=net:/CPU/ZCLK` | Select a schematic net by name; repeat for several items |
| `select=pcb:/D6` | Select a board net by name |
| `select=ref:Z40` | Select a part |
| `pin=Z40:6` | Show this pin, and select its net if nothing else is selected |
| `mark=suspect:Z19,Z20` | Colour parts by a diagnosis state; references or runs (`Z1-18`) joined by commas, repeat for each state |
| `side=back` | View the board from the back |
| `hide=F.SilkS,B.SilkS` | Hidden board layers |
| `panes=schematic` | Open panes (`schematic`, `board`) |
| `panels=inspector,layers` | Open panels (`inspector`, `sheets`, `layers`) |
| `follow=board` | Panes that follow the other view |
| `fit=schematic` | Panes that zoom to fit what they follow |

For example, `/tools/schematics/trs80-model-i-g-e1/?select=ref:Z40&pin=Z40:6&side=back`.
Without `sheet`, a selection opens the sheet that shows it.

### Diagnosis marks

`mark` colours parts by what a diagnosis says of them, such as the TRS-80
Model I Test Harness's parts ledger. The states, in the harness's order, are
`suspect` (red, thick outline), `undecided` (orange, thick outline),
`not-tested` (yellow outline), `partly-tested` (yellow), `tested-good`,
`seen-working` and `by-eye` (green), and `not-reached` (grey); the schematic
draws them in darker tones (`lib/viewer/partMarks.ts`). A mark of an unknown
state is dropped, parts the design lacks are skipped, and a part named twice
takes the later state. Marks are not a selection: nothing follows them.

When marks are present, a legend over the board (or the schematic, with the
board closed) counts each state and lists the suspect and undecided parts; a
click selects one in both views. Hide folds the legend away, Clear removes
the marks. Agents set them with `kicad_set_view` (`marks`, `[]` clears) and
read them in the view that `kicad_get_project` reports.

### Test harness links

The TRS-80 Model I Test Harness shows its diagnosis of each board as a QR code
of a short link, and writes the same link into its serial log
(`lib/harness/harnessLink.ts`, `views/harness/Page.tsx`). Format v1:

```text
https://retrostack.github.io/h/?v=1&b=<g|k|i>&p=<part runs>&s=<states>
```

| Parameter | Meaning |
| --- | --- |
| `v` | The format's version: a positive whole number; 1 today |
| `b` | The board, permanently: `g` the Rev G main board (`trs80-model-i-g-e1`), `k` the ALPS keyboard (`trs80-model-i-keyboard-alps`), `i` the Expansion Interface Rev D (`trs80-model-i-expansion-interface-rev-d`). `a`, `d` and `e` are kept for main board revisions |
| `p` | The parts, in the harness's order and never sorted, as runs joined by `.`: `PREFIX FIRST[-LAST]`, an upper-case prefix, `LAST` above `FIRST`, at most 1000 parts in a run and 512 in a link, none twice |
| `s` | The states, two parts to a base64url character (`A-Z a-z 0-9 - _`): `state[2i] * 8 + state[2i + 1]`, exactly half the parts rounded up. An odd count pads the last character's low three bits, which are ignored |

The states are those of "Diagnosis marks", in their order: 0 suspect, 1
undecided, 2 not tested, 3 partly tested, 4 tested good, 5 seen working, 6 by
eye, 7 not reached. A readable link moves on, in place, to the board with only
the board pane open and every part marked, at the address the viewer itself
writes, so nothing rewrites it. A link with none of `v`, `b`, `p` and `s` is
the harness's Help code and goes to its user guide. A link this site cannot
read, or one from a newer harness (`v` above 1), says why in one sentence and
offers the board without the diagnosis. Unknown parameters are ignored.

Agents get the same result with `kicad_open_project` and then
`kicad_set_view` with `marks`. The harness's tests and these share three
vectors (`__tests__/harnessLink.test.ts`), and a drift test holds the parts of
the harness's five lists to the footprints of each committed `board.json`.

## Importing in the browser

The import page reads its input in `lib/import/readProjectFiles.ts`. It takes a
zip (through fflate), a folder, a `.kicad_sch` by itself, or a `.kicad.json`
downloaded from the viewer, and asks which project to import when there are
several.

A folder can be chosen with the button or dropped on the page. A dropped folder
arrives as one unreadable file, so `lib/import/droppedFolders.ts` walks its
entries instead: only KiCad's files are opened, a repository's own folders
(`.git` and the like) are passed over, and a folder with more than 20,000
entries is given up on with a message to drop the project's own folder.

**Download Project File** gives an imported project's `.kicad.json` out again:
in the viewer's header on the file route, and in the project's card menu in the
library. It is the file as Files' own download writes it, so it imports again
in this browser or another. A built-in project has no such file: its own is a
link to the board the site hosts.

It then builds the bundle in a Web Worker (`worker/`), using the same
`prepareBundleInput` and `buildBundle` as the Node importer. So a browser import
of a pinned folder equals the committed bundle, apart from `source`, and a test
pins that. The build needs `crypto.subtle`, which only a secure context (https
or localhost) has.

The project is saved to `/KiCad Projects`. A clean import opens straight away.
One the importer has notes on (warnings, skipped tokens, schematic and board
disagreements) stops to show them first.

## The code

- **`lib/kicad/`** is the file model: S-expressions, the schematic and board
  parsers, connectivity, the netlist, cross-referencing, and the bundle format
  and builder (`lib/kicad/bundle/README.md` describes every file). It is React-
  and DOM-free, which ESLint enforces, because the Node importer and the import
  worker run it too.
- **`lib/render/`** covers display lists, the camera, the Canvas2D renderer, the
  schematic and board painters, the Newstroke stroke font and the drawing
  sheet.
- **`lib/viewer/`** covers loading a bundle through a `ProjectReader`,
  selection, cross-probing, the viewer store, URL state, net search and hover
  text.
- **`lib/scope/` and `lib/annotations/`** hold captures and notes;
  `lib/scope/README.md` explains recording captures.
- **`lib/library/`, `lib/storage/` and `lib/import/`** hold the library,
  project files and in-browser import.
- **`components/`, `hooks/` and `views/`** are the UI, and **`worker/`** is the
  import worker.

## Conventions

- **Literal colours.** The canvases draw in KiCad's "KiCad Default" colours.
  Those colours, the layer swatches, the scope channel colours, the scope
  screen and the print report's paper stay literal. The chrome takes the site's
  design tokens.
- **Printing.** `ToolLayout printable` and the print rules in `globals.css`
  hide the site and the viewer, so only the print report prints, across as many
  pages as it needs.
- **Fonts.** The viewer sets `font-sans`, so its dense tables are not set in
  the site's display font.

## Tests

`npx jest src/tools/schematics scripts/schematics` runs the unit tests,
including the committed bundles against KiCad's own netlists.

The golden connectivity suites re-read each project's KiCad files from
`.cache/schematics/projects/`. Until `npm run schematics:fetch` has downloaded
them, they skip and say so.
