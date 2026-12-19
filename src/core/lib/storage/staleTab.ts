/**
 * A tab that another tab has left behind
 *
 * Two things done in another tab end what this one can do with the shared
 * database. A tab on a newer release upgrades it, and this page's code asks
 * for a version the browser will no longer open. Or a tab resets it, and what
 * this page holds in memory describes data that is gone. Either way the
 * connection is closed under the page and saving stops, and until this existed
 * nothing said why.
 *
 * Only a reload clears it, so there is no way to unmark: the first reason
 * given stands.
 *
 * @module core/lib/storage/staleTab
 */

export interface StaleTabState {
  isStale: boolean;
  /** What happened and what to do, in words for the user. */
  message?: string;
}

export const STALE_AFTER_UPDATE = "RetroStack was updated in another tab. Reload this tab to keep saving.";
export const STALE_AFTER_RESET =
  "RetroStack's stored data was reset in another tab. Reload this tab to keep saving.";

type Listener = (state: StaleTabState) => void;

let state: StaleTabState = { isStale: false };
const listeners = new Set<Listener>();

export const staleTab = {
  /** The same object until it changes, so it can back `useSyncExternalStore`. */
  getState(): StaleTabState {
    return state;
  },

  mark(message: string): void {
    if (state.isStale) return;
    state = { isStale: true, message };
    for (const listener of listeners) listener(state);
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
