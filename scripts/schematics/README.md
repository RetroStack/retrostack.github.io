# The KiCad importer

These scripts turn KiCad projects into the stable JSON bundles the KiCad Viewer
reads (`src/tools/schematics/`). They also add notes and oscilloscope captures,
and keep the importer honest against KiCad's own output. They run under `tsx`
from `npm run schematics:*`, and import the viewer's React-free file model
directly. The in-browser import shares the same `prepareBundleInput` and
`buildBundle`, so the two paths cannot drift.

KiCad is never a build dependency. Only the bundles are committed, under
`public/data/schematics/`, and the site builds from them alone.

## Commands

```bash
npm run schematics:import:all                  # fetch and import every project in projects.json
npm run schematics:fetch -- <id> …             # download pinned KiCad folders into .cache/schematics/projects/
npm run schematics:import -- --project <id>    # import one pinned project (after fetching it)
npm run schematics:import -- <folder> [--id <id>] [--repository <owner/repo> --commit <sha> --path <folder>]
```

**Input.** A project folder must hold exactly one `.kicad_pro`. The import reads
the root schematic and every sheet it uses, then the board and the drawing
sheet. Without `--repository`, the source is recorded as a local folder.

**Output.**
- The bundle goes to `public/data/schematics/<id>/generated/`, and the project
  is listed in `public/data/schematics/index.json`.
- The JSON is stable: one record per line and no timestamps. Importing again
  gives the same bytes, so design changes show up as small diffs.
- Tokens the importer does not understand are counted in `import-report.json`,
  never fatal. The report also lists where the schematic and board disagree.
- `src/tools/schematics/lib/kicad/bundle/README.md` describes every file.

**KiCad versions.** KiCad 8 and 9 files are the reference. KiCad 7 files import
too (the XRX-III is one), and KiCad 6 is best-effort.

## The re-run contract

`projects.json` pins every hosted project to a repository, a commit and a
folder, and records its licence. The import writes all four into the bundle's
`source` (`--license` for an import by hand, which takes an SPDX expression
and refuses anything else), and the library card, the printed report and the
agent tools show the licence from there. Re-importing an unchanged manifest
must leave `git status` clean. If it does not, the importer changed, and the
diff is the change.

To add a project:
1. Pin it in `projects.json`.
2. Run `npm run schematics:import:all`.
3. Make its golden netlist, which needs `kicad-cli`:
   ```bash
   npm run schematics:golden -- <root .kicad_sch> test-fixtures/schematics/kicad/goldens/<id>.json
   ```
4. Commit the bundle and the golden together.

The connectivity tests compare every project's netlist against its golden, net
for net. `test-fixtures/schematics/kicad/goldens/README.md` lists the few names
KiCad itself leaves to internal order.

## Notes and oscilloscope captures

```bash
npm run schematics:capture -- --project <id> --file SDS00001.CSV --probe C1=Z40:6 --title "Z80 clock"
npm run schematics:note -- --project <id> --anchor Z40:6 --title "Clock source" --text "…"
npm run schematics:examples                    # regenerate the simulated TRS-80 examples
```

**Where they live.** Annotations are in `public/data/schematics/<id>/annotations/`,
which imports never touch. Copy them in before an import, because the import
report counts them.

**The options.**
- A probe or anchor is `REF:PIN`, or `net:<name>`.
- `--replace` overwrites an annotation with the same id.
- `--synthetic` marks one that was not measured, and the viewer badges it.

`src/tools/schematics/lib/scope/README.md` explains recording captures on a
Siglent SDS1104X-E, and what is stored.

## The font and the renderer

```bash
npm run schematics:font [-- --verify path/to/newstroke_font.cpp]
npm run schematics:compare-svg -- schematic <project dir> <svg dir> [--min 95] [--misses]
npm run schematics:compare-svg -- board <file.kicad_pcb> <board.svg> [--min 95] [--misses]
```

**`schematics:font`** rebuilds `newstrokeGlyphs.json` from KiCad's Newstroke
sources at a pinned commit, cached in `.cache/schematics/newstroke/`. With
`--verify`, it compares the result to KiCad's compiled font.

**`schematics:compare-svg`** scores the renderer's geometry against the SVGs
`kicad-cli` exports, per sheet or per board. `--min` fails the run below that
score, and `--misses` lists what did not match.

## Caches

`.cache/schematics/` holds the fetched projects, the font sources and the
example captures. It is gitignored, and ESLint and TypeScript ignore it too. It
only ever feeds the importer, never the build.
