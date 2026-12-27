"use client";

/**
 * SchematicFileStrip
 *
 * The sheet's file in Files, under the file toolbar: its name, a mark while
 * the sheet has work the file does not, and Open, Save and Save As there. A
 * link from Files (`?file=`) opens the file it names. Rendered only by the
 * editor: a showcase demo has no document to keep.
 *
 * What the strip does is also what the editor's agent tools do, so they
 * reach it through a handle and never keep a second copy of the rules.
 */

import { useCallback, useContext, useEffect, useImperativeHandle, useState, type RefObject } from "react";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { ToastContext } from "@/core/components/toast/ToastProvider";
import { DocumentFileBar } from "@/core/vfs/components/DocumentFileBar";
import { FileFromLink } from "@/core/vfs/components/FileFromLink";
import type { SaveFileTarget } from "@/core/vfs/components/SaveFileDialog";
import { describeVfsError } from "@/core/vfs/lib/errors";
import type { VfsNode } from "@/core/vfs/lib/types";
import { NotASchematicFile, useSchematicDocumentFile, type SchematicDocumentFile } from "@/tools/logic/hooks/useSchematicDocumentFile";
import { loadFailureNotice, loadSuccessNotice, SNAPSHOT_KEEPS_ITS_FILE } from "@/tools/logic/lib/notices";
import { useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { LOGIC_SCHEMATIC_TYPE_ID } from "@/tools/logic/lib/storage/keys";
import { OPEN_OVER_UNSAVED_SCHEMATIC } from "@/tools/logic/lib/unsaved-work";

/** The strip, for the editor's agent tools and for the recovery of a sheet. */
export interface SchematicFilesHandle {
  /** The file the sheet belongs to, or null. */
  node(): VfsNode | null;
  open: SchematicDocumentFile["open"];
  save: SchematicDocumentFile["save"];
  /** The sheet is no file's any more: a recovered copy was put on it. */
  forget(): void;
}

export function SchematicFileStrip({ handle }: { handle: RefObject<SchematicFilesHandle | null> }) {
  const files = useSchematicDocumentFile();
  const { isDirty, showNotice } = useSchematicFile();
  // Read rather than required, as the schematic itself reads it.
  const toast = useContext(ToastContext);
  /** The file waiting for the user's answer before it replaces a sheet with unsaved work. */
  const [pending, setPending] = useState<string | null>(null);

  const { node, open, save, forget } = files;
  useImperativeHandle(handle, () => ({ node: () => node, open, save, forget }), [node, open, save, forget]);

  /** Open a schematic from Files. What the reader has to say of the file is said on the sheet, as for a file from this computer. */
  const openNow = useCallback(
    async (id: string, announce: boolean) => {
      try {
        const opened = await open(id);
        const notice = loadFailureNotice(opened.result) ?? loadSuccessNotice(opened.result);
        // A snapshot is not the sheet's file, and the strip, still untitled, would not say why.
        const untaken = opened.result.ok && !opened.taken;
        if (notice) showNotice(untaken ? { ...notice, detail: [notice.detail, SNAPSHOT_KEEPS_ITS_FILE].filter(Boolean).join(" ") } : notice);
        if (opened.result.ok && announce) toast?.success(`Opened "${opened.node.name}".`);
      } catch (error) {
        toast?.error(error instanceof NotASchematicFile ? error.message : describeVfsError(error, "That file could not be opened."));
      }
    },
    [open, showNotice, toast],
  );

  /** From the strip's Open and from a link in Files: asked about first where the sheet has unsaved work. */
  const requestOpen = useCallback(
    (id: string) => {
      if (isDirty) setPending(id);
      else void openNow(id, false);
    },
    [isDirty, openNow],
  );

  const confirmOpen = useCallback(() => {
    if (pending === null) return;
    setPending(null);
    void openNow(pending, true);
  }, [pending, openNow]);

  const handleSave = useCallback((target: SaveFileTarget | null) => void save(target), [save]);

  // A save that is refused says why; one that lands shows in the strip.
  const saveError = files.document.error;
  useEffect(() => {
    if (saveError) toast?.error(saveError.message);
  }, [saveError, toast]);

  return (
    <div
      data-logic-file-strip
      style={{
        padding: "4px 12px",
        backgroundColor: "var(--surface-secondary)",
        borderBottom: "1px solid var(--border-default)",
        flexShrink: 0,
      }}
    >
      <DocumentFileBar
        document={files.document}
        typeId={LOGIC_SCHEMATIC_TYPE_ID}
        onOpen={(picked) => requestOpen(picked.id)}
        onSave={handleSave}
        untitledName="Untitled schematic"
      />
      <FileFromLink onFile={requestOpen} />
      <ConfirmDialog
        isOpen={pending !== null}
        {...OPEN_OVER_UNSAVED_SCHEMATIC}
        variant="warning"
        onConfirm={confirmOpen}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
