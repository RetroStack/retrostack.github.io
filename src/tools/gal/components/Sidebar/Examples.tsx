'use client';

/**
 * Examples Selector Component
 * ===========================
 *
 * Dropdown menu to load example GAL source files.
 */

import { useState } from 'react';
import { EXAMPLES, type Example } from '@/tools/gal/lib/examples';

interface ExamplesProps {
  onSelectExample: (code: string) => void;
}

export function Examples({ onSelectExample }: ExamplesProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleSelect = (example: Example) => {
    onSelectExample(example.code);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-retro-grid/30 hover:bg-retro-grid/50 rounded text-text-primary transition-colors"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        Examples
        <svg
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />

          {/*
            Dropdown, right-aligned and capped to the viewport.

            `left-0 w-72` put a 288px panel wherever the button happened to sit,
            which on a phone ran the device badges off the right edge. Anchoring
            to the button's right edge keeps it on screen for a control that
            lives in the header's right-hand cluster, and `max-w-[calc(100vw-2rem)]`
            covers the case where 288px is wider than the screen.
          */}
          <div className="absolute top-full right-0 mt-1 w-72 max-w-[calc(100vw-2rem)] bg-retro-navy rounded-lg shadow-xl z-20 overflow-hidden">
            {EXAMPLES.map((example) => (
              <button
                key={example.name}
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
        </>
      )}
    </div>
  );
}

export default Examples;
