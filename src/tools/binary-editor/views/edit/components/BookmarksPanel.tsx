/**
 * Bookmarks Panel
 *
 * Panel for managing bookmarks in the binary editor.
 * Features:
 * - List of bookmarks with navigation
 * - Add/edit/delete bookmarks
 * - Sort by offset, name, or creation date
 * - Color coding
 *
 * @module tools/binary-editor/views/edit/components/BookmarksPanel
 */
"use client";

import { useState, useCallback, useId, memo, type ReactNode } from "react";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import type { Bookmark, DisplaySettings } from "@/tools/binary-editor/lib/types";
import { formatOffset } from "@/tools/binary-editor/lib/utils/formatting";
import { BOOKMARK_COLORS, type BookmarkSortBy } from "@/tools/binary-editor/lib/types";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { CloseIcon, PlusIcon, EditIcon } from "@/core/components/icons/ActionIcons";
import { BookmarkIcon } from "@/core/components/icons/StatusIcons";
import { TrashIcon } from "@/core/components/icons/FileIcons";
import { formatCount } from "@/core/lib/utils/formatting";

/**
 * Props for BookmarksPanel
 */
export interface BookmarksPanelProps {
  /** List of bookmarks */
  bookmarks: Bookmark[];
  /** Current cursor offset */
  cursorOffset: number;
  /** Data length for offset formatting */
  dataLength: number;
  /** Display settings */
  displaySettings: DisplaySettings;
  /** Current sort option */
  sortBy: BookmarkSortBy;
  /** Set sort option */
  onSortChange: (sort: BookmarkSortBy) => void;
  /** Add a new bookmark */
  onAddBookmark: (offset: number, name: string, color?: string, note?: string) => void;
  /** Update a bookmark */
  onUpdateBookmark: (id: string, updates: Partial<Omit<Bookmark, "id" | "createdAt">>) => void;
  /** Remove a bookmark */
  onRemoveBookmark: (id: string) => void;
  /** Clear all bookmarks */
  onClearBookmarks: () => void;
  /** Navigate to bookmark offset */
  onNavigate: (offset: number) => void;
  /** Whether at max bookmarks */
  isMaxReached?: boolean;
  /** The keys the page binds to a shortcut id, as this keyboard has them; empty for none. */
  shortcutHint?: (id: string) => string;
}

/**
 * Bookmark item component
 */
interface BookmarkItemProps {
  bookmark: Bookmark;
  dataLength: number;
  displaySettings: DisplaySettings;
  isActive: boolean;
  onNavigate: (offset: number) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

const BookmarkItem = memo(function BookmarkItem({
  bookmark,
  dataLength,
  displaySettings,
  isActive,
  onNavigate,
  onEdit,
  onDelete,
}: BookmarkItemProps) {
  return (
    <div
      className={`
        group flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer
        transition-colors
        ${isActive ? "bg-retro-pink/20" : "hover:bg-retro-grid/20"}
      `}
      onClick={() => onNavigate(bookmark.offset)}
    >
      {/* Color indicator */}
      <div
        className="w-2 h-2 rounded-full flex-shrink-0"
        style={{ backgroundColor: bookmark.color || BOOKMARK_COLORS[0].value }}
      />

      {/* Bookmark info */}
      <div className="flex-1 min-w-0">
        <div className="text-sm text-white truncate">{bookmark.name}</div>
        <div className="text-xs text-gray-400 font-mono">
          {formatOffset(bookmark.offset, displaySettings.offsetBase, dataLength)}
        </div>
      </div>

      {/* Actions: drawn for a pointer over the row, while the row holds the focus, and always where nothing hovers */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onEdit(bookmark.id);
          }}
          className="p-1 text-gray-400 hover:text-white transition-colors"
          title="Edit"
        >
          <EditIcon className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(bookmark.id);
          }}
          className="p-1 text-gray-400 hover:text-red-400 transition-colors"
          title="Delete"
        >
          <CloseIcon className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
});

/**
 * An overlay over the panel that is a dialog. The focus goes into it and
 * stays in it, Escape cancels it, and the focus goes back to the button that
 * opened it. Escape stops here: it is the hex editor's key too, where it
 * drops the selection.
 */
function PanelDialog({
  role = "dialog",
  labelledBy,
  describedBy,
  onCancel,
  children,
}: {
  role?: "dialog" | "alertdialog";
  labelledBy: string;
  describedBy?: string;
  onCancel: () => void;
  children: ReactNode;
}) {
  const trapRef = useFocusTrap<HTMLDivElement>({ isActive: true });

  return (
    <div
      ref={trapRef}
      role={role}
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="absolute inset-0 bg-retro-dark/90 z-10 flex items-center justify-center p-2"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onCancel();
      }}
    >
      {children}
    </div>
  );
}

/**
 * Edit bookmark dialog
 */
