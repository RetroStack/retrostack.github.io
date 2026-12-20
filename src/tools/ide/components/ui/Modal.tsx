"use client";

import { useEffect, type ReactNode } from "react";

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

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-[1000]"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-retro-navy/50 border border-retro-grid/50 rounded-lg p-6 text-text-primary max-h-[80vh] overflow-y-auto"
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
