# Chiptune Studio

Compose 8-bit music in the browser. Tracks as lanes, reusable clips along each lane, a
piano roll or a drum grid inside each clip, and playback through re-implementations of the
**AY-3-8910 / YM2149** and the **MOS 6581 / 8580 (SID)**. Served at
`/tools/chiptune-studio`.

Vocabulary, outside in: **Song** → **Track** (one lane, one chip, three voices) → **Clip**
(a placement of a pattern on a lane) → **Pattern** (the notes, and the thing that loops) →
**Note**.

## Layout

- `lib/audio/` — the DSP. `renderer.ts` is the one place a song becomes audio;
  `chips/` holds the two chip emulations, `instruments/` the replayer and the presets,
  `sequencer.ts` the arrangement flattener
- `lib/model/` — types, validator, labelled reducers, arrangement resolution, voice
  allocation, diagnostics, the chord track
- `lib/export/` — WAV via `core/lib/audio/wav`, MIDI, VGM, the register dump, the
  `.rsong.json` file format and the share-link codec
- `lib/import/` — the Standard MIDI File reader (`midiImport.ts`): formats 0 and 1 into a
  song, with what did not fit a chip song reported as issues
- `lib/playback/` — the `AudioEngine`: chunk queue, scheduling, audition
- `lib/content/` — the authoring DSL, the three built-in songs, the new-song templates
- `lib/help/` — the glossary and the shortcut list
- `worker/` — the render worker and its message protocol
- `views/` — `Page.tsx` (library), `edit/`, `export/`, `import/`, `new/`, `shared/`

## Audio architecture

**One renderer, two consumers.** Playback and export both drive `SongRenderer`. There is
no second signal path, so an exported file cannot drift from what the preview sounded
like. Export forces the `maximum` quality tier and always renders from frame zero,
whatever playback is set to.

**Render and queue, not AudioWorklet.** The worker renders 200 ms chunks ahead of the
`AudioContext` clock; each becomes an `AudioBuffer` played by
`AudioBufferSourceNode.start(exactTime)`, chained from `source.onended` rather than a timer
so a background tab does not stall it. A worklet would need a blob URL, which the
production CSP blocks (`script-src 'self' 'unsafe-inline'`), or a second build step — and
that would mean playback and export running different builds of one source.

**Chunk invariance is asserted.** Fifty 200 ms chunks must be bit-identical to one 10 s
pass, which is what forces phase accumulators, LFSRs, envelope counters, filter state and
the decimator's FIR history to survive a call boundary.

**Generations.** Every worker command carries one and every event echoes it, so a chunk
rendered against a song that has since been edited is dropped rather than played.

**Quality tiers.** `fast` (4× output rate, half-band cascade), `accurate` (chip rate,
two-stage polyphase FIR — the playback default) and `maximum` (longer taps, always used
for export). `?debug=audio` reports per-chunk render time, queue depth and underruns on
the machine actually running it. The status bar's Quality chooses the playback tier,
which this browser remembers. An engine is built for one tier, so a change ends it
(`usePlayback.resetEngine`); the next Play builds another and starts where the song was.

**Seeking is not sample-faithful.** Chips are reset and the event layer replayed. Macros
land where they would have, since they are read by tick. A SID voice's level is in its
envelope, which the reset empties, so each voice's envelope is then worked forward from
its note's timings (`SidEnvelope.fastForward`): a held note is not struck again and a
release tail is kept, to within a step of the level. Oscillator phase, the noise LFSR
and filter state do not match a from-zero render. Files are the canonical rendition;
mid-bar playback is a preview.

**Swing is a function of the row.** `rowToTick` (`lib/model/position.ts`) delays every
second row by the swing's share of half a row: the first row of a pair is that much longer
and the second that much shorter, so a song is as long as it was. The renderer places every
note's start and end with it and carries nothing about it across a chunk's edge, which is
what keeps chunk invariance; the playhead reads its row back with `tickToRow`, from the
swing the worker reports beside `ticksPerRow`; the MIDI export places its notes the same
way. With no swing it is the row times the ticks in one, to the bit.

