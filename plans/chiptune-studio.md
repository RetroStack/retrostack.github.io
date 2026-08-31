# Chiptune Studio — test plan

Read [README.md](README.md) first for the shared conventions and blockers.

## 1. What this covers

`/tools/chiptune-studio` — compose 8-bit music for the AY-3-8910 and the MOS
6581/8580 SID, and export it. Source root `src/tools/chiptune/`.
`src/tools/chiptune/README.md` is the authoritative design document and should
be read before changing anything in `lib/audio/`.

Vocabulary: **Song → Track** (one lane, one chip, three voices) **→ Clip** (a
pattern placed on a lane) **→ Pattern** (the notes) **→ Note**.

Two architectural invariants govern the tool and both are already asserted:
one renderer serves both playback and export, so an exported file cannot drift
from the preview; and fifty 200 ms chunks must be bit-identical to one 10 s
pass, which is what forces every piece of state surviving a call boundary to be
carried correctly.

## 2. How to work on this

```bash
npx jest src/tools/chiptune                             # 49 suites, 1,116 tests
npx jest src/tools/chiptune --coverage
npx playwright test e2e/chiptune-studio.spec.ts \
  e2e/chiptune-binary-papercuts.spec.ts --project=chromium
npx playwright test e2e/visual-chiptune-studio.spec.ts --project=chromium
```

`src/tools/chiptune/lib/audio/__tests__/renderer.test.ts` takes **190 seconds**
— the slowest suite in the repo. Scope your runs while iterating.

Existing specs to **extend, not duplicate**:

| File | Covers |
|---|---|
| `e2e/chiptune-studio.spec.ts` | 27: seeding, library filter, open-by-URL, arrangement, chord lane, piano roll, drum grid, note editing + undo + persistence, transport, glossary, mixer, export formats + MIDI download, share links. `timeout: 90_000` |
| `e2e/chiptune-binary-papercuts.spec.ts` | 3: new-file size refusal, empty search message, import size cap |
| `e2e/accessibility.spec.ts` | disabled piano keys on read-only songs |
| `e2e/visual-chiptune-studio.spec.ts` | 10 baselines |

Reuse `e2e/support/chiptune.ts` — song ids, library and clip helpers,
`freezeForScreenshot`.

**The worker dependency tree is React-free by ESLint `error`.** `lib/audio`,
`lib/model` and `worker/` may not import components, stores or `@/app`, nor
touch `window`/`document`. They must also stay deterministic: the same song has
to render identically in playback and in export.

Test fakes already exist: `lib/playback/__tests__/fakes.ts` (a
`FakeAudioContext` with a manually advanced clock) and `harness.ts`.

## 3. Coverage baseline

