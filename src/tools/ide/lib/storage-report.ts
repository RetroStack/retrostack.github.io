/**
 * Bridges storage failures to the toast store.
 *
 * Kept separate from persistence.ts so that module stays free of store imports and remains
 * testable without mocking a UI layer. Reports are deduped per context: auto-save runs on a
 * 500ms debounce, so a wedged quota would otherwise raise a toast on every keystroke pause.
 */

import { useToastStore } from "@/tools/ide/store/toast-store";
import type { StoredList } from "@/core/lib/storage/storedJson";
import type { StorageResult } from "@/core/lib/storage/storageErrors";

const reported = new Set<string>();

function advice(kind: string): string {
  return kind === "quota"
    ? " Delete saved programs (Load ▸ ×) or export your work to free space."
    : "";
}

/**
 * Raise a toast for a failed write. No-op on success.
 * @param context short human-readable noun for what failed to save, e.g. "your program"
 */
export function reportStorageFailure(result: StorageResult, context: string): void {
  if (result.ok) {
    clearStorageFailure(context);
    return;
  }
  const dedupeKey = `${context}:${result.kind}`;
  if (reported.has(dedupeKey)) return;
  reported.add(dedupeKey);

  useToastStore
    .getState()
    .addToast(`${result.message} ${context} was not saved.${advice(result.kind)}`, "error");
}

/** Forget a prior failure for this context, so a later recurrence is reported again. */
export function clearStorageFailure(context: string): void {
  for (const key of [...reported]) {
    if (key.startsWith(`${context}:`)) reported.delete(key);
  }
}

/** Test helper — drops all dedupe state. */
export function resetStorageReports(): void {
  reported.clear();
}

/**
 * Tell the user, once per load, that stored entries could not be read, and
 * whether they were kept. The rest loaded; without this the list is simply
 * shorter than it was, with no sign that anything is wrong.
 */
export function reportDiscarded(
  list: Pick<StoredList<unknown>, "discarded" | "keptAs">,
  one: string,
  many: string,
): void {
  const { discarded, keptAs } = list;
  if (discarded === 0) return;

  const single = discarded === 1;
  const what = discarded === "all" ? `Your ${many}` : `${discarded} ${single ? one : many}`;
  const kept = keptAs === null ? "" : single ? " and was set aside" : " and were set aside";
  const message = `${what} could not be read${kept}.`;
  // A store can be read again before anything is saved; the news is the same.
  if (reported.has(message)) return;
  reported.add(message);

  console.error(`[ide] ${discarded} ${many} could not be read`, keptAs ? `(kept as "${keptAs}")` : "(not kept)");
  useToastStore.getState().addToast(message, "error");
}
