/**
 * Storage Fallback Notice
 *
 * Said above a library whose items are being kept in localStorage because
 * this browser offers no IndexedDB. Without it the library looks as it
 * always does, and what is saved in it stays behind if the database comes
 * back.
 *
 * @module core/library/components/StorageFallbackNotice
 */

export interface StorageFallbackNoticeProps {
  /** Where the library's items are kept, as its hook reports it. */
  backend: "indexeddb" | "localstorage" | null | undefined;
  /** What the library holds, in the plural: "character sets", "songs". */
  itemsLabel: string;
  /** A sentence of the tool's own, said after the others: what keeping its items there costs it. */
  note?: string;
}

export function StorageFallbackNotice({ backend, itemsLabel, note }: StorageFallbackNoticeProps) {
  if (backend !== "localstorage") return null;
  return (
    <p role="status" className="mb-4 rounded border border-retro-amber/40 bg-retro-amber/10 px-4 py-3 text-sm text-retro-amber-text">
      This browser is not providing IndexedDB, so {itemsLabel} are kept in localStorage. They stay on this device but are
      not moved into the database if it becomes available later.{note ? ` ${note}` : ""}
    </p>
  );
}
