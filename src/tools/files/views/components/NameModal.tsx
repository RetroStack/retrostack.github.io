/**
 * Asking for one name
 *
 * New folder and Rename differ only in their labels, so they share a dialog.
 * The name is checked here against the same rule the filesystem enforces, so
 * an illegal name is refused while it is still being typed rather than thrown
 * back as an error after the user commits to it.
 *
 * @module tools/files/views/components/NameModal
 */

"use client";

import { useRef, useState } from "react";
import { Modal, ModalActions, ModalContent, ModalHeader } from "@/core/components/Modal";
import { nameProblem } from "@/core/vfs/lib/path";

export interface NameModalProps {
  isOpen: boolean;
  title: string;
  confirmLabel: string;
  initialValue: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
}

export function NameModal({ isOpen, initialValue, ...rest }: NameModalProps) {
  // Mounted only while open and keyed on the name it starts from, so the field
  // is initialised by `useState` rather than corrected by an effect after the
  // first render has already drawn the previous value.
  if (!isOpen) return null;
  return <NameModalBody key={initialValue} initialValue={initialValue} {...rest} />;
}

function NameModalBody({
  title,
  confirmLabel,
  initialValue,
  onSubmit,
  onClose,
}: Omit<NameModalProps, "isOpen">) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmed = value.trim();
  // Nothing typed yet is not a problem worth saying; anything else says which rule it breaks.
  const problem = trimmed.length > 0 ? nameProblem(trimmed) : null;
  const isValid = trimmed.length > 0 && problem === null;
  const confirm = () => {
    if (isValid) onSubmit(trimmed);
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="sm"
      ariaLabel={title}
      onConfirm={confirm}
      confirmOnEnter
      confirmDisabled={!isValid}
      initialFocusRef={inputRef}
    >
      <ModalHeader onClose={onClose} showCloseButton>
        {title}
      </ModalHeader>

      <ModalContent className="flex flex-col gap-2">
        <label htmlFor="vfs-name" className="text-xs tracking-wide text-gray-400 uppercase">
          Name
        </label>
        <input
          id="vfs-name"
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoComplete="off"
          className="bg-retro-navy/50 border-retro-grid/50 focus:border-retro-cyan rounded border px-3 py-1.5 text-sm text-gray-200 focus:outline-none"
        />
        <p className="min-h-4 text-xs text-gray-500">
          {problem ? (
            <span className="text-retro-pink">{problem}</span>
          ) : (
            " "
          )}
        </p>
      </ModalContent>

      <ModalActions
        onCancel={onClose}
        onConfirm={confirm}
        confirmLabel={confirmLabel}
        confirmDisabled={!isValid}
      />
    </Modal>
  );
}
