/**
 * File Drag-and-Drop Hook
 *
 * Owns the drag-and-drop state machine every file drop target repeats:
 * prevent the browser's default handling, track whether a drag is over the
 * target, and hand the dropped files to the caller.
 *
 * Use FileDropZone for a ready-made drop container; use this hook directly
 * when the drop target is an existing element (e.g. a whole page surface).
 *
 * @module core/hooks/useFileDrop
 */
"use client";

import { useCallback, useMemo, useState } from "react";

export interface UseFileDropOptions {
  /** Called with the dropped files (never empty) */
  onFiles: (files: FileList) => void;
  /**
   * Called with every drop before its files are handed over, for a target
   * that reads more than the files (a dropped folder) or may be busy.
   * Returning false keeps the files from `onFiles`.
   */
  onDropEvent?: (event: React.DragEvent) => boolean | void;
}

export interface FileDropHandlers {
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
}

export interface UseFileDropResult {
  /** Whether a drag is currently over the target */
  isDragging: boolean;
  /** Spread onto the drop target element */
  dropHandlers: FileDropHandlers;
}

/**
 * Drag-and-drop file handling for a drop target element.
 */
export function useFileDrop({ onFiles, onDropEvent }: UseFileDropOptions): UseFileDropResult {
  const [isDragging, setIsDragging] = useState(false);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (onDropEvent?.(e) === false) return;
      if (e.dataTransfer.files.length > 0) {
        onFiles(e.dataTransfer.files);
      }
    },
    [onFiles, onDropEvent],
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const dropHandlers = useMemo(() => ({ onDrop, onDragOver, onDragLeave }), [onDrop, onDragOver, onDragLeave]);

  return useMemo(() => ({ isDragging, dropHandlers }), [isDragging, dropHandlers]);
}
