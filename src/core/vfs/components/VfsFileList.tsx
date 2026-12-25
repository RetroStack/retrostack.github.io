/**
 * The contents pane
 *
 * Rows rather than cards. A preview needs `meta`, which `list()` deliberately
 * does not return - it is a separate store read per page - so a card grid here
 * would either draw empty tiles or force every caller into an async batch it
 * may not want. The library pages that do want previews own their own cards;
 * this is the dense, always-available view that a dialog and a browser share.
 *
 * @module core/vfs/components/VfsFileList
 */

"use client";

import { formatFileSize } from "@/core/lib/utils/formatting";
import { FileTypeIcon } from "@/core/vfs/components/FileTypeIcon";
import { getFileType, UNKNOWN_TYPE_LABEL } from "@/core/vfs/lib/fileTypes";
import type { VfsNode } from "@/core/vfs/lib/types";

export interface VfsFileListProps {
  nodes: readonly VfsNode[];
  /** The highlighted node's id, if any. */
  selectedId?: string | null;
  /** A single click. Selecting in a dialog, opening in a browser. */
  onSelect?: (node: VfsNode) => void;
  /** A double click or Enter. Entering a folder, or confirming a file. */
  onActivate?: (node: VfsNode) => void;
  /** Shown in place of the rows when there is nothing to list. */
  emptyMessage?: string;
  /** Show the folder each file lives in - for a search result spanning folders. */
  showPath?: boolean;
  className?: string;
}

export function VfsFileList({
  nodes,
  selectedId = null,
  onSelect,
  onActivate,
  emptyMessage = "This folder is empty.",
  showPath = false,
  className = "",
}: VfsFileListProps) {
  if (nodes.length === 0) {
    return (
      <p className={`px-3 py-8 text-center text-sm text-gray-500 ${className}`}>{emptyMessage}</p>
    );
  }

  return (
    <ul className={`flex flex-col ${className}`} role="listbox" aria-label="Files">
      {nodes.map((node) => (
        <VfsFileRow
          key={node.id}
          node={node}
          isSelected={node.id === selectedId}
          onSelect={onSelect}
          onActivate={onActivate}
          showPath={showPath}
        />
      ))}
    </ul>
  );
}

function VfsFileRow({
  node,
  isSelected,
  onSelect,
  onActivate,
  showPath,
}: {
  node: VfsNode;
  isSelected: boolean;
  onSelect?: (node: VfsNode) => void;
  onActivate?: (node: VfsNode) => void;
  showPath: boolean;
}) {
  const isFolder = node.kind === "folder";
  const typeLabel = isFolder ? "Folder" : (getFileType(node.typeId)?.label ?? UNKNOWN_TYPE_LABEL);
  const parent = node.path.slice(0, Math.max(1, node.path.lastIndexOf("/")));

  return (
    <li>
      <button
        type="button"
        role="option"
        aria-selected={isSelected}
        onClick={() => onSelect?.(node)}
        onDoubleClick={() => onActivate?.(node)}
        onKeyDown={(event) => {
          // Enter activates rather than merely selects, which is what a
          // double click does with a mouse.
          if (event.key === "Enter") {
            event.preventDefault();
            onActivate?.(node);
          }
        }}
        className={`flex w-full items-center gap-3 border-b border-white/5 px-3 py-2 text-left transition-colors ${
          isSelected ? "bg-retro-pink/15" : "hover:bg-white/5"
        }`}
      >
        <FileTypeIcon typeId={node.typeId} kind={node.kind} />

        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-sm ${isSelected ? "text-retro-cyan" : "text-gray-200"}`}
          >
            {node.name}
          </span>
          <span className="block truncate text-xs text-gray-500">
            {typeLabel}
            {showPath && parent !== "/" && ` · ${parent}`}
          </span>
        </span>

        <VfsRowBadges node={node} />

        <span className="w-20 shrink-0 text-right text-xs text-gray-500 tabular-nums">
          {isFolder ? "" : formatFileSize(node.size)}
        </span>
      </button>
    </li>
  );
}

/**
 * The two states that change what a save will do.
 *
 * Read-only is the app's word and cannot be cleared; locked is the user's own
 * guard and one toggle clears it. They are shown differently because confusing
 * them would have the user hunting for a switch that does not exist.
 */
function VfsRowBadges({ node }: { node: VfsNode }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {node.isPinned && (
        <span className="text-retro-amber text-xs" title="Pinned" aria-label="Pinned">
          ★
        </span>
      )}
      {node.readOnly && (
        <span className="text-retro-violet-text rounded bg-white/5 px-1.5 py-0.5 text-[0.625rem] tracking-wide uppercase">
          Built-in
        </span>
      )}
      {node.locked && !node.readOnly && (
        <span className="text-retro-amber rounded bg-white/5 px-1.5 py-0.5 text-[0.625rem] tracking-wide uppercase">
          Locked
        </span>
      )}
    </span>
  );
}
