/**
 * Open · Save · Save as
 *
 * The strip every editor puts next to its document name, wired to
 * `useVfsDocument` and carrying its own two dialogs. A tool renders one element
 * and gets the whole open/save story, including the case that catches editors
 * out: Save on a file that has since been locked, deleted or turned read-only
 * has to become Save As rather than silently failing.
 *
 * @module core/vfs/components/DocumentFileBar
 */

"use client";

import { useState } from "react";
import { Button } from "@/core/components/Button";
import { OpenFileDialog } from "@/core/vfs/components/OpenFileDialog";
import { SaveFileDialog, type SaveFileTarget } from "@/core/vfs/components/SaveFileDialog";
import type { UseVfsDocumentResult } from "@/core/vfs/hooks/useVfsDocument";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { stripExtension } from "@/core/vfs/lib/path";
import { resolveExtension } from "@/core/vfs/lib/fileTypes";
import type { VfsNode } from "@/core/vfs/lib/types";

export interface DocumentFileBarProps {
  document: UseVfsDocumentResult;
  /** The type this tool saves as, and the only type Open offers. */
  typeId: string;
  /** Broaden what Open offers, for a tool that reads more than it writes. */
  openTypeIds?: readonly string[];
  /** The types Save As offers, for a tool that writes more than one. `typeId` alone unless given. */
  saveTypeIds?: readonly string[];
  /** Called with the file the user picked. The tool loads it. */
  onOpen: (node: VfsNode) => void;
  /** Called when a save is wanted; the tool hands back the payload. */
  onSave: (target: SaveFileTarget | null) => void;
  /** Shown when the document has never been saved. */
  untitledName?: string;
  fs?: FileSystem;
  className?: string;
}

export function DocumentFileBar({
  document,
  typeId,
  openTypeIds,
  saveTypeIds,
  onOpen,
  onSave,
  untitledName = "Untitled",
  fs,
  className = "",
}: DocumentFileBarProps) {
  const [dialog, setDialog] = useState<"open" | "save-as" | null>(null);

  const name = document.node?.name ?? untitledName;

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className="min-w-0 flex-1 truncate text-sm text-text-secondary" title={document.path ?? name}>
        {name}
        {document.isDirty && (
          <span className="text-retro-amber ml-1.5" aria-label="Unsaved changes">
            •
          </span>
        )}
      </span>

      <Button variant="violet" size="sm" onClick={() => setDialog("open")}>
        Open
      </Button>

      <Button
        variant="cyan"
        size="sm"
        // Save on a file that has been locked, deleted or replaced by a built-in
        // cannot write, so it becomes Save As rather than failing silently.
        onClick={() => (document.needsSaveAs ? setDialog("save-as") : onSave(null))}
        disabled={document.isBusy}
      >
        Save
      </Button>

      <Button variant="violet" size="sm" onClick={() => setDialog("save-as")}>
        Save As
      </Button>

      <OpenFileDialog
        isOpen={dialog === "open"}
        onClose={() => setDialog(null)}
        onOpen={(node) => {
          setDialog(null);
          onOpen(node);
        }}
        typeIds={openTypeIds ?? [typeId]}
        initialPath={document.suggestedFolder}
        fs={fs}
      />

      <SaveFileDialog
        isOpen={dialog === "save-as"}
        onClose={() => setDialog(null)}
        onSave={(target) => {
          setDialog(null);
          onSave(target);
        }}
        // Through the registry, not the last dot: `intro.rsong.json` must come
        // back as `intro`, and a bare `stripExtension` would leave `intro.rsong`.
        initialName={stripExtension(name, resolveExtension(name))}
        initialPath={document.suggestedFolder}
        typeId={typeId}
        // What this tool writes. Unnarrowed, the selector offered every type in the registry, and the store takes any.
        typeIds={saveTypeIds ?? [typeId]}
        fs={fs}
      />
    </div>
  );
}