**The meters that follow the position read the song, not the renderer.** The track rail's
voices meter and the piano roll's lit keys come from `lib/model/sounding.ts`: the notes the
arrangement holds at the playing row, with no more voices than a chip has. `useSoundingNow`
reads the position on every animation frame, as the playhead does, and tells React only
when what it says has changed. A song that is not playing holds nothing.

## Chips

Both are driven by **register writes at a 50 Hz engine tick**, the way the hardware was,
and run at their own clock between ticks. Nothing is copied from reSID, which is GPL-2.0 —
everything is derived from published documentation, with sources in each module header.

| | AY-3-8910 / YM2149 | MOS 6581 / 8580 |
|---|---|---|
| Voices | 3 tone | 3, each with its own ADSR |
| Shared | one noise generator, one envelope generator | one filter |
| Modelled | both volume tables, nonlinear channel summing, all 16 envelope shapes | combined waveforms via a bit-bleed model, the real 15-bit LFSR rate counter (so the ADSR delay bug reproduces), fitted cutoff curves, the nonlinear volume DAC |

A driver notes what the hardware cannot do rather than picking a winner silently: two
voices asking the AY's single noise generator for different periods, a second voice wanting
its one envelope generator, a pitch past the SID's frequency register. The Issues panel
finds the same three from the song (`lib/model/diagnostics.ts`: `shared-noise`,
`shared-envelope`, `out-of-range`), so they are listed before anything is played. The
driver's own per-tick warnings travel as far as `usePlayback` and are not shown.

## Exports

| Format | Carries | Does not |
|---|---|---|
| WAV, and per-track stems | Exactly what you heard | Anything editable |
| MIDI (SMF format 1) | The arrangement, clip repeats expanded | Any of the chip sound |
| VGM 1.51 | AY register writes, exactly | **SID** — the format has no 6581 or 8580, and holds at most two AY chips of one clock and kind |
| Register dump (CSV) | Every register at every frame, of each track the VGM leaves out: a SID track (`-sid.csv`), or an AY track it has no room for (`-ay.csv`, R0–R13 and when the envelope was struck) | Playability; it is a dump, not a format |
| `.rsong.json` | Everything | — |
| Share link | Everything, inside the URL: `#1:` and the song compressed, in URL-safe base64. A link made before links had a version still opens | Songs past the URL length limit |

`vgmCoverage` works out which tracks a VGM can hold *before* the download starts, and the
export page names each one it must leave out and why.

## Imports

The import page and `chiptune_import_song` take a `.rsong.json` file, a Standard MIDI File
or a share link, and both read a file through `decodeImportedFile`
(`lib/import/importedFile.ts`), which knows a MIDI file by its first bytes. A song file
comes in whole, repaired where it has to be. A MIDI file gives its notes, tempo and time
signature (`lib/import/midiImport.ts`); what it has that a chip song cannot hold, such as a
fourth note at once or a tempo that changes, is listed. Either way a file with a list is
held until the list is accepted.

A share link opens on the shared page, which shows the song and plays it (`usePlayback`
over the song the link carries; `chiptune_play_shared_song`) before anything is saved.

## Conventions

- **`triggerDownload` is the only download site.** `download-sites.test.ts` greps all of
  `src/` and fails the build if anything else sets `.download`.
- **The worker's dependency tree is React-free.** `lib/audio`, `lib/model`, `lib/theory`,
  `lib/types.ts` and `worker/` must not import components, stores or `@/app`, nor touch
  `window`/`document` (ESLint `error`). The same holds for what they load from core:
  `core/lib/audio` and `core/lib/errors.ts`.
- **Reducers carry a human label.** The history slider shows them, so "Moved clip to bar 9"
  reads as a history you can navigate.
