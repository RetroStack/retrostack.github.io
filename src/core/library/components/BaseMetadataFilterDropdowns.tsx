/**
 * Base Metadata Filter Dropdowns
 *
 * The filters every library has, because every item has these details:
 * manufacturer, system, chip, locale, tags, source and pinned, in that order.
 * A library's own filters go before them, or in the slot between Locale and
 * Tags.
 *
 * @module core/library/components/BaseMetadataFilterDropdowns
 */
"use client";

import type { ReactNode } from "react";
import { MultiSelectDropdown } from "@/core/components/MultiSelectDropdown";
import { IS_PINNED_OPTIONS } from "@/core/lib/filters/filterOptions";
import type { IsPinnedFilterValue } from "@/core/lib/filters/types";

/** One filter over a detail that is text. */
export interface TextMetadataFilter {
  /** What there is to choose from */
  available: readonly string[];
  selected: string[];
  /** Without a handler the filter is not offered */
  onChange?: (values: string[]) => void;
}

const TEXT_FILTERS = [
  { key: "manufacturer", label: "Manufacturer", any: "Any manufacturer" },
  { key: "system", label: "System", any: "Any system" },
  { key: "chip", label: "Chip", any: "Any chip" },
  { key: "locale", label: "Locale", any: "Any locale" },
  { key: "tags", label: "Tags", any: "Any tag" },
  { key: "source", label: "Source", any: "Any source" },
] as const;

export type TextMetadataFilterKey = (typeof TEXT_FILTERS)[number]["key"];

export type BaseMetadataFilterDropdownsProps = Record<TextMetadataFilterKey, TextMetadataFilter> & {
  pinned: { selected: IsPinnedFilterValue[]; onChange?: (values: IsPinnedFilterValue[]) => void };
  /** The filters left out while there is nothing to choose from. Each library has its own rule. */
  hideEmpty: readonly TextMetadataFilterKey[];
  /** A library's own filter, between Locale and Tags */
  betweenLocaleAndTags?: ReactNode;
};

export function BaseMetadataFilterDropdowns({ pinned, hideEmpty, betweenLocaleAndTags, ...filters }: BaseMetadataFilterDropdownsProps) {
  const dropdown = ({ key, label, any }: (typeof TEXT_FILTERS)[number]) => {
    const { available, selected, onChange } = filters[key];
    if (!onChange || (available.length === 0 && hideEmpty.includes(key))) return null;
    return (
      <MultiSelectDropdown
        key={key}
        label={label}
        options={available.map((value) => ({ value, label: value }))}
        selected={selected}
        onChange={onChange}
        placeholder={label}
        allOptionLabel={any}
        className="min-w-[200px]"
      />
    );
  };

  return (
    <>
      {TEXT_FILTERS.slice(0, 4).map(dropdown)}
      {betweenLocaleAndTags}
      {TEXT_FILTERS.slice(4).map(dropdown)}
      {pinned.onChange && (
        <MultiSelectDropdown
          label="Pinned"
          options={IS_PINNED_OPTIONS}
          selected={pinned.selected}
          onChange={pinned.onChange}
          placeholder="Pinned"
          allOptionLabel="Any"
          className="min-w-[200px]"
        />
      )}
    </>
  );
}
