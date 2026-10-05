/**
 * Asks the user before an agent's destructive call runs.
 *
 * Unlike the site's own confirmations, nothing here leans towards yes. An
 * agent can open it at any moment, under the user's cursor or in the middle
 * of their typing. Cancel takes focus, so Enter or Space declines. Confirm
 * arms only after a short pause, so a click aimed at the page cannot land
 * on it. Escape and the backdrop decline too. It opens above any overlay
 * the page has up, such as a first visit's tour, so it is never hidden.
 *
 * @module core/agent/components/AgentConfirmDialog
 */
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CALLER_NAMES, type AgentConfirmRequest } from "@/core/agent/lib/registry";
import { Modal, ModalContent, ModalFooter } from "@/core/components/Modal";

/** How long Confirm stays disabled after the dialog opens. */
export const ARM_DELAY_MS = 600;

export interface AgentConfirmDialogProps {
  request: AgentConfirmRequest;
  onAnswer: (confirmed: boolean) => void;
}

export function AgentConfirmDialog({ request, onAnswer }: AgentConfirmDialogProps) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), ARM_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  const { caller, tool, confirmation } = request;
  return (
    <Modal isOpen onClose={() => onAnswer(false)} size="sm" ariaLabelledBy={titleId} initialFocusRef={cancelRef} layer="above-overlays">
      <ModalContent>
        <p className="mb-2 text-xs uppercase tracking-wider text-retro-amber-text">{CALLER_NAMES[caller]} asks</p>
        <h2 id={titleId} className="mb-2 text-lg font-medium text-text-primary">
          {confirmation.title}
        </h2>
        <p className="text-sm text-text-secondary">{confirmation.message}</p>
        <p className="mt-4 text-xs text-text-muted">
          Tool <code>{tool.name}</code>. Nothing changes unless you confirm.
        </p>
      </ModalContent>
      <ModalFooter className="flex justify-end gap-4">
        <button
          ref={cancelRef}
          type="button"
          onClick={() => onAnswer(false)}
          className="px-4 py-2 text-sm text-text-secondary transition-colors hover:text-text-primary"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onAnswer(true)}
          disabled={!armed}
          className="rounded border border-status-error bg-status-error/15 px-6 py-2 text-sm text-status-error transition-colors hover:bg-status-error/25 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {confirmation.confirmLabel ?? "Confirm"}
        </button>
      </ModalFooter>
    </Modal>
  );
}