- **Songs are files.** `ChiptuneStorage` (`lib/storage/storage.ts`) keeps a song as a file
  of type Song in the shared file store (`lib/storage/vfsSongs.ts`), under the song's own
  id, so `?id=` links, snapshots and the recovery copy name the file, and Files' Open
  (`?file=`) is the same id. The payload is the `.rsong.json` file itself, so a song
  downloads from Files as a file Import reads; the pin and tags are the file's. A song file
  this tool did not write (an upload) goes through `validateSong` and is never a built-in.
  Songs saved before are brought across once (`lib/storage/legacyAdoption.ts`) and the old
  store is kept. With no IndexedDB the songs stay in localStorage. The example songs are
  the tool's own seeding (`lib/content/seed.ts`), not the file store's bundled content:
  that would give them new ids.
- **Snapshots are whole songs, and a restore is an edit.** `useSongSnapshots` wraps the
  shared snapshot hook around `lib/storage/snapshots.ts`, and the toolbar's Snapshots opens
  the shared dialog (`core/components/SnapshotsModal`). Restore goes through `restoreSong`,
  so Undo has what it replaced; ten are kept for a song, a built-in has none, and deleting
  a song in the library deletes its snapshots.
- **A repair is said.** `validateSong` reports every value it changes: `numberOr`,
  `wholeOr`, `stringOr`, `booleanOr` and `oneOf` take a callback that is told what the
  value was and what was used, and the song, each pattern and each track hand them one for
  the field's path. A value that is not there takes its default and is no repair. Notes and
  clips are counted, since a song has many. The import page holds a repaired song until its
  repairs are accepted, so a file with a bad value now asks where it used to open.
- **Mod+Wheel zooms.** Over the timeline or the piano roll, a wheel with Ctrl or Cmd held
  steps the zoom the two share (`useModWheelZoom`, a native listener, since React's is
  passive). A trackpad's pinch arrives the same way and is added up into steps. There is no
  touchscreen pinch and no long-press menu: see `docs/follow-ups.md`.
- **A slide glides into the next note on its voice.** A note with `slideToNextSemitones`
  glides evenly over its whole length and is at the following note's pitch as that note
  starts. The sequencer points the slide at the note that follows on the voice as
  allocated (`resolveSlides`), so a slide still lands after that note is moved; the stored
  interval is used where nothing follows. The drivers add it to the pitch per tick, as a
  function of the tick alone, so chunked and whole renders agree. A MIDI file does not
  carry it.
  The pattern toolbar's Slide makes one for the selected notes (`setSlideToNext`), storing
  the interval to the note that follows on the voice in the pattern, the voice's first note
  for its last. The roll draws a slide as a line across its note, to where it lands now.
- **A note has a velocity.** The pattern's toolbar sets how hard the selected notes are
  played (`setNotesVelocity`, one step for any number of notes), the roll fills a softer
  note fainter (`velocityAlpha`), and a screen reader is told a velocity that is not full.
  The drivers scale an AY's level and a SID's sustain by it, as they always did.
- **The library edits a song's details.** A card's Edit Metadata sets the song's name,
  description, author and tags, which the library's search reads and its filters use. The
  dialog and `chiptune_update_song` hold an edit with `lib/library/songDetails.ts`. The
  shared metadata form is a ROM's (maker, system, chip, locale), so the dialog is the
  tool's own. A built-in song's details are not changed.
- **Chip Settings is the track's own.** A track's menu opens Chip Settings: an AY's
  variant, stereo and clock, or a SID's model, filter curve, clock, the one filter's cutoff,
  resonance and bands, and the chip's volume. A change goes through `setChipConfig`, which
  holds it with `validate.ts`'s `readChipConfig`: one place says what a chip's settings may
  be, for a song that is opened and for one that is edited. A changed chip rebuilds its
  runtime in the renderer, and a note that is tried out plays through the track's settings.
- **Song Settings is the song's own.** The toolbar's Song Settings holds what a song has
  beside its tracks: its name, its key (which the chord lane's suggestions and Snap to Key
  follow), its length in bars and the master limiter. Each is an edit as it is made, through
  `renameSong`, `setKey`, `setLengthBars` and `setLimiter`; the chord lane's Clear is
  `clearChords`. A built-in song has no settings to change.
