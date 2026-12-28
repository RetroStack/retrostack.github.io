/**
 * Editor Sidebar Component
 *
 * Character selection panel for the editor with two view modes:
 * - Grid view: Full character grid with shift-click multi-select
 * - Overview view: Compact canvas overview with long-press selection
 *
 * Features:
 * - Toggle between grid and overview views
 * - Touch-friendly selection mode with floating action bar
 * - Add new character button
 * - Context menu support
 * - Batch selection with select all/none
 *
 * @module tools/character-editor/views/edit/components/EditorSidebar
 */
"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { useCallback, useMemo, useState } from "react";
import { InteractiveCharacterGrid } from "@/tools/character-editor/components/character/InteractiveCharacterGrid";
import { CharacterSetOverview } from "./CharacterSetOverview";
import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { useSelectionMode } from "@/tools/character-editor/hooks/useSelectionMode";
import { SelectionModeBar, type SelectionModeAction } from "@/core/components/SelectionModeBar";
import { DeleteIcon, DuplicateIcon, InvertIcon } from "@/core/components/icons/ActionIcons";
import { CheckboxIcon } from "@/core/components/icons/EditorIcons";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { CheckmarkFilledIcon } from "@/core/components/icons/StatusIcons";

export interface EditorSidebarProps {
  /** Array of characters */
  characters: Character[];
  /** Character set configuration */
  config: CharacterSetConfig;
  /** Currently selected character index */
  selectedIndex: number;
  /** Batch selected character indices */
  batchSelection: Set<number>;
  /** Callback when selection changes */
  onSelect: (index: number, shiftKey: boolean, metaOrCtrlKey?: boolean) => void;
  /** Callback to add a new character */
  onAddCharacter?: () => void;
  /** Callback to delete selected character(s) */
  onDeleteSelected?: () => void;
  /** Inverts the selected character(s); with it the selection bar offers Invert */
  onInvertSelected?: () => void;
  /** Duplicates the selected character(s); with it the selection bar offers Duplicate */
  onDuplicateSelected?: () => void;
  /** Callback for right-click context menu */
  onContextMenu?: (x: number, y: number, index: number) => void;
  /** Whether to show add button */
  showAddButton?: boolean;
  /** Foreground color */
  foregroundColor?: string;
  /** Background color */
  backgroundColor?: string;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Sidebar component for character selection in the editor
 */
export function EditorSidebar({
  characters,
  config,
  selectedIndex,
  batchSelection,
  onSelect,
  onAddCharacter,
  onDeleteSelected,
  onInvertSelected,
  onDuplicateSelected,
  onContextMenu,
  showAddButton = true,
  foregroundColor = "#ffffff",
  backgroundColor = "#000000",
  className = "",
}: EditorSidebarProps) {
  const totalSelected = batchSelection.size + 1;
  const hasMultipleSelected = totalSelected > 1;
  const [gridCollapsed, setGridCollapsed] = useState(false);

  // Selection mode hook for touch-friendly multi-select
  const selectionMode = useSelectionMode({
    itemCount: characters.length,
    selectedIndex,
    batchSelection,
    onSelect,
  });

  // What the bar under the list does with the selection: the page's own actions, each offered where the page gave one.
  const selectionActions = useMemo<SelectionModeAction[]>(
    () => [
      ...(onInvertSelected ? [{ id: "invert", label: "Invert", icon: <InvertIcon className="w-4 h-4" />, onClick: onInvertSelected }] : []),
      ...(onDuplicateSelected ? [{ id: "duplicate", label: "Duplicate", icon: <DuplicateIcon className="w-4 h-4" />, onClick: onDuplicateSelected }] : []),
      ...(onDeleteSelected
        ? [{ id: "delete", label: "Delete", icon: <DeleteIcon className="w-4 h-4" />, onClick: onDeleteSelected, variant: "danger" as const }]
        : []),
    ],
    [onInvertSelected, onDuplicateSelected, onDeleteSelected],
  );

  // The arrow keys are the grid's own: it moves by a column or a row. Ctrl+A is the
  // page's shortcut. Handling either here as well made one press do two things.
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (characters.length === 0) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        onDeleteSelected?.();
      }
    },
    [characters.length, onDeleteSelected],
  );

  return (
    <div data-testid="editor-sidebar" className={`flex flex-col relative ${className}`} onKeyDown={handleKeyDown}>
      {/* Header */}
      <div className="p-3 border-b border-retro-grid/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-300">Characters</span>
            <span className="text-xs text-gray-400">({characters.length})</span>
          </div>
          {/* Selection mode toggle button */}
          <button
            onClick={selectionMode.toggleSelectionMode}
            aria-label="Selection mode"
            aria-pressed={selectionMode.isSelectionMode}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
              selectionMode.isSelectionMode
                ? "bg-retro-cyan/20 text-retro-cyan"
                : "text-gray-400 hover:text-retro-cyan hover:bg-retro-cyan/10"
            }`}
            title={selectionMode.isSelectionMode ? "Exit selection mode" : "Enter selection mode"}
          >
            {selectionMode.isSelectionMode ? (
              <CheckmarkFilledIcon className="w-3.5 h-3.5" />
            ) : (
              <CheckboxIcon className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">Select</span>
          </button>
        </div>
        {hasMultipleSelected && !selectionMode.isSelectionMode && (
          <div className="mt-1 text-xs text-retro-pink">{formatCount(totalSelected, "character")} selected</div>
        )}
      </div>

      {/* Content area - scrolling handled by parent */}
      <div>
        {/* Character set overview - collapsible */}
        <div className="border-b border-retro-grid/30">
          <CharacterSetOverview
            characters={characters}
            config={config}
            selectedIndex={selectedIndex}
            batchSelection={batchSelection}
            onSelect={(index) => selectionMode.handleItemInteraction(index, false, false)}
            foregroundColor={foregroundColor}
            backgroundColor={backgroundColor}
            maxWidth={200}
            pixelScale={1}
            collapsible
            defaultCollapsed={false}
            isSelectionMode={selectionMode.isSelectionMode}
            onLongPress={selectionMode.handleLongPress}
            onToggleSelection={selectionMode.toggleItem}
          />
        </div>

        {/* Character grid - collapsible, improved density */}
        <div className="border-b border-retro-grid/30">
          <div className="flex items-center justify-between p-2">
            {/* Not "Characters": that is the sidebar's own title, a few lines up. */}
            <span className="font-medium text-sm text-gray-300">Grid</span>
            <button
              onClick={() => setGridCollapsed(!gridCollapsed)}
              className="p-1 text-gray-400 hover:text-retro-cyan transition-colors"
              aria-label="Grid"
              aria-expanded={!gridCollapsed}
            >
              <ChevronDownIcon className={`w-4 h-4 transition-transform ${gridCollapsed ? "" : "rotate-180"}`} />
            </button>
          </div>

          {!gridCollapsed && (
            <div className="p-2 pb-14">
              <InteractiveCharacterGrid
                characters={characters}
                config={config}
                selectedIndex={selectedIndex}
                batchSelection={batchSelection}
                onSelect={selectionMode.handleItemInteraction}
                showAddButton={showAddButton && !!onAddCharacter && !selectionMode.isSelectionMode}
                onAdd={onAddCharacter}
                foregroundColor={foregroundColor}
                backgroundColor={backgroundColor}
                showIndices={false}
                smallScale={2}
                minColumns={8}
                maxColumns={10}
                gap={4}
                onContextMenu={selectionMode.isSelectionMode ? undefined : onContextMenu}
                isSelectionMode={selectionMode.isSelectionMode}
                onLongPress={selectionMode.handleLongPress}
              />
            </div>
          )}
        </div>
      </div>

      {/* Selection mode action bar */}
      <SelectionModeBar
        isVisible={selectionMode.isSelectionMode}
        selectionCount={selectionMode.selectionCount}
        totalItems={characters.length}
        onSelectAll={selectionMode.selectAll}
        onClearSelection={selectionMode.clearSelection}
        minSelection={1}
        onExitMode={selectionMode.exitSelectionMode}
        actions={selectionActions}
        fixed
      />
    </div>
  );
}
