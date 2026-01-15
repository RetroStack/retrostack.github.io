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
import type { HistoryEntry } from "@/hooks/binary-editor/useBinaryHistory";
import { ViewModeSelector } from "./ViewModeSelector";
import { BinaryHistorySlider } from "./BinaryHistorySlider";
import { SaveButtons } from "./SaveButtons";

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
  /** History entries for timeline slider */
  history?: HistoryEntry[];
  /** Current index in history */
  historyIndex?: number;
  /** Total history entries */
  totalHistoryEntries?: number;
  /** Jump to specific history index */
  onJumpToHistory?: (index: number) => void;
  /** Clear history */
  onClearHistory?: () => void;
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
 * Icon components
 */
const Icons = {
  open: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z"
      />
    </svg>
  ),
  save: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
      />
    </svg>
  ),
  export: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
      />
    </svg>
  ),
  undo: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
      />
    </svg>
  ),
  redo: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6"
      />
    </svg>
  ),
  cut: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z"
      />
    </svg>
  ),
  copy: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
      />
    </svg>
  ),
  paste: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
      />
    </svg>
  ),
  search: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
      />
    </svg>
  ),
  goTo: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M13 9l3 3m0 0l-3 3m3-3H8m13 0a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  ),
  bookmark: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
      />
    </svg>
  ),
  checksum: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
      />
    </svg>
  ),
  compare: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"
      />
    </svg>
  ),
  settings: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
      />
    </svg>
  ),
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
  history = [],
  historyIndex = 0,
  totalHistoryEntries = 0,
  onJumpToHistory,
  onClearHistory,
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

      {/* History slider */}
      {onJumpToHistory && history.length > 0 && (
        <BinaryHistorySlider
          history={history}
          currentIndex={historyIndex}
          onJump={onJumpToHistory}
          canRedo={canRedo}
          totalEntries={totalHistoryEntries}
          onClear={onClearHistory}
        />
      )}
    </div>
  );
});

EditorToolbar.displayName = "EditorToolbar";

export default EditorToolbar;
