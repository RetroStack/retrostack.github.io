/**
 * useMetadataFormState
 *
 * The eight details a library item is described by, as a form holds them:
 * name, description, manufacturer, system, chip, locale, source and tags.
 * The import wizards, the add pages and the metadata dialogs each declared
 * the same eight pieces of state.
 *
 * @module core/hooks/useMetadataFormState
 */
import { useMemo, useState } from "react";

export interface MetadataFormValues {
  name: string;
  description: string;
  manufacturer: string;
  system: string;
  chip: string;
  locale: string;
  source: string;
  tags: string[];
}

export interface UseMetadataFormStateResult {
  /** The form's values, as one object */
  values: MetadataFormValues;
  setName: (name: string) => void;
  setDescription: (description: string) => void;
  setManufacturer: (manufacturer: string) => void;
  setSystem: (system: string) => void;
  setChip: (chip: string) => void;
  setLocale: (locale: string) => void;
  setSource: (source: string) => void;
  setTags: (tags: string[]) => void;
  /** Start over from these values; a field not given goes back to empty */
  reset: (values?: Partial<MetadataFormValues>) => void;
}

const EMPTY: MetadataFormValues = { name: "", description: "", manufacturer: "", system: "", chip: "", locale: "", source: "", tags: [] };

/** @param initial what the form opens with; a field not given starts empty */
export function useMetadataFormState(initial: Partial<MetadataFormValues> = {}): UseMetadataFormStateResult {
  const [values, setValues] = useState<MetadataFormValues>(() => ({ ...EMPTY, ...initial }));

  // One setter per field, each the same function for the life of the form.
  const setters = useMemo(() => {
    const set =
      <K extends keyof MetadataFormValues>(field: K) =>
      (value: MetadataFormValues[K]) =>
        setValues((current) => (current[field] === value ? current : { ...current, [field]: value }));
    return {
      setName: set("name"),
      setDescription: set("description"),
      setManufacturer: set("manufacturer"),
      setSystem: set("system"),
      setChip: set("chip"),
      setLocale: set("locale"),
      setSource: set("source"),
      setTags: set("tags"),
      reset: (next: Partial<MetadataFormValues> = {}) => setValues({ ...EMPTY, ...next }),
    };
  }, []);

  return { values, ...setters };
}
