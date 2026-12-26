/**
 * Taking files in
 *
 * Each file dropped or picked is listed with the type its name proposes, which
 * the user can change before anything is stored. Where several types use the
 * extension the proposal is no more than that, so that row has to be checked
 * before the upload will go. A character ROM is asked its cell size, because
 * its bytes do not say and the editor reads the set by it.
 *
 * A file that cannot be stored stays listed with the reason; the others go in.
 *
 * @module tools/files/views/components/UploadModal
 */

"use client";

import { useState } from "react";
import { FileDropZone } from "@/core/components/FileDropZone";
import { Modal, ModalActions, ModalContent, ModalHeader } from "@/core/components/Modal";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { errorMessage } from "@/core/lib/errors";
import { formatCount, formatFileSize } from "@/core/lib/utils/formatting";
import { FileTypeSelect } from "@/core/vfs/components/FileTypeSelect";
import { isAmbiguousName, proposeTypeId, resolveExtension } from "@/core/vfs/lib/fileTypes";
import { CHARACTER_ROM_TYPE_ID, MAX_UPLOAD_BYTES, type UploadRequest } from "@/tools/files/lib/actions";

export interface UploadModalProps {
  isOpen: boolean;
  /** The folder the files go into. */
  folder: string;
  /** Stores one file; rejects with the reason when it cannot. */
  onUpload: (request: UploadRequest) => Promise<unknown>;
  onClose: () => void;
}

interface Pending {
  key: number;
  file: File;
  typeId: string;
  /** False until the user has looked at the type of a name several types use. */
  checked: boolean;
  /** As typed: held to the range when the field is left and when the file is stored, not on every key. */
  width: string;
  height: string;
  problem: string | null;
}

const CELL = { min: 1, max: 64, usual: 8 };
const cellOf = (typed: string) => Math.max(CELL.min, Math.min(CELL.max, parseInt(typed, 10) || CELL.usual));

export function UploadModal({ isOpen, ...rest }: UploadModalProps) {
  // Mounted only while open, so each opening starts with nothing listed.
  if (!isOpen) return null;
  return <UploadModalBody {...rest} />;
}

