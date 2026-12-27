"use client";

/**
 * The assembly program's file in Files, under the toolbar: its name, a mark
 * while the program differs from it, and Open, Save and Save As there.
 *
 * Shown while the editor shows the assembly program and that program is the
 * machine's own. A BASIC program has no file type in Files, and a project's
 * file is saved in its project. A link from Files (`?file=`) opens the file
 * it names whatever the editor shows.
 */

import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { useLatest } from "@/core/hooks/useLatest";
import { DocumentFileBar } from "@/core/vfs/components/DocumentFileBar";
import { FileFromLink } from "@/core/vfs/components/FileFromLink";
import { describeVfsError } from "@/core/vfs/lib/errors";
import { REPLACE_PROGRAM_QUESTION } from "@/tools/ide/lib/confirm-questions";
import { isStockProgram } from "@/tools/ide/lib/programs";
import { IDE_ASSEMBLY_TYPE_ID } from "@/tools/ide/lib/storage/keys";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { NotAnAssemblySource, type IdeSourceFile, type ReadSourceFile } from "@/tools/ide/lib/use-source-file";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

interface SourceFileStripProps {
  file: IdeSourceFile;
  /** The loaded machine, whose examples are programs nobody wrote. */
  machineConfig: MachineConfig | null;
}

export default function SourceFileStrip({ file, machineConfig }: SourceFileStripProps) {
  const editorMode = useEditorStore((s) => s.editorMode);
  const inProject = useEditorStore((s) => s.projectFile !== null);
  /** A file that was read and waits for the user's answer before it replaces a program of theirs. */
  const [pending, setPending] = useState<ReadSourceFile | null>(null);
  const latest = useLatest({ file, machineConfig });
  const { read, take, save } = file;

  /**
   * Open a source from Files in place of the assembly program, from the
   * strip's Open or a link. Asked about
   * first where that program is somebody's and is held nowhere else: not a
   * project's file, which its project holds, and not a program its file in
   * Files holds as it is.
   */
  const requestOpen = useCallback(
    async (id: string) => {
      let opened: ReadSourceFile;
      try {
        opened = await read(id);
      } catch (error) {
        useToastStore.getState().addToast(error instanceof NotAnAssemblySource ? error.message : describeVfsError(error, "That file could not be opened."), "error");
        return;
      }
      const now = latest.current;
      const held = useEditorStore.getState().projectFile !== null || (now.file.node !== null && !now.file.unsaved);
      if (held || isStockProgram("assembly", now.machineConfig)) take(opened);
      else setPending(opened);
    },
    [read, take, latest],
  );

  // A save that is refused says why; one that lands shows in the strip.
  const saveError = file.document.error;
  useEffect(() => {
    if (saveError) useToastStore.getState().addToast(saveError.message, "error");
  }, [saveError]);

  return (
    <>
      {editorMode === "assembly" && !inProject && (
        <div data-ide-file-strip className="px-3 py-1 bg-retro-navy/50 border-b border-retro-grid/50">
          <DocumentFileBar
            document={file.document}
            typeId={IDE_ASSEMBLY_TYPE_ID}
            onOpen={(picked) => void requestOpen(picked.id)}
            onSave={(target) => void save(target)}
            untitledName="Untitled source"
          />
        </div>
      )}
      {/* Outside the strip: a link from Files is read whatever the editor shows, and its file shown. */}
      <FileFromLink onFile={(id) => void requestOpen(id)} />
      <ConfirmDialog
        isOpen={pending !== null}
        {...REPLACE_PROGRAM_QUESTION}
        variant="warning"
        layer="above-overlays"
        onConfirm={() => {
          if (pending === null) return;
          take(pending);
          useToastStore.getState().addToast(`Opened "${pending.node.name}".`, "success");
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
