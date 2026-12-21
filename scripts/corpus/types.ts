/**
 * The shape of the committed overlay.
 *
 * The overlay is what lets the corpus feed the catalogue without becoming a
 * build dependency: the importer reads the 6.9 GB checkout and writes this,
 * this is committed, and the catalog generator merges it. A fresh clone can
 * regenerate the catalogue with no corpus present.
 *
 * @module scripts/corpus/types
 */

/**
 * Orders two strings by their UTF-16 code units: the same on every machine.
 *
 * Everything the importer and the merge write is sorted with this.
 * `localeCompare` asks the machine's locale and the ICU data its Node was
 * built with, so the order of committed output depended on where it was
 * produced, and the re-run contract (an unchanged corpus gives byte-identical
 * files) held only on one machine.
 */
export const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** How a pinout's agreement stands across the sheets that document a part. */
export type ConsensusTier =
  /** Two or more independent vendors, all agreeing pin for pin */
  | "unanimous"
  /** One sheet, every pin read off a page */
  | "single"
  /** More agree than disagree, but the corpus contradicts itself */
  | "contested"
  /** No majority - the corpus disagrees with itself and cannot be believed */
  | "split";

export interface Databook {
  /** The corpus folder name, which is also the citation key */
  id: string;
  /** Absent for three books whose folder carries no year */
  year?: number;
  title: string;
  /** Canonical publisher, from the corpus's databook_publishers.json */
  publisher: string;
  /** How many corpus devices came out of this book */
  devices: number;
}

export interface AttestedPartNumber {
  /** As the sheet prints it */
  part: string;
  /** Canonical vendor spelling */
  vendor: string;
  /** The sheet's own words for its vendor */
  vendorRaw: string;
  /**
   * `datasheet` when the sheet named its vendor; `databook` when it named
   * nobody and the book's publisher stood in - weaker evidence, kept
   * distinguishable rather than dropped.
   */
  vendorSource: "datasheet" | "databook";
  databook: string;
}

export interface Footprint {
  /** e.g. "DIP-28" */
  packageId: string;
  pinCount: number;
  /** Canonical pin names in physical order, index 0 = pin 1 */
  names: string[];
  /** What the sheet printed, same order */
  rawNames: string[];
  /**
   * Per pin: true when the sheet marks it active low, null when it does not
   * say. Carried rather than folded away - it is the only second source for
   * the '241's split enable, which the seed gets backwards.
   */
  activeLow: Array<true | null>;
  /** sha1 of the corpus's footprint signature - equal hash, same socket */
  fpHash: string;
  fpText: string;
  /** The lowest per-pin confidence in this footprint */
  minConfidence: number;
  part: string;
  vendor: string;
  databook: string;
}

export interface Equivalent {
  part: string;
  family?: string;
  vendor?: string;
  /**
   * `same-footprint` is socket compatibility alone and never enough on its
   * own; `same-function` is a corroborated function code; `claimed` is the
   * sheet's own words, quote-verified.
   */
  basis: "same-footprint" | "same-function" | "claimed";
  claimKind?: string;
  databook: string;
}

export interface PartFacts {
  /** partKey() of the corpus's standardized_name */
  key: string;
  /** The most common printed spelling, for display */
  displayPart: string;
  canonDescription?: string;
  category: string;
  categoryClass: string;
  technology?: string;
  logicFamily?: string;
  series?: string;
  functionCode?: string;
  units?: number;
  gateType?: string;
  inputsPerUnit?: number;
  /** Only when the part has a single supply rail - see the gate */
  supplyMinV?: number;
  supplyMaxV?: number;
  speedNs?: number;
  temperatureGrade?: string;
  memDepth?: number;
  memWidthBits?: number;
  memCapacityBits?: number;
  partNumbers: AttestedPartNumber[];
  footprints: Footprint[];
  /** How the footprints stand against each other */
  tier: ConsensusTier;
  equivalents: Equivalent[];
}

export interface Overlay {
  /**
   * The corpus this was read from. There is deliberately no timestamp: a
   * re-run against an unchanged corpus must produce a byte-identical file, so
   * that the diff after the corpus grows is the change and nothing else.
   */
  corpus: {
    devices: number;
    packages: number;
    pins: number;
    claims: number;
    maxDeviceId: number;
  };
  databooks: Databook[];
  /** Sorted by key, so a re-run diffs cleanly */
  parts: PartFacts[];
}
