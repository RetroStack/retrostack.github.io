/**
 * Finding a file wherever it was put
 *
 * A name, a type, or both. Either one switches the page out of browsing and
 * into a flat result list spanning every folder - which is the whole reason
 * the filesystem indexes by type rather than only by folder.
 *
 * @module tools/files/views/components/FilesSearchBar
 */

"use client";

import { ANY_TYPE_VALUE, FileTypeSelect } from "@/core/vfs/components/FileTypeSelect";

export interface FilesSearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** Null means "every type", which is not the same as the unknown type. */
  typeId: string | null;
  onTypeIdChange: (typeId: string | null) => void;
}

export function FilesSearchBar({
  query,
  onQueryChange,
  typeId,
  onTypeIdChange,
}: FilesSearchBarProps) {
  const isFiltering = query.trim().length > 0 || typeId !== null;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-1.5">
        <label
          htmlFor="files-search"
          className="text-xs font-medium tracking-wide text-gray-400 uppercase"
        >
          Search
        </label>
        <input
          id="files-search"
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Name contains…"
          className="bg-retro-navy/50 border-retro-grid/50 focus:border-retro-cyan rounded border px-3 py-1.5 text-sm text-gray-200 focus:outline-none"
        />
      </div>

      <FileTypeSelect
        value={typeId ?? ANY_TYPE_VALUE}
        onChange={(next) => onTypeIdChange(next === ANY_TYPE_VALUE ? null : next)}
        includeAny
        hideDescription
        label="Type"
        className="sm:w-56"
      />

      {isFiltering && (
        <button
          type="button"
          onClick={() => {
            onQueryChange("");
            onTypeIdChange(null);
          }}
          className="hover:text-retro-cyan self-start pb-1.5 text-sm text-gray-400 sm:self-end"
        >
          Clear
        </button>
      )}
    </div>
  );
}
