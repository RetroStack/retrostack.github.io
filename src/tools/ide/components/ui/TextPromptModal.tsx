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
import { isImeComposing } from "@/core/lib/utils/composition";

export interface TextPromptModalProps {
  title: string;
  label: string;
  /** Prefilled value; the field opens with it selected. */
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  /** Whether nothing is an answer too: a condition cleared, where a name could not be empty. */
  allowEmpty?: boolean;
  /**
   * The answers there are, where the page knows them: each a button that
   * answers with it. The field stays, for a name that is not among them.
   */
  choices?: { label: string; values: string[]; none: string };
  onConfirm: (value: string) => void;
  onClose: () => void;
}

export default function TextPromptModal({
  title,
  label,
  initialValue = "",
  placeholder,
  confirmLabel = "OK",
  allowEmpty = false,
  choices,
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

  const answered = allowEmpty || trimmed !== "";

  const submit = () => {
    if (!answered) return;
    onConfirm(trimmed);
    onClose();
  };

  return (
    <Modal onClose={onClose} title={title}>
      {choices &&
        (choices.values.length > 0 ? (
          <div role="group" aria-label={choices.label} className="mb-3 flex flex-wrap gap-1.5">
            {choices.values.map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  onConfirm(choice);
                  onClose();
                }}
                className="px-2 py-1 text-sm bg-retro-grid/30 hover:bg-retro-grid/50 text-text-primary rounded border border-retro-grid/50"
              >
                {choice}
              </button>
            ))}
          </div>
        ) : (
          <p className="mb-3 text-sm text-text-muted">{choices.none}</p>
        ))}
      <label className="block text-sm text-text-secondary mb-2" htmlFor="ide-text-prompt">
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
          if (isImeComposing(e)) return;
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        className="w-full bg-retro-dark border border-retro-grid/50 rounded px-2 py-1.5 text-sm text-text-primary placeholder-gray-600 focus:outline-none focus:border-retro-cyan"
      />
      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={onClose}
          className="px-3 py-1 text-sm bg-retro-grid/30 hover:bg-retro-grid/50 text-text-secondary rounded"
        >
          Cancel
        </button>
        <button
          onClick={submit}
          disabled={!answered}
          className="px-3 py-1 text-sm bg-retro-cyan/30 hover:bg-retro-cyan/20 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
