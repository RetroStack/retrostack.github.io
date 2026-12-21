'use client';

/**
 * JEDEC Viewer Component
 * ======================
 *
 * Displays the compiled JEDEC output with:
 * - Formatted display
 * - Download button
 * - Copy to clipboard
 */

import { useCallback, useEffect, useState } from 'react';
import { triggerDownload } from '@/core/lib/download';
import { jedecFileName } from '@/tools/gal/lib/files';

interface JedecViewerProps {
  jedecText: string;
  fuseChecksum: number;
  fileChecksum: number;
  galType: string;
}

export function JedecViewer({
  jedecText,
  fuseChecksum,
  fileChecksum,
  galType,
}: JedecViewerProps) {
  /** Download the JEDEC file, named after the device it targets. */
  const handleDownload = useCallback(() => {
    triggerDownload(new Blob([jedecText], { type: 'text/plain' }), jedecFileName(galType));
  }, [jedecText, galType]);

  /**
   * Copy to clipboard, and say so.
   *
   * Copy gave no confirmation at all: the button looked identical before and
   * after, so the only way to know it had worked was to paste somewhere.
   */
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (copy === 'idle') return;
    const timer = setTimeout(() => setCopy('idle'), 2000);
    return () => clearTimeout(timer);
  }, [copy]);

  const handleCopy = useCallback(async () => {
    // "Copied" is said only of a copy that was made. It was said whatever
    // had happened, a browser's refusal included.
    let copied: boolean;
    try {
      await navigator.clipboard.writeText(jedecText);
      copied = true;
    } catch {
      // Fallback for older browsers, which answers whether it copied
      const textarea = document.createElement('textarea');
      textarea.value = jedecText;
      document.body.appendChild(textarea);
      try {
        textarea.select();
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }
    setCopy(copied ? 'copied' : 'failed');
  }, [jedecText]);

  return (
    <div className="h-full flex flex-col">
      {/* Header with actions */}
      <div className="flex items-center justify-between px-4 py-2 bg-retro-navy border-b border-retro-grid/50">
        <div className="text-sm text-text-muted">
          <span className="mr-4">Device: {galType}</span>
          <span className="mr-4">Fuse Checksum: {fuseChecksum.toString(16).toUpperCase().padStart(4, '0')}</span>
          <span>File Checksum: {fileChecksum.toString(16).toUpperCase().padStart(4, '0')}</span>
        </div>
        <div className="flex gap-2">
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

      {/* JEDEC content */}
      <div className="flex-1 overflow-auto p-4 bg-retro-navy/50">
        <pre className="text-sm font-mono text-text-secondary whitespace-pre">
          {jedecText}
        </pre>
      </div>
    </div>
  );
}

export default JedecViewer;
