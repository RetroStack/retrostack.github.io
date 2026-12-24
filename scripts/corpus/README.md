# The datasheet corpus importer

Reads a corpus of 6,414 vintage datasheets — cut out of 72 semiconductor
databooks and summarised into `ic_database.sqlite` — and feeds what it can
stand behind into this site.

```sh
npm run import:corpus:plan     # read the corpus, report, write nothing
npm run import:corpus          # write the overlay, the evidence layer and the ROM chips
npm run import:corpus:check    # verify what is committed, with no corpus present
npm run generate:catalog       # merge the overlay into the catalogue
```

The corpus lives outside this repository and is never a build dependency — the
same arrangement `research/` has with `scripts/catalog/generateCatalog.ts`. Set
`RETROSTACK_EXPORT_DIR` if it is not at `/Users/Shared/projects/Export`.

## What gets written

| Path | Committed | What |
|---|---|---|
| `scripts/corpus/corpusOverlay.json` | yes | the 148 parts the catalogue has entries for; what `generate:catalog` merges |
| `public/data/corpus/index.json` | yes | 2,533 parts, searched by the Datasheets page |
| `public/data/corpus/parts/*.json` | yes | 64 shards of per-vendor readings, fetched one at a time |
| `public/data/corpus/footprints.json` | yes | 2,595 pin maps, loaded whole by the Substitution Finder |
| `src/tools/binary-editor/lib/data/corpusRomChips.ts` | yes | 436 ROM-family chips for the picker |
| `docs/pinout-conflicts.md` | yes | the worklist `generate:catalog` writes |
| `reports/corpus-import.txt` | no | the run report |

## The re-run contract

Re-running against an **unchanged** corpus produces byte-identical files. There
is no timestamp anywhere in the output; the overlay identifies its corpus by
row counts and high-water device id, because the corpus's own `validate
--force` rewrites every summary with a fresh `generated_at` and file dates
prove nothing.

So when the corpus grows, the diff is the change and nothing else.

`import:corpus check` runs without the corpus, which is what CI has. It does
not claim the artifacts reproduce — it checks they agree with each other: every
overlay part is in the evidence index, every index row hashes to the shard it
names and is present in it, and both halves name the same databooks.

## What the gate drops, and why

Each filter excludes one documented way the corpus is wrong.

- **`fp_complete = 1`** — a partial pin map cannot produce a false drop-in.
- **`informative = 1`** — 126 packages have every signal pin as `OTHER`.
- **no `family_convention` pin** — 27 % of the corpus's pins were inferred from
  a family template rather than read off a page. Such a pinout agreeing with
  the catalogue is the same guess twice. Drops 1,258 of 4,219 footprints.
- **both spellings of DIP** — 74LS00 exists in the corpus only as
  `DUAL-IN-LINE`, and `type = 'DIP'` loses it silently.
- **`claims.verified = 1`, `target_match = 'exact'`** — 918 of 3,958 claims
  fail the corpus's own quote-grounding check, and the normalised match turns
  `54/74LS153` into `7474LS153`.
- **`function_code_method = 'part_number_corpus_consensus'`** — 155 of 1,541
  codes were parsed off a part number with nothing behind them.
- **`supply_rails = 1`** before reading a supply range — the Intel 1103 reports
  −4.5 to 13.2 V, which is VBB and VDD, not a tolerance band.
- **a usable part name** — otherwise the set includes bare `500`, `IN`, `ICE`
  and `74ALS28A1986`, a part number an OCR pass fused to a year.

## What never crosses over

These are copyrighted vendor datasheets with no licence, which the corpus's own
README calls a deliberate gap. Nothing reproduces a PDF, a page image, a
vendor's prose, or `compatibility.claims[].quote` — which the corpus guarantees
is a verbatim substring of a datasheet.

What the site publishes is the citation (book, publisher, year, the part number
that book prints) and the extracted facts: pin maps, part numbers, supply
ranges, memory geometry. Those are the pipeline's own work.

## Why the corpus does not overrule the catalogue more often

Provenance tier does not separate right from wrong here. The National sheet for
the 74LS12 carries a **74LS20 pinout** at `vision`/0.92, the second-highest
confidence the pipeline assigns. Two readings of the 74LS374 are both
`ocr_only`/0.769 and one is OCR-scrambled.

What does separate them is two independent vendors reading the same thing, and
that is rare — 23 parts across the whole gated set. Six catalogue entries met
that bar and were corrected. Everything else the corpus disagrees with is left
alone and written to `docs/pinout-conflicts.md`.

Resolving one is editing the entry and running
`npm run confirm:component <slug> pinout`, which freezes both content and stamp
against every future regeneration.
