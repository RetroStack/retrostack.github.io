/**
 * Editor Toolbar
 *
 * Main toolbar for the binary editor with common actions and settings.
 * Features:
 * - File operations (Open, Save, Export)
 * - Edit operations (Undo, Redo, Cut, Copy, Paste)
 * - Search and navigation
 * - View mode selector
 * - Bookmarks
 *
 * @module components/binary-editor/toolbar/EditorToolbar
 */
"use client";

import { memo, useState } from "react";
import type { DisplaySettings } from "@/lib/binary-editor/types";
import { ViewModeSelector } from "./ViewModeSelector";
import { SaveButtons } from "./SaveButtons";
import { FolderOpenIcon } from "@/components/ui/icons/FileIcons";
import {
  UndoIcon,
  RedoIcon,
  ScissorsIcon,
  ClipboardIcon,
  SearchIcon,
  GoToIcon,
  BookmarkIcon,
  ShieldCheckIcon,
  CompareIcon,
  GearIcon,
} from "@/components/ui/icons/UIIcons";
import { CopyIcon } from "@/components/ui/icons/ActionIcons";

/**
 * Props for EditorToolbar
 */
export interface EditorToolbarProps {
  /** Document name */
  documentName?: string;
  /** Whether document has unsaved changes */
  isDirty: boolean;
  /** Whether document is empty */
  isEmpty: boolean;
  /** Display settings */
  displaySettings: DisplaySettings;
  /** Update display settings */
  onSettingsChange: (updates: Partial<DisplaySettings>) => void;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Number of undo operations available */
  undoCount?: number;
  /** Number of redo operations available */
  redoCount?: number;
  /** Whether save is in progress */
  isSaving?: boolean;
  /** Whether this is a new document (never saved) */
  isNew?: boolean;
  /** File operations */
  onOpen?: () => void;
  onSave?: () => void;
  onSaveAs?: () => void;
  onExport?: () => void;
  /** Edit operations */
  onUndo?: () => void;
  onRedo?: () => void;
  onCut?: () => void;
  onCopy?: () => void;
  onPaste?: () => void;
  /** Navigation */
  onGoToOffset?: () => void;
  onSearch?: () => void;
  onChecksums?: () => void;
  /** Bookmarks */
  onToggleBookmark?: () => void;
  onNextBookmark?: () => void;
  onPrevBookmark?: () => void;
  bookmarkCount?: number;
  /** Compare */
  onCompare?: () => void;
}

/**
 * Toolbar button component
 */
interface ToolbarButtonProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
  badge?: number;
}

