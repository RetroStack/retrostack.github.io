/**
 * Binary Editor Library - Character ROM Section
 *
 * Collapsible section showing character ROMs from the Character Editor
 * that can be opened and edited in the Binary Editor.
 *
 * Features:
 * - Collapsible section with count badge
 * - Grid view of character ROM cards
 * - Quick open in binary editor
 * - Visual distinction from native binary documents
 *
 * @module components/binary-editor/library/CharacterRomSection
 */
"use client";

import { useState, useCallback } from "react";
import type { SerializedBinaryDocument } from "@/lib/binary-editor/types";
import { NoCharacterIcon, ChevronDownIcon, ChevronRightIcon, StarIcon } from "@/components/ui/icons/UIIcons";

export interface CharacterRomSectionProps {
  /** Character ROM documents to display */
  documents: SerializedBinaryDocument[];
  /** Whether the section is loading */
  loading?: boolean;
  /** Error message if loading failed */
  error?: string | null;
  /** Initially collapsed state */
  defaultCollapsed?: boolean;
  /** Callback when a document is opened */
  onOpen?: (id: string, characterSetId: string) => void;
  /** Callback to retry loading */
  onRetry?: () => void;
}

/**
 * Format file size for display
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Character ROM card component
 */
function CharacterRomCard({
  document,
  onOpen,
}: {
  document: SerializedBinaryDocument;
  onOpen?: (id: string, characterSetId: string) => void;
}) {
  const charRomRegion = document.regions.find((r) => r.type === "character-rom");
  const config = charRomRegion?.characterConfig;
  const charSetId = document.metadata.linkedCharacterSetId || "";

  const handleClick = useCallback(() => {
    if (onOpen && charSetId) {
      onOpen(document.metadata.id, charSetId);
    }
  }, [document.metadata.id, charSetId, onOpen]);

  return (
    <button
      onClick={handleClick}
      className="w-full text-left p-3 rounded border border-retro-cyan/30 bg-retro-dark/50
                 hover:border-retro-cyan/60 hover:bg-retro-cyan/5 transition-colors
                 focus:outline-none focus:border-retro-cyan"
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className="flex-shrink-0 w-10 h-10 rounded bg-retro-cyan/10 flex items-center justify-center">
          <svg
            className="w-5 h-5 text-retro-cyan"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z"
            />
          </svg>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-medium text-white truncate">{document.metadata.name}</h4>
          <p className="text-xs text-gray-400 mt-0.5">
            {config ? `${config.characterCount} chars (${config.width}x${config.height})` : "Character ROM"}
          </p>
          <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
            <span>{formatFileSize(document.metadata.fileSize)}</span>
            {document.metadata.isPinned && (
              <span className="text-retro-amber" title="Pinned in Character Library">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 2l2.5 5.5L18 8.5l-4 4 1 5.5-5-2.5-5 2.5 1-5.5-4-4 5.5-1L10 2z" />
                </svg>
              </span>
            )}
          </div>
        </div>

        {/* Arrow */}
        <div className="flex-shrink-0 text-gray-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </button>
  );
}

/**
 * Loading skeleton for character ROM cards
 */
function CharacterRomCardSkeleton() {
  return (
    <div className="p-3 rounded border border-retro-cyan/20 bg-retro-dark/50 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded bg-retro-cyan/10" />
        <div className="flex-1">
          <div className="h-4 bg-retro-grid/30 rounded w-3/4" />
          <div className="h-3 bg-retro-grid/20 rounded w-1/2 mt-1" />
          <div className="h-3 bg-retro-grid/10 rounded w-1/3 mt-1" />
        </div>
      </div>
    </div>
  );
}

/**
 * Collapsible section showing character ROMs from Character Editor
 */
export function CharacterRomSection({
  documents,
  loading = false,
  error = null,
  defaultCollapsed = false,
  onOpen,
  onRetry,
}: CharacterRomSectionProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => !prev);
  }, []);

  // Don't show section if empty and not loading/errored
  if (!loading && !error && documents.length === 0) {
    return null;
  }

  return (
    <div className="border border-retro-cyan/30 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={toggleCollapsed}
        className="w-full flex items-center justify-between px-4 py-3 bg-retro-cyan/5
                   hover:bg-retro-cyan/10 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <svg
            className="w-5 h-5 text-retro-cyan"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z"
            />
          </svg>
          <span className="text-sm font-medium text-retro-cyan">Character ROMs</span>
          {!loading && documents.length > 0 && (
            <span className="px-2 py-0.5 text-xs rounded-full bg-retro-cyan/20 text-retro-cyan">
              {documents.length}
            </span>
          )}
        </div>
        <svg
          className={`w-4 h-4 text-retro-cyan transition-transform ${collapsed ? "" : "rotate-180"}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Content */}
      {!collapsed && (
        <div className="p-4 bg-retro-dark/30">
          {/* Error state */}
          {error && (
            <div className="text-center py-4">
              <p className="text-sm text-red-400 mb-2">{error}</p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="text-xs text-retro-cyan hover:text-retro-cyan/80 transition-colors"
                >
                  Try again
                </button>
              )}
            </div>
          )}

          {/* Loading state */}
          {loading && !error && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <CharacterRomCardSkeleton key={i} />
              ))}
            </div>
          )}

          {/* Documents grid */}
          {!loading && !error && documents.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {documents.map((doc) => (
                <CharacterRomCard key={doc.metadata.id} document={doc} onOpen={onOpen} />
              ))}
            </div>
          )}

          {/* Empty state - shouldn't happen since we hide the section if empty */}
          {!loading && !error && documents.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-4">
              No character ROMs in your library.
            </p>
          )}

          {/* Footer hint */}
          {!loading && !error && documents.length > 0 && (
            <p className="text-xs text-gray-500 mt-3 text-center">
              Click to edit in binary view. Changes sync back to Character Editor.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
