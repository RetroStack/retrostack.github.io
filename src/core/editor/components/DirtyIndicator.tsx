/**
 * Dirty Indicator Component
 *
 * A visual indicator showing that a document has unsaved changes.
 * Features a pulsing dot animation and optional text label.
 *
 * @module core/components/editor/DirtyIndicator
 */
"use client";

export interface DirtyIndicatorProps {
  /** Whether the document has unsaved changes */
  isDirty: boolean;
  /** Whether to show the "Unsaved" text label (default: true) */
  showLabel?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Pulsing indicator for unsaved document changes
 * Shows a pulsing pink dot with optional "Unsaved" label
 */
export function DirtyIndicator({ isDirty, showLabel = true, className = "" }: DirtyIndicatorProps) {
  if (!isDirty) {
    return null;
  }

  return (
    <span className={`flex items-center gap-1.5 flex-shrink-0 ${className}`} title="Unsaved changes">
      {/* Pulsing dot indicator */}
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-retro-pink opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-retro-pink" />
      </span>
      {/* Unsaved badge */}
      {showLabel && <span className="hidden lg:inline text-xs text-retro-pink font-medium">Unsaved</span>}
    </span>
  );
}