function UploadModalBody({ folder, onUpload, onClose }: Omit<UploadModalProps, "isOpen">) {
  const [pending, setPending] = useState<Pending[]>([]);
  const [nextKey, setNextKey] = useState(0);
  const [uploading, setUploading] = useState(false);

  const add = (files: FileList) => {
    const added = [...files].map((file, index) => ({
      key: nextKey + index,
      file,
      typeId: proposeTypeId(file.name, folder),
      checked: !isAmbiguousName(file.name),
      width: String(CELL.usual),
      height: String(CELL.usual),
      problem: file.size > MAX_UPLOAD_BYTES ? `Files of up to ${formatFileSize(MAX_UPLOAD_BYTES)} can be uploaded.` : null,
    }));
    setNextKey(nextKey + added.length);
    setPending((current) => [...current, ...added]);
  };
  const change = (key: number, patch: Partial<Pending>) => setPending((current) => current.map((entry) => (entry.key === key ? { ...entry, ...patch } : entry)));

  const ready = pending.length > 0 && pending.every((entry) => entry.checked && entry.file.size <= MAX_UPLOAD_BYTES);

  const upload = async () => {
    if (!ready || uploading) return;
    setUploading(true);
    const kept: Pending[] = [];
    for (const entry of pending) {
      try {
        await onUpload({
          folder,
          name: entry.file.name,
          bytes: new Uint8Array(await entry.file.arrayBuffer()),
          typeId: entry.typeId,
          ...(entry.typeId === CHARACTER_ROM_TYPE_ID && { characterSize: { width: cellOf(entry.width), height: cellOf(entry.height) } }),
        });
      } catch (cause) {
        kept.push({ ...entry, problem: errorMessage(cause, "That file could not be stored.") });
      }
    }
    setUploading(false);
    if (kept.length === 0) onClose();
    else setPending(kept);
  };

  return (
    <Modal isOpen onClose={onClose} size="lg" maxHeight="90vh" ariaLabel="Upload Files">
      <ModalHeader onClose={onClose} showCloseButton>
        Upload Files
      </ModalHeader>

      <ModalContent className="flex flex-col gap-4">
        <p className="text-xs text-gray-400">
          Into <span className="text-gray-200">{folder}</span>. A file never replaces one that is already there.
        </p>

        <FileDropZone
          onFiles={add}
          multiple
          disabled={uploading}
          ariaLabel="Drop files or click to browse"
          className={(dragging) =>
            `rounded-lg border-2 border-dashed px-4 py-6 text-center text-sm transition-colors ${dragging ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan" : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"}`
          }
        >
          Drop files here, or click to choose them
        </FileDropZone>

        {pending.length > 0 && (
          <ul aria-label="Files to upload" className="flex flex-col gap-3">
            {pending.map((entry) => {
              const ambiguous = isAmbiguousName(entry.file.name);
              return (
                <li key={entry.key} className="border-retro-grid/50 flex flex-col gap-2 rounded border p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-sm text-gray-200">{entry.file.name}</span>
                    <span className="flex shrink-0 items-center gap-3 text-xs text-gray-500">
                      {formatFileSize(entry.file.size)}
                      <button
                        type="button"
                        className="text-gray-400 hover:text-white"
                        aria-label={`Remove ${entry.file.name}`}
                        disabled={uploading}
                        onClick={() => setPending((current) => current.filter((other) => other.key !== entry.key))}
                      >
                        Remove
                      </button>
                    </span>
                  </div>

                  <FileTypeSelect value={entry.typeId} onChange={(typeId) => change(entry.key, { typeId })} hideDescription />

                  {entry.typeId === CHARACTER_ROM_TYPE_ID && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
                      <span>Each character is</span>
                      <label className="flex items-center gap-1.5">
                        <span className="sr-only">Width</span>
                        <input
                          type="number"
                          aria-label="Width"
                          min={CELL.min}
                          max={CELL.max}
                          value={entry.width}
                          onChange={(event) => change(entry.key, { width: event.target.value })}
                          onBlur={() => change(entry.key, { width: String(cellOf(entry.width)) })}
                          className="bg-retro-navy/50 border-retro-grid/50 focus:border-retro-cyan w-16 rounded border px-2 py-1 text-center text-sm text-gray-200 focus:outline-none"
                        />
                      </label>
                      <span>by</span>
                      <label className="flex items-center gap-1.5">
                        <span className="sr-only">Height</span>
                        <input
                          type="number"
                          aria-label="Height"
                          min={CELL.min}
                          max={CELL.max}
                          value={entry.height}
                          onChange={(event) => change(entry.key, { height: event.target.value })}
                          onBlur={() => change(entry.key, { height: String(cellOf(entry.height)) })}
                          className="bg-retro-navy/50 border-retro-grid/50 focus:border-retro-cyan w-16 rounded border px-2 py-1 text-center text-sm text-gray-200 focus:outline-none"
                        />
                      </label>
                      <span>pixels</span>
                    </div>
                  )}

                  {ambiguous && (
                    <label className="text-retro-amber-text flex items-center gap-2 text-xs">
                      <ToggleSwitch checked={entry.checked} onChange={(checked) => change(entry.key, { checked })} aria-label={`Type checked for ${entry.file.name}`} />
                      .{resolveExtension(entry.file.name)} is used by several types. Check the type above, then switch this on.
                    </label>
                  )}

                  {entry.problem && (
                    <p role="alert" className="text-retro-pink text-xs">
                      {entry.problem}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <ModalActions
          onCancel={onClose}
          onConfirm={upload}
          confirmLabel={pending.length > 0 ? `Upload ${formatCount(pending.length, "File")}` : "Upload"}
          confirmDisabled={!ready || uploading}
        />
      </ModalContent>
    </Modal>
  );
}
