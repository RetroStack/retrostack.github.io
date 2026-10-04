/**
 * Slide-Over Component
 *
 * A panel that slides in from the right edge, below the header, and leaves
 * the page usable. Unlike Modal and BottomSheet it is not modal: there is no
 * backdrop and no focus trap, and it never touches `body.style.overflow`.
 * The page beside it keeps scrolling and answering clicks, which is the point
 * for a panel whose work shows on the page.
 *
 * - Focus moves into the panel when it opens, and back where it was when it
 *   closes.
 * - Escape inside the panel closes it. No key pressed in it reaches the
 *   page's shortcuts, so typing there never plays, undoes or deletes
 *   anything on the page.
 * - While closed it is `inert`, so neither Tab nor a screen reader reaches it.
 *
 * @module components/ui/SlideOver
 */
"use client";

import { useEffect, useId, useRef, type HTMLAttributes, type ReactNode } from "react";
import { CloseIcon } from "@/core/components/icons/ActionIcons";

export interface SlideOverProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Controls beside the title, before the close button. */
  headerActions?: ReactNode;
  children: ReactNode;
}

export function SlideOver({ isOpen, onClose, title, headerActions, children, className = "", ...props }: SlideOverProps) {
  const panelRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useEffect(() => {
    const panel = panelRef.current;
    if (!isOpen || !panel) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.focus();
    return () => {
      // Hand focus back if it was in the panel, or was lost when the panel
      // went inert. A click on the page that closed it has put focus where
      // the user wanted it.
      const active = document.activeElement;
      if (!active || active === document.body || panel.contains(active)) before?.focus();
    };
  }, [isOpen]);

  return (
    <aside
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      inert={!isOpen}
      aria-hidden={isOpen ? undefined : true}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onClose();
      }}
      className={`fixed right-0 bottom-0 z-40 flex w-full max-w-sm flex-col border-l border-retro-grid/50 bg-retro-dark/95 shadow-2xl backdrop-blur-md outline-none transition-transform duration-300 print:hidden ${
        isOpen ? "translate-x-0" : "translate-x-full"
      } ${className}`}
      style={{ top: "var(--header-height)" }}
      {...props}
    >
      <header className="flex items-center gap-2 border-b border-retro-grid/50 px-4 py-3">
        <h2 id={titleId} className="flex-1 font-display text-xs text-retro-cyan">
          {title}
        </h2>
        {headerActions}
        <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1.5 text-gray-400 transition-colors hover:bg-retro-grid/30 hover:text-white">
          <CloseIcon className="h-4 w-4" />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </aside>
  );
}
