# Golden netlists

`<id>.json` is the netlist KiCad 9.0.7 (`kicad-cli sch export netlist`) produces for the project pinned under that id in `scripts/schematics/projects.json`, normalised by `npm run schematics:golden`. The KiCad sources are not committed: `npm run schematics:fetch` downloads them to `.cache/schematics/projects/<id>/<commit>/`, and the connectivity test skips a project with a warning until its sources are there. The bundles committed in `public/data/schematics/<id>/generated/` are compared with these files on every test run.

Our connectivity reproduces every net's pins, pin functions and types, and KiCad's names, apart from two cases where KiCad's own choice depends on internal order:

- On the A, D, E and G mainboards, eight RAM/ROM data nets are members of two buses. KiCad names them `/RAM-ROM Interface/ROMD0`…`7` after whichever bus its R-tree visits last; that order comes from item geometry and load history, and we name them `RAMD0`…`7`.
- On the same four boards, two junctions on the RAM-ROM Interface sheet short `D2`, `D6` and `~{MEM}` (at (137.795, 74.93) and (224.155, 100.33) on G, 0.635 mm further right on A, D and E); the PCBs keep them apart. KiCad names the merged net `/D6` or `/D2` from run to run, because the choice follows memory addresses. We name it `/D2`.

Regenerate after moving a pin in `scripts/schematics/projects.json`:

```
npm run schematics:fetch -- <id>
npm run schematics:golden -- .cache/schematics/projects/<id>/<commit>/KiCAD/<root>.kicad_sch test-fixtures/schematics/kicad/goldens/<id>.json
```
