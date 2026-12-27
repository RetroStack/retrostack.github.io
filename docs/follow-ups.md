# Follow-ups

Work identified during the codebase reviews and their remediation that was
deliberately **not** done. Each entry says what the issue is, the evidence, and
why it was left.

Nothing here is a guess: every item was verified against the code at the time of
writing. This revision re-verified every section against the tree as the
`Opportunity sweep` stack left it (August 2026); rows the sweep resolved were
dropped, with the outcomes recorded in their sections.

---

## 1. Dead code — what remains

The sweep's deletion commits removed the bulk of the previous revision's two
tables (`useBinaryEdits`, both `EditorToolbar`s, `ViewModeSelector`,
`SaveButtons`, `core/lib/keyboardShortcuts/`, `storageFactory`,
`useSimplifiedMode`, `autosave.ts`, `BinaryHistorySlider`, `ExportModal`).
Still dead, still deliberately left:

| Module | Note |
|---|---|
| `core/components/SnapshotsModal/` (4 files) | One importer: Chiptune Studio's snapshots dialog, which had none of its own to keep. The character and binary editors still have theirs. The type split of item 4 is closed, so nothing in the types blocks them; what is left is each port, which changes how that tool's dialog looks and needs a look in a browser. |

The binary editor's settings keep ROM templates of the user's own
(`getUserTemplates`, `setUserTemplates`, under `retrostack-binary-editor-templates`),
which the settings interface has always named. No page makes one or applies
one: the built-in templates are applied from File Info, and a template of the
user's own needs region editing first. `removeRecentFile` has no caller either.

The localStorage storage chain is half gone. The character editor's
`LocalStorageCharacterSetStorage` and the `createCharacterSetStorage` factory
that fell back to it were removed: no page ever called the factory, and no
shipped build wrote through that class. `core/lib/storage/localStorageEntityStorage.ts`,
which it was built on, is kept and has no importer but a test.

The fallback for a browser without IndexedDB is decided, and it is not that
module. The file store falls back to memory for the visit
(`core/vfs/lib/instance.ts`), says so of itself (`FileSystem.persistent`), and
the character library and Files show `StorageFallbackNotice` in its "memory"
wording; `charrom_list_sets` reports it as `storage`. Nothing is written to
localStorage in that state: no write journal, no seeding marker, and no
record of the sets adopted from the earlier release, which are brought across
again on every such visit. The character editor's snapshots are still kept in
IndexedDB alone: that browser lists none, and saving one says "Snapshots not
available. Please refresh the page.", which a refresh does not mend. The binary editor and Chiptune
Studio still fall back to localStorage through stores of their own; they take
the file store's fallback when their documents move onto it. The schematics
importer saves into the same store and says nothing of it yet.

**The old stores are no longer dead, and must stay.** The library reads the
virtual filesystem, but the build deployed before it kept sets in the
`character-editor-sets` store (and under `retrostack-character-editor-sets`
where IndexedDB would not open). `character-editor/lib/storage/legacyAdoption.ts`
copies those sets into the filesystem once per browser, with their snapshots
and autosave, and records what it copied under
`retrostack-character-editor-vfs-adoption`. The old store, the old key and that
record are never cleared, by the corruption reset included: a browser that has
not visited since the old build still depends on them.

---

## 2. Architectural coupling

All three rows are resolved: `rom-export` was folded into
`character-editor/views/rom-export/` (its route imports the view, the
`*OptionsPanel` components live in its `components/`, and `rom-export` left
the ESLint `TOOLS` list); `core/` no longer reaches into tools
(`useOnboarding` lost its tool-key import, `DatabaseCorruptionDialog` lost its
tool-name string match, `useSimplifiedMode` is deleted); and the character
editor's shared route is a thin wrapper around its view, with metadata of its
own, as the binary editor's is.

One cross-tool import is left, deliberately, and the lint config suppresses
the layering rule for it in two places:

| Where | Rule suppressed | Why |
|---|---|---|
| `tools/binary-editor/lib/integration/characterRomAdapter.ts` (`loadDefaultAdapter`) | `no-restricted-syntax` | The binary library lists character ROMs, so it loads the character editor's storage (`lib/storage/characterStorage.ts`, the singleton alone), lazily, to keep it off binary-only routes. |
| `tools/binary-editor/lib/integration/__tests__/characterRomListing.test.ts` | `no-restricted-imports` | The test of that pairing builds the character editor's storage itself. |

