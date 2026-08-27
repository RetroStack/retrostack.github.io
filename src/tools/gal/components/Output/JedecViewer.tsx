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
  /**
   * Download the JEDEC file, named after the device it targets.
   *
   * Every download was `output.jed`, so a second one landed as
   * `output (1).jed` and a folder of them said nothing about which was which.
   */
  const handleDownload = useCallback(() => {
    const name = galType ? `${galType.toLowerCase()}.jed` : 'output.jed';
    triggerDownload(new Blob([jedecText], { type: 'text/plain' }), name);
  }, [jedecText, galType]);

  /**
   * Copy to clipboard, and say so.
   *
   * Copy gave no confirmation at all: the button looked identical before and
   * after, so the only way to know it had worked was to paste somewhere.
   */
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(jedecText);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = jedecText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
  }, [jedecText]);

  return (
    <div className="h-full flex flex-col">
      {/* Header with actions */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="text-sm text-gray-400">
          <span className="mr-4">Device: {galType}</span>
          <span className="mr-4">Fuse Checksum: {fuseChecksum.toString(16).toUpperCase().padStart(4, '0')}</span>
          <span>File Checksum: {fileChecksum.toString(16).toUpperCase().padStart(4, '0')}</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleCopy}
            aria-live="polite"
            className={`px-3 py-1 text-sm rounded transition-colors ${
              copied
                ? 'bg-green-700 text-white'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
            }`}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            onClick={handleDownload}
            className="px-3 py-1 text-sm bg-blue-600 hover:bg-blue-500 rounded text-white transition-colors"
          >
            Download .jed
          </button>
        </div>
      </div>

      {/* JEDEC content */}
      <div className="flex-1 overflow-auto p-4 bg-gray-900">
        <pre className="text-sm font-mono text-gray-300 whitespace-pre">
          {jedecText}
        </pre>
      </div>
    </div>
  );
}

export default JedecViewer;
