# Test plans

One document per tool. Each is written to be picked up on its own: an agent
handed a single file should be able to raise that tool's coverage from unit
through end-to-end to visual without re-deriving the feature surface or
re-surveying what already exists.

Read this file first, then your tool's file. Nothing else is required reading.

---

## The plans

| Plan | Covers | Coverage today |
|---|---|---|
| [character-rom-editor.md](character-rom-editor.md) | `/tools/character-rom-editor`, 8 importers, 6 exporters | **29.6 %** — lowest in the repo |
| [binary-rom-editor.md](binary-rom-editor.md) | `/tools/binary-rom-editor`, hex editor, compare | 55.4 % |
| [rom-export.md](rom-export.md) | `/tools/rom-export`, the 4-step wizard, 7 layout modes | part of character-editor |
| [assembly-ide.md](assembly-ide.md) | `/tools/ide`, 6 CPUs, 15 machines, 24 panels | 59.4 % |
| [assembly-converter.md](assembly-converter.md) | `/tools/assembly-converter`, 13 syntax variants | part of ide |
| [disassembler.md](disassembler.md) | `/tools/disassembler` | part of ide |
| [tape-converter.md](tape-converter.md) | `/tools/tape-converter`, 9 containers, 16 encodings | part of ide |
| [disk-converter.md](disk-converter.md) | `/tools/disk-converter`, JV1/JV3/DMK | part of ide |
| [gal-assembler.md](gal-assembler.md) | `/tools/gal`, 4 GAL devices | 50.2 % — fewest tests |
| [logic-simulator.md](logic-simulator.md) | `/tools/logic`, editor/runtime/debug | 56.2 % |
| [logic-devices.md](logic-devices.md) | the ~253-device registry, showcases, allowlist | part of logic |
| [chiptune-studio.md](chiptune-studio.md) | `/tools/chiptune-studio`, AY + SID, 6 exports | 60.7 % |
| [files.md](files.md) | `/tools/files`, the VFS browser | 86.5 % |
| [core-vfs.md](core-vfs.md) | `src/core/vfs/` — the filesystem itself | 96.8 % |
| [core-editor-library.md](core-editor-library.md) | editor shell, library shell, shared components | 55.7–98.8 % |
| [site-shell.md](site-shell.md) | layout, home, routes, component catalog | 1.8–94.5 % |
| [screensaver.md](screensaver.md) | `src/core/screensaver/` | 84.2 % |

---

## The one pattern worth knowing before you start

Coverage in this repo is not randomly distributed. It splits almost perfectly
by layer, in every single tool:

| Layer | Typical coverage | Why |
|---|---|---|
| `lib/` — pure logic | 58–94 % | Testable without a DOM, so it got tested |
| `hooks/` | 20–72 % | Mixed |
| `components/` | 0–24 % | Needs rendering, so it did not |
| `views/` | **0–5 %** | Needs rendering and routing, so it really did not |

`src/tools/chiptune/lib` is at 94.2 % while `src/tools/chiptune/views` is at
**0.0 %**, across 33 files. `src/tools/logic/lib` is at 79.3 % over 282 files
while `src/tools/logic/views` is 0 %. The simulation cores, chip emulation,
assemblers, importers and exporters of this project are genuinely well tested.
Almost nothing that a user actually clicks on is.

**So the highest-value work in nearly every plan is the same shape:** render
the views and components, and cover the wiring between well-tested pure logic
and the UI that drives it. Where a plan disagrees with that, it says so.

The second thing worth knowing: **counting tests will mislead you.** The
character editor has 1,689 unit tests and the lowest coverage in the repo
(29.6 %), because those tests are concentrated in `lib/` while 52 of its 56
view files are never rendered. Use the coverage figures, not the test counts.

---

## Coverage baseline

Measured **2026-08-30** with `npx jest --coverage --coverageReporters=json-summary`
over the whole tree — the first whole-repo baseline this project has had. The
`coverage/` directory previously held only `src/core/vfs`.

