/**
 * useLibraryFilterState
 *
 * A library page's filters, kept as the one object the filter functions
 * take. The character library kept each of its twelve in a state of its own
 * and assembled the object on every render; the binary library kept the
 * object and wrote a setter per field by hand.
 *
 * A field given the value it already has is not a change, as it is not with
 * `useState`: a page that turns back to its first page when the filters
 * change must not do so for a setter that set nothing.
 *
 * @module core/library/hooks/useLibraryFilterState
 */
"use client";

import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import type { BaseLibraryFilterState } from "@/core/lib/filters/filterState";

export interface UseLibraryFilterStateReturn<T extends BaseLibraryFilterState> {
  filters: T;
  /** Replace the whole state */
  setFilters: Dispatch<SetStateAction<T>>;
  /** Set one filter */
  setField: <K extends keyof T>(field: K, value: T[K]) => void;
  /** Set several filters at once */
  setFields: (fields: Partial<T>) => void;
  /**
   * Choose the manufacturers. Systems they do not make are no longer on
   * offer, so `prune` takes them out of the chosen systems; with no
   * manufacturer chosen every system is on offer and none is taken out.
   */
  setManufacturers: (manufacturers: string[], prune: (systems: string[]) => string[]) => void;
  /** Back to nothing filtered */
  clear: () => void;
}

export function useLibraryFilterState<T extends BaseLibraryFilterState>(createEmpty: () => T): UseLibraryFilterStateReturn<T> {
  const [filters, setFilters] = useState<T>(createEmpty);

  const setFields = useCallback((fields: Partial<T>) => {
    setFilters((prev) => {
      const changed = (Object.keys(fields) as (keyof T)[]).some((field) => !Object.is(prev[field], fields[field]));
      return changed ? { ...prev, ...fields } : prev;
    });
  }, []);

  const setField = useCallback(
    <K extends keyof T>(field: K, value: T[K]) => {
      setFilters((prev) => (Object.is(prev[field], value) ? prev : { ...prev, [field]: value }));
    },
    [],
  );

  const setManufacturers = useCallback((manufacturers: string[], prune: (systems: string[]) => string[]) => {
    setFilters((prev) => ({
      ...prev,
      manufacturerFilters: manufacturers,
      systemFilters: manufacturers.length > 0 ? prune(prev.systemFilters) : prev.systemFilters,
    }));
  }, []);

  const clear = useCallback(() => setFilters(createEmpty()), [createEmpty]);

  return { filters, setFilters, setField, setFields, setManufacturers, clear };
}
