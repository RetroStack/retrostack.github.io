/**
 * The two panes both dialogs put in the middle of themselves
 *
 * Kept separate from the dialogs so Open and Save cannot drift into presenting
 * the same folder differently, and so the Files browser can use the same body
 * inside a page rather than a modal.
 *
 * @module core/vfs/components/VfsBrowserPanes
 */

"use client";

import { FolderTree } from "@/core/vfs/components/FolderTree";
import { VfsBreadcrumbs } from "@/core/vfs/components/VfsBreadcrumbs";
import { VfsFileList } from "@/core/vfs/components/VfsFileList";
import type { UseVfsBrowserResult } from "@/core/vfs/hooks/useVfsBrowser";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import type { VfsNode } from "@/core/vfs/lib/types";

export interface VfsBrowserPanesProps {
  browser: UseVfsBrowserResult;
  /**
   * A double click or Enter on a *file*. Folders are handled here, because
   * entering a folder is navigation and means the same thing in every view.
   */
  onActivateFile?: (node: VfsNode) => void;
  emptyMessage?: string;
  rootLabel?: string;
  fs?: FileSystem;
  className?: string;
}

export function VfsBrowserPanes({
  browser,
  onActivateFile,
  emptyMessage,
  rootLabel = "Files",
  fs,
  className = "",
}: VfsBrowserPanesProps) {
  const activate = (node: VfsNode) => {
    if (node.kind === "folder") {
      browser.navigate(node.path);
      return;
    }
    onActivateFile?.(node);
  };

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <VfsBreadcrumbs path={browser.path} onNavigate={browser.navigate} rootLabel={rootLabel} />

      <div className="border-retro-grid/50 flex min-h-0 flex-1 overflow-hidden rounded-lg border">
        <div className="border-retro-grid/50 hidden w-52 shrink-0 overflow-y-auto border-r p-2 sm:block">
          <FolderTree
            selectedPath={browser.path}
            onSelect={browser.navigate}
            expanded={browser.expanded}
            onToggleExpanded={browser.toggleExpanded}
            rootLabel={rootLabel}
            fs={fs}
          />
        </div>

        <div className="min-w-0 flex-1 overflow-y-auto">
          <VfsFileList
            nodes={browser.nodes}
            selectedId={browser.selected?.id ?? null}
            onSelect={browser.select}
            onActivate={activate}
            emptyMessage={emptyMessage}
          />
        </div>
      </div>
    </div>
  );
}