| Area | Files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|
| `src/core/editor` | 14 | 98.8 | 96.6 | 100.0 | 100.0 |
| `src/core/vfs` | 29 | 96.8 | 90.2 | 97.2 | 98.2 |
| `src/resources` | 16 | 94.5 | 86.5 | 96.4 | 96.8 |
| `src/core/lib` | 41 | 88.2 | 84.9 | 78.4 | 88.2 |
| `src/tools/files` | 4 | 86.5 | 79.3 | 84.6 | 89.0 |
| `src/core/hooks` | 26 | 84.5 | 84.4 | 82.6 | 86.0 |
| `src/core/screensaver` | 23 | 84.2 | 70.4 | 87.8 | 85.7 |
| `src/core/library` | 15 | 68.4 | **23.8** | 56.5 | 69.6 |
| `src/layout` | 14 | 62.7 | 48.9 | 41.7 | 64.8 |
| `src/tools/chiptune` | 102 | 60.7 | 51.9 | 52.2 | 61.5 |
| `src/tools/ide` | 311 | 59.4 | 51.0 | 48.5 | 61.2 |
| `src/tools/logic` | 373 | 56.2 | 42.8 | 44.7 | 57.2 |
| `src/core/components` | 59 | 55.7 | 40.6 | 41.2 | 56.7 |
| `src/tools/binary-editor` | 80 | 55.4 | 41.7 | 42.1 | 56.4 |
| `src/tools/gal` | 29 | 50.2 | 40.7 | 41.9 | 51.1 |
| `src/home` | 5 | 34.9 | 33.3 | 30.0 | 35.0 |
| `src/tools/character-editor` | 152 | **29.6** | 21.0 | 24.9 | 29.6 |
| `src/app` | 55 | **1.8** | 4.2 | 3.7 | 1.8 |
| `src/dev` | 2 | **0.0** | 0.0 | 0.0 | 0.0 |
| **TOTAL** | **1350** | **55.7** | **44.9** | **46.1** | **56.5** |

Regenerate with:

```bash
npx jest --coverage --coverageReporters=json-summary --coverageReporters=text-summary --silent
```

CLAUDE.md targets, none of which are enforced outside `src/core/vfs/`:
pure functions **> 90 %**, hooks **> 80 %**, components **> 70 %**.

---

## The estate as it stands

| | |
|---|---|
| Unit | 390 suites, 10,583 tests, 384 snapshots (~200 s) |
| End-to-end | 35 specs, 323 unique tests × 11 browser projects = 3,553 |
| Visual | 7 snapshot directories, 571 `.png` baselines |

---

## Every plan follows the same eight sections

1. **What this covers** — routes, source root, what the tool is.
2. **How to work on this** — scoped commands, which existing specs to extend.
3. **Coverage baseline** — this tool's measured numbers, by sub-directory.
4. **Feature inventory** — every user-facing capability, with its coverage state.
5. **Gaps by layer** — unit → e2e → visual, ordered by value.
6. **Blockers** — what cannot be tested today without a human.
7. **Known defects worth a regression test** — real bugs already recorded.
8. **Done when** — a checklist.

An agent that has read one plan can navigate any of them.

---

## Conventions that apply everywhere

From `CLAUDE.md` and the repo's own precedent. A plan will not repeat these.

**Where tests live.** Unit tests are co-located in `__tests__/<module>.test.ts`
next to the code. End-to-end specs live in `e2e/` at the repository root, never
under `src/`. Visual specs are `e2e/visual-<tool>.spec.ts` with a committed
`-snapshots/` directory beside them.

**Imports.** Always the `@/` alias; never `../` (lint enforces this, with
co-located `__tests__` exempt for their `../subject` import). No barrel files.

**Test the behaviour, not the implementation.** The house rule is that a test
should assert expectations and business logic, not be shaped to make itself
pass. Two examples from this repo worth copying: the screensaver suite asserts
audio levels *at the output*, multiplying through the submix and master, rather
than reading a voice gain in isolation — so a loud voice behind a quiet bus
passes and a quiet voice behind a hot bus fails. And the logic device allowlist
uses `it.failing`, so fixing a known-broken device turns the entry red until
someone removes it.

**jsdom has no canvas and no Web Audio, and this project does not polyfill
either.** Do not add `jest-canvas-mock`. The established pattern is a narrow
structural interface plus a recording fake:

