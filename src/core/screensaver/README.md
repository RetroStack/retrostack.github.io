# Screensaver

A Windows 95 Disk Defragmenter that covers the whole app after five minutes of
inactivity, with procedurally synthesised hard drive noise. Also launchable on
demand from the owner-mode Dev links in the footer.

## Shape

```text
Screensaver.tsx            Mount point in the root layout. Renders null until a run starts.
components/                ScreensaverOverlay (portal, input containment, inert app root,
                           focus trap), DefragWindow, DefragMap, DefragProgress,
                           LegendDialog, Win95Button.
hooks/                     useIdleTimer, useScreensaver, useScreensaverSettings,
                           useScreensaverInhibit, useDefragEngine.
lib/                       Pure: rng, simulation, renderer, driveAudio, audioUnlock,
                           store, settings, palette, constants, types.
```

`lib/` is React-free and DOM-light: the renderer takes a `Canvas2D` and the
synth an `AudioContextLike`, both hand-written structural subsets of the
browser types. jsdom has neither canvas nor Web Audio and this project does not
polyfill them, so recording fakes stand in - the same approach as
`src/tools/chiptune/lib/playback/__tests__/fakes.ts`.

## Decisions that are not obvious

**A module store, not React context.** The footer that launches it and the
root-layout mount that renders it have no common provider below
`ToastProvider`, and inhibitors must be settable from non-React code inside a
tool's engine. `lib/store.ts` follows the shape of `useOwnerMode`. Its snapshot
is cached and rebuilt only on a real change - `useSyncExternalStore` compares
by identity, so a fresh literal per read is an infinite render loop.

**Dismissal is explicit only.** The title-bar close button, Stop, or Escape.
Not "any input", which would need an arming delay and a movement threshold to
survive pointer jitter, and would leave a close button that cannot be clicked
because moving toward it dismisses the thing on the way.

**Every listener is capture-phase.** Monaco calls `stopPropagation` on the keys
it recognises, React delegates at the document, and the logic simulator stops
propagation in a dozen handlers. A bubble-phase window listener would call a
developer editing assembly with the arrow keys idle.

**Keystrokes are swallowed while it is up.** With `preventDefault` and
`stopImmediatePropagation` in capture. Otherwise the dismissing key lands in a
Monaco buffer, or in the IDE's emulated keyboard matrix, which forwards window
keydowns into the running machine.

**No body scroll lock.** `BottomSheet` and `MobileMenu` both reset
`body.style.overflow` unconditionally, and tool pages set `position: fixed`
through a `:has()` rule. A third writer would corrupt all of them. The overlay
is fixed and swallows wheel and touch instead.

**`--z-screensaver` is 2147483000.** Not one step above the app's tallest
Tailwind class. Monaco ships `.monaco-editor-overlaymessage { z-index: 10000 }`
and `.monaco-editor` sets no z-index of its own, so it does not contain that
value; flexlayout's drag layers sit at 1000.

**Colours are literal, not tokens.** A reproduction of a specific historical UI
has to survive a theme switch unchanged - the same rule that already covers the
emulator screens.

## Audio

One `AudioContext`, built inside the first user gesture the page ever sees and
suspended immediately. Five minutes later there is no gesture to hang one off,
but sticky activation lets the resume succeed; building it inside a gesture is
also what makes iOS work at all. If no gesture ever happened, the run is
silent, by design.

`resumeUnlockedContext` never awaits: on a context with no activation history
Chrome returns a promise that never settles rather than one that rejects.

The level budget in `driveAudio.ts` is what encodes "subtle enough to seem
real", and the suite asserts each voice's level *at the output* - multiplying
through the submix and master - so a loud voice behind a quiet bus passes and a
quiet voice behind a hot bus fails.

## What a visitor can change

The window has two buttons beside Stop, Pause and Legend. **Mute** silences the
drive, for this run and every one after it. **Do Not Start Automatically**
stops an idle page starting the screensaver. It does not end the run on screen.

Only the owner can start the screensaver by hand, so for everybody else the
window never opens again once that is off. The site footer is the way back:
it says "The screensaver is off." with a "Turn Screensaver On" button, to a
visitor who turned it off and to nobody else.

Both choices are stored through `updateSettings`, which writes only what was
chosen beside what was already stored. A default written down with it would
outlive a change to the default. `useScreensaverSettings` follows every change,
including one made in another tab.

## Suppression

Tools that keep working without input call
`useScreensaverInhibit(key, active)`. Currently Chiptune playback and the IDE
emulator: someone listening to a song or watching a machine run is not idle,
but a mouse-based timer cannot tell. Holds are keyed, so one releasing does not
release another. Manual launches ignore inhibitors.

## Testing

`retrostack-screensaver` holds `{ enabled, muted, timeoutMs, driveLetter }`,
each only if somebody chose it. The automatic start
defaults to **disabled** whenever `navigator.webdriver` is set, so no Playwright
spec has to remember a helper to stay clear of it - the opt-in pattern of
`firstRunOverlays.ts` is easy to miss across six snapshot directories.
`e2e/support/screensaver.ts` has helpers for specs that want it, including a
short `timeoutMs` so the automatic path can be tested without waiting five
minutes.
