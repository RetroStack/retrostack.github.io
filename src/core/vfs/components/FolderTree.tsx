/**
 * The folder pane
 *
 * One component per folder, each listing its own children, so an unexpanded
 * branch costs nothing below itself: the index is only walked into folders the
 * user has actually opened. A single component recursing over the whole tree
 * would list every folder in the filesystem to draw the three that are visible.
 *
 * Each row does list its own children even while collapsed, because that is how
 * it knows whether to offer a disclosure arrow at all - a folder with nothing in
 * it should not look expandable.
 *
 * Expansion is the caller's state rather than the tree's, so a dialog can open
 * the path to the file being saved before the pane first renders.
 *
 * @module core/vfs/components/FolderTree
 */

"use client";

import { useCallback } from "react";
import { ChevronDownIcon, ChevronRightIcon } from "@/core/components/icons/NavigationIcons";
import { FolderOpenIcon } from "@/core/components/icons/FileIcons";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { useVfsListing } from "@/core/vfs/hooks/useFileSystem";
import { joinPath } from "@/core/vfs/lib/path";
import type { VfsListOptions } from "@/core/vfs/lib/types";

const SUBFOLDERS: VfsListOptions = {
  kinds: ["folder"],
  sort: { field: "name", direction: "asc" },
};

export interface FolderTreeProps {
  /** Which folder is selected. Drives highlighting, not expansion. */
  selectedPath: string;
  onSelect: (path: string) => void;
  /** Every expanded folder's path. The root is always expanded. */
  expanded: ReadonlySet<string>;
  onToggleExpanded: (path: string) => void;
  rootLabel?: string;
  fs?: FileSystem;
  className?: string;
}

export function FolderTree({
  selectedPath,
  onSelect,
  expanded,
  onToggleExpanded,
  rootLabel = "Files",
  fs,
  className = "",
}: FolderTreeProps) {
  return (
    <div className={`flex flex-col gap-0.5 ${className}`} role="tree" aria-label="Folders">
      <FolderRow
        path="/"
        label={rootLabel}
        depth={0}
        selectedPath={selectedPath}
        onSelect={onSelect}
        expanded={expanded}
        onToggleExpanded={onToggleExpanded}
        fs={fs}
      />
    </div>
  );
}

interface FolderRowProps {
  path: string;
  label: string;
  depth: number;
  selectedPath: string;
  onSelect: (path: string) => void;
  expanded: ReadonlySet<string>;
  onToggleExpanded: (path: string) => void;
  fs?: FileSystem;
}

function FolderRow({
  path,
  label,
  depth,
  selectedPath,
  onSelect,
  expanded,
  onToggleExpanded,
  fs,
}: FolderRowProps) {
  // The root has no collapsed state to be in - collapsing it would leave the
  // pane empty with nothing to click to get back.
  const isRoot = path === "/";
  const isOpen = isRoot || expanded.has(path);
  const isSelected = selectedPath === path;

  const { nodes: children } = useVfsListing(path, SUBFOLDERS, fs);

  const toggle = useCallback(() => onToggleExpanded(path), [onToggleExpanded, path]);

  return (
    <div role="treeitem" aria-expanded={isOpen} aria-selected={isSelected}>
      <div
        className={`flex items-center gap-1 rounded transition-colors ${
          isSelected ? "bg-retro-pink/15 text-retro-cyan" : "text-gray-300 hover:bg-white/5"
        }`}
        style={{ paddingLeft: `${depth * 0.875}rem` }}
      >
        {isRoot || children.length === 0 ? (
          <span className="w-5 shrink-0" />
        ) : (
          <button
            type="button"
            onClick={toggle}
            aria-label={`${isOpen ? "Collapse" : "Expand"} ${label}`}
            className="w-5 shrink-0 py-1 text-gray-500 hover:text-gray-300"
          >
            {isOpen ? (
              <ChevronDownIcon className="h-3.5 w-3.5" />
            ) : (
              <ChevronRightIcon className="h-3.5 w-3.5" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => onSelect(path)}
          className="flex min-w-0 flex-1 items-center gap-1.5 py-1 pr-2 text-left text-sm"
        >
          <FolderOpenIcon className="text-retro-amber h-4 w-4 shrink-0" />
          <span className="truncate">{label}</span>
        </button>
      </div>

      {isOpen &&
        children.map((child) => (
          <FolderRow
            key={child.id}
            path={joinPath(path, child.name)}
            label={child.name}
            depth={depth + 1}
            selectedPath={selectedPath}
            onSelect={onSelect}
            expanded={expanded}
            onToggleExpanded={onToggleExpanded}
            fs={fs}
          />
        ))}
    </div>
  );
}
