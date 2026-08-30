/**
 * Screensaver state, as a module-level external store.
 *
 * Not React context, for two reasons. The footer that launches it and the
 * root-layout mount point that renders it have no common provider below
 * `ToastProvider`, so a context would have to wrap the entire tree to join
 * them up. And inhibitors have to be settable from plain non-React code
 * inside a tool's engine, which a context cannot offer.
 *
 * This is the same shape `useOwnerMode` already uses: a module store read
 * through `useSyncExternalStore`, with a server snapshot that reports "off".
 *
 * @module core/screensaver/lib/store
 */

export type ScreensaverSource = "auto" | "manual";
export type ScreensaverStatus = "idle" | "running";

export interface ScreensaverSnapshot {
  readonly status: ScreensaverStatus;
  /** How the current run was started, or null when idle. */
  readonly source: ScreensaverSource | null;
  /** Whether some subsystem is currently blocking an automatic start. */
  readonly inhibited: boolean;
}

const IDLE: ScreensaverSnapshot = Object.freeze({ status: "idle", source: null, inhibited: false });

const listeners = new Set<() => void>();
const inhibitors = new Set<string>();

let status: ScreensaverStatus = "idle";
let source: ScreensaverSource | null = null;

/**
 * The cached snapshot.
 *
 * `useSyncExternalStore` compares snapshots by identity, so returning a fresh
 * object literal on every read is an infinite render loop. The cache is
 * rebuilt only when something actually changed, and this is the single most
 * important invariant in the file - it has its own test.
 */
let snapshot: ScreensaverSnapshot = IDLE;

function publish(): void {
  const next: ScreensaverSnapshot = Object.freeze({
    status,
    source,
    inhibited: inhibitors.size > 0,
  });

  if (
    next.status === snapshot.status &&
    next.source === snapshot.source &&
    next.inhibited === snapshot.inhibited
  ) {
    return;
  }

  snapshot = next;
  for (const listener of listeners) listener();
}

export function subscribeScreensaver(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getScreensaverSnapshot(): ScreensaverSnapshot {
  return snapshot;
}

/** Nothing runs on the server, so the server always reports idle. */
export function getScreensaverServerSnapshot(): ScreensaverSnapshot {
  return IDLE;
}

/** Start a run. Idempotent while one is already going. */
export function startScreensaver(from: ScreensaverSource = "manual"): void {
  if (status === "running") return;
  status = "running";
  source = from;
  publish();
}

/** Stop a run. Idempotent when nothing is running. */
export function stopScreensaver(): void {
  if (status === "idle") return;
  status = "idle";
  source = null;
  publish();
}

/**
 * Block or release automatic starts.
 *
 * Keyed, because more than one subsystem can hold the screensaver off at
 * once: a song playing and an emulator running are both reasons, and one of
 * them finishing must not release the other's hold. Someone listening to a
 * song or watching an emulator run is not idle in any useful sense, even
 * though they have not touched the mouse.
 *
 * Manual launches ignore inhibitors entirely - the user asked.
 */
export function setScreensaverInhibited(key: string, inhibited: boolean): void {
  if (inhibited) inhibitors.add(key);
  else inhibitors.delete(key);
  publish();
}

/** Whether an automatic start is currently blocked. */
export function isScreensaverInhibited(): boolean {
  return inhibitors.size > 0;
}

/** Test seam: return the module to its initial state. */
export function resetScreensaverStoreForTests(): void {
  listeners.clear();
  inhibitors.clear();
  status = "idle";
  source = null;
  snapshot = IDLE;
}
