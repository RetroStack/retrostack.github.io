/**
 * Action Icons
 *
 * Icons for common actions like copy, delete, clear, fill, and invert.
 * Used throughout the character editor and other tool interfaces.
 *
 * Icons included:
 * - AddIcon: Plus sign for adding new items
 * - CopyIcon: Duplicate/copy to clipboard
 * - DuplicateIcon: Duplicate with plus sign for duplicating items
 * - DeleteIcon: Delete/trash with lid and lines
 * - ClearIcon: Empty/hollow square (clear to empty)
 * - FillIcon: Solid filled square (fill with content)
 * - InvertIcon: Moon/contrast symbol (invert colors)
 * - LightbulbIcon: Lightbulb for tips and ideas
 * - DownloadIcon: Arrow pointing down into tray for downloads
 * - SaveIcon: Save to library/storage
 *
 * @module components/ui/icons/ActionIcons
 */
import { IconProps, getIconClass } from "./types";

/**
 * Add character icon - Letter A with plus sign
 */
export function AddIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      {/* Letter A */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17l3.5-10h3L17 17M8.5 13h7" />
      {/* Plus sign */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 4v4m-2-2h4" />
    </svg>
  );
}

/**
 * Copy/duplicate icon
 */
export function CopyIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
      />
    </svg>
  );
}

/**
 * Duplicate icon - two overlapping documents with plus sign
 */
export function DuplicateIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      {/* Back document */}
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2"
      />
      {/* Front document */}
      <rect x="10" y="10" width="10" height="10" rx="1" strokeWidth={2} />
      {/* Plus sign */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M20 4v3m-1.5-1.5h3" />
    </svg>
  );
}

/**
 * Delete/trash icon
 */
export function DeleteIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
      />
    </svg>
  );
}

/**
 * Clear icon - hollow/empty square representing clearing to empty
 */
export function ClearIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <rect x="4" y="4" width="16" height="16" rx="1" strokeWidth={2} />
    </svg>
  );
}

/**
 * Fill icon - solid filled square representing filling with content
 */
export function FillIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" {...props}>
      <rect x="4" y="4" width="16" height="16" rx="1" fill="currentColor" />
    </svg>
  );
}

/**
 * Invert icon - moon/contrast symbol for inverting colors
 */
export function InvertIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
      />
    </svg>
  );
}

/**
 * Lightbulb icon - for tips and ideas
 */
export function LightbulbIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
      />
    </svg>
  );
}

/**
 * Download icon - arrow pointing down into tray
 */
export function DownloadIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
      />
    </svg>
  );
}

/**
 * Save icon - save to library/storage
 */
export function SaveIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
      />
    </svg>
  );
}

/**
 * Close/X icon for dismissing elements
 */
export function CloseIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

/**
 * Plus/add icon
 */
export function PlusIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
  );
}

/**
 * Undo icon (curved arrow left)
 */
export function UndoIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
    </svg>
  );
}

/**
 * Redo icon (curved arrow right)
 */
export function RedoIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
    </svg>
  );
}

/**
 * Scissors/cut icon
 */
export function ScissorsIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" />
    </svg>
  );
}

/**
 * Clipboard/paste icon
 */
export function ClipboardIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  );
}

/**
 * Reset/refresh icon - circular arrows
 */
export function ResetIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );
}

/**
 * Edit/pencil icon for editing actions
 */
export function EditIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
    </svg>
  );
}

/**
 * Share icon - nodes with connecting lines
 */
export function ShareIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
    </svg>
  );
}

/**
 * Camera/snapshot icon
 */
export function CameraIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

/**
 * Trash icon with detailed lid and lines
 */
export function TrashDetailedIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 3h4" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 6v14a2 2 0 002 2h8a2 2 0 002-2V6" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 10v8M14 10v8" />
    </svg>
  );
}

/**
 * Duplicate icon - two overlapping documents (without plus sign)
 */
export function DuplicateDocIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2" />
      <rect x="8" y="8" width="12" height="12" rx="2" strokeWidth={2} />
    </svg>
  );
}
