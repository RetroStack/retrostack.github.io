'use client';

/**
 * Examples Selector Component
 * ===========================
 *
 * A menu button that loads an example GAL source file. The focus goes to the
 * first example when it opens; the arrows, Home and End move through them,
 * Escape closes it, and the focus goes back to the button.
 */

import { useEffect, useRef } from 'react';
import { moveMenuFocus } from '@/core/components/menuKeys';
import { useDropdown } from '@/core/hooks/useDropdown';
import { EXAMPLES, type Example } from '@/tools/gal/lib/examples';
import { FileWithLinesIcon } from '@/core/components/icons/FileIcons';
import { ChevronDownIcon } from '@/core/components/icons/NavigationIcons';

interface ExamplesProps {
  onSelectExample: (code: string) => void;
}

export function Examples({ onSelectExample }: ExamplesProps) {
  const { ref: containerRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // The focus comes into the menu when it opens.
  useEffect(() => {
    if (isOpen) menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [isOpen]);

  const handleSelect = (example: Example) => {
    // The focus goes back first: loading over unsaved source asks in a dialog, which notes what has the focus.
    triggerRef.current?.focus();
    onSelectExample(example.code);
    close();
  };

  /*
   * The menu's keys are its own. The toolbar puts this button in its More
   * Actions menu when it has no room, and that menu has the same keys.
   */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      triggerRef.current?.focus();
      close();
    } else if (moveMenuFocus(event, [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')])) {
      event.stopPropagation();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-retro-grid/30 hover:bg-retro-grid/50 rounded text-text-primary transition-colors"
      >
        <FileWithLinesIcon strokeWidth={2} className="w-4 h-4" />
        Examples
        <ChevronDownIcon className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        /*
          Dropdown, right-aligned and capped to the viewport.

          `left-0 w-72` put a 288px panel wherever the button happened to sit,
          which on a phone ran the device badges off the right edge. Anchoring
          to the button's right edge keeps it on screen for a control that
          lives in the header's right-hand cluster, and `max-w-[calc(100vw-2rem)]`
          covers the case where 288px is wider than the screen.
        */
        <div
          ref={menuRef}
          role="menu"
          aria-label="Examples"
          onKeyDown={handleKeyDown}
          className="absolute top-full right-0 mt-1 w-72 max-w-[calc(100vw-2rem)] bg-retro-navy rounded-lg shadow-xl z-20 overflow-hidden"
        >
          {EXAMPLES.map((example) => (
            <button
              key={example.name}
              role="menuitem"
              onClick={() => handleSelect(example)}
              className="w-full text-left px-4 py-3 hover:bg-retro-grid/30 transition-colors border-b border-retro-grid/50 last:border-b-0"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-text-primary">{example.name}</span>
                <span className="text-xs px-2 py-0.5 bg-retro-grid/30 rounded text-text-muted">
                  {example.galType}
                </span>
              </div>
              <p className="text-sm text-text-muted mt-1">{example.description}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
