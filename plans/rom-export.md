# ROM Export — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
Lives in the Character ROM Editor's tree; see
[character-rom-editor.md](character-rom-editor.md).

## 1. What this covers

`/tools/rom-export` — a four-step wizard that takes any number of character
sets and raw binaries and produces a combined ROM in one of five formats, with
seven multi-ROM layout modes. View at
`src/tools/character-editor/views/rom-export/Page.tsx`; state in
`hooks/useExportWizard.ts`; layout logic in `lib/exports/multi*.ts`.

The wizard's state is URL-encoded, so a configured export is a shareable link.

## 2. How to work on this

```bash
npx jest src/tools/character-editor/lib/exports
npx jest src/tools/character-editor --coverage
npx playwright test e2e/import-export.spec.ts --project=chromium
```

## 3. Coverage baseline

Part of `src/tools/character-editor` (29.6 %, the lowest in the repo).
`lib/exports/` has `multi` 80, `multiModes` 46, `sourceCode` 39,
`urlSerialization` 30, `pngMetadata` 6, `multiValidation` 3 — the layout maths
is covered; the wizard views and three of the five exporters are not.

## 4. Feature inventory

### The four steps

| Step | Where | Covered? |
|---|---|---|
| 1. Select ROMs — multi-select from character sets *and* binaries, 8-colour palette | `steps/RomSelectionStep.tsx` | **none** |
| 2. Format | `steps/FormatSelectionStep.tsx` | **none** |
| 3. Options | `steps/FormatOptionsStep.tsx` | **none** |
| 4. Export | `steps/PreviewDownloadStep.tsx` | **none** |
| Clickable step indicator | `ImportStepIndicator` | **none** |
| Preview sidebar from step 3 | `components/ExportPreviewSidebar.tsx` | **none** |
| Mobile preview drawer | `components/MobilePreviewDrawer.tsx` | **none** |

### Formats — 5

| Format | Multi-ROM | Restriction | Exporter covered? |
|---|---|---|---|
| Binary ROM (`.bin`, `.zip`) | yes | — | covered — 80 |
| JSON | yes | — | **none** |
| Source code (`.h`, `.asm`, `.zip`) | yes | — | single covered (39), multi **none** |
| PNG (`.png`, `.zip`) | yes | **character sets only** — disabled for raw binaries | **none** |
| Reference sheet PDF | multi-page | **character sets only** | **none** |

### Layout modes — 7

| Mode | Category | Constraint | Covered? |
|---|---|---|---|
| `pack` — sequential, no padding | arrangement | — | via `multiModes` 46 |
| `slot` — fixed-size with address decoding | arrangement | — | via `multiModes` |
| `page-aligned` | arrangement | — | via `multiModes` |
| `banked` — with optional header | arrangement | — | via `multiModes` |
| `interleaved` — alternate bytes/words | transform | **min 2 ROMs** | via `multiModes` |
| `mirrored` | transform | — | via `multiModes` |
| `split` — into multiple outputs | transform | — | via `multiModes` |

Each has its own options component under `views/rom-export/components/`; none
of those components is tested.

### URL state

`?ids=`, `?format=`, `?step=`, `?source=` — parsed by
`parseWizardUrlState`, written by `serializeWizardUrlState`, covered by
`urlSerialization` (30 tests). Invalid formats, steps outside 1–4 and unknown
sources are dropped rather than honoured. `getBackNavigation` maps `source` to
"Back to Character Editor" / "Back to Binary ROM Editor" / "Back to Tools".

## 5. Gaps by layer

### Unit

**The three untested exporters** — JSON, PNG (single and multi), reference
sheet PDF. Pure functions producing deterministic output. The PNG exporter
embeds grid metadata the image importer reads back, so a **round-trip test**
(export → import → identical characters) covers both directions at once and is
the strongest test available in this plan.

**Format restrictions.** PNG and reference sheet are disabled when any selected
entry is a raw binary, with a `disabledReason`. Untested, and a silent
regression here means a user gets a broken export rather than a refusal.

**Mode constraints.** `interleaved` requires at least two ROMs. `multiValidation`
has 3 tests for seven modes.

**Wizard state.** `useExportWizard.ts` is the largest untested hook in the tool
and drives every step transition.

**The four step components and seven options panels** — all at zero.

### End-to-end

`e2e/import-export.spec.ts` covers the wizard's four steps and a PNG round
trip. Missing: the PDF export, the multi-ROM layout modes end to end, and a
deep-link into step 3 with a pre-selected format via the URL state.

### Visual

None. The preview sidebar showing a hex, code and image preview would be a
reasonable baseline.

## 6. Blockers

None. Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

- **`multiValidation.ts:217` shows a wrong warning for `padShorter: false`** —
  it says "Output may have gaps" when the output is zero-filled. Recorded in
  `docs/follow-ups.md`.
- **Neither JSON export shape has an importer**, and the two shapes disagree on
  their version field (`"1.0"` vs `1`). Any test written here should assert the
  shape deliberately rather than accidentally blessing one of them.

## 8. Done when

- [ ] JSON, PNG and reference-sheet exporters have suites.
- [ ] A PNG export → import round trip exists.
- [ ] Format restrictions and mode constraints are asserted, including their
      `disabledReason` copy.
- [ ] `useExportWizard` is covered.
- [ ] The four step components render in tests.
- [ ] The `padShorter` warning defect is pinned.
- [ ] `npm run typecheck && npm run lint` clean.
