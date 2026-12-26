/**
 * Every feature of the Character ROM Editor's import hub and its seven
 * importers, and the agent tool that serves it. The pages' controls are
 * listed by hand.
 *
 * @module tools/character-editor/lib/agent/import/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/character-editor/lib/agent/import/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type ImportHubFeature = "binary" | "image" | "font" | "bdf" | "psf" | "text" | "json" | "editor-return";

const IMPORT_HUB_FEATURES: AgentCoverageMap<ImportHubFeature, ToolName> = {
  binary: { tool: "charrom_go_to", op: "import-binary" },
  image: { tool: "charrom_go_to", op: "import-image" },
  font: { tool: "charrom_go_to", op: "import-font" },
  bdf: { tool: "charrom_go_to", op: "import-bdf" },
  psf: { tool: "charrom_go_to", op: "import-psf" },
  text: { tool: "charrom_go_to", op: "import-text" },
  json: { tool: "charrom_go_to", op: "import-json" },
  "editor-return": { excluded: "The links carry where the editor's Back button returns to; an agent opens the imported set itself from the importer's result." },
};

/** What every importer page has: its metadata step, its preview, and its two save buttons. */
type ImporterCommon = "metadata-step" | "preview" | "save-to-library" | "save-and-edit" | "back-to-hub";

const importerCommon = (tool: ToolName): AgentCoverageMap<ImporterCommon, ToolName> => ({
  "metadata-step": { tool, op: "name and details" },
  preview: { tool, op: "preview" },
  "save-to-library": { tool, op: "open: false" },
  "save-and-edit": { tool },
  "back-to-hub": { tool: "charrom_go_to", op: "import" },
});

const encoding = (tool: ToolName) => ({
  dimensions: { tool, op: "width, height" },
  "dimension-presets": { tool, op: "width, height" },
  padding: { tool, op: "padding" },
  "bit-direction": { tool, op: "bitDirection" },
  "byte-order": { tool, op: "byteOrder" },
});

const BINARY_IMPORT_FEATURES: AgentCoverageMap<ImporterCommon | "upload" | "example" | "binary-editor-handoff" | "dimensions" | "dimension-presets" | "padding" | "bit-direction" | "byte-order", ToolName> = {
  ...importerCommon("charrom_import_binary"),
  ...encoding("charrom_import_binary"),
  upload: { tool: "charrom_import_binary", op: "file" },
  example: { tool: "charrom_import_binary", op: "example" },
  "binary-editor-handoff": { tool: "charrom_import_binary", op: "file left out" },
};

const TEXT_IMPORT_FEATURES: AgentCoverageMap<ImporterCommon | "paste" | "parse-status" | "dimensions" | "dimension-presets" | "padding" | "bit-direction" | "byte-order", ToolName> = {
  ...importerCommon("charrom_import_text"),
  ...encoding("charrom_import_text"),
  paste: { tool: "charrom_import_text", op: "text" },
  "parse-status": { tool: "charrom_import_text", op: "detectedFormat, invalidValues" },
};

const BDF_IMPORT_FEATURES: AgentCoverageMap<ImporterCommon | "upload" | "dimensions" | "code-range" | "center-glyphs" | "preserve-offset" | "font-info", ToolName> = {
  ...importerCommon("charrom_import_bdf"),
  upload: { tool: "charrom_import_bdf", op: "file" },
  dimensions: { tool: "charrom_import_bdf", op: "width, height" },
  "code-range": { tool: "charrom_import_bdf", op: "startCode, endCode" },
  "center-glyphs": { tool: "charrom_import_bdf", op: "centerGlyphs" },
  "preserve-offset": { tool: "charrom_import_bdf", op: "preserveOffset" },
  "font-info": { tool: "charrom_import_bdf", op: "fontCodes, imported, missing" },
};

const PSF_IMPORT_FEATURES: AgentCoverageMap<ImporterCommon | "upload" | "dimensions" | "glyph-range" | "unicode-mapping" | "anchor" | "font-info", ToolName> = {
  ...importerCommon("charrom_import_psf"),
  upload: { tool: "charrom_import_psf", op: "file" },
  dimensions: { tool: "charrom_import_psf", op: "width, height" },
  "glyph-range": { tool: "charrom_import_psf", op: "startGlyph, endGlyph" },
  "unicode-mapping": { tool: "charrom_import_psf", op: "mapping" },
  anchor: { tool: "charrom_import_psf", op: "anchor" },
  "font-info": { tool: "charrom_import_psf", op: "font" },
};