interface EditBookmarkDialogProps {
  bookmark: Bookmark | null;
  mode: "add" | "edit";
  cursorOffset: number;
  dataLength: number;
  displaySettings: DisplaySettings;
  onSave: (name: string, color: string, note: string, offset?: number) => void;
  onCancel: () => void;
}

function EditBookmarkDialog({
  bookmark,
  mode,
  cursorOffset,
  dataLength,
  displaySettings,
  onSave,
  onCancel,
}: EditBookmarkDialogProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const [name, setName] = useState(
    bookmark?.name || `Bookmark at ${formatOffset(cursorOffset, displaySettings.offsetBase, dataLength)}`,
  );
  const [color, setColor] = useState(bookmark?.color || BOOKMARK_COLORS[0].value);
  const [note, setNote] = useState(bookmark?.note || "");
  const titleId = useId();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onSave(name.trim(), color, note, mode === "add" ? cursorOffset : undefined);
    }
  };

  return (
    <PanelDialog labelledBy={titleId} onCancel={onCancel}>
      <form
        onSubmit={handleSubmit}
        className="bg-retro-navy border border-retro-grid/50 rounded-lg p-4 w-full max-w-xs space-y-4"
      >
        <h3 id={titleId} className="text-sm font-medium text-white">
          {mode === "add" ? "Add Bookmark" : "Edit Bookmark"}
        </h3>

        {/* Name input */}
        <div>
          <label htmlFor={`${fieldId}-name`} className="block text-xs text-gray-400 mb-1">Name</label>
          <input
            id={`${fieldId}-name`}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white
                     placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
            placeholder="Enter bookmark name"
            autoFocus
          />
        </div>

        {/* Offset display (for add mode) */}
        {mode === "add" && (
          <div>
            <span className="block text-xs text-gray-400 mb-1">Offset</span>
            <div className="text-sm font-mono text-retro-cyan">
              {formatOffset(cursorOffset, displaySettings.offsetBase, dataLength)}
            </div>
          </div>
        )}

        {/* Color picker */}
        <div role="group" aria-labelledby={`${fieldId}-color`}>
          <span id={`${fieldId}-color`} className="block text-xs text-gray-400 mb-1">Color</span>
          <div className="flex gap-2">
            {BOOKMARK_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={c.name}
                aria-pressed={color === c.value}
                onClick={() => setColor(c.value)}
                className={`
                  w-6 h-6 rounded-full transition-all
                  ${color === c.value ? "ring-2 ring-white ring-offset-2 ring-offset-retro-navy" : ""}
                `}
                style={{ backgroundColor: c.value }}
                title={c.name}
              />
            ))}
          </div>
        </div>

        {/* Note input */}
        <div>
          <label htmlFor={`${fieldId}-note-optional`} className="block text-xs text-gray-400 mb-1">Note (optional)</label>
          <textarea
            id={`${fieldId}-note-optional`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white
                     placeholder-gray-400 focus:outline-none focus:border-retro-cyan resize-none"
            placeholder="Add a note..."
            rows={2}
          />
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="flex-1 px-3 py-1.5 text-sm bg-retro-pink text-white rounded
                     hover:bg-retro-pink/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {mode === "add" ? "Add" : "Save"}
          </button>
        </div>
      </form>
    </PanelDialog>
  );
}

/**
 * Sort options for dropdown
 */
const SORT_OPTIONS = [
  { value: "offset", label: "Offset" },
  { value: "name", label: "Name" },
  { value: "created", label: "Created" },
];

/**
 * BookmarksPanel Component
 */
