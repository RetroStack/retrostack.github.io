/**
 * Saying what a file is
 *
 * A file's type decides which tool opens it, and an extension cannot: three
 * types claim `.rom`. This is where a file that was given the wrong one, or
 * none, is given another. Only types that hold the same kind of data are
 * offered: the bytes do not change with what they are called.
 *
 * @module tools/files/views/components/ChangeTypeModal
 */

"use client";

import { useState } from "react";
import { Modal, ModalActions, ModalContent, ModalHeader } from "@/core/components/Modal";
import { FileTypeSelect } from "@/core/vfs/components/FileTypeSelect";
import type { VfsNode } from "@/core/vfs/lib/types";

export interface ChangeTypeModalProps {
  /** The file, with the types it can be; null while the dialog is closed. */
  target: { node: VfsNode; typeIds: readonly string[] } | null;
  onSubmit: (typeId: string) => void;
  onClose: () => void;
}

export function ChangeTypeModal({ target, ...rest }: ChangeTypeModalProps) {
  // Mounted only while open, and keyed on the file, so the choice starts from that file's own type.
  if (!target) return null;
  return <ChangeTypeModalBody key={target.node.id} target={target} {...rest} />;
}

function ChangeTypeModalBody({ target, onSubmit, onClose }: Omit<ChangeTypeModalProps, "target"> & { target: NonNullable<ChangeTypeModalProps["target"]> }) {
  const { node, typeIds } = target;
  const [typeId, setTypeId] = useState(node.typeId);
  const unchanged = typeId === node.typeId;
  const confirm = () => {
    if (!unchanged) onSubmit(typeId);
  };

  return (
    <Modal isOpen onClose={onClose} size="sm" ariaLabel="Change Type" onConfirm={confirm} confirmDisabled={unchanged}>
      <ModalHeader onClose={onClose} showCloseButton>
        Change Type
      </ModalHeader>

      <ModalContent className="flex flex-col gap-3">
        <p className="truncate text-sm text-gray-200">{node.name}</p>
        <FileTypeSelect value={typeId} onChange={setTypeId} typeIds={typeIds} label="Type" />
        <p className="text-xs text-gray-400">The type decides which tool opens the file. Its contents stay as they are.</p>
        <ModalActions onCancel={onClose} onConfirm={confirm} confirmLabel="Change" confirmDisabled={unchanged} />
      </ModalContent>
    </Modal>
  );
}
