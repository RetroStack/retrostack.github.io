/**
 * Every feature of Chiptune Studio's song library, and the agent tool that
 * serves it.
 *
 * The catalogues are the handler props of the library's grid and filter bar,
 * so a new card action or filter control fails typecheck until it is mapped.
 * The rest are listed by hand.
 *
 * @module tools/chiptune/lib/agent/library/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { SongFiltersProps } from "@/tools/chiptune/components/library/SongFilters";
import type { SongGridProps } from "@/tools/chiptune/components/library/SongGrid";
import type { AGENT_SURFACES } from "@/tools/chiptune/lib/agent/library/specs";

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

/** Everything else the library page offers. */
type PageFeature = "library-list" | "library-retry" | "library-storage-notice";

const FEATURES: AgentCoverageMap<PageFeature, ChiptuneToolName> = {
  "library-list": { tool: "chiptune_list_songs" },
  "library-retry": { tool: "chiptune_list_songs", op: "retries a failed read" },
  "library-storage-notice": { tool: "chiptune_list_songs", op: "storage" },
};

export const AGENT_COVERAGE = { cardActions: CARD_ACTIONS, filterBar: FILTER_BAR, features: FEATURES };
