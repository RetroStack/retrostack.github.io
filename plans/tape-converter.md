# Tape Converter — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
Lives in the Assembly IDE's tree; see [assembly-ide.md](assembly-ide.md).

## 1. What this covers

`/tools/tape-converter` — load a cassette image from a vintage machine and
convert it, either directly to an audio format or across to a different
system's encoding. View at `src/tools/ide/views/tape-converter/`; the format
and encoding logic is under `src/tools/ide/lib/core/emulator/cassette/` and
`src/tools/ide/lib/tape-converter/`.

Nine container formats in, 16 cross-encodings, two output formats (WAV, CSW).

## 2. How to work on this

```bash
npx jest src/tools/ide/__tests__/cassette-containers.test.ts \
  src/tools/ide/__tests__/cassette-encodings.test.ts \
  src/tools/ide/__tests__/cas-encoding.test.ts \
  src/tools/ide/__tests__/fsk-parity.test.ts \
  src/tools/ide/__tests__/basic-detokenizers.test.ts \
  src/tools/ide/__tests__/tape-converter-store.test.ts
npx playwright test e2e/converter-dropdowns.spec.ts --project=chromium
npx playwright test e2e/visual-ide.spec.ts --project=chromium   # includes this tool
```

`src/tools/ide/__tests__/helpers/roundtrip.ts` is the existing helper for encode →
decode assertions and is the right place to extend.

## 3. Coverage baseline

Part of `src/tools/ide` (59.4 % overall). The cassette libraries sit inside
`src/tools/ide/lib` at 72.8 %; the view under `src/tools/ide/views` at 32.2 %,
with 15 of 17 view files at zero.

Existing unit tests: `cassette-containers` 14, `cassette-encodings` 5,
`cas-encoding` 10, `fsk-parity` 3, `basic-detokenizers` 6,
`tape-converter-store` 5 — **43 tests for 9 containers and 16 encodings.**

## 4. Feature inventory

### Container formats — 9

| Format | Where | Covered? | Notes |
|---|---|---|---|
| TZX | `cassette/formats/tzx.ts` | partial | **blocks `0x23` (Jump) and `0x24` (Loop Start) unsupported in the linear parse** |
| TAP (Spectrum) | `tap-spectrum.ts` | partial | |
| TAP (Commodore) | `tap-commodore.ts` | partial | |
| CAS (Atari) | `cas-atari.ts` | partial | |
| CAS (MSX) | `cas-msx.ts` | partial | |
| UEF | `uef.ts` | partial | |
| CSW | `csw.ts` | partial | requires manual encoding selection |
| WAV | `wav.ts` | partial | requires manual encoding selection |
| DDP | `ddp.ts` | partial | requires manual encoding selection |

`FORMAT_TO_ENCODING` implies a source encoding for the first six. The last
three do not, and that branch is user-visible behaviour worth pinning.

### Encodings — 16 adapters

`trs80-cas`, `apple1-aci`, `kcs`, `cuts`, `bbc-micro`, `acorn-atom`,
`msx-1200`, `msx-2400`, `basicode`, `dragon-coco`, `zx-spectrum`, `c64`,
`atari`, `apple2`, `ti99`, `cosmac` — each with a name, system, reference
clock and encode/decode pair, in
`src/tools/ide/lib/tape-converter/encoding-adapters.ts`.

**Only a handful have round-trip tests.** Every one of the 16 should have an
encode → decode → identical-bytes assertion; that is 16 short tests against an
existing helper and is the single highest-value item in this plan.

### UI

| Feature | Where | Covered? |
|---|---|---|
| Drop zone, `ACCEPTED_EXTENSIONS` (`.bin` deliberately excluded) | `components/DropZone.tsx` | **none** |
| Input file info: format, size, transitions, duration, clock | `InputFileInfo.tsx` | **none** |
| Tier 1 direct conversion (WAV, CSW) | `DirectConversion.tsx` | **none** |
| Tier 2 cross-encoding: source dropdown + per-encoding convert buttons | `CrossEncodingPanel.tsx`, `EncodingTable.tsx` | e2e dropdowns only |
| Content tabs: Waveform / Hex Dump / BASIC (latter two only when data decodes) | `ContentTabs.tsx` | **none** |
| Waveform canvas with time axis | `WaveformPreview.tsx` | **none** |
| Hex dump: offset, hex, ASCII | `HexDumpView.tsx` | **none** |
| BASIC listing | `BasicListingView.tsx` | **none** |
| Format reference: 9 formats, 16 encodings, clock table | `FormatReference.tsx` | **none** |
| Conversion cache and per-id error map | `store/tape-converter-store.ts` | covered — 5 |
| Convert all | same | partial |
| Download result | same | **none** |

### Detokenizers

MS BASIC, BBC BASIC, MSX token tables, `detectAndDetokenize` — 6 tests in
`basic-detokenizers.test.ts` for three dialects.

## 5. Gaps by layer

### Unit

**Round-trip every encoding.** Sixteen adapters, a handful tested. Use the
existing `helpers/roundtrip.ts` helper: encode a known byte sequence, decode it back,
assert identity. Do the same at each adapter's reference clock.

**The count mismatch.** The adapters file header says "17 encodings",
`FormatReference.tsx` says "Supported Encodings (16)", and the array has 16
entries. A test asserting the array length equals what the UI claims would
have caught it and would keep it honest.

**Container parsing against real fixtures.** Nine formats, 14 tests between
them. Each needs at least a minimal valid file and one malformed file that must
be rejected rather than parsed into a plausible-looking empty tape.

**The three formats needing manual encoding selection** (CSW, WAV, DDP) take a
different code path from the six with an implied encoding. Both branches need
a test.

### End-to-end

The tool has no dedicated spec — only the dropdown migration in
`e2e/converter-dropdowns.spec.ts`. Worth adding a new `e2e/tape-converter.spec.ts`:
load a fixture, assert the format is detected, convert to WAV and to CSW, and
check the hex dump and BASIC tabs appear only when the data decodes.

### Visual

One baseline exists inside `visual-ide.spec.ts`. The waveform preview at a
known input would be a better one than the empty state.

## 6. Blockers

Fixture files. Nine container formats need sample images; none are currently
in the repo. They can be synthesised by the encoders themselves — encode a
known byte sequence to each container — which avoids shipping copyrighted tape
images and makes the fixtures self-describing.

Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

- **TZX blocks `0x23` and `0x24` are not supported** in the linear parse. A
  TZX using either will parse incorrectly rather than being refused. Worth a
  test that pins the current behaviour explicitly, so a future fix is visible.
- **The encoding count disagrees with itself** in three places (see above).

## 8. Done when

- [ ] All 16 encodings have an encode → decode round-trip test.
- [ ] All 9 containers have a valid fixture and a malformed-input rejection test.
- [ ] The implied-encoding and manual-encoding branches are both covered.
- [ ] The encoding count is asserted rather than restated in three places.
- [ ] `e2e/tape-converter.spec.ts` (new) exists and covers a full conversion.
- [ ] The view's component files are no longer all at zero.
- [ ] `npm run typecheck && npm run lint` clean.
