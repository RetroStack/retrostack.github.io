/**
 * Save as
 *
 * A filename, a folder and a type. The type is a field rather than something
 * inferred from what the user typed, because three types claim `.rom` and the
 * same three `.bin` - a `.rom` saved by the binary editor and one saved as machine
 * firmware are different files, and only the user knows which was meant.
 *
 * The dialog refuses rather than warns in two cases: a name that is not a legal
 * filename, and a target that is read-only or locked. It warns rather than
 * refuses on an ordinary overwrite, which is a normal thing to want - unless
 * the tool says its Save As never replaces (`allowReplace={false}`).
 *
 * Where it opens is `resolveInitialFolder`'s decision, not this component's -
 * that rule is pure and tested on its own.
 *
 * @module core/vfs/components/SaveFileDialog
 */

"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  Modal,
  ModalActions,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@/core/components/Modal";
import { StorageMeter } from "@/core/vfs/components/StorageMeter";
import { FileTypeSelect } from "@/core/vfs/components/FileTypeSelect";
import { VfsBrowserPanes } from "@/core/vfs/components/VfsBrowserPanes";
import { useVfsBrowser } from "@/core/vfs/hooks/useVfsBrowser";
import { useVfsSpace } from "@/core/vfs/hooks/useVfsSpace";
import { useFileSystem } from "@/core/vfs/hooks/useFileSystem";
import { getFileType } from "@/core/vfs/lib/fileTypes";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { joinPath, matchExtension, nameProblem, withExtension } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";

export interface SaveFileTarget {
  /** The full path to write to, extension already applied. */
  path: string;
  folder: string;
  name: string;
  typeId: string;
  /** Whether a file is already there. The caller passes `createOnly` or not. */
  overwrites: boolean;
}

export interface SaveFileDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (target: SaveFileTarget) => void;
  /** The name to start with, with or without an extension. */
  initialName?: string;
  /** Where to open. Resolved by the caller through `resolveInitialFolder`. */
  initialPath?: string;
  /** The type being saved. The user may change it. */
  typeId: string;
  /** Narrow the type selector to what this tool writes. */
  typeIds?: readonly string[];
  /**
   * False for a tool whose Save As always makes a new file: a name already
   * taken in the folder is then refused, and there is no Replace to offer.
   */
  allowReplace?: boolean;
  title?: string;
  fs?: FileSystem;
}

export function SaveFileDialog({ isOpen, initialName = "", typeId, ...rest }: SaveFileDialogProps) {
  // Mounted only while open, and keyed on what it starts from, so the name and
  // type are initialised by `useState`. Reopening for a second document used to
  // correct them in an effect, which meant the first render drew the previous
  // document's name before replacing it.
  if (!isOpen) return null;
  return (
    <SaveFileDialogBody
      key={`${initialName}\u0000${typeId}`}
      initialName={initialName}
      typeId={typeId}
      {...rest}
    />
  );
}

