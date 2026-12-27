'use client';

/**
 * JEDEC Viewer Component
 * ======================
 *
 * Displays the compiled JEDEC output with:
 * - Formatted display
 * - Download button
 * - Copy to clipboard
 * - The security fuse's switch, and what it means while it is on
 */

import { useCallback } from 'react';
import { ToggleSwitch } from '@/core/components/ToggleSwitch';
import { useCopyFeedback } from '@/core/hooks/useCopyFeedback';
import { downloadText } from '@/core/lib/downloadFile';
import { jedecFileName } from '@/tools/gal/lib/files';

interface JedecViewerProps {
  jedecText: string;
  fuseChecksum: number;
  fileChecksum: number;
  galType: string;
  /** Whether the text is the file with its security fuse set. */
  securityFuse: boolean;
  /** Left out for a file that is shown as it is: there is then no switch. */
  onSecurityFuseChange?: (on: boolean) => void;
}

export function JedecViewer({
  jedecText,
  fuseChecksum,
  fileChecksum,
  galType,
  securityFuse,
  onSecurityFuseChange,
}: JedecViewerProps) {
  /** Download the JEDEC file, named after the device it targets. */
  const handleDownload = useCallback(() => {
    downloadText(jedecText, jedecFileName(galType));
  }, [jedecText, galType]);

  /**
   * Copy to clipboard, and say so.
   *
   * Copy gave no confirmation at all: the button looked identical before and
   * after, so the only way to know it had worked was to paste somewhere.
   */
  const { state: copy, copy: copyToClipboard } = useCopyFeedback();

  // "Copied" is said only of a copy that was made. It was said whatever
  // had happened, a browser's refusal included.
  const handleCopy = useCallback(() => void copyToClipboard(jedecText), [copyToClipboard, jedecText]);

  return (
    <div className="h-full flex flex-col">
      {/* Header with actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-retro-navy border-b border-retro-grid/50">
        <div className="text-sm text-text-muted">
          <span className="mr-4">Device: {galType}</span>
          <span className="mr-4">Fuse Checksum: {fuseChecksum.toString(16).toUpperCase().padStart(4, '0')}</span>
          <span>File Checksum: {fileChecksum.toString(16).toUpperCase().padStart(4, '0')}</span>
        </div>
        <div className="flex items-center gap-2">
          {onSecurityFuseChange && (
            <span
              className="flex items-center gap-2 text-sm text-text-muted"
              title="Write the file with the security fuse set (*G1): a part programmed from it cannot be read back"
            >
              Security fuse
              <ToggleSwitch checked={securityFuse} onChange={onSecurityFuseChange} aria-label="Security fuse" />
            </span>
          )}
          <button
            onClick={handleCopy}
            aria-live="polite"
            className={`px-3 py-1 text-sm rounded transition-colors ${
              copy === 'copied'
                ? 'bg-status-ok/20 text-status-ok border border-status-ok/50'
                : copy === 'failed'
                  ? 'bg-status-error/20 text-status-error border border-status-error/50'
                  : 'bg-retro-grid/30 hover:bg-retro-grid/50 text-text-primary'
            }`}
          >
            {copy === 'copied' ? 'Copied' : copy === 'failed' ? 'Copy Failed' : 'Copy'}
          </button>
          <button
            onClick={handleDownload}
            className="px-3 py-1 text-sm rounded bg-retro-cyan/20 text-retro-cyan border border-retro-cyan/50 hover:bg-retro-cyan/30 transition-colors"
          >
            Download .jed
          </button>
        </div>
      </div>

      {/* Said for as long as it is on: the file locks the part it is programmed into. */}
      {securityFuse && (
        <p role="status" className="px-4 py-1.5 text-xs border-b border-retro-amber/40 bg-retro-amber/10 text-retro-amber-text">
          The security fuse is set: a part programmed from this file cannot be read back.
        </p>
      )}

      {/* JEDEC content */}
      <div className="flex-1 overflow-auto p-4 bg-retro-navy/50">
        <pre className="text-sm font-mono text-text-secondary whitespace-pre">
          {jedecText}
        </pre>
      </div>
    </div>
  );
}
