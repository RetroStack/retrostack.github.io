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
        className="bg-[#1a1a2e] border border-[#2a2a4a] rounded-lg p-6 text-gray-200 max-h-[80vh] overflow-y-auto"
        style={{ maxWidth, width: "90%" }}
      >
        {title && (
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-300 text-lg" aria-label="Close">&times;</button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
