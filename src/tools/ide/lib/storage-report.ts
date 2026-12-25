/**
 * Bridges storage failures to the toast store.
 *
 * Kept separate from persistence.ts so that module stays free of store imports and remains
 * testable without mocking a UI layer. Reports are deduped per context: auto-save runs on a
 * 500ms debounce, so a wedged quota would otherwise raise a toast on every keystroke pause.
 */

import { createLogger } from "@/core/lib/log";
import { useToastStore } from "@/tools/ide/store/toast-store";
import type { StoredList } from "@/core/lib/storage/storedJson";
import type { StorageResult } from "@/core/lib/storage/storageErrors";

const log = createLogger("ide");

const reported = new Set<string>();

function advice(kind: string): string {
  return kind === "quota"
    ? " Delete saved programs (Load ▸ ×) or export your work to free space."
    : "";
}

/** How the sentence about what was not saved is put: of one thing or several, and what followed from it. */
interface StorageFailureWording {
  /** The context is more than one thing ("your projects"): "were not saved". */
  plural?: boolean;
  /** What did not happen because of it, as a clause: "the machine was not switched". */
  so?: string;
}

/**
 * The words for a failed write: the browser's reason, what was not saved, and
 * what can be done about it. The context opens a sentence, so it is given its
 * capital here ("Your program was not saved."); a name in quotes stays as it is.
 */
export function storageFailureText(failure: Extract<StorageResult, { ok: false }>, context: string, { plural = false, so }: StorageFailureWording = {}): string {
  const subject = context.charAt(0).toUpperCase() + context.slice(1);
  return `${failure.message} ${subject} ${plural ? "were" : "was"} not saved${so ? `, so ${so}` : ""}.${advice(failure.kind)}`;
}

/**
 * Raise a toast for a failed write. No-op on success.
 * @param context short human-readable noun for what failed to save, e.g. "your program"
 */
export function reportStorageFailure(result: StorageResult, context: string, wording: Pick<StorageFailureWording, "plural"> = {}): void {
  if (result.ok) {
    clearStorageFailure(context);
    return;
  }
  const dedupeKey = `${context}:${result.kind}`;
  if (reported.has(dedupeKey)) return;
  reported.add(dedupeKey);

  // What was caught goes to the console, once as the toast does: a screenshot of the toast was all there was to send.
  log.error(`${context} could not be saved (${result.kind})`, result.cause ?? result.message);
  useToastStore.getState().addToast(storageFailureText(result, context, wording), "error");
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

  log.error(`${discarded} ${many} could not be read`, keptAs ? `(kept as "${keptAs}")` : "(not kept)");
  useToastStore.getState().addToast(message, "error");
}
