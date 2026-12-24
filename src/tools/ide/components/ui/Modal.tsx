"use client";

import { useEffect, type ReactNode } from "react";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";

interface ModalProps {
  onClose: () => void;
  children: ReactNode;
  title?: string;
  maxWidth?: number;
}

export default function Modal({ onClose, children, title, maxWidth = 400 }: ModalProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // Tab stays inside, and the focus goes back to what opened the dialog. Where the focus
  // starts is left to the dialog's content: the one-line prompt puts it in its field.
  const panelRef = useFocusTrap<HTMLDivElement>({ isActive: true, autoFocus: false });
  useEffect(() => {
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus();
  }, [panelRef]);

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-[1000]"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="bg-retro-navy/50 border border-retro-grid/50 rounded-lg p-6 text-text-primary max-h-[80vh] overflow-y-auto outline-none"
        style={{ maxWidth, width: "90%" }}
      >
        {title && (
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <button onClick={onClose} className="text-text-muted hover:text-text-secondary text-lg" aria-label="Close">&times;</button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
