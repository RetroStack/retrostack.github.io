# Screensaver — test plan

Read [README.md](README.md) first for the shared conventions and blockers.

## 1. What this covers

`src/core/screensaver/` — a Windows 95 Disk Defragmenter that covers the whole
app after five minutes of inactivity, with procedurally synthesised hard drive
noise. Launchable on demand from the owner-mode Dev links in the footer.

The newest subsystem in the repo, written with tests alongside, so this plan is
shorter than the rest: it is mostly about holding the line and closing a few
specific gaps rather than a rescue.
`src/core/screensaver/README.md` records the decisions a reader would otherwise
be likely to undo.

## 2. How to work on this

```bash
npx jest src/core/screensaver                           # 14 suites, 194 tests
npx jest src/core/screensaver --coverage
npx playwright test e2e/screensaver.spec.ts --project=chromium
```

`e2e/screensaver.spec.ts` has 13 tests: no auto-fire within 8 s of load,
owner-mode manual launch, viewport coverage, `inert` on the app root, all
three dismissal paths, the legend, pause, real progress, and coverage over the
IDE (the Monaco z-index check).

`e2e/support/screensaver.ts` provides `enableScreensaver(page, timeoutMs)`,
`disableScreensaver`, `enableOwnerMode`. **No spec needs to opt out** — the
feature defaults to disabled whenever `navigator.webdriver` is set.

Fakes: `lib/__tests__/audioFakes.ts` records node creation, the connection
graph and every scheduled `AudioParam` call.

## 3. Coverage baseline

