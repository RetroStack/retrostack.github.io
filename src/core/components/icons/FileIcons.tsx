/**
 * File Icons
 *
 * Icons for file operations like upload, download, import, and export.
 * Used for file-related actions and indicators.
 *
 * Icons included:
 * - UploadIcon: Cloud upload arrow
 * - UploadFileIcon: Document with upward arrow
 * - TrayDownloadIcon: Arrow pointing down into a tray
 * - FileIcon: Basic document icon
 * - ExportIcon: Document with outward arrow
 * - ImportCharactersIcon: Letter with download arrow
 * - CopyFromSetIcon: Grid to character copy operation
 *
 * @module components/ui/icons/FileIcons
 */
import { IconProps, getIconClass } from "./types";

/**
 * Cloud upload icon (for empty states, drop zones)
 */
export function UploadIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
      />
    </svg>
  );
}

/**
 * Upload file icon (arrow pointing up from document)
 */
export function UploadFileIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
      />
    </svg>
  );
}

/**
 * A tray with an arrow coming down into it: something is put away, or brought
 * in. It is drawn fine, as a tour or a card of tips draws it; a button passes
 * `strokeWidth={2}`.
 */
export function TrayDownloadIcon({ className, size, strokeWidth = 1.5, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
      />
    </svg>
  );
}

/**
 * Basic file/document icon
 */
export function FileIcon({ className, size, strokeWidth = 1.5, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
      />
    </svg>
  );
}

/**
 * File with lines (for upload states)
 */
export function FileWithLinesIcon({ className, size, strokeWidth = 1.5, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  );
}

/**
 * Export icon (document with outward arrow)
 */
export function ExportIcon({ className, size, strokeWidth = 1.5, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  );
}

/**
 * Import characters icon (letter A with download arrow)
 */
export function ImportCharactersIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      {...props}
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 20l2.5-7h3L16 20M9.25 16h5.5" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v8m0 0l-3-3m3 3l3-3" />
    </svg>
  );
}

/**
 * Copy from character set icon (grid to single character)
 */
export function CopyFromSetIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      {/* Small grid representing source character set */}
      <rect x="3" y="3" width="4" height="4" strokeWidth={1.5} />
      <rect x="8" y="3" width="4" height="4" strokeWidth={1.5} />
      <rect x="3" y="8" width="4" height="4" strokeWidth={1.5} />
      <rect x="8" y="8" width="4" height="4" strokeWidth={1.5} />
      {/* Arrow pointing to target */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10h6m0 0l-3-3m3 3l-3 3" />
      {/* Target character */}
      <rect x="15" y="15" width="6" height="6" rx="1" strokeWidth={2} />
    </svg>
  );
}

/**
 * Trash icon with detailed lines
 */
export function TrashIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  );
}

/**
 * Folder open icon for browsing/opening files
 */
export function FolderOpenIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z"
      />
    </svg>
  );
}

/**
 * New document icon - folder with plus sign
 */
export function NewDocIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"
      />
    </svg>
  );
}

/**
 * Save icon - floppy disk with label area and metal slider
 */
export function SaveIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      {...props}
    >
      {/* Floppy disk outline */}
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 5a2 2 0 012-2h10l4 4v12a2 2 0 01-2 2H7a2 2 0 01-2-2V5z"
      />
      {/* Label area */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 3v5h8V3" />
      {/* Metal slider */}
      <rect x="14" y="3" width="2" height="5" rx="0.5" fill="currentColor" stroke="none" />
      {/* Center label */}
      <rect x="8" y="12" width="8" height="6" rx="1" strokeWidth={2} />
    </svg>
  );
}

/**
 * Save As icon - floppy disk with plus sign
 */
export function SaveAsIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      {...props}
    >
      {/* Floppy disk outline */}
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 5a2 2 0 012-2h10l4 4v12a2 2 0 01-2 2H7a2 2 0 01-2-2V5z"
      />
      {/* Label area */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 3v5h6V3" />
      {/* Plus sign for "save as" */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M18 8v4m-2-2h4" />
      {/* Center label */}
      <rect x="8" y="12" width="8" height="6" rx="1" strokeWidth={2} />
    </svg>
  );
}

/**
 * Swap icon - bidirectional arrows for swapping items
 */
export function SwapIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
      />
    </svg>
  );
}

/**
 * New document icon - document with plus sign
 */
export function NewDocumentIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      {...props}
    >
      {/* Document with plus */}
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 2v6h6" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11v6m-3-3h6" />
    </svg>
  );
}

/**
 * Import set icon - arrow down into document
 */
export function ImportSetIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 5v14a2 2 0 002 2h10a2 2 0 002-2V5M12 3v12m0 0l4-4m-4 4l-4-4"
      />
    </svg>
  );
}

/**
 * Export set icon - arrow up from document
 */
export function ExportSetIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 5v14a2 2 0 002 2h10a2 2 0 002-2V5M12 21V9m0 0l4 4m-4-4l-4 4"
      />
    </svg>
  );
}

/**
 * Paste hex icon - clipboard with down arrow
 */
export function PasteHexIcon({ className, size, ...props }: IconProps) {
  return (
    <svg
      className={getIconClass(size, className)}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
      />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11v6m0 0l3-3m-3 3l-3-3" />
    </svg>
  );
}