- **Every setting of an instrument has a control.** The Sound tab's Pitch section holds the
  arpeggio, the pitch bend (the `pitch` macro, in cents, three octaves either way) and the
  vibrato's depth, rate and delay in ticks; the header holds the instrument's name, held to
  the rule a track's name is, and its category, which the preset picker groups by and a MIDI
  export picks a sound by. `chiptune_set_instrument` takes each at the control's range.
- **A preset is marked by name, and a macro's markers go on any step.** Choosing a preset
  copies it under an id of its own, so the picker marks the preset of the instrument's chip
  that has its name (`presetOf`): a copy stays marked however its sound is changed, until
  it is renamed. In the macro editor Alt-click a step for the loop's start and Shift-click
  for the release's (again takes it off); Loop and Release still put them on the first and
  last step, and − Step shortens the table by one. `chiptune_set_instrument` takes
  `loopStep` and `releaseStep` beside `loop` and `release`.
- **A section marker belongs to a bar, and a bar holds one.** The ruler's markers (Intro,
  Verse, Chorus) are added from the rail's + Section, at the bar the playhead is in, and
  renamed or deleted where they stand: a marker is a button that opens its name in place.
  The edits are `addSection`, `updateSection` and `removeSection`, which keep the markers
  in the order the bars come; what a name and a place may be is `lib/model/sectionMarkers.ts`,
  for the ruler and for `chiptune_edit_sections`, which can also move one. A marker's
  colour is given in turn and has no control.
- **A pattern is every clip's that plays it.** The Clip tab renames the clip's pattern and
  duplicates it for that clip alone (`duplicateClipPattern`: the copy and the clip that now
  plays it, in one step). A pattern no clip plays is deleted from its row in Issues, which
  is where it is listed; an agent's `chiptune_edit_pattern` refuses to delete one a clip
  still plays, since the model would take the clip with it.
- **A track's menu edits through the reducers.** Rename, Move Up, Move Down and Delete in
  the rail are `updateTrack`, `moveTrack` and `removeTrack`, one undo step each. Delete asks
  first, and what was selected on the track is let go of (`forgetTrack`), which the agent's
  `chiptune_edit_track` calls too. A name is held to `lib/model/trackName.ts` on both ways in.
- **The playhead and the level meters are written into the DOM from `rAF`**, never React
  state: sixty re-renders a second across a grid of clips is the most likely source of
  jank here.
- **Duplicate is one action.** `duplicateSong` (`lib/library/songActions.ts`) copies a
  stored song for the library's card and its tool. The editor's Duplicate saves the song
  as it is open (`useSongEditor.duplicate`, through `saveSongCopy`), so the copy has the
  changes not yet saved and the open song stays unsaved. On a built-in the toolbar calls
  it Duplicate to Edit. `chiptune_duplicate_song` (`lib/agent/duplicate.ts`) is on both
  pages; in the editor it copies only the open song.
- **Preferences are the browser's, not the song's.** The quality tier
  (`lib/playback/quality.ts`), and the scope's mode and colour and the roll's snap and note
  length (`lib/storage/preferences.ts`), are read when the editor opens and written when
  they change. A stored value is checked part by part, and a bad part takes its default.
  The library's view mode has a key and is not stored: core `useLibraryPageState` takes none.
- **Standard theme.** `force-dark` is gone; every tool, imported or not, now follows the
  site theme.

## Testing

`npm run test` covers the DSP and model layers in Node with no mocking — they are DOM-free
and Web-Audio-free by construction. The fidelity tests assert acoustics rather than
regression: an aliasing floor below −60 dB, spectral shape per waveform, filter stability
across a cutoff × resonance sweep, ADSR timings against published hardware figures, and
the AY volume tables' monotonicity and ≈1.5 dB step.

`e2e/chiptune-studio.spec.ts` drives the tool through the DOM. It deliberately never
asserts on sound: headless Chromium launches with `--mute-audio`, Firefox ignores
`--autoplay-policy` and WebKit has no equivalent. What it asserts is that the transport
state flips and the playhead advances.

`e2e/visual-chiptune-studio.spec.ts` holds the baselines. Everything animated is stopped
first, and `next dev`'s build indicator is hidden — either in a shot makes it fail at
random.
