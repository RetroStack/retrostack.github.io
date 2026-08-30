/**
 * Open
 *
 * The dialog a tool shows to pick a file it can read. It narrows to the types
 * that tool understands, because offering a schematic to the character editor
 * would only produce an error one step later.
 *
 * It returns the node, not the contents: reading a payload is asynchronous and
 * may fail, and a dialog is the wrong place to be reporting a read error from.
 * The caller opens what it was handed.
 *
 * @module core/vfs/components/OpenFileDialog
 */

"use client";

import { useCallback } from "react";
import {
  Modal,
  ModalActions,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@/core/components/Modal";
import { VfsBrowserPanes } from "@/core/vfs/components/VfsBrowserPanes";
import { useVfsBrowser } from "@/core/vfs/hooks/useVfsBrowser";
import { useVfsSpace } from "@/core/vfs/hooks/useVfsSpace";
import { StorageMeter } from "@/core/vfs/components/StorageMeter";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import type { VfsNode } from "@/core/vfs/lib/types";

export interface OpenFileDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the chosen file. Never called with a folder. */
  onOpen: (node: VfsNode) => void;
  /** The types this tool can read. Omitted means every type. */
  typeIds?: readonly string[];
  /** Where to start. Usually the folder of the document already open. */
  initialPath?: string;
  title?: string;
  fs?: FileSystem;
}

export function OpenFileDialog({
  isOpen,
  onClose,
  onOpen,
  typeIds,
  initialPath,
  title = "Open file",
  fs,
}: OpenFileDialogProps) {
  const browser = useVfsBrowser({ initialPath, typeIds, fs });
  const { report } = useVfsSpace(fs);

  const confirm = useCallback(() => {
    if (browser.selected?.kind !== "file") return;
    onOpen(browser.selected);
  }, [browser.selected, onOpen]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl" maxHeight="80vh" ariaLabel={title}>
      <ModalHeader onClose={onClose} showCloseButton>
        {title}
      </ModalHeader>

      <ModalContent className="flex min-h-[24rem] flex-col">
        <VfsBrowserPanes
          browser={browser}
          onActivateFile={onOpen}
          emptyMessage={typeIds ? "Nothing here this tool can open." : "This folder is empty."}
          fs={fs}
          className="min-h-0 flex-1"
        />
      </ModalContent>

      <ModalFooter className="flex flex-col gap-3">
        <StorageMeter report={report} compact />
        <ModalActions
          onCancel={onClose}
          onConfirm={confirm}
          confirmLabel="Open"
          confirmDisabled={browser.selected?.kind !== "file"}
        />
      </ModalFooter>
    </Modal>
  );
}
