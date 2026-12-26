/**
 * Choosing where an item goes
 *
 * The folder tree, opened to where the item is now. A folder that cannot take
 * it says why under the tree, and Move Here stays off, so the refusal is read
 * before the click and not after it.
 *
 * @module tools/files/views/components/MoveModal
 */

"use client";

import { useState } from "react";
import { Modal, ModalActions, ModalContent, ModalHeader } from "@/core/components/Modal";
import { FolderTree } from "@/core/vfs/components/FolderTree";
import { ancestorsOf } from "@/core/vfs/hooks/useVfsBrowser";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { parentOf } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";
import { moveProblem } from "@/tools/files/lib/actions";

export interface MoveModalProps {
  /** The item to move; null while the dialog is closed. */
  node: VfsNode | null;
  fs: FileSystem;
  onSubmit: (folderPath: string) => void;
  onClose: () => void;
}

export function MoveModal({ node, ...rest }: MoveModalProps) {
  // Mounted only while open, and keyed on the item, so the tree starts from that item's own folder.
  if (!node) return null;
  return <MoveModalBody key={node.id} node={node} {...rest} />;
}

function MoveModalBody({ node, fs, onSubmit, onClose }: MoveModalProps & { node: VfsNode }) {
  const from = parentOf(node.path) ?? "/";
  const [folder, setFolder] = useState(from);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(ancestorsOf(from)));
  const toggle = (path: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const problem = moveProblem(fs, node, folder);
  const confirm = () => {
    if (problem === null) onSubmit(folder);
  };

  return (
    <Modal isOpen onClose={onClose} size="md" maxHeight="90vh" ariaLabel="Move" onConfirm={confirm} confirmDisabled={problem !== null}>
      <ModalHeader onClose={onClose} showCloseButton>
        Move
      </ModalHeader>

      <ModalContent className="flex flex-col gap-3">
        <p className="truncate text-sm text-gray-200">{node.name}</p>
        <FolderTree
          selectedPath={folder}
          onSelect={setFolder}
          expanded={expanded}
          onToggleExpanded={toggle}
          fs={fs}
          className="border-retro-grid/50 max-h-72 overflow-y-auto rounded border p-2"
        />
        <p className="min-h-4 text-xs text-gray-400" role="status">
          {problem ?? `To ${folder}`}
        </p>
        <ModalActions onCancel={onClose} onConfirm={confirm} confirmLabel="Move Here" confirmDisabled={problem !== null} />
      </ModalContent>
    </Modal>
  );
}