- `src/tools/chiptune/lib/playback/__tests__/fakes.ts` — a hand-written
  `FakeAudioContext` with a manually advanced clock.
- `src/core/screensaver/lib/__tests__/audioFakes.ts` — records node creation,
  the connection graph and every scheduled `AudioParam` call.
- `src/core/screensaver/lib/types.ts` — `Canvas2D`, a subset of
  `CanvasRenderingContext2D` that a recording fake satisfies.

**`matchMedia` is stubbed to always return `matches: false`** in
`jest.setup.ts`, so `usePrefersReducedMotion()` and every breakpoint hook read
false unless a test overrides it. Responsive behaviour needs an explicit
override or an e2e test at a real viewport.

**`triggerDownload` in `src/core/lib/download.ts` is the only permitted
download site.** `download-sites.test.ts` greps `src/` and fails the build
otherwise. A test that needs to assert a download intercepts that.

**Dependency injection over mocking.** Every hook with an external dependency
accepts it as an option — `useOwnerMode({ storage })`, `usePlayback({
createEngine })`, `useScreensaverSettings({ storage })`. Use
`createMemoryStorage()` from `src/core/lib/storage/interfaces.ts` rather than
stubbing `localStorage`.

**End-to-end conventions.** Never `networkidle`; use the helpers in
`e2e/support/settle.ts` (`gotoSettled`, `settle`, `settleForScreenshot`). Call
`suppressFirstRunOverlays` and `suppressStorageInfoToast` from
`e2e/support/firstRunOverlays.ts` in any spec that clicks inside an editor —
the tips overlay and onboarding tour both open on a first visit and their
backdrops intercept pointer events. Use role-based locators. For an assertion
that only needs one browser, `test.skip(testInfo.project.name !== "chromium",
"one project is enough")` is the established idiom.

**Do not assert on sound.** Headless Chromium runs `--mute-audio`, Firefox
ignores `--autoplay-policy` and WebKit has no equivalent. Assert transport
state, DOM state and the playhead instead.

---

## Blockers that apply to every plan

These are structural. A plan should reference this section rather than restate
it, so there is one place to update. `docs/follow-ups.md` §5 records the first
three from the codebase's own point of view.

**CI runs neither end-to-end nor visual tests.** `.github/workflows/ci.yml`
runs typecheck, lint, `npm run test`, `npm run test:devices:report` and the
build on `ubuntu-latest`. The Playwright and visual jobs are commented out,
with their reasons. **Every e2e and visual test you add is a local gate only.**
Unit tests are the only thing protecting a merge.

**Visual baselines are macOS-only.** Every committed snapshot carries a
`-darwin` suffix, which is why the suite cannot run on `ubuntu-latest`.
Generating Linux baselines would let CI run them; that is its own piece of work
and is not in any of these plans.

**End-to-end tests never exercise the shipped artifact.**
`playwright.config.ts` runs `npm run dev`. Production is a static export with
`trailingSlash: true`, a service worker and a CSP meta tag — none of which is
covered by anything.

**`npm run validate` runs the visual suite twice.** Its `test:e2e` leg runs all
3,553 tests, which already include every `visual-*.spec.ts`; the `test:visual`
leg then runs them again. Do not "fix" a slow validate by deleting the wrong
one.

**Machine ROMs are user-supplied.** `public/roms/` is gitignored. Five ROMs
happen to be present on the machine this baseline was measured on, so the
ROM-gated IDE suites (`apple1-e2e`, `trs80-e2e`, `trs80-ei`, `machine-smoke`,
`macro-expand` — roughly 110 tests) pass here and **skip on a clean checkout**.
Only `altair8800` and `imsai8080` boot without a ROM. Treat green as
provisional there.

---

## Commands

```bash
npx jest src/tools/<tool>                          # one tool's unit tests
npx jest src/tools/<tool> --coverage               # ...with coverage
npx playwright test e2e/<spec>.spec.ts --project=chromium
npx playwright test e2e/visual-<tool>.spec.ts --project=chromium
npm run test:visual:update                          # re-record baselines (macOS only)
npm run test:devices:report                         # logic device allowlist drift
npm run typecheck && npm run lint                   # before every commit
```