Measured 2026-08-30. Overall **60.7 % statements** across 102 files.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/tools/chiptune/views` | 33 | **33** | 0.0 | 0.0 | 0.0 | 0.0 |
| `src/tools/chiptune/components` | 6 | 5 | 13.9 | 7.0 | 14.3 | 13.6 |
| `src/tools/chiptune/hooks` | 6 | 2 | 69.0 | 53.6 | 62.9 | 70.6 |
| `src/tools/chiptune/worker` | 4 | 2 | 80.7 | 85.7 | 81.8 | 82.7 |
| `src/tools/chiptune/lib` | 53 | 1 | **94.2** | 87.7 | 93.1 | 95.8 |

`lib/` at 94.2 % is the best-covered tool library in the repo — the chips, the
song model, the exports and the playback engine are all thoroughly tested.
**All 33 view files are at zero**, and they contain the entire editor: the
arrangement surface, the piano roll, the drum grid, the mixer, the scope and
every inspector.

## 4. Feature inventory

### Chip emulation

| Feature | Where | Covered? |
|---|---|---|
| AY-3-8910 / YM2149: 3 tone voices, noise, envelope, 16 shapes | `lib/audio/chips/ay.ts` | covered — 49 |
| AY volume tables, nonlinear channel summing | same | covered |
| SID 6581/8580: 3 voices, ADSR, filter | `lib/audio/chips/sid.ts` | covered — 36 |
| SID combined waveforms via bit-bleed model | `sidOscillator.ts` | covered — 36 |
| SID 15-bit LFSR rate counter — **the ADSR delay bug reproduces** | `sidEnvelope.ts` | covered — 24 |
| SID fitted cutoff curves, nonlinear volume DAC | `sidFilter.ts` | partial |
| Register writes at a 50 Hz engine tick | `lib/audio/renderer.ts` | covered — 36 |
| Driver hardware-limit warnings (two voices, one AY noise generator; SID pitch overflow) | `lib/audio/instruments/driver.ts` | covered — 33 |
| Quality tiers fast / accurate / maximum | `lib/playback/quality.ts` | covered — 6 |
| Export always forces `maximum` regardless of playback setting | `lib/export/renderJob.ts` | covered — 14 |
| Chunk invariance: 50 × 200 ms ≡ one 10 s pass | `renderer.test.ts` | covered |

### Song model

`reducers` 46, `chordTrack` 37, `arrangement` 29, `diagnostics` 27,
`voiceAllocator` 23, `position` 11, `defaultInstrument` 10, `validate` 4 —
**well covered**. Every one of the ~20 labelled reducers carries a human label
shown in the history slider; the labels themselves are worth an assertion since
they are user-visible.

### Editor views — all at 0 %

| Surface | Where | Covered? |
|---|---|---|
| Arrangement grid, ruler, playhead, clip blocks, track rail | `views/edit/components/Arrangement*.tsx` | **none** (geometry covered: 27) |
| Chord lane + rail header | `ChordLane.tsx` | **none** (`chordTrack` model covered) |
| Piano roll: surface, canvas, note list, keys | `PianoRoll*.tsx` | **none** (geometry 35, keyboard 38) |
| Drum grid | `DrumGrid.tsx` | **none** (`drumGrid` model 21) |
| Clip inspector: loop mode, repeats, transpose, pattern swap | `ClipInspector.tsx` | **none** |
| Instrument inspector: AY envelope glyphs, SID waveform flags | `AyInstrumentPanel.tsx`, `SidInstrumentPanel.tsx` | **none** |
| Macro editor — step tables up to 64 ticks | `MacroEditor.tsx` | **none** (`macro` model 16) |
| Preset picker, 28 presets in 5 categories | `PresetPicker.tsx` | **none** (`presets` 14) |
| Instrument preview graph | `InstrumentPreviewGraph.tsx` | **none** |
| Mixer: faders, peak meters written from rAF into the DOM | `Mixer.tsx` | **none** |
| Scope: phosphor palettes, trigger detection, modes | `Scope.tsx` | **none** (`scopePalette` 10) |
| Issues panel: severity, message, suggested fix, go-to target | `IssuesPanel.tsx` | **none** (`diagnostics` 27) |
| Help panel: glossary + shortcuts, Mac-aware modifiers | `HelpPanel.tsx` | **none** (`help` 19) |
| Transport: play/pause/stop/loop/tempo/bar:beat | `TransportControls.tsx` | e2e only |
| Zoom levels, snap divisions, lane height | `lib/arrangementGeometry.ts`, `clipDrag.ts` | model covered — 27 + 14 |
| Audio debug HUD (`?debug=audio`) | `AudioDebugHud.tsx` | **none** |

### Export

| Format | Where | Covered? | Notes |
|---|---|---|---|
| WAV, 8/16/24-bit, 44.1 kHz | `@/core/lib/audio/wav` | covered — 23 | |
| WAV stems, one per track | `views/export/` | **none** | view is at 0 % |
| MIDI SMF format 1, repeats expanded | `lib/export/midi.ts` | covered — 16 | |
| VGM 1.51, AY register writes | `lib/export/vgm.ts` | covered — 19 | |
| **SID CSV alongside VGM, not a separate option** | `lib/export/sidDump.ts` | covered — 12 | a SID-only song yields CSVs and no VGM; a previous bug produced 1,679 bytes of silence |
| `vgmCoverage()` names excluded tracks before download starts | `lib/export/vgm.ts` | covered | |
| `.rsong.json` | `lib/export/songFile.ts` | covered — 19 | |
| Share link, DEFLATE + base64url | same | covered + e2e | |
| Register log | `lib/export/registerLog.ts` | covered — 17 | |

### Content and library

| Feature | Where | Covered? |
|---|---|---|
| Authoring DSL: `.` holds, `-`/`===`/`off` cut, `[C-4 E-4]` chords, throws on bad tokens | `lib/content/dsl.ts` | covered — 22 |
| 3 built-in songs (Blip Test, SID Lullaby, Neon Arcade) | `lib/content/builtinSongs.ts` | covered — 16 |
| Seeding once per version; a deleted built-in **comes back** on a version bump | `lib/content/seed.ts` | partial |
| 4 new-song templates | `lib/content/templates.ts` | covered — 9 |
| Library sort: modified, created, name, tempo, length | `lib/library/filters.ts` | covered — 18 |
| Song card, grid, filters, preview | `components/library/` | 1 of 4 (`SongPreview` 5) |

## 5. Gaps by layer

### Unit

**The editor views — all 33 of them.** This is the whole gap. The underlying
models are excellent (94.2 %), so what is missing is the wiring between a
well-tested model and the surface that drives it. Start where a model already
exists to assert against:

- `PianoRollNoteList` and `PianoRollSurface` against `pianoRollGeometry` and
  `rollKeyboard` (38 tests of keyboard navigation with no component using them
  in a test).
- `DrumGrid` against `lib/drumGrid.ts`.
- `ClipBlock` and `ArrangementGrid` against `arrangementGeometry` and
  `clipDrag`.
- `IssuesPanel` against `lib/model/diagnostics.ts` — severity, message,
  suggested fix and the go-to target are all model output already tested.
- `HelpPanel` against `lib/help/` — including that `allShortcuts()` binds no
  key twice, which the helper exists specifically to allow.

**Instrument panels.** The AY envelope glyphs (16 shapes) and SID waveform
flags are direct renderings of tested model values.

**Mixer and Scope** write from `rAF` straight into the DOM rather than through
React state. That is deliberate and documented, and it means a test must assert
on the DOM after a frame, not on a rendered value.

**Seeding rules.** That a user's *copy* of a built-in is never touched, but a
built-in the user deleted comes back on a version bump, is surprising enough
to deserve an explicit test.

### End-to-end

The 27-test spec is the most thorough in the repo. What remains:

- **WAV stems export** — the one format with no coverage at any layer.
- **Instrument editing end to end**: pick a preset, edit a macro, audition it,
  hear nothing (headless is muted) but assert the graph updates.
- **The Issues panel as a workflow**: create a diagnosable condition (two AY
  voices demanding different noise periods), see the warning, follow its
  go-to target.
- **Quality tier switching** and that export ignores it.

### Visual

Ten baselines already. Worth adding: the instrument inspector for each chip,
the Issues panel populated, and the scope with a non-default phosphor palette.

## 6. Blockers

**Never assert on sound.** Headless Chromium runs `--mute-audio`, Firefox
ignores `--autoplay-policy`, WebKit has no equivalent. The existing spec's
policy — assert transport state flips and the playhead advances — is the
correct one and should be maintained. Clicking Play *is* a real user gesture,
so no launch flags are needed for the `AudioContext` to start.

**Playback is render-and-queue, not AudioWorklet**, because a blob-URL worklet
is blocked by the production CSP. Any test that assumes a worklet is testing
something that does not exist.

**Seeking is not sample-faithful** by design — chips are reset and the event
layer replayed, so envelopes and macros land correctly but the noise LFSR and
filter state do not match a from-zero render. Do not write a test asserting
they do.

Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

From `docs/follow-ups.md` §12 and the tool README:

- The **SID-only VGM export** bug (1,679 bytes of silence) is fixed and
  covered; keep that test.
- `triggerDownload` is the only permitted download site and
  `download-sites.test.ts` enforces it repo-wide. Any new export path must go
  through it.
- Generations: worker commands and events carry a generation so a chunk
  rendered against a stale song is dropped. Covered in `engineEditing` (11);
  worth extending as editing surfaces gain tests.

## 8. Done when

- [ ] No view file is at 0 %; `views/` is above 40 % statements.
- [ ] `components/` is above 60 % (from 13.9 %).
- [ ] Every surface with a tested model has a component test asserting against
      that model — piano roll, drum grid, arrangement, issues, help.
- [ ] `hooks/` is above 80 % (from 69.0 %).
- [ ] WAV stems export is covered at some layer.
- [ ] The seeding rules (copy untouched, deleted built-in returns) are pinned.
- [ ] `lib/` stays above 90 % — do not regress the best library in the repo.
- [ ] `npm run typecheck && npm run lint` clean; the React-free worker guard
      still passes.