A suppression that no longer suppresses anything now fails the lint
(`reportUnusedDisableDirectives`), so this table cannot outlive the code.

---

## 3. Duplication that a single commit could remove

Three of the four rows resolved: the binary editor's toolbar now comes from
`useEditorDocumentActions`, its history slider is the shared
`EditorHistorySlider`, and the 1,689-line export page with inline format
branches is gone (the ROM-export wizard and its `*OptionsPanel` components
replaced it). What remains:

- **Import wizard state.** `useImportWizardState` is used by 1 of 6 import
  pages (`import/text`). The other five each re-declare the same state
  entries and a near-identical `handleSave`. The file-picker/drop-zone part
  of the duplication has since been extracted (`FileDropZone`/`useFileDrop`),
  which narrows the remaining delta to the state and save plumbing.

---

## 4. Two incompatible `SnapshotBase` types — closed

`core/lib/storage/snapshotInterfaces.ts` declares `createdAt: number`, and
`core/components/SnapshotsModal/types.ts` declared `createdAt: string | Date`.
No snapshot could satisfy both. The modal's folder now takes the storage
layer's `SnapshotBase` and declares none of its own
(`SnapshotsModal/__tests__/deadness.test.ts` holds it to that), and the three
tools' snapshot stores are one implementation
(`core/lib/storage/snapshotStorage.ts`). The modal still has no consumer:
see item 1.

---

## 5. Test and CI gaps

- **Visual baselines are macOS-only.** All committed snapshots under
  `e2e/*-snapshots/` carry a `-darwin` suffix, so the visual suite cannot run
  on `ubuntu-latest`. CI deliberately excludes it, with the reason recorded in
  `.github/workflows/ci.yml`. The sweep regenerated the full baseline set on
  darwin (the earlier caveat about never-verified character-editor baselines
  is resolved by that run); generating Linux baselines would let CI run them.
- **End-to-end tests never exercise the shipped artifact.**
  `playwright.config.ts` has a `webServer` block, but it runs `npm run dev`
  and `baseURL` points at `localhost:3000`, so every test runs against
  `next dev`. Production is a static export with `trailingSlash: true` and a
  service worker in front — none of which is covered.
- **No coverage threshold.** `collectCoverageFrom` is configured but
  `coverageThreshold` is not, so `npm run test:coverage` passes at any
  coverage level. CLAUDE.md states targets of >90% for pure functions, >80%
  for hooks and >70% for components. Set the threshold once actual coverage
  is measured, or CI breaks immediately.

---

## 6. Known defects not yet fixed

- **Open advisories** (as of 20 December 2026). `npm audit` reports 40 (1
  low, 22 moderate, 14 high, 3 critical); `npm audit --omit=dev`, which is
  what CI now prints on every run, reports six in what ships or builds it:
  - `next` (critical, direct): server-side advisories. The site is a static
    export, so no Next.js server is deployed, but `next dev` runs on a
    developer's machine. An upgrade clears it.
  - `dompurify` (high) and `monaco-editor` (moderate, direct, for bundling
    it). `jspdf` resolves `dompurify` 3.4.8 from the lockfile. Monaco 0.55.1
    carries its own copy, 3.2.7, inside its bundle, where `npm audit fix`
    cannot reach it: clearing it needs a `monaco-editor` release that bundles
    a fixed one. The November 2026 review found no path from user input to
    that copy's sanitizer, and the production CSP (no `unsafe-eval`) narrows
    what a bypass could do.
  - `sharp` (high) and `semver` under it (moderate): Next.js's image
    optimizer, which the export does not use (`images.unoptimized`).
  - `source-map-js` (high): under `postcss`, build tooling.

  All six come in through `next` or `monaco-editor`.

  The rest are dev-tooling transitives (`handlebars`, `ws`, `minimatch`,
  `brace-expansion`, `js-yaml`, `ajv`, `flatted`, `picomatch`, `@babel/core`
  and the Jest packages above them). Dependabot (`.github/dependabot.yml`)
  opens weekly update pull requests; none of these upgrades has been made
  yet. Once the production six are cleared, drop `continue-on-error` from the
  audit step in `ci.yml` so a new one fails the run.
- **Undo entries still clone the whole editor state.**
  `useCharacterEditor.updateState` runs every update through
  `deepClone(editorState)` — measured at roughly 37 ms per pointer-move and
  2 MB retained per entry on the largest built-in set. History is bounded, so
  this no longer grows without limit, but narrowing the clone means changing
  the updater contract every caller depends on.