Measured 2026-08-30. **84.2 % statements** across 23 files, 2 at zero.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/core/screensaver` | 23 | 2 | 84.2 | **70.4** | 87.8 | 85.7 |

Branch coverage at 70.4 % is the weak number. The two files at zero are the
lazily-loaded overlay entry and one component.

## 4. Feature inventory

| Feature | Where | Layer | Covered? |
|---|---|---|---|
| Seeded PRNG, `forkRng` independence | `lib/rng.ts` | unit | covered — 12 |
| Deterministic defrag simulation, 5 phases | `lib/simulation.ts` | unit | covered — 22 |
| Fragmented initial fill (>20 runs asserted) | same | unit | covered |
| Byte-identical maps and events from one seed | same | unit | covered |
| Monotonic percent, termination from 10 seeds | same | unit | covered |
| `advance()` clamps a long delta and discards the surplus | same | unit | covered |
| Pass rollover re-seeds and repaints everything | same | unit | covered |
| Canvas renderer, integer cell pitch, dirty repaint | `lib/renderer.ts` | unit | covered — 17 |
| Win95 palette, legend completeness, distinct fills | `lib/palette.ts` | unit | covered — 9 |
| Spindle drone: 4 voices + 2 LFOs | `lib/driveAudio.ts` | unit | covered — 23 |
| Seek click trains, length rising with distance | same | unit | covered |
| Body resonance on the first click | same | unit | covered |
| Rate limiting, one train in flight | same | unit | covered |
| **Voice levels asserted at the output**, through submix and master | same | unit | covered |
| Node disconnect on `onended` and on dispose | same | unit | covered |
| AudioContext built inside the first gesture, then suspended | `lib/audioUnlock.ts` | unit | covered — 14 |
| **Resume is async — usable ≠ running** | same | unit | covered (regression test) |
| Module store, cached frozen snapshot | `lib/store.ts` | unit | covered — 14 |
| Keyed inhibitors, one release does not free another | same | unit | covered |
| Settings, corrupt JSON fallback, `navigator.webdriver` default | `lib/settings.ts` | unit | covered — 13 |
| Idle timer: capture phase, timestamp + poll, hidden tab | `hooks/useIdleTimer.ts` | unit | covered — 12 |
| Store binding, no render loop | `hooks/useScreensaver.ts` | unit | covered — 9 |
| Settings hook, read once | `hooks/useScreensaverSettings.ts` | unit | covered — 4 |
| **`hooks/useDefragEngine.ts`** — the rAF loop, spin-up gating, event dispatch | | unit | **none** |
| **`hooks/useScreensaverInhibit.ts`** | | unit | covered via `useScreensaver.test` |
| Overlay: portal, z-index, `inert`, focus trap, input swallowing | `views/ScreensaverOverlay.tsx` | unit | covered — 17 |
| Win95 window chrome, status line per phase | `components/DefragWindow.tsx` | unit | covered — 16 |
| Progress segments lit proportionally | `components/DefragProgress.tsx` | unit | covered |
| Greyed minimise/maximise, live close | `components/Win95TitleButton.tsx` | unit | covered |
| Legend dialog, 7 entries | `components/LegendDialog.tsx` | unit | covered — 5 |
| **`components/DefragMap.tsx`** — the canvas element | | unit | **none** |
| **`Screensaver.tsx`** — the mount point, lazy load, reduced-motion gate | | unit | **none** |
| Chiptune + IDE inhibit wiring | tool side | unit | **none** |

## 5. Gaps by layer

### Unit

**`useDefragEngine.ts` — the only substantial untested module here.** It owns
the rAF loop, the 15 fps cap, the dirty-repaint dispatch, the resize path, and
the spin-up gating that waits for `context.state === "running"`. That last one
is the exact logic that shipped broken and was caught only by running it in a
browser, so it deserves a test more than anything else in this subsystem.

**`Screensaver.tsx`.** The mount point: the reduced-motion gate (never
auto-arms, but a manual launch still works and holds a static frame), the seed
generation at start, and that it renders `null` when idle — which is what keeps
it out of every visual baseline.

**`DefragMap.tsx`.** Small, but at zero.

**The inhibit wiring in the two tools.** `usePlayback` and the IDE's `Page`
each call `useScreensaverInhibit`; neither call is asserted, so the wiring
could be removed without a test noticing.

**Branch coverage at 70.4 %.** The uncovered branches are concentrated in
`driveAudio.ts` (the short-seek vs train split, the highpass-present branch,
the disposed guards) and the audio-unlock error paths.

### End-to-end

13 tests already, covering the behaviours that matter. One genuine gap: the
**reduced-motion path** — that it never auto-arms, and that a manual launch
renders a static frame. Playwright can emulate `prefers-reduced-motion`.

### Visual

**None, deliberately.** The overlay defaults off under `navigator.webdriver`
specifically so it cannot appear in a `fullPage` baseline. Adding a visual spec
would mean deliberately enabling it, which is possible via
`enableScreensaver()` but weigh it against the macOS-only constraint. The Win95
chrome is the kind of thing a baseline protects well; it is the one place in
this plan where a new visual test would clearly earn its place.

## 6. Blockers

**Never assert on sound.** Headless Chromium runs `--mute-audio`. The unit
suite asserts the audio *graph* and scheduled levels instead, which is the
right approach and was enough to catch a real silence bug once the fake was
corrected.

**The audio fake must not lie.** An earlier version flipped
`AudioContext.state` synchronously inside `resume()`, which no browser does,
and that let a bug ship green — the screensaver ran silently while a perfectly
good context started up behind it. The fake now resolves on a microtask.
**Any new Web Audio fake in this repo should model asynchrony faithfully**; it
is the concrete lesson this subsystem paid for.

Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

None outstanding. Two are fixed and pinned:

- **The async-resume silence bug** — `resumeUnlockedContext` read
  `context.state` immediately after issuing a `resume()`, always saw
  "suspended", and skipped building the synth. Covered by a named regression
  test in `lib/__tests__/audioUnlock.test.ts`.
- **The client area was sized by eye**, leaving white bands around the cluster
  map. Now derived from the cell pitch. Only found by running it.

Both are worth remembering as a pattern: a green suite told us nothing about
either, because one asserted against a fake that was wrong and the other was
never asserted at all.

## 8. Done when

- [ ] `useDefragEngine` is covered, including the spin-up gate that waits for
      a running context.
- [ ] `Screensaver.tsx` is covered, including the reduced-motion gate and that
      it renders `null` when idle.
- [ ] `DefragMap.tsx` is no longer at 0 %.
- [ ] The inhibit wiring in chiptune and the IDE is asserted.
- [ ] Branch coverage is above 80 % (from 70.4 %).
- [ ] E2E covers the reduced-motion path.
- [ ] `npm run typecheck && npm run lint` clean.
