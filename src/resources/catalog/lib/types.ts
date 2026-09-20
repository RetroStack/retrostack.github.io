/**
 * Component Catalog schema.
 *
 * A catalog entry describes one vintage IC (or one family of interchangeable
 * ICs) richly enough that the datasheet becomes optional: package and pinout,
 * how it works, function table, specs, vendor part numbers, vetted datasheet
 * links and replacement parts.
 *
 * Every content section carries provenance: either manually confirmed on a
 * date, or unconfirmed with a confidence level and the source it came from.
 * The UI shows this so entries can be confirmed progressively.
 *
 * @module resources/catalog/lib/types
 */

export type ComponentCategory = "logic" | "rom" | "sram" | "dram" | "cpu" | "support";

/**
 * A `part` is one orderable component; a `family` covers a set of
 * interchangeable parts that the source catalog lists as one entry
 * (e.g. "2114 family (e.g., MM2114, F2114)").
 */
export type ComponentKind = "part" | "family";

export interface ManufacturerPartNumber {
  /** The manufacturer's part number, e.g. "SN74LS00" */
  part: string;
  manufacturer: string;
}

/** Provenance of one content section. */
export type SectionProvenance =
  | {
      status: "confirmed";
      /** How it was confirmed - only manual confirmation exists today */
      confirmedBy: "manual";
      /** ISO date (YYYY-MM-DD) of the confirmation */
      date: string;
    }
  | {
      status: "unconfirmed";
      confidence: "high" | "medium" | "low";
      /** Where the content came from, e.g. "unified_ic_catalog.json" */
      source: string;
    };

/** The sections that carry provenance. */
export const PROVENANCE_SECTIONS = [
  "description",
  "pinout",
  "howItWorks",
  "functionTable",
  "specs",
  "replacements",
  "datasheets",
] as const;

export type ProvenanceSection = (typeof PROVENANCE_SECTIONS)[number];

export type ComponentProvenance = Partial<Record<ProvenanceSection, SectionProvenance>>;

export interface FunctionTable {
  /** Column headers for the input side, e.g. ["A", "B"] */
  inputHeaders: string[];
  /** Column headers for the output side, e.g. ["Y"] */
  outputHeaders: string[];
  /** Rows; each aligns with the headers ("H", "L", "X", "↑", "Qn"...) */
  rows: Array<{ inputs: string[]; outputs: string[]; note?: string }>;
  note?: string;
}

export interface DatasheetLink {
  url: string;
  /** Short label, e.g. "TI SN74LS00" - the URL host shows otherwise */
  label?: string;
}

export type ReplacementKind = "drop-in" | "functional" | "modern";

export interface Replacement {
  /** The replacement's display part number, e.g. "74HCT00" */
  part: string;
  kind: ReplacementKind;
  /** Compatibility note - what changes, what to watch for */
  note?: string;
  /** Slug of the catalog entry for this part, when it has one */
  slug?: string;
}

/** One display-ready specification line. */
export interface SpecItem {
  label: string;
  value: string;
}

export interface ComponentEntry {
  /** URL-safe unique identifier - the detail route segment */
  slug: string;
  /** The source catalog's id, used as the display title */
  id: string;
  kind: ComponentKind;
  category: ComponentCategory;
  /** e.g. "Logic gate", "UV EPROM" */
  subcategory?: string;
  /** e.g. "TTL (Low-power Schottky)", "NMOS" */
  technology?: string;
  description: string;
  notes?: string;
  partNumbers: ManufacturerPartNumber[];
  era?: string;
  /** Memory organization, e.g. "2K×8" */
  organization?: string;
  /** Bits; family entries may carry a range or description ("16 Kb–32 Kb") */
  capacityBits?: number | string;
  pinCount?: number;
  /** e.g. ["DIP-14"] */
  packages?: string[];
  /**
   * Pin names in physical order (index 0 = pin 1). Either absent or exactly
   * pinCount long - the validator enforces it (R5: no partial pinouts).
   */
  pinout?: string[];
  /** Hand-authored prose: what the part does and how, datasheet-optional depth */
  howItWorks?: string;
  functionTable?: FunctionTable;
  specs?: SpecItem[];
  /** Vetted links only - the generator drops URLs that failed vetting */
  datasheets: DatasheetLink[];
  replacements: Replacement[];
  /** Free-text similar-parts note from the source catalog */
  similarParts?: string;
  /** "Y"/"N"-style commonality flag from the source catalog */
  commonality?: string;
  /** Where to buy / how findable, from the source catalog */
  availability?: string;
  /** Device id in the logic simulator, for the deep link */
  simulatorDeviceId?: string;
  provenance: ComponentProvenance;
}

/**
 * The projection of a ComponentEntry that the list view and its filters read.
 *
 * The list page is a client component, so anything it imports ships to the
 * browser. Importing the entries themselves means shipping every pinout,
 * function table and how-it-works essay to render a grid of cards; this
 * carries only what a card draws and a filter matches on.
 *
 * `confirmed` stands in for isFullyConfirmed(): the index has no provenance,
 * so the verdict is computed when the index is generated.
 */
export interface CatalogIndexEntry {
  slug: string;
  id: string;
  kind: ComponentKind;
  category: ComponentCategory;
  subcategory?: string;
  technology?: string;
  description: string;
  /** The card draws a DIP outline from the count alone - no pin names */
  pinCount?: number;
  commonality?: string;
  availability?: string;
  partNumbers: ManufacturerPartNumber[];
  confirmed: boolean;
}