- **`padShorter: false` warning text is wrong.** The substitution defect from
  the previous revision is fixed — `multiModes.ts` now fills with the
  configured filler byte when `padShorter` is on, and zero when it is off —
  but `multiValidation.ts:217` still tells the user "Output may have gaps"
  when the flat output is zero-filled and never gapped. Copy fix plus a
  product decision on whether zero-fill is the intended off behaviour.

---

## 7. Library export has no importer — closed

Both export shapes now have a reader, `character-editor/lib/import/jsonImport.ts`,
behind the import hub's JSON Export card (`/tools/character-rom-editor/import/json`)
and the agent's `charrom_import_json`:

- `character-editor/lib/export/jsonExport.ts` — `version: "1.0"`, each set as
  rows of pixels
- `character-editor/lib/export/exportAll.ts` — `version: 1`, each set as it is
  stored (`SerializedCharacterSet`)

Both carry `"format": "retrostack-charsets"` (`lib/export/jsonFormat.ts`). The
reader does not go by `version` or by `format` to tell the shapes apart: it
reads a set by what it holds, so files written before the field was added are
read too. The second shape is still the stored type, so a change to that type
has to keep the reader reading what earlier builds wrote: its round-trip test
(`lib/import/__tests__/jsonImport.test.ts`) is where that shows.

The Binary ROM Editor's Export All (`retrostack-binary-documents`) has no
importer yet.