function SaveFileDialogBody({
  onClose,
  onSave,
  initialName = "",
  initialPath,
  typeId,
  typeIds,
  allowReplace = true,
  title = "Save File",
  fs,
}: Omit<SaveFileDialogProps, "isOpen">) {
  const browser = useVfsBrowser({ initialPath, fs });
  const { report } = useVfsSpace(fs);
  const { fs: filesystem } = useFileSystem(fs);

  // The dialog is built around this field, so it is where focus belongs. The
  // trap would otherwise land on the breadcrumb bar and eat the first few
  // characters typed before the frame it focuses on.
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(initialName);
  const [chosenType, setChosenType] = useState(typeId);
  /** The name of the file last clicked: while the field still holds it, the save is meant for that file. */
  const [clickedName, setClickedName] = useState<string | null>(null);

  const selectFile = useCallback(
    (node: VfsNode | null) => {
      browser.select(node);
      // Clicking a file is how a user says "that one" - overwriting is a normal
      // thing to want, and retyping the name to do it is not.
      if (node?.kind !== "file") return;
      setName(node.name);
      setClickedName(node.name);
      // "That one" is that file as that type, where the tool writes it: a
      // save over it under another type would leave its name and change what it is.
      if (getFileType(node.typeId) && (!typeIds || typeIds.includes(node.typeId))) setChosenType(node.typeId);
    },
    [browser, typeIds],
  );

  const type = getFileType(chosenType);
  const trimmed = name.trim();
  // A type takes several extensions and writes one by default. A clicked
  // file's name that ends in one the type takes is left as it is: "kernal.rom"
  // clicked and saved as a Binary ROM became "kernal.rom.bin", a new file
  // beside the one that was meant. A typed name gets the default as before.
  const isClickedFile = trimmed === clickedName && type !== null && matchExtension(trimmed, type.extensions) !== "";
  const finalName = trimmed && type && !isClickedFile ? withExtension(trimmed, type.primaryExtension) : trimmed;
  const path = finalName ? joinPath(browser.path, finalName) : "";

  const existing = useMemo(() => {
    if (!filesystem || !path) return null;
    try {
      return filesystem.stat(path);
    } catch {
      return null;
    }
    // `browser.nodes` stands in for the change events that would alter the
    // answer; the listing is re-derived on each of them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filesystem, path, browser.nodes]);

  const problem = describeProblem(trimmed, finalName, existing, allowReplace);

  const confirm = useCallback(() => {
    if (problem?.blocking || !path) return;
    onSave({
      path,
      folder: browser.path,
      name: finalName,
      typeId: chosenType,
      overwrites: existing !== null,
    });
  }, [problem, path, onSave, browser.path, finalName, chosenType, existing]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="3xl"
      maxHeight="90vh"
      ariaLabel={title}
      onConfirm={confirm}
      confirmOnEnter
      confirmDisabled={!path || Boolean(problem?.blocking)}
      initialFocusRef={nameRef}
    >
      <ModalHeader onClose={onClose} showCloseButton>
        {title}
      </ModalHeader>

      <ModalContent className="flex min-h-[20rem] flex-col">
        <VfsBrowserPanes
          browser={{ ...browser, select: selectFile }}
          onActivateFile={selectFile}
          fs={fs}
          className="min-h-0 flex-1"
        />
      </ModalContent>

      <ModalFooter className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex flex-1 flex-col gap-1.5">
            <label
              htmlFor="vfs-save-name"
              className="text-xs font-medium tracking-wide text-gray-400 uppercase"
            >
              File name
            </label>
            <input
              id="vfs-save-name"
              ref={nameRef}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Untitled"
              autoComplete="off"
              className="bg-retro-navy/50 border-retro-grid/50 focus:border-retro-cyan rounded border px-3 py-1.5 text-sm text-gray-200 focus:outline-none"
            />
          </div>

          <FileTypeSelect
            value={chosenType}
            onChange={setChosenType}
            typeIds={typeIds}
            hideDescription
            className="sm:w-56"
          />
        </div>

        <p className="min-h-4 text-xs">
          {problem ? (
            <span className={problem.blocking ? "text-retro-pink" : "text-retro-amber"}>
              {problem.message}
            </span>
          ) : (
            <span className="text-gray-500">
              {path ? `Saves to ${path}` : "Give the file a name."}
            </span>
          )}
        </p>

        <StorageMeter report={report} compact />

        <ModalActions
          onCancel={onClose}
          onConfirm={confirm}
          confirmLabel={existing && allowReplace ? "Replace" : "Save"}
          confirmVariant={existing && allowReplace ? "pink" : "cyan"}
          confirmDisabled={!path || Boolean(problem?.blocking)}
        />
      </ModalFooter>
    </Modal>
  );
}

interface SaveProblem {
  message: string;
  /** A blocking problem disables Save; a warning only explains what will happen. */
  blocking: boolean;
}

function describeProblem(
  trimmed: string,
  finalName: string,
  existing: VfsNode | null,
  allowReplace: boolean,
): SaveProblem | null {
  if (!trimmed) return null;
  const invalid = nameProblem(finalName);
  if (invalid) return { message: invalid, blocking: true };
  if (!existing) return null;

  if (existing.kind === "folder") {
    return { message: "A folder of that name is already here.", blocking: true };
  }
  if (existing.readOnly) {
    return { message: "That file is built in and cannot be replaced.", blocking: true };
  }
  if (existing.locked) {
    return {
      message: "That file is locked. Unlock it first, or choose another name.",
      blocking: true,
    };
  }
  if (!allowReplace) return { message: "A file of that name is already here. Choose another name.", blocking: true };
  return { message: "A file of that name is already here and will be replaced.", blocking: false };
}
