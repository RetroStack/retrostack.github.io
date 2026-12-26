/**
 * What is selected, and what can be done to it
 *
 * The actions are shown whether or not they apply, disabled with a reason,
 * rather than appearing and disappearing as the selection changes. A rail whose
 * buttons move around under the cursor is harder to use than one where Delete
 * is always in the same place and says why it is unavailable.
 *
 * @module tools/files/views/components/FileDetails
 */

"use client";

import { Button } from "@/core/components/Button";
import { formatFileSize, formatTimestamp } from "@/core/lib/utils/formatting";
import { FileTypeIcon } from "@/core/vfs/components/FileTypeIcon";
import { getFileType, openActionFor, UNKNOWN_TYPE_LABEL } from "@/core/vfs/lib/fileTypes";
import type { VfsNode } from "@/core/vfs/lib/types";
import { FILES_REASONS } from "@/tools/files/lib/actions";

export interface FileDetailsProps {
  node: VfsNode | null;
  onOpen: (node: VfsNode) => void;
  onDownload: () => void;
  onRename: () => void;
  onMove: () => void;
  onDuplicate: () => void;
  onChangeType: () => void;
  onDelete: () => void;
  onToggleLock: () => void;
  onTogglePin: () => void;
}

export function FileDetails({
  node,
  onOpen,
  onDownload,
  onRename,
  onMove,
  onDuplicate,
  onChangeType,
  onDelete,
  onToggleLock,
  onTogglePin,
}: FileDetailsProps) {
  if (!node) {
    return (
      <div className="border-retro-grid/50 rounded-lg border p-4">
        <p className="text-sm text-gray-500">Select a file to see what you can do with it.</p>
      </div>
    );
  }

  const isFile = node.kind === "file";
  const type = getFileType(node.typeId);
  const openAction = isFile ? openActionFor(node) : null;
  // Read-only is the app's word on bundled content and no toggle clears it.
  const immutable = node.readOnly;

  return (
    <div className="border-retro-grid/50 flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex items-start gap-2">
        <FileTypeIcon typeId={node.typeId} kind={node.kind} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-sm text-gray-200">{node.name}</p>
          <p className="truncate text-xs text-gray-500">{node.path}</p>
        </div>
      </div>

      <dl className="flex flex-col gap-1 text-xs">
        <Row label="Kind" value={isFile ? (type?.label ?? UNKNOWN_TYPE_LABEL) : "Folder"} />
        {isFile && <Row label="Size" value={formatFileSize(node.size)} />}
        <Row label="Modified" value={formatTimestamp(node.updatedAt)} />
        {node.readOnly && <Row label="Source" value="Built-in" />}
        {node.locked && <Row label="Locked" value="Yes" />}
      </dl>

      <div className="flex flex-col gap-2">
        <Button
          variant="cyan"
          onClick={() => onOpen(node)}
          disabled={openAction === null}
          title={isFile && !openAction ? FILES_REASONS.noOpener : undefined}
        >
          {openAction?.label ?? "Open"}
        </Button>
        {openAction?.note && <p className="text-xs text-gray-400">{openAction.note}</p>}
        <Button variant="violet" onClick={onDownload} disabled={!isFile} title={isFile ? undefined : FILES_REASONS.downloadFolder}>
          Download
        </Button>
        <Button variant="violet" onClick={onTogglePin}>
          {node.isPinned ? "Unpin" : "Pin"}
        </Button>
        <Button
          variant="violet"
          onClick={onToggleLock}
          disabled={!isFile || immutable}
          title={!isFile ? FILES_REASONS.lockFolder : immutable ? FILES_REASONS.lockBuiltIn : undefined}
        >
          {node.locked ? "Unlock" : "Lock"}
        </Button>
        <Button
          variant="violet"
          onClick={onRename}
          disabled={immutable}
          title={immutable ? FILES_REASONS.renameBuiltIn : undefined}
        >
          Rename
        </Button>
        <Button
          variant="violet"
          onClick={onMove}
          disabled={immutable || node.locked}
          title={immutable ? FILES_REASONS.moveBuiltIn : node.locked ? FILES_REASONS.moveLocked : undefined}
        >
          Move
        </Button>
        <Button variant="violet" onClick={onDuplicate}>
          Duplicate
        </Button>
        <Button
          variant="violet"
          onClick={onChangeType}
          disabled={!isFile || immutable || node.locked}
          title={!isFile ? FILES_REASONS.typeFolder : immutable ? FILES_REASONS.typeBuiltIn : node.locked ? FILES_REASONS.typeLocked : undefined}
        >
          Change Type
        </Button>
        <Button
          variant="pink"
          onClick={onDelete}
          disabled={immutable || node.locked}
          title={immutable ? FILES_REASONS.deleteBuiltIn : node.locked ? FILES_REASONS.deleteLocked : undefined}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-gray-500">{label}</dt>
      <dd className="truncate text-gray-300">{value}</dd>
    </div>
  );
}
