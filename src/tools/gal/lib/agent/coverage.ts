/**
 * Every GAL Assembler feature, and the agent tool that serves it.
 *
 * The output tabs are a catalogue the panel renders from. The rest of the
 * page has no catalogue of its own, so its features are listed here by hand:
 * a new button means a new line, which review has to catch.
 *
 * @module tools/gal/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/gal/lib/agent/specs";
import type { GalOutputTab } from "@/tools/gal/lib/outputTabs";

type GalToolName = SurfaceToolName<typeof AGENT_SURFACES>;

/** The page's features outside the output tabs. */
type GalFeature =
  | "edit-source"
  | "open-pld"
  | "save-pld"
  | "files-open"
  | "files-save"
  | "files-save-as"
  | "files-open-file-name"
  | "files-link"
  | "examples"
  | "compile"
  | "compile-errors"
  | "error-line"
  | "last-build"
  | "copy-jedec"
  | "download-jedec"
  | "security-fuse"
  | "open-jed"
  | "close-jed"
  | "internals-zoom"
  | "hover-details"
  | "remember-source"
  | "repository-link";

const OUTPUT_TABS: AgentCoverageMap<GalOutputTab, GalToolName> = {
  jedec: { tool: "gal_get_output", op: "jedec" },
  fuse: { tool: "gal_get_output", op: "terms" },
  pin: { tool: "gal_get_output", op: "pins" },
  chip: { tool: "gal_get_output", op: "olmcs" },
  internals: { tool: "gal_get_output", op: "olmcs" },
};

const FEATURES: AgentCoverageMap<GalFeature, GalToolName> = {
  "edit-source": { tool: "gal_set_source" },
  "open-pld": { tool: "gal_open_file" },
  "save-pld": { tool: "gal_export_source" },
  "files-open": { tool: "gal_open_file", op: "file.path" },
  "files-save": { tool: "gal_save_file" },
  "files-save-as": { tool: "gal_save_file", op: "path" },
  "files-open-file-name": { tool: "gal_get_source", op: "file" },
  "files-link": { excluded: "A link from Files (?file=) is how a person arrives; an agent opens the same file with gal_open_file and its path" },
  examples: { tool: "gal_load_example" },
  compile: { tool: "gal_set_source" },
  "compile-errors": { tool: "gal_get_output", op: "summary" },
  "error-line": { excluded: "Moves the editor's cursor to an error for a person; gal_get_output's summary gives each error's line and column" },
  "last-build": { tool: "gal_set_view", op: "showing" },
  "copy-jedec": { tool: "gal_export_jedec" },
  "download-jedec": { tool: "gal_export_jedec" },
  "security-fuse": { tool: "gal_export_jedec", op: "securityFuse" },
  "open-jed": { tool: "gal_open_jedec" },
  "close-jed": { tool: "gal_set_view", op: "jedecFile" },
  "internals-zoom": { tool: "gal_set_view" },
  "hover-details": { tool: "gal_get_output", op: "fuse; pins for an input's columns" },
  "remember-source": { excluded: "Automatic: every change to the source is saved for the next visit" },
  "repository-link": { excluded: "A link to the site's source on GitHub, not a feature of the tool" },
};

export const AGENT_COVERAGE = { outputTabs: OUTPUT_TABS, features: FEATURES };