- **Three IDE features are started and not finished, and are kept.** The worker
  has an auto-RUN branch for a BASIC program just loaded (`loadBasicProgram`'s
  `autoRun`, which the page always sends as `false`): written as it stands it
  would press the wrong key, so it needs finishing, not switching on. The
  worker answers three port commands nothing sends (`disconnectPort`,
  `getAvailablePorts`, `getPortConnections`): the peripheral bus behind them
  works and is tested, but no panel shows or edits the wiring. And a ROM keeps
  a copy of its original bytes the first time the debugger patches it
  (`GenericROM`'s shadow, with `discardShadow` to put them back), but nothing
  offers "restore this ROM", so a patch lasts until the ROM is loaded again.
  None of these is dead code to remove; each is a feature waiting for its
  other half.

---

## 8. Round 2 (remediation of the review findings)

The 2026-08-22 review's 45 findings and 28 leads were addressed in the
`Code review remediation II` stack. What that round deliberately did **not** do,
and what it recorded rather than changed:

- **Leads that were not real.** LD27 (old share links decoding differently):
  the v2 decoder is byte-identical to the pre-flag behaviour and is covered by
  tests. LD21 (`clean` leaves `out/`): `next build` already deletes `outDir`;
  `clean` gained `out/` only for symmetry.
- **A disputed lead was actioned anyway.** LD9 (movable `@v4` action tags): the
  repo's own comment scopes pinning to third-party actions, so one derivation
  called it "not real". The first-party actions were pinned to SHAs regardless,
  because the deploy job has `contents: write` and the pin is cheap.
- **`@types/opentype.js` is a major version behind its runtime.** `opentype.js`
  is 2.0 but `@types/opentype.js` is still `^1.3.10` (2.0 ships no bundled
  types). The API the code uses is covered by a Node parse test and a chromium
  e2e, so the skew is tolerated rather than papered over with `any`. Still
  true in this revision.
- **The build depends on the network in CI too.** `next/font/google` fetches
  the three display fonts at build time, so the CI build step needs network
  access, exactly as the deploy job already did. Self-hosting via
  `next/font/local` would remove the dependency; still not done.
- **A pre-existing e2e test failed independent of this work — and the
  diagnosis first recorded here was wrong.** `e2e/binary-editor.spec.ts`
  "displays file size after loading" failed before the round-two changes
  (verified with them stashed) and was left alone. This entry originally said
  the test read the page before the async load had populated the size, and
  that the fix was to await the loaded state in the test rather than change
  the product. The actual cause was a product defect: the edit page reads the
  two sessionStorage handoff keys inside an effect and removes them in the same
  pass, and React's development StrictMode invokes effects twice, so the second
  pass found the keys gone and replaced the loaded file with
  `createEmptyDocument()`. Under `next dev` the load never completed at all;
  the production build runs effects once and was never affected. Fixed in
  `8fdee96` by caching the payload in a ref — the test now passes unchanged.
  The fixtures were the other half: every one in that spec seeded the keys
  into an already-open edit page and then reloaded, so any run of the load
  effect in between consumed them and the reloaded page showed "No file
  loaded". **Done in the November 2026 sweep:** all of them, with
  `library-layout.spec.ts`, `tool-bottom-bar.spec.ts` and the visual spec, go
  through `openBinaryEditorWithBytes` (`e2e/support/binaryEditor.ts`), which
  seeds through `addInitScript` once per tab and waits for the grid. The race
  was real: once the tests asserted on the document it failed three runs in
  twenty on WebKit.
- **Dead modal UI in the binary editor.** Outcome recorded in item 1: the
  sweep wired `SearchModal` and `GoToOffsetModal` into the edit page, deleted
  `ExportModal`, and left `ChecksumModal` unrendered. The November sweep
  rendered it: Ctrl+K, a toolbar entry and the File Info panel open it.

## 9. Opportunity sweep (August 2026) — deliberate non-actions

The `Opportunity sweep` stack worked through the review appendix at the
"everything" level. What it deliberately did **not** do, and the adjustments it
made along the way:

- **DC7 — `Card` and `TabbedPanel` kept.** Their sole consumer is
  `src/dev/component-showcase/Page.tsx`; they are the showcase's subject
  matter, not dead code.
- **DU6 — imported-tool drop zones: done.** `FileDropZone`/`useFileDrop`
  back every drop surface. The tape and disk converters' zones are
  `FileDropZone`s; `CassetteDeckPanel`, `FloppyDrivePanel`, the disassembler
  page, the chiptune import page and the KiCad import page keep their markup
  and take their drag state from `useFileDrop` (the KiCad page through
  `onDropEvent`, for its folder check).
- **DU10 — table-driven disassembler landed for 6502 and 6800 only.**
  `ide/lib/cpu/table-disassembler.ts` frames both; the other cores decode
  algorithmically (prefix bytes, octal operand fields) and gain nothing from
  a `byOpcode` map, so they keep their existing decoders.
- **OD3a — binary-editor auto-save left off `useAutoSaveBase` on purpose.**
  The binary editor persists the document itself on a debounce;
  `useAutoSaveBase` implements a recovery copy *beside* the document.
  Adopting it would change semantics, not remove duplication.
- **DC3 — fuse-path tracer wired, two components deleted.** `traceActivePaths`
  now drives per-term equations and OLMC tooltips in `ChipInternalsViewer`;
  `InputBuffers.tsx` and `ProductTermLine.tsx` were deleted rather than
  kept-dead — unreferenced duplicates of what `ANDArray` already draws,
  superseded rather than unfinished.
- **SE5 — CSP shipped, dompurify advisory unchanged.** The production
  meta-CSP carries no `unsafe-eval` (verified against the built export with
  Monaco live). The `dompurify` moderate advisory is transitive and stays
  open in item 6.
- **Catalog — seed text preserved, corrections ride `howItWorks`.** The
  generated fields (`description`, category, `partNumbers`) reproduce
  `research/WebGAL/lists/unified_ic_catalog.json` verbatim so regeneration
  stays byte-stable; where the seed is wrong, the hand-authored `howItWorks`
  (which regeneration preserves) says so in the entry itself. Known seed
  errors carried this way: the 74LS682 described as a register (it is a
  magnitude comparator), the 74LS241 described as inverting (it is the
  non-inverting split-enable part; the inverting one is the '240), TMS2716
  listed among the 2716's part numbers (it is a three-rail 2708-style part —
  the dedicated `tms2716` entry wins index lookup because id/slug keys are
  written after part-number keys), and TC5565/TC55257 grouped as DRAMs (they
  are 8K×8 / 32K×8 SRAM-class parts). The durable fix is a confirmation pass
  (`scripts/catalog/confirmComponent.ts`), which freezes corrected sections against
  regeneration.
- **Catalog — datasheet-link vetting keeps 403s.**
  `scripts/catalog/checkDatasheetLinks.ts` flagged 472 URLs; 406 were HTTP 403
  from aggregators that block non-browser clients and resolve fine
  interactively — kept. Only the 66 hard 404/400 responses were pruned,
  and that set is recorded in `scripts/catalog/prunedDatasheetUrls.json`, which
  the generator drops alongside the download-report failures so the prune
  survives regeneration.

## 10. Imported tools (WebGAL and Z80, August 2026)

The `Tool import` stack copied the WebGAL app (GAL assembler, logic simulator)
and the Z80 app (assembly IDE suite) into `src/tools/{gal,logic,ide}` as
reachable, lint-clean tools. Integration beyond "reachable and green" was
deliberately deferred. Re-verified after the sweep:

- **Visual integration — resolved.** All nine views now render `ToolLayout` or
  `PageLayout`, so the site header, navigation and theme toggle are present in
  every one, and their colours come from the design tokens. `force-dark` and its
  nineteen `globals.css` rules are deleted. Light mode works throughout,
  including the FlexLayout dock, both Monaco editors and the schematic canvas;
  `accessibility.spec.ts` measures five of the routes in both themes, and
  `visual-{gal,ide,logic}.spec.ts` hold 165 baselines that did not exist before.
  Colour that is not chrome was deliberately left literal: the emulator screens,
  the seven-segment display, the printer paper, `SIGNAL_COLORS`,
  `lib/devices/**` and the `<input type="color">` fallbacks.
  Two shared components were adopted where they fit — `EditorStatusBar` in the
  IDE, `ToolbarSeparator` in the simulator, which removes one of the duplicates
  listed below. `ResponsiveToolbar` was not: the IDE's toolbar is ten labelled
  buttons in a wrapping row, and collapsing it to icons or to an overflow menu
  would have cost either the labels or the wrap that
  `ide-layout.spec.ts` exists to guard. `ZoomControls` likewise stays duplicated,
  because the logic copy carries a preset dropdown core's has no equivalent for.
  Still open: the IDE and the schematic editor remain desktop-first
  FlexLayout/SVG surfaces.
- **Storage.** The IDE's localStorage keys are `retrostack-ide-*` now, built
  with `createStorageKey("ide", …)` in `src/tools/ide/lib/storage/keys.ts`.
  A browser that holds the standalone app's `retro-asm-ide:*` keys has them
  moved, name for name, the first time the IDE's storage is used in a page
  load (`lib/storage/adoption.ts`); an older build cannot read them back.
  Still open: the ROMs stay in the IndexedDB database `retro-asm-ide`, outside
  `SHARED_DB_CONFIG` (a database cannot be renamed, and moving them is a
  version bump of the shared database for every tool), and the IDE has no
  `ToolConfig`/`ToolPageWrapper`.
- **Lint warnings.** `npm run lint` reports 0 errors and 142 warnings (down
  from ~330 at import time): nearly all `no-unused-vars`, none of them an
  import any more, mostly unused parameters and locals in the imported code,
  and a few `react-hooks/exhaustive-deps`. `retrostack/no-parent-imports` is
  an error now and has no violation. One thing the count hides: a
  `react-hooks` suppression anywhere in a component makes the lint's
  compiler-based rules skip that whole component, so each of the remaining
  suppressions may be covering findings of those rules. Removing one in the
  logic runtime hook surfaced five.
- **Dead code carried over — resolved.** The sweep deleted
  `LogicSchematicEditor.tsx`, `LogicSchematicViewer.tsx` and
  `HeadlessRunnerPanel.tsx`, and removed the folderless `rom-export` entry
  from the ESLint `TOOLS` list.
- **Duplicated UI families**, amended: zoom behaviour is now shared
  (`core/hooks/useZoomPan` backs the logic schematic, the GAL chip-internals
  viewer and the core `ZoomControls`), though `logic` and `gal` still render
  their own `ZoomControls` components - deliberately, see above.
  `ToolbarSeparator` is resolved: the logic copy is deleted and its call sites
  use core's. Still duplicated: `ToggleSwitch`
  (core vs `logic/components/property-panel`), `useDropdown`
  (core vs `ide/hooks`, incompatible APIs), two icon sets
  (`ide/components/ui/icons`, `logic/components/shared/ToolbarIcons`).
- **Monaco offline.** `/monaco/vs/*` is deliberately left to the browser's
  HTTP cache by `public/sw.js`; the site's offline story does not cover the
  editors. The bundle (16 MB) also ships in `out/` on every deploy.
- **ROM-dependent tests.** `research/Z80/rom_a_L2_v13.bin` backs
  `src/tools/ide/lib/core/basic/__tests__/trs80-basic-tokens.test.ts` (a tokenizer regression
  guard Z80 committed on purpose) but `research/` is gitignored here, so the
  suite skips — loudly — on every fresh clone and in CI. Un-ignoring that one
  8 KB file is a copyright call.
- **Coverage thresholds.** WebGAL enforced global floors (38/15/25/39); this
  repository has none (item 5), so they were not carried over.
- **Structure.** The five Z80 tools share one folder (`src/tools/ide`) because
  their module graph is one strongly connected component; splitting them into
  per-tool folders needs the emulation core promoted to `src/core/` first.
  The ESLint worker guard names what the worker loads outside `lib/core`,
  `lib/cpu` and `lib/types` (`lib/hex.ts`, `lib/parse-num.ts`, and four core
  modules); a new import out of those folders has to be added to it by hand.
- **Playwright** still runs only against `next dev` (item 5); the static export
  was verified by hand for the worker, Monaco and the schematic editor.
- Dependabot (Z80 had it) was adopted in December 2026:
  `.github/dependabot.yml`, weekly, for npm and for the pinned actions.
- **The pre-existing e2e rot is now actually resolved.** The failures
  recorded here previously (stale URLs, removed headings, strict-mode
  collisions) persisted through several rounds because every Playwright run
  had been read as green off its trailing "N passed" line — the failed-test
  list that prints above it scrolled past unnoticed. Measured on the
  unchanged pre-sweep tree, 38 of 121 non-skipped chromium tests were
  failing; the sweep's spec repairs cut that to 18, and the end-of-stack
  verification finished the job across the full 11-project matrix: dead
  assertions rewritten to the gated nav and current home page,
  trailing-slash URL expectations, header/main scoping for strict mode,
  lg-breakpoint gates for small-screen-only chrome (the iPad Pro 12.9
  descriptor is mobile at a desktop width), editor tests re-aimed at the
  editor canvas instead of the first sidebar thumbnail, and the library
  visual shots given a deterministic 20-card wait instead of a fixed delay.
  `npx playwright test` across all 11 projects now runs 1,386 passed /
  208 project-conditional skips / 0 failed.

## 11. Component catalog — open work

The sweep added the catalog (423 entries, six categories) with every section
carrying provenance. What is deliberately still open:

- **Nothing is confirmed yet.** Every section of every entry ships as
  `unconfirmed` with a confidence level and source. The confirmation pass —
  a human checking a section against the datasheet, then
  `npm run confirm:component` — is manual by design and has not started.
  The seed errors listed in item 9 are the highest-value confirmations.
- **Datasheet links cannot be verified in CI.** `npm run check:datasheets` is
  a manual tool; 406 of its flagged URLs are aggregator 403s that only a
  browser can vet, so the link set will drift silently until someone re-runs
  it.
- **Pinouts are partial by design.** Entries carry either a complete
  pin table for their package or none (`validate.ts` enforces
  absent-or-exactly-pinCount); family-class entries and oddball packages
  ship without one until someone authors it.
- **The datasheet corpus has landed, and left a worklist.** 147 of the 423
  entries are now documented by the corpus of 6,414 vintage datasheets
  (`scripts/corpus/README.md`): they carry attested part numbers, measured
  supply ranges, evidence-backed equivalents and databook citations, and 41
  pinouts were corroborated. Six were corrected outright, on the only evidence
  that separates a right reading from a wrong one in that corpus — two
  independent vendors agreeing. Five of the six were real errors in the seed:
  the 74LS75's VCC on pin 5, the 74LS181's cascade pins, the 2732's swapped
  /CE and /OE, and the 27C1024 carrying another part's pinout entirely.
  **94 conflicts remain and are the highest-value confirmations available**
  (`docs/pinout-conflicts.md`). Each carries the catalogue's pins, every
  vendor's reading and the book it came from; resolving one is correcting the
  entry and running `npm run confirm:component <slug> pinout`.
- **The corpus is not a build dependency and cannot be checked in CI.** It is a
  6.9 GB checkout outside the repository. `npm run import:corpus:check` runs
  without it and verifies the committed artifacts agree with each other; it
  cannot verify they reproduce. Same limitation `generate:catalog` already has
  with `research/`.
- **2,533 corpus parts are data, not pages.** They live under
  `public/data/corpus/` and are browsed at `/resources/datasheets`, because a
  static page each would cost around 470 MB of `out/` and about the same again
  in new git objects on every deploy — `.github/workflows/deploy.yml` commits
  to a `gh-pages` branch that keeps its history. Promoting one into the
  catalogue is the deliberate path, and the `423` count in
  `generated-catalog.test.ts` is what makes it deliberate.
- **The simulator deep links cover only devices the logic tool implements.**
  `simulatorDeviceId` is cross-checked against the device registry from the
  tool's side (`src/tools/logic/lib/devices/74xx/__tests__/catalog-deep-links.test.ts`), so a
  device rename fails tests rather than 404ing — but new simulator devices do
  not appear in the catalog until an entry references them.

---

## 12. Chiptune Studio (August 2026) — deferred by the build plan

Every item here was found while building the tool and deliberately left. Nothing
is speculative: each was verified against the code as the `Chiptune Studio` stack
left it.

### Sound

- **Combined waveforms are a model, not measurements.** The 6581's waveform
  output bus is emulated as a parametric bit-bleed model, generating our own
  tables, because reSID's sampled tables are GPL-2.0 and copying them would
  relicense this repository. The mechanism and its two parameters are documented
  in `lib/audio/chips/sidOscillator.ts`; it reproduces the character — a large
  drop in level and a gapped spectrum — but not a real chip's exact sample
  values. Sampling a physical 6581 under a compatible licence would. The plan
  also called for an `experimental` toggle exposing the plain wire-AND for
  comparison; that was not built, so there is no way to A/B the model from the
  UI.
- **Swing is implemented** (it was stored and ignored). `rowToTick` in
  `lib/model/position.ts` delays every second row by the swing's share of half
  a row; `SongRenderer`, the playhead and the MIDI export all place a row with
  it, the transport has a Swing box and `chiptune_set_song` takes `swing`. What
  is left: the Issues panel's "rows shorter than a step" rule still measures a
  straight row, and a swung second row is shorter than that.
- **Seeking is not sample-faithful.** By design — see the README — but it means
  a mid-song scrub and a from-zero render differ in noise and filter state. Making
  it exact would mean a 1–2 s stall on every scrub.
- **The AudioWorklet upgrade path.** The buffer queue was chosen so that
  playback and export run one build of one source. If `?debug=audio` ever shows
  underruns in the field, the levers in order are: raise `CHUNK_SECONDS`, drop
  a quality tier (which a user can now do, from the status bar's Quality), then
  bundle the DSP to `public/audio/` at `prebuild` and move it into a worklet —
  which costs the single-build invariant.

### Formats

- **A MIDI import takes the notes, the tempo and the time signature.** Not
  read: the key signature (an imported song has no key), a track's volume and
  pan controllers, program changes, pitch bend, and a tempo map (the first
  tempo is used, and the changes are counted). General MIDI percussion comes
  in as pitches on an ordinary track; mapping kit pieces to the drum grid's
  lanes is not built. Every part is an AY track unless its name says SID,
  since MIDI does not say and a track's chip cannot be changed afterwards.
  Notes past three at once on a part are dropped and counted, not moved to a
  second track.
- **VGM cannot carry SID, and that is permanent.** The VGM 1.71 chip list has no
  6581 or 8580. The register dump exists so those tracks are not silently
  missing, and an AY track the VGM has no room for gets one too; a real C64
  format would be PSID/RSID, which embeds a 6502 player program this tool has
  no way to produce.
- **`validateSong` reports a value it repairs.** It used to put a bad value
  right without a word, and now says what the value was and what it used, at
  the value's path (`tempo.bpm`, `tracks[0].chipConfig.clockHz`). Notes and
  clips are counted for each pattern and track, not listed. What is still
  said only in sum: a chord, a section marker or an instrument that was
  repaired is named, and which of its fields is not. A file can also make as
  many issues as it has patterns and tracks; nothing caps the list.

### UI

- **Not built from the plan's §4 list:** the pattern bin (patterns are reusable,
  but reuse has to be asked for and there is no palette to drag from), section
  marker *editing* (they render and seed from templates; nothing adds one), the
  overview mini-map, an arrangement-level loop region, copy/paste/duplicate, the
  velocity lane toggle, and metronome/count-in/tap tempo. The snapshots UI,
  which was on this list, is built: the toolbar's Snapshots opens the shared
  snapshots dialog over `lib/storage/snapshots.ts`. A note's velocity is set,
  though not on a lane: the pattern toolbar's Velocity box sets it for the
  selected notes, and the roll draws a softer note fainter.
- **No pinch zoom and no long-press menu.** The help listed both and the editor
  has neither; the help now lists what there is (Mod+Wheel, which a trackpad's
  pinch also is). On a touchscreen one finger draws on the timeline and the roll,
  so the first finger of a pinch has made a clip or a note before the second
  lands: a pinch has to take that back, and a long press has to end a move it
  started. Both want a touch device to be built against. Until then a
  touchscreen zooms with the status bar's buttons, erases with the Erase tool
  and removes a clip from the Clip tab.
- **The tracker hex grid was dropped on purpose.** The plan's blend is DAW
  outside, tracker instruments inside; the hex effect column is the part that
  makes trackers unapproachable and it is not coming back.
- **The scope restates the Character ROM Editor's phosphor presets.** Six of
  them, by value, in `lib/scopePalette.ts` — the cross-tool import ban is an
  ESLint error and lifting the list into `src/core/` would be a refactor of
  another tool. One shared phosphor module would remove the duplication.
- **`<label>` wrapping a `SingleSelectDropdown` breaks it.** The dropdown is a
  button; a label forwards every click inside — including a click on an option —
  back to the trigger, so the list reopens the instant it closes. Four instances
  in this tool were changed to spans or divs. **Other tools still have the
  pattern** and are untouched: check `character-editor`, `binary-editor` and the
  import wizards before assuming a dropdown there closes.
- **`Slider` is used only by this tool.** The primitive now styles its own track
  and thumb, and the 15 raw `<input type="range">` instances across 7 files that
  the plan catalogued are still raw. Migrating them is mechanical and was out of
  scope.
- **`ring-retro-yellow`** on pinned cards (`LibraryCardBase.tsx`) is still not a
  defined theme token and still renders as nothing. The chiptune cards use
  `text-retro-amber`, which is what the compact card already did correctly.
- **A section marker's colour has no control, and the ruler does not move one.**
  A new marker takes the next of four colours. Moving a marker is the agent
  tool's (`chiptune_edit_sections` with `bar`); on the ruler it is delete and
  add. A marker cannot be put past the song's end, since it is added where the
  playhead is. A song file's section names are not held to the ruler's 40
  characters on the way in.
- **The pitch bend is painted, not typed.** The macro editor is 64 pixels high
  and the bend runs three octaves either way, so a pixel is about a semitone:
  fine for a drum's fall, coarse for a detune of a few cents. An exact value is
  the agent tool's (`chiptune_set_instrument` with `pitch`). A number box per
  step, or a finer range, is not built.
- **The library's view mode is not remembered.** `CHIPTUNE_STORAGE_KEY_VIEW_MODE`
  is declared and reserved. Core `useLibraryPageState` holds the view mode in
  state for every library and takes no storage key, so storing it is a decision
  for all the libraries and not for this one. The scope's mode and colour and
  the roll's snap and note length are remembered (`lib/storage/preferences.ts`).

### Deployment

- **The next deploy runs a 9 → 16 database upgrade** (6 → 16 for a browser that
  has not visited since January 2026; the live `gh-pages` build ships
  `DB_VERSION = 9`). A user with the live site open in a second tab holds a
  connection that hits the `blocked` path. Every caller is now told so at once
  (`openSharedDatabase` in `src/core/lib/storage/database.ts`), and the
  filesystem reports it as `BLOCKED`, so each page says "close other RetroStack
  tabs and reload" instead of hanging or showing an empty library. What is left
  is a decision, not a defect: whether a page should also recover by itself
  when the other tab closes, rather than waiting for the reload.

### Testing

- **A full-page visual baseline can absorb a whole missing panel.**
  `maxDiffPixelRatio: 0.02` on a 1280×1404 page is about 36,000 pixels. The
  library's three arrangement previews come to roughly 24,000, so the baselines
  passed both with the previews rendering and with them collapsed to nothing —
  which is how the empty preview came to be recorded as correct in the first
  place. The guard that actually holds it now is a DOM assertion in
  `e2e/chiptune-studio.spec.ts` that measures the rendered widths. Worth
  considering a tighter ratio for full-page shots, or preferring element-scoped
  ones, before trusting a baseline to catch something similar.

- **The chord picker is anchored to the lane, not the viewport.**
  `ChordLane.tsx` opens it at `absolute left-2`, which is the left edge of a lane
  as wide as the song. Scroll the arrangement right and the picker opens off
  screen. Found during the same sweep and deliberately left: the button that
  opens it now lives in the track rail, so the fix is to anchor the panel there
  or to make it sticky, and neither is a one-line change.
