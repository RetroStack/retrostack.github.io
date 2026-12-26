/**
 * Every ROM Export feature, and the agent tool that serves it.
 *
 * The wizard hook's actions, the formats and the layout modes are
 * catalogues the compiler sees: one added fails typecheck here until it is
 * mapped. The wizard's other controls are listed by hand.
 *
 * @module tools/character-editor/lib/agent/romexport/coverage
 */

import type { AgentCoverageMap, SurfaceToolName, ActionsOf } from "@/core/agent/lib/coverage";
import type { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import type { AGENT_SURFACES } from "@/tools/character-editor/lib/agent/romexport/specs";
import type { LayoutMode } from "@/tools/character-editor/lib/export/multiTypes";
import type { WizardExportFormat } from "@/tools/character-editor/lib/export/wizardTypes";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;


type WizardFeature =
  | "add-roms-search"
  | "drag-reorder"
  | "filename"
  | "preview-sidebar"
  | "file-preview"
  | "address-map"
  | "saved-notice"
  | "export-another-format"
  | "back-link"
  | "tips"
  | "step-subtitle";

const ACTIONS: AgentCoverageMap<ActionsOf<UseExportWizardReturn>, ToolName> = {
  goNext: { tool: "romexport_set_view", op: "step" },
  goBack: { tool: "romexport_set_view", op: "step" },
  goToStep: { tool: "romexport_set_view", op: "step" },
  noteExported: { tool: "romexport_export_roms", op: "download" },
  addRom: { tool: "romexport_set_roms", op: "add" },
  addRoms: { tool: "romexport_set_roms", op: "add" },
  removeRom: { tool: "romexport_set_roms", op: "remove" },
  reorderRoms: { tool: "romexport_set_roms", op: "order" },
  clearRoms: { tool: "romexport_set_roms", op: "clear" },
  setExportFormat: { tool: "romexport_set_options", op: "format" },
  updateFormatOptions: { tool: "romexport_set_options" },
  updateBinaryOptions: { tool: "romexport_set_options", op: "binary, layout" },
  updateSourceCodeOptions: { tool: "romexport_set_options", op: "sourceCode" },
  updatePngOptions: { tool: "romexport_set_options", op: "png" },
  updateReferenceSheetOptions: { tool: "romexport_set_options", op: "referenceSheet" },
  updateJsonOptions: { tool: "romexport_set_options", op: "json" },
  setFilename: { tool: "romexport_set_options", op: "filename" },
  executeExport: { tool: "romexport_export_roms" },
  copyToClipboard: { tool: "romexport_export_roms", op: "source code comes back as text" },
  refreshFromUrl: { excluded: "Re-reading the page's address only restores what the wizard already holds; the tools read and set that state directly." },
};

const FORMATS: AgentCoverageMap<WizardExportFormat, ToolName> = {
  binary: { tool: "romexport_set_options", op: "format binary" },
  "source-code": { tool: "romexport_set_options", op: "format source-code" },
  png: { tool: "romexport_set_options", op: "format png" },
  "reference-sheet": { tool: "romexport_set_options", op: "format reference-sheet" },
  json: { tool: "romexport_set_options", op: "format json" },
  psf: { tool: "romexport_set_options", op: "format psf, psf" },
  bdf: { tool: "romexport_set_options", op: "format bdf, bdf" },
};

const LAYOUT_MODES: AgentCoverageMap<LayoutMode, ToolName> = {
  pack: { tool: "romexport_set_options", op: "layout pack" },
  slot: { tool: "romexport_set_options", op: "layout slot" },
  "page-aligned": { tool: "romexport_set_options", op: "layout page-aligned" },
  banked: { tool: "romexport_set_options", op: "layout banked" },
  interleaved: { tool: "romexport_set_options", op: "layout interleaved" },
  mirrored: { tool: "romexport_set_options", op: "layout mirrored" },
  split: { tool: "romexport_set_options", op: "layout split" },
};

const FEATURES: AgentCoverageMap<WizardFeature, ToolName> = {
  "add-roms-search": { tool: "romexport_list_roms", op: "search" },
  "drag-reorder": { tool: "romexport_set_roms", op: "order" },
  filename: { tool: "romexport_set_options", op: "filename" },
  "preview-sidebar": { tool: "romexport_get_export" },
  "file-preview": { tool: "romexport_export_roms", op: "the file itself, of which the last step shows the head" },
  "address-map": { tool: "romexport_get_export", op: "addressMap" },
  "saved-notice": { tool: "romexport_export_roms", op: "download: the name and size it saved come back" },
  "export-another-format": { tool: "romexport_set_options", op: "format" },
  "back-link": { excluded: "The link back to the editor that opened the wizard is site navigation; site_navigate opens either editor." },
  tips: { excluded: "Tips describe the page's own controls; agents read the tool descriptions instead." },
  "step-subtitle": { tool: "romexport_get_export", op: "step, roms, format" },
};

export const AGENT_COVERAGE = { actions: ACTIONS, formats: FORMATS, layoutModes: LAYOUT_MODES, features: FEATURES };
