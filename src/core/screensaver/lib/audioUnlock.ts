/**
 * Getting an AudioContext that is allowed to make noise.
 *
 * A screensaver fires after five minutes of *inactivity*, which is precisely
 * the moment at which there is no user gesture to hang an `AudioContext` off.
 * The way round it is to build the context during the first gesture the page
 * ever sees - whenever that was - and then leave it suspended until it is
 * wanted. Sticky activation means the later `resume()` succeeds without a
 * fresh gesture.
 *
 * Two things this deliberately does not do:
 *
 *   - It does not keep a running context alive. The context is suspended the
 *     moment it is unlocked, so the page is not holding an audio device open
 *     for a feature most visits never reach.
 *   - It does not `await` `resume()`. On a context with no activation history
 *     Chrome returns a promise that never settles - not one that rejects - so
 *     awaiting it in the start path would hang the screensaver rather than
 *     falling back to silence.
 *
 * If no gesture ever happens, `getUnlockedContext()` stays null and the
 * screensaver runs silently. That is the correct outcome, not a bug to work
 * around.
 *
 * @module core/screensaver/lib/audioUnlock
 */

import type { AudioContextLike } from "@/core/screensaver/lib/audioTypes";

type ContextFactory = () => AudioContextLike;

let context: AudioContextLike | null = null;
let installed = false;
let teardown: (() => void) | null = null;

const GESTURES = ["pointerdown", "keydown", "touchstart"] as const;

/** The browser's own constructor, or null where there is no Web Audio. */
function defaultFactory(): AudioContextLike | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext;
  if (!Ctor) return null;
  return new Ctor() as unknown as AudioContextLike;
}

/**
 * Nudge iOS into treating the context as started.
 *
 * Safari wants something actually played inside the gesture; a single silent
 * sample satisfies it without being audible.
 */
function primeForIos(ctx: AudioContextLike): void {
  try {
    const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Not every implementation allows this, and none of it is load-bearing.
  }
}

/**
 * Listen for the first user gesture and build the context inside it.
 *
 * Idempotent, and safe to call during render on the server (it does nothing
 * without a `window`).
 */
export function installAudioUnlock(factory?: ContextFactory): void {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const unlock = () => {
    if (context) return;
    try {
      const created = factory ? factory() : defaultFactory();
      if (!created) return;
      context = created;
      primeForIos(created);
      // Suspended immediately: unlocked and idle costs nothing, unlocked and
      // running holds an audio device open on every page of the site.
      (created as { suspend?: () => Promise<void> }).suspend?.()?.catch(ignoreRefusal);
    } catch {
      // No Web Audio, or a policy that refuses construction. Run silent.
    } finally {
      release();
    }
  };

  const release = () => {
    for (const type of GESTURES) window.removeEventListener(type, unlock, true);
    teardown = null;
  };

  // Capture phase, because Monaco and several tool canvases stop propagation
  // before a bubble-phase window listener would ever see the event.
  for (const type of GESTURES) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
  teardown = release;
}

/**
 * What a context's refusal to start or to sleep comes to: nothing. It is
 * closing, or the browser will not run it, and the screensaver runs silent
 * either way. Given to each promise, because a `try` around the call catches
 * what is thrown and not what is rejected later.
 */
const ignoreRefusal = () => undefined;

/** The unlocked context, or null if no gesture has happened yet. */
export function getUnlockedContext(): AudioContextLike | null {
  return context;
}

/**
 * Ask the context to start, and report whether one is worth using.
 *
 * Deliberately does *not* report whether audio is live. `resume()` is
 * asynchronous: immediately after issuing one the state still reads
 * "suspended", so a synchronous readiness check here is always false and the
 * caller silently gives up on sound it was about to get a few milliseconds
 * later. That was a real bug, and it survived a green test suite because the
 * fake flipped its state inside `resume()` where a browser does not.
 *
 * The caller watches `context.state` over time instead - see
 * `useDefragEngine`. Never awaits: on a context with no activation history
 * Chrome returns a promise that never settles.
 */
export function resumeUnlockedContext(): boolean {
  const ctx = context as (AudioContextLike & { resume?: () => Promise<void> }) | null;
  if (!ctx || ctx.state === "closed") return false;
  try {
    // Not awaited, and a refusal is heard out: the `catch` below sees only
    // what the call throws, not what its promise later rejects with.
    ctx.resume?.()?.catch(ignoreRefusal);
  } catch {
    return false;
  }
  return true;
}

/** Put the context back to sleep so a hidden tab holds no audio device. */
export function suspendUnlockedContext(): void {
  const ctx = context as (AudioContextLike & { suspend?: () => Promise<void> }) | null;
  try {
    ctx?.suspend?.()?.catch(ignoreRefusal);
  } catch {
    // Already suspended or closed.
  }
}

/** Test seam: forget the context and drop the gesture listeners. */
export function resetAudioUnlockForTests(): void {
  teardown?.();
  installed = false;
  context = null;
}
