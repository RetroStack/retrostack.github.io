# Mini fixture project

A small KiCad project whose netlist KiCad itself produced (`mini.golden.json`). It covers the connectivity rules in one place:

- labels on wire interiors;
- T joints with and without a junction, and crossings;
- a vector bus reaching both instances of a reused sheet through a hierarchical pin;
- per-instance references and units, and De Morgan;
- rotated and mirrored symbols;
- no-connect flags and a hidden no-connect pin;
- power symbols, a hidden power pin, a local label joining a power net;
- two labels on one wire, and global labels.

Buses and wires are saved already split at junctions and bus entries, as KiCad saves them. kicad-cli's load-time cleanup would otherwise drop the split-off halves.

Regenerate the golden after editing the schematics:

```
npm run schematics:golden -- test-fixtures/schematics/kicad/mini/mini.kicad_sch test-fixtures/schematics/kicad/mini/mini.golden.json
```
