/**
 * Choosing what a file *is*
 *
 * Three types claim `.rom`, and the same three `.bin`, so an extension cannot decide
 * a file's identity. The stored `typeId` does, and this is where the user sets
 * it: on save, on import, and as a filter in the browser.
 *
 * The description under the current choice is not decoration. Told only that a
 * file is a "Binary ROM", a user with a machine ROM in hand has no way to know
 * which of the two `.rom` types they want.
 *
 * @module core/vfs/components/FileTypeSelect
 */

"use client";

import { useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import type { DropdownOption } from "@/core/hooks/useDropdownFiltering";
import { FileTypeIcon } from "@/core/vfs/components/FileTypeIcon";
import { getFileType, UNKNOWN_TYPE_ID, VFS_FILE_TYPES, UNKNOWN_TYPE_LABEL } from "@/core/vfs/lib/fileTypes";

/** The value used for "no type chosen", which is a legal stored state. */
export const ANY_TYPE_VALUE = "__any__";

export interface FileTypeSelectProps {
  /** The chosen type id. Empty string is the unknown type. */
  value: string;
  onChange: (typeId: string) => void;
  /**
   * Offer an "Any type" entry, which reports `ANY_TYPE_VALUE`.
   *
   * On a filter that means "do not narrow"; on a save dialog there is no such
   * thing, so the option is off by default.
   */
  includeAny?: boolean;
  /** Narrow the offer, e.g. to the types one tool can open. */
  typeIds?: readonly string[];
  /** Hide the description line, for a filter bar with no room for it. */
  hideDescription?: boolean;
  label?: string;
  className?: string;
}

export function FileTypeSelect({
  value,
  onChange,
  includeAny = false,
  typeIds,
  hideDescription = false,
  label = "File type",
  className = "",
}: FileTypeSelectProps) {
  const options = useMemo<DropdownOption<string>[]>(() => {
    const types = typeIds
      ? VFS_FILE_TYPES.filter((type) => typeIds.includes(type.id))
      : VFS_FILE_TYPES;
    const entries = types.map((type) => ({
      value: type.id,
      label: type.label,
    }));
    return includeAny
      ? [{ value: ANY_TYPE_VALUE, label: "Any type" }, ...entries]
      : [...entries, { value: UNKNOWN_TYPE_ID, label: UNKNOWN_TYPE_LABEL }];
    // The unknown entry is offered rather than hidden: a file the app cannot
    // classify still has to be saveable, and pretending otherwise would force a
    // wrong type onto it.
  }, [includeAny, typeIds]);

  const selected = getFileType(value);
  const description = selected
    ? selected.description
    : value === ANY_TYPE_VALUE
      ? "Every kind of file."
      : "Stored as-is, with no tool claiming it.";

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className="text-xs font-medium tracking-wide text-gray-400 uppercase">{label}</label>

      <div className="flex items-center gap-2">
        {value !== ANY_TYPE_VALUE && <FileTypeIcon typeId={value} size="sm" />}
        <SingleSelectDropdown
          options={options}
          value={value}
          onChange={onChange}
          ariaLabel={label}
          preserveOrder
          className="flex-1"
        />
      </div>

      {!hideDescription && <p className="text-xs text-gray-500">{description}</p>}
    </div>
  );
}
