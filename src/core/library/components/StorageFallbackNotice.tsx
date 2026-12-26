/**
 * Storage Fallback Notice
 *
 * Said above a library whose items are not in the database because this
 * browser offers no IndexedDB: kept in localStorage by the tools with a store
 * of their own, held in memory for the visit by those on the file store.
 * Without it the library looks as it always does, and what is saved in it
 * stays behind if the database comes back, or is gone with the tab.
 *
 * @module core/library/components/StorageFallbackNotice
 */

export interface StorageFallbackNoticeProps {
  /** Where the library's items are kept, as its hook reports it. */
  backend: "indexeddb" | "localstorage" | "memory" | null | undefined;
  /** What the library holds, in the plural: "character sets", "songs". */
  itemsLabel: string;
  /** A sentence of the tool's own, said after the others: what keeping its items in localStorage costs it. */
  note?: string;
}

const NOTICE = "mb-4 rounded border border-retro-amber/40 bg-retro-amber/10 px-4 py-3 text-sm text-retro-amber-text";

export function StorageFallbackNotice({ backend, itemsLabel, note }: StorageFallbackNoticeProps) {
  if (backend === "memory") {
    return (
      <p role="status" aria-label="Storage" className={NOTICE}>
        This browser is not providing IndexedDB, so {itemsLabel} are held in memory for this visit only. They are gone
        when this tab is closed or reloaded: export what you want to keep.
      </p>
    );
  }
  if (backend !== "localstorage") return null;
  return (
    <p role="status" aria-label="Storage" className={NOTICE}>
      This browser is not providing IndexedDB, so {itemsLabel} are kept in localStorage. They stay on this device but are
      not moved into the database if it becomes available later.{note ? ` ${note}` : ""}
    </p>
  );
}
