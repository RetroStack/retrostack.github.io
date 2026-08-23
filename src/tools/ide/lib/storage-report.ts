/**
 * Bridges storage failures to the toast store.
 *
 * Kept separate from persistence.ts so that module stays free of store imports and remains
 * testable without mocking a UI layer. Reports are deduped per context: auto-save runs on a
 * 500ms debounce, so a wedged quota would otherwise raise a toast on every keystroke pause.
 */

import { useToastStore } from "@/tools/ide/store/toast-store";
import type { StorageResult } from "./storage-result";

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