const ToolbarButton = memo(function ToolbarButton({
  icon,
  label,
  onClick,
  disabled = false,
  active = false,
  badge,
}: ToolbarButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        relative p-2 rounded transition-colors
        ${active ? "bg-retro-cyan/20 text-retro-cyan" : "text-gray-400"}
        ${disabled ? "opacity-50 cursor-not-allowed" : "hover:text-white hover:bg-retro-grid/20"}
      `}
      title={label}
    >
      {icon}
      {badge !== undefined && badge > 0 && (
        <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 text-xs bg-retro-pink text-white rounded-full flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );
});

/**
 * Toolbar divider component
 */
function ToolbarDivider() {
  return <div className="w-px h-6 bg-retro-grid/30 mx-1" />;
}

/**
 * Icon components using centralized icons
 */
const Icons = {
  open: <FolderOpenIcon className="w-5 h-5" />,
  undo: <UndoIcon className="w-5 h-5" />,
  redo: <RedoIcon className="w-5 h-5" />,
  cut: <ScissorsIcon className="w-5 h-5" />,
  copy: <CopyIcon className="w-5 h-5" />,
  paste: <ClipboardIcon className="w-5 h-5" />,
  search: <SearchIcon className="w-5 h-5" />,
  goTo: <GoToIcon className="w-5 h-5" />,
  bookmark: <BookmarkIcon className="w-5 h-5" />,
  checksum: <ShieldCheckIcon className="w-5 h-5" />,
  compare: <CompareIcon className="w-5 h-5" />,
  settings: <GearIcon className="w-5 h-5" />,
};

/**
 * EditorToolbar Component
 */
export const EditorToolbar = memo(function EditorToolbar({
  isDirty,
  isEmpty,
  displaySettings,
  onSettingsChange,
  canUndo,
  canRedo,
  undoCount = 0,
  redoCount = 0,
  isSaving = false,
  isNew = false,
  onOpen,
  onSave,
  onSaveAs,
  onExport,
  onUndo,
  onRedo,
  onCut,
  onCopy,
  onPaste,
  onGoToOffset,
  onSearch,
  onChecksums,
  onToggleBookmark,
  bookmarkCount = 0,
  onCompare,
}: EditorToolbarProps) {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="flex flex-col border-b border-retro-grid/30">
      {/* Main toolbar row */}
      <div className="flex items-center justify-between px-2 py-1 bg-retro-navy">
        {/* Left section: File and Edit operations */}
        <div className="flex items-center">
          {/* File operations */}
          <ToolbarButton icon={Icons.open} label="Open (Ctrl+O)" onClick={onOpen} />

          <ToolbarDivider />

          {/* Save buttons with dropdown */}
          <SaveButtons
            isDirty={isDirty}
            isSaving={isSaving}
            isNew={isNew}
            onSave={onSave}
            onSaveAs={onSaveAs}
            onExport={onExport}
          />

          <ToolbarDivider />

          {/* Edit operations */}
          <ToolbarButton
            icon={Icons.undo}
            label={`Undo (Ctrl+Z)${undoCount > 0 ? ` - ${undoCount}` : ""}`}
            onClick={onUndo}
            disabled={!canUndo}
            badge={undoCount > 0 ? undoCount : undefined}
          />
          <ToolbarButton
            icon={Icons.redo}
            label={`Redo (Ctrl+Y)${redoCount > 0 ? ` - ${redoCount}` : ""}`}
            onClick={onRedo}
            disabled={!canRedo}
            badge={redoCount > 0 ? redoCount : undefined}
          />

          <ToolbarDivider />

          <ToolbarButton
            icon={Icons.cut}
            label="Cut (Ctrl+X)"
            onClick={onCut}
            disabled={isEmpty}
          />
          <ToolbarButton
            icon={Icons.copy}
            label="Copy (Ctrl+C)"
            onClick={onCopy}
            disabled={isEmpty}
          />
          <ToolbarButton
            icon={Icons.paste}
            label="Paste (Ctrl+V)"
            onClick={onPaste}
          />

          <ToolbarDivider />

          {/* Navigation */}
          <ToolbarButton
            icon={Icons.search}
            label="Search (Ctrl+F)"
            onClick={onSearch}
            disabled={isEmpty}
          />
          <ToolbarButton
            icon={Icons.goTo}
            label="Go to Offset (Ctrl+G)"
            onClick={onGoToOffset}
            disabled={isEmpty}
          />

          <ToolbarDivider />

          {/* Bookmarks */}
          <ToolbarButton
            icon={Icons.bookmark}
            label="Toggle Bookmark (Ctrl+B)"
            onClick={onToggleBookmark}
            disabled={isEmpty}
            badge={bookmarkCount}
          />

          <ToolbarDivider />

          {/* Analysis */}
          <ToolbarButton
            icon={Icons.checksum}
            label="Checksums"
            onClick={onChecksums}
            disabled={isEmpty}
          />
          <ToolbarButton
            icon={Icons.compare}
            label="Compare Files"
            onClick={onCompare}
          />
        </div>

        {/* Right section: View settings */}
        <div className="flex items-center gap-2">
          <ViewModeSelector
            settings={displaySettings}
            onSettingsChange={onSettingsChange}
            variant="compact"
          />

          <ToolbarButton
            icon={Icons.settings}
            label="View Settings"
            onClick={() => setShowSettings(!showSettings)}
            active={showSettings}
          />
        </div>
      </div>

      {/* Expanded settings panel */}
      {showSettings && (
        <div className="border-t border-retro-grid/30 bg-retro-navy">
          <ViewModeSelector
            settings={displaySettings}
            onSettingsChange={onSettingsChange}
            variant="expanded"
          />
        </div>
      )}
    </div>
  );
});

EditorToolbar.displayName = "EditorToolbar";

export default EditorToolbar;
