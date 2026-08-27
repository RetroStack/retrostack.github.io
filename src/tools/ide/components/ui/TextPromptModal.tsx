"use client";

/**
 * Ask for one line of text, in the app rather than in the browser chrome.
 *
 * Save, Save State and Load State all used `window.prompt`. That dialog is
 * unstyled, unmovable, blocks the whole page while it is up, is suppressed
 * outright in some embedded contexts — and in every one of the three cases the
 * result was applied with no confirmation, so a mistyped name was indis-
 * tinguishable from a name that worked.
 */

import { useEffect, useRef, useState } from "react";
import Modal from "./Modal";

export interface TextPromptModalProps {
  title: string;
  label: string;
  /** Prefilled value; the field opens with it selected. */
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
}

export default function TextPromptModal({
  title,
  label,
  initialValue = "",
  placeholder,
  confirmLabel = "OK",
  onConfirm,
  onClose,
}: TextPromptModalProps) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focused and selected, the way the native prompt behaved — typing straight
  // over a suggested name is the common case.
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const trimmed = value.trim();

  const submit = () => {
    if (!trimmed) return;
    onConfirm(trimmed);
    onClose();
  };

  return (
    <Modal onClose={onClose} title={title}>
      <label className="block text-sm text-gray-300 mb-2" htmlFor="ide-text-prompt">
        {label}
      </label>
      <input
        id="ide-text-prompt"
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded px-2 py-1.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500"
      />
      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={onClose}
          className="px-3 py-1 text-sm bg-[#2a2a4a] hover:bg-[#3a3a5a] text-gray-300 rounded"
        >
          Cancel
        </button>
        <button
          onClick={submit}
          disabled={!trimmed}
          className="px-3 py-1 text-sm bg-blue-700 hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
