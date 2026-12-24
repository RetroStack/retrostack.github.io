/**
 * What the importer may publish, as a shape.
 *
 * The corpus is copyrighted vendor datasheets with no licence. The site
 * publishes citations and extracted facts and nothing else: no vendor prose,
 * and never `compatibility.claims[].quote`, which is a verbatim substring of
 * a datasheet. Until now only the emitter's own queries held to that - they
 * select the columns they select. This is the other end: the committed files
 * are read back and every key in them must be one the importer is known to
 * write. A new key fails here until someone has looked at what it carries
 * and added it.
 *
 * Two things besides the keys. A value is a value: a key that held a number
 * or a name may not come to hold an object, which is where a list of claims
 * would hide. And a description is a line, the pipeline's own summary of
 * what a part is; one long enough to be a paragraph of datasheet is refused.
 */

type Shape = { object: Record<string, Shape | null> } | { list: Shape } | { map: Shape };

/** A description is the pipeline's own one-line summary. The longest today is 44 characters. */
export const MAX_DESCRIPTION_LENGTH = 120;
const DESCRIPTIONS = new Set(["description", "canonDescription"]);

const values = (...keys: string[]): Record<string, null> => Object.fromEntries(keys.map((key) => [key, null]));

const DATABOOK: Shape = { object: values("devices", "id", "publisher", "title", "year") };

const PART: Shape = {
  object: {
    ...values(
      "canonDescription",
      "category",
      "categoryClass",
      "displayPart",
      "functionCode",
      "gateType",
      "inputsPerUnit",
      "key",
      "logicFamily",
      "memCapacityBits",
      "memDepth",
      "memWidthBits",
      "series",
      "speedNs",
      "supplyMaxV",
      "supplyMinV",
      "technology",
      "temperatureGrade",
      "tier",
      "units",
    ),
    equivalents: { list: { object: values("basis", "claimKind", "databook", "family", "part", "vendor") } },
    footprints: {
      list: { object: values("activeLow", "databook", "fpHash", "fpText", "minConfidence", "names", "packageId", "part", "pinCount", "rawNames", "vendor") },
    },
    partNumbers: { list: { object: values("databook", "part", "vendor", "vendorRaw", "vendorSource") } },
  },
};

/** The files the importer writes, by what each holds. */
export const PUBLISHED_SHAPES = {
  /** `public/data/corpus/index.json` */
  index: {
    object: {
      databooks: { list: DATABOOK },
      parts: { list: { object: values("category", "categoryClass", "description", "key", "part", "pins", "shard", "tier", "vendors") } },
    },
  },
  /** `public/data/corpus/parts/<shard>.json`: parts by key */
  shard: { map: PART },
  /** `public/data/corpus/footprints.json` */
  footprints: {
    list: { object: values("category", "categoryClass", "code", "depth", "description", "key", "names", "part", "pins", "tier", "vendors", "width") },
  },
  /** `scripts/corpus/corpusOverlay.json` */
  overlay: {
    object: {
      corpus: { object: values("claims", "devices", "maxDeviceId", "packages", "pins") },
      databooks: { list: DATABOOK },
      parts: { list: PART },
    },
  },
} satisfies Record<string, Shape>;

export type PublishedFile = keyof typeof PUBLISHED_SHAPES;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function walk(value: unknown, shape: Shape | null, at: string, key: string, problems: string[]): void {
  if (shape === null) {
    // A value: a string, a number, a flag, nothing, or a list of those.
    const items = Array.isArray(value) ? value : [value];
    if (items.some((item) => typeof item === "object" && item !== null)) problems.push(`${at} holds an object where the importer writes a value`);
    if (DESCRIPTIONS.has(key) && typeof value === "string" && value.length > MAX_DESCRIPTION_LENGTH) {
      problems.push(`${at} is ${value.length} characters; a description is a line of at most ${MAX_DESCRIPTION_LENGTH}`);
    }
    return;
  }
  if ("list" in shape) {
    if (!Array.isArray(value)) problems.push(`${at} is not a list`);
    else value.forEach((item, index) => walk(item, shape.list, `${at}[${index}]`, key, problems));
    return;
  }
  if (!isObject(value)) {
    problems.push(`${at} is not an object`);
    return;
  }
  for (const [name, child] of Object.entries(value)) {
    if ("map" in shape) walk(child, shape.map, `${at}.${name}`, name, problems);
    else if (!Object.hasOwn(shape.object, name)) problems.push(`${at}.${name} is not a key the importer publishes`);
    else walk(child, shape.object[name], `${at}.${name}`, name, problems);
  }
}

/** Everything in `value` that the importer does not publish: one line each, empty when it is clean. */
export function unpublishable(file: PublishedFile, value: unknown): string[] {
  const problems: string[] = [];
  walk(value, PUBLISHED_SHAPES[file], file, "", problems);
  return problems;
}
