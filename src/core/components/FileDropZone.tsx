/**
 * File Drop Zone
 *
 * Shared drop container for file selection: drag-and-drop, click to browse,
 * and keyboard activation over a hidden file input. Content and container
 * styling stay with the caller - both accept a function of the drag state,
 * so drop targets can restyle while a drag is over them.
 *
 * @module core/components/FileDropZone
 */
"use client";

import { useCallback, useRef, type CSSProperties, type ReactNode } from "react";
import { useFileDrop } from "@/core/hooks/useFileDrop";

export interface FileDropZoneProps {
  /** Called with the selected files (from a drop or the file browser; never empty) */
  onFiles: (files: FileList) => void;
  /** accept attribute for the file input (e.g. ".bin,.rom") */
  accept?: string;
  /** Whether multiple files may be selected */
  multiple?: boolean;
  /** Accessible label for the drop container */
  ariaLabel?: string;
  /** Takes no file for now (one is being read): no click, key or drop does anything */
  disabled?: boolean;
  /** Container classes - a plain string or a function of the drag state */
  className?: string | ((isDragging: boolean) => string);
  /** Container inline style, where a class will not do - fixed or a function of the drag state */
  style?: CSSProperties | ((isDragging: boolean) => CSSProperties | undefined);
  /** Content - plain nodes or a function of the drag state */
  children: ReactNode | ((isDragging: boolean) => ReactNode);
}

/**
 * Drop container wired to a hidden file input.
 */
export function FileDropZone({
  onFiles,
  accept,
  multiple = false,
  ariaLabel = "Drop a file or click to browse",
  disabled = false,
  className,
  style,
  children,
}: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const refuseWhileDisabled = useCallback(() => !disabled, [disabled]);
  const { isDragging: draggedOver, dropHandlers } = useFileDrop({ onFiles, onDropEvent: refuseWhileDisabled });
  const isDragging = draggedOver && !disabled;

  const openFileBrowser = useCallback(() => {
    if (!disabled) inputRef.current?.click();
  }, [disabled]);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        onFiles(e.target.files);
      }
      // Reset so choosing the same file again fires another change event
      e.target.value = "";
    },
    [onFiles],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openFileBrowser();
      }
    },
    [openFileBrowser],
  );

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleInputChange}
        disabled={disabled}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />
      <div
        role="button"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        onClick={openFileBrowser}
        onKeyDown={handleKeyDown}
        className={typeof className === "function" ? className(isDragging) : className}
        style={typeof style === "function" ? style(isDragging) : style}
        {...dropHandlers}
      >
        {typeof children === "function" ? children(isDragging) : children}
      </div>
    </>
  );
}
