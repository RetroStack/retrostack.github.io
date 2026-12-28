/**
 * About This Browser
 *
 * Which build is running, and how the site stands in this browser: its
 * storage, what the browser can do, and what a missing thing costs. Without
 * WebGPU the assistant is not offered, and nothing said why it was not there.
 *
 * It lists what Copy Details copies, and what `site_get_diagnostics` returns
 * to an agent: all three gather through `gatherDiagnostics`.
 *
 * @module core/components/support/AboutBrowserDialog
 */
"use client";

import { useEffect, useId, useState } from "react";
import { Modal, ModalContent, ModalFooter, ModalHeader } from "@/core/components/Modal";
import { CopyDetailsButton } from "@/core/components/support/CopyDetailsButton";
import { gatherDiagnostics } from "@/core/components/support/gatherDiagnostics";
import { diagnosticNotes, diagnosticRows, type Diagnostics } from "@/core/lib/support/diagnostics";

export interface AboutBrowserDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AboutBrowserDialog({ isOpen, onClose }: AboutBrowserDialogProps) {
  // Mounted only while open, so the browser is read afresh each time it is asked about.
  if (!isOpen) return null;
  return <AboutBrowserBody onClose={onClose} />;
}

function AboutBrowserBody({ onClose }: Pick<AboutBrowserDialogProps, "onClose">) {
  const titleId = useId();
  const [found, setFound] = useState<Diagnostics | null>(null);

  useEffect(() => {
    let open = true;
    void gatherDiagnostics().then((result) => {
      if (open) setFound(result);
    });
    return () => {
      open = false;
    };
  }, []);

  const notes = found ? diagnosticNotes(found) : [];

  return (
    <Modal isOpen onClose={onClose} size="lg" maxHeight="80vh" ariaLabelledBy={titleId}>
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 id={titleId} className="text-lg font-medium text-text-primary">
          About This Browser
        </h2>
      </ModalHeader>

      <ModalContent scrollable className="space-y-4 text-sm">
        {found ? (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              {diagnosticRows(found).map(({ label, value }) => (
                <div key={label} className="contents">
                  <dt className="text-text-muted">{label}</dt>
                  <dd className="min-w-0 break-words text-text-primary">{value}</dd>
                </div>
              ))}
            </dl>
            {notes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-text-secondary">
                {notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p role="status" className="text-text-muted">
            Reading the browser...
          </p>
        )}
      </ModalContent>

      {/* The header's button and Escape close it: a second Close here would be a second button of one name. */}
      <ModalFooter>
        <CopyDetailsButton />
      </ModalFooter>
    </Modal>
  );
}
