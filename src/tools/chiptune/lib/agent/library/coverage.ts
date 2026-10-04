/**
 * Every feature of Chiptune Studio's pages around the editor, and the agent
 * tool that serves it.
 *
 * The library's catalogues are the handler props of its grid and filter bar,
 * so a new card action or filter control fails typecheck until it is mapped.
 * The export formats are the page's own list. The rest are listed by hand.
 *
 * @module tools/chiptune/lib/agent/library/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { SongFiltersProps } from "@/tools/chiptune/components/library/SongFilters";
import type { SongGridProps } from "@/tools/chiptune/components/library/SongGrid";
import type { AGENT_SURFACES } from "@/tools/chiptune/lib/agent/library/specs";
import type { ExportFormat } from "@/tools/chiptune/lib/export/build";

type ChiptuneToolName = SurfaceToolName<typeof AGENT_SURFACES>;
type Handlers<Props> = Extract<keyof Props, `on${string}`>;

const SELECTION = "Selection gathers songs for a batch action; the batch tools take the songs' ids directly";

const CARD_ACTIONS: AgentCoverageMap<Handlers<SongGridProps>, ChiptuneToolName> = {
  onSelect: { excluded: SELECTION },
  onEdit: { tool: "chiptune_go_to", op: "edit" },
  onExport: { tool: "chiptune_go_to", op: "export" },
  onDelete: { tool: "chiptune_delete_songs" },
  onDuplicate: { tool: "chiptune_duplicate_song" },
  onRename: { tool: "chiptune_rename_song" },
  onEditMetadata: { excluded: "Unreachable: the library page never passes it, so no card offers it" },
  onTogglePinned: { tool: "chiptune_pin_song" },
  onCreate: { tool: "chiptune_go_to", op: "new" },
  onImport: { tool: "chiptune_go_to", op: "import" },
};

const FILTER_BAR: AgentCoverageMap<Handlers<SongFiltersProps>, ChiptuneToolName> = {
  onFiltersChange: { tool: "chiptune_set_library_view", op: "filters" },
  onClearFilters: { tool: "chiptune_set_library_view", op: "clearFilters" },
  onSortFieldChange: { tool: "chiptune_set_library_view", op: "sort" },
  onSortDirectionToggle: { tool: "chiptune_set_library_view", op: "direction" },
  onPageSizeChange: { tool: "chiptune_set_library_view", op: "pageSize" },
  onPageChange: { tool: "chiptune_set_library_view", op: "page" },
  onViewModeChange: { tool: "chiptune_set_library_view", op: "view" },
  onEnterSelectionMode: { excluded: SELECTION },
  onSelectAll: { excluded: SELECTION },
  onCancelSelection: { excluded: SELECTION },
  onDeleteSelected: { tool: "chiptune_delete_songs" },
  onExportSelected: {
    excluded: "Opens the export page with several ids, which it cannot load; a song exports from its own export page",
  },
};

const EXPORT_FORMATS: AgentCoverageMap<ExportFormat, ChiptuneToolName> = {
  wav: { tool: "chiptune_export_song", op: "wav" },
  stems: { tool: "chiptune_export_song", op: "stems" },
  midi: { tool: "chiptune_export_song", op: "midi" },
  vgm: { tool: "chiptune_export_song", op: "vgm" },
};

/** Everything else the five pages offer. */
type PageFeature =
  | "library-list"
  | "library-retry"
  | "library-storage-notice"
  | "new-template"
  | "new-name-and-tempo"
  | "import-file"
  | "import-link"
  | "import-repairs"
  | "shared-preview"
  | "shared-save"
  | "shared-decline"
  | "export-bit-depth"
  | "export-estimate"
  | "export-vgm-coverage"
  | "export-progress"
  | "export-cancel"
  | "back-links";

const FEATURES: AgentCoverageMap<PageFeature, ChiptuneToolName> = {
  "library-list": { tool: "chiptune_list_songs" },
  "library-retry": { tool: "chiptune_list_songs", op: "retries a failed read" },
  "library-storage-notice": { tool: "chiptune_list_songs", op: "storage" },
  "new-template": { tool: "chiptune_create_song", op: "template" },
  "new-name-and-tempo": { tool: "chiptune_create_song" },
  "import-file": { tool: "chiptune_import_song", op: "file" },
  "import-link": { tool: "chiptune_import_song", op: "link" },
  "import-repairs": { tool: "chiptune_import_song", op: "repair" },
  "shared-preview": { tool: "chiptune_get_shared_song" },
  "shared-save": { tool: "chiptune_save_shared_song" },
  "shared-decline": { tool: "chiptune_go_to", op: "library" },
  "export-bit-depth": { tool: "chiptune_export_song", op: "bitDepth" },
  "export-estimate": { tool: "chiptune_get_export_options" },
  "export-vgm-coverage": { tool: "chiptune_get_export_options", op: "vgm" },
  "export-progress": { excluded: "The call returns when the export has finished; progress is for a person watching" },
  "export-cancel": { tool: "chiptune_export_song", op: "aborting the call cancels the render" },
  "back-links": { tool: "chiptune_go_to" },
};

export const AGENT_COVERAGE = { cardActions: CARD_ACTIONS, filterBar: FILTER_BAR, exportFormats: EXPORT_FORMATS, features: FEATURES };