const FONT_IMPORT_FEATURES: AgentCoverageMap<
  ImporterCommon | "upload" | "dimensions" | "dimension-presets" | "font-size" | "code-range" | "range-presets" | "threshold" | "center-glyphs" | "baseline" | "progress",
  ToolName
> = {
  ...importerCommon("charrom_import_font"),
  upload: { tool: "charrom_import_font", op: "file" },
  dimensions: { tool: "charrom_import_font", op: "width, height" },
  "dimension-presets": { tool: "charrom_import_font", op: "width, height" },
  "font-size": { tool: "charrom_import_font", op: "fontSize" },
  "code-range": { tool: "charrom_import_font", op: "startCode, endCode" },
  "range-presets": { tool: "charrom_import_font", op: "startCode, endCode" },
  threshold: { tool: "charrom_import_font", op: "threshold" },
  "center-glyphs": { tool: "charrom_import_font", op: "centerGlyphs" },
  baseline: { tool: "charrom_import_font", op: "baselineOffset" },
  progress: { excluded: "The progress bar reports a parse the call awaits; the call returns when it is done." },
};

const IMAGE_IMPORT_FEATURES: AgentCoverageMap<
  | ImporterCommon
  | "upload"
  | "settings-from-png"
  | "dimensions"
  | "dimension-presets"
  | "size-suggestions"
  | "offset"
  | "gap"
  | "pixel-size"
  | "grid-count"
  | "threshold"
  | "invert"
  | "rotation"
  | "reading-order"
  | "pickers"
  | "grid-line-offset",
  ToolName
> = {
  ...importerCommon("charrom_import_image"),
  upload: { tool: "charrom_import_image", op: "file" },
  "settings-from-png": { tool: "charrom_import_image", op: "settingsFromFile" },
  dimensions: { tool: "charrom_import_image", op: "width, height" },
  "dimension-presets": { tool: "charrom_import_image", op: "width, height" },
  "size-suggestions": { tool: "charrom_import_image", op: "suggestedSizes" },
  offset: { tool: "charrom_import_image", op: "offsetX, offsetY" },
  gap: { tool: "charrom_import_image", op: "gapX, gapY" },
  "pixel-size": { tool: "charrom_import_image", op: "pixelWidth, pixelHeight" },
  "grid-count": { tool: "charrom_import_image", op: "columns, rows" },
  threshold: { tool: "charrom_import_image", op: "threshold" },
  invert: { tool: "charrom_import_image", op: "invert" },
  rotation: { tool: "charrom_import_image", op: "rotation" },
  "reading-order": { tool: "charrom_import_image", op: "readingOrder" },
  pickers: { tool: "charrom_import_image", op: "offsetX/Y, gapX/Y, pixelWidth/Height: the clicks only measure these" },
  "grid-line-offset": { excluded: "The grid line offset moves the overlay drawn to line the grid up by eye; it changes nothing that is imported." },
};

/** The JSON importer is not a wizard: a file's sets are listed, chosen and saved. */
const JSON_IMPORT_FEATURES: AgentCoverageMap<"upload" | "set-list" | "not-imported-list" | "choose-sets" | "import" | "choose-another-file" | "back-to-hub", ToolName> = {
  upload: { tool: "charrom_import_json", op: "file" },
  "set-list": { tool: "charrom_import_json", op: "preview" },
  "not-imported-list": { tool: "charrom_import_json", op: "skipped" },
  "choose-sets": { tool: "charrom_import_json", op: "sets" },
  import: { tool: "charrom_import_json" },
  "choose-another-file": { excluded: "Each call brings its own file; there is none held between calls to put down." },
  "back-to-hub": { tool: "charrom_go_to", op: "import" },
};

export const AGENT_COVERAGE = {
  importHubFeatures: IMPORT_HUB_FEATURES,
  binaryImportFeatures: BINARY_IMPORT_FEATURES,
  textImportFeatures: TEXT_IMPORT_FEATURES,
  bdfImportFeatures: BDF_IMPORT_FEATURES,
  psfImportFeatures: PSF_IMPORT_FEATURES,
  fontImportFeatures: FONT_IMPORT_FEATURES,
  imageImportFeatures: IMAGE_IMPORT_FEATURES,
  jsonImportFeatures: JSON_IMPORT_FEATURES,
};