export function BookmarksPanel({
  bookmarks,
  cursorOffset,
  dataLength,
  displaySettings,
  sortBy,
  onSortChange,
  onAddBookmark,
  onUpdateBookmark,
  onRemoveBookmark,
  onClearBookmarks,
  onNavigate,
  isMaxReached = false,
  shortcutHint,
}: BookmarksPanelProps) {
  const addKeys = shortcutHint?.("toggleBookmark");
  /** " (Ctrl+B)" after a label, or nothing where the page binds no key. */
  const keysOf = (id: string) => {
    const keys = shortcutHint?.(id);
    return keys ? ` (${keys})` : "";
  };
  const [showDialog, setShowDialog] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const clearTitleId = useId();
  const clearTextId = useId();

  // Handle add bookmark
  const handleAdd = useCallback(() => {
    setEditingBookmark(null);
    setShowDialog(true);
  }, []);

  // Handle edit bookmark
  const handleEdit = useCallback(
    (id: string) => {
      const bookmark = bookmarks.find((b) => b.id === id);
      if (bookmark) {
        setEditingBookmark(bookmark);
        setShowDialog(true);
      }
    },
    [bookmarks],
  );

  // Handle save from dialog
  const handleSave = useCallback(
    (name: string, color: string, note: string, offset?: number) => {
      if (editingBookmark) {
        // Update existing
        onUpdateBookmark(editingBookmark.id, { name, color, note });
      } else if (offset !== undefined) {
        // Add new
        onAddBookmark(offset, name, color, note);
      }
      setShowDialog(false);
      setEditingBookmark(null);
    },
    [editingBookmark, onUpdateBookmark, onAddBookmark],
  );

  // Handle clear all
  const handleClear = useCallback(() => {
    onClearBookmarks();
    setShowConfirmClear(false);
  }, [onClearBookmarks]);

  // Find active bookmark (at or near cursor)
  const activeBookmark = bookmarks.find((b) => b.offset === cursorOffset);

  return (
    <div className="relative flex flex-col h-full bg-retro-navy">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-retro-grid/30">
        <h3 className="text-sm font-medium text-white">
          Bookmarks
          {bookmarks.length > 0 && <span className="ml-1 text-xs text-gray-400">({bookmarks.length})</span>}
        </h3>
        <div className="flex items-center gap-1">
          {/* Add button */}
          <button
            onClick={handleAdd}
            disabled={isMaxReached}
            className="p-1 text-gray-400 hover:text-retro-cyan transition-colors disabled:opacity-50"
            title={isMaxReached ? "Maximum bookmarks reached" : "Add bookmark at cursor"}
          >
            <PlusIcon className="w-4 h-4" />
          </button>
          {/* Clear button */}
          {bookmarks.length > 0 && (
            <button
              onClick={() => setShowConfirmClear(true)}
              className="p-1 text-gray-400 hover:text-red-400 transition-colors"
              title="Clear all bookmarks"
            >
              <TrashIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sort options */}
      {bookmarks.length > 1 && (
        <div className="px-3 py-2 border-b border-retro-grid/30">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">Sort by:</span>
            <SingleSelectDropdown
              value={sortBy}
              options={SORT_OPTIONS}
              onChange={(value) => onSortChange(value as BookmarkSortBy)}
              className="w-24"
            />
          </div>
        </div>
      )}

      {/* Bookmarks list */}
      <div className="flex-1 overflow-y-auto p-2">
        {bookmarks.length === 0 ? (
          <div className="text-center py-8 text-gray-400 text-sm">
            <BookmarkIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No bookmarks</p>
            {addKeys && <p className="text-xs mt-1">{`Press ${addKeys} to add one`}</p>}
          </div>
        ) : (
          <div className="space-y-1">
            {bookmarks.map((bookmark) => (
              <BookmarkItem
                key={bookmark.id}
                bookmark={bookmark}
                dataLength={dataLength}
                displaySettings={displaySettings}
                isActive={activeBookmark?.id === bookmark.id}
                onNavigate={onNavigate}
                onEdit={handleEdit}
                onDelete={onRemoveBookmark}
              />
            ))}
          </div>
        )}
      </div>

      {/* Navigation buttons */}
      {bookmarks.length > 0 && (
        <div className="flex items-center justify-center gap-2 px-3 py-2 border-t border-retro-grid/30">
          <button
            onClick={() => {
              const prev = [...bookmarks].sort((a, b) => b.offset - a.offset).find((b) => b.offset < cursorOffset);
              if (prev) onNavigate(prev.offset);
            }}
            className="px-2 py-1 text-xs text-gray-400 hover:text-white transition-colors"
            title={`Previous bookmark${keysOf("prevBookmark")}`}
          >
            Previous
          </button>
          <button
            onClick={() => {
              const next = [...bookmarks].sort((a, b) => a.offset - b.offset).find((b) => b.offset > cursorOffset);
              if (next) onNavigate(next.offset);
            }}
            className="px-2 py-1 text-xs text-gray-400 hover:text-white transition-colors"
            title={`Next bookmark${keysOf("nextBookmark")}`}
          >
            Next
          </button>
        </div>
      )}

      {/* Edit dialog */}
      {showDialog && (
        <EditBookmarkDialog
          bookmark={editingBookmark}
          mode={editingBookmark ? "edit" : "add"}
          cursorOffset={cursorOffset}
          dataLength={dataLength}
          displaySettings={displaySettings}
          onSave={handleSave}
          onCancel={() => {
            setShowDialog(false);
            setEditingBookmark(null);
          }}
        />
      )}

      {/* Confirm clear dialog */}
      {showConfirmClear && (
        <PanelDialog role="alertdialog" labelledBy={clearTitleId} describedBy={clearTextId} onCancel={() => setShowConfirmClear(false)}>
          <div className="bg-retro-navy border border-retro-grid/50 rounded-lg p-4 w-full max-w-xs space-y-4">
            <h3 id={clearTitleId} className="text-sm font-medium text-white">
              Clear All Bookmarks?
            </h3>
            <p id={clearTextId} className="text-xs text-gray-400">
              This will remove {formatCount(bookmarks.length, "bookmark")}. This action cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowConfirmClear(false)}
                className="flex-1 px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleClear}
                className="flex-1 px-3 py-1.5 text-sm bg-red-500 text-white rounded
                         hover:bg-red-600 transition-colors"
              >
                Clear All
              </button>
            </div>
          </div>
        </PanelDialog>
      )}
    </div>
  );
}
