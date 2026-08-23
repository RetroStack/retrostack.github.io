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

import { useCallback } from 'react';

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
   * Download JEDEC file.
   */
  const handleDownload = useCallback(() => {
    const blob = new Blob([jedecText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `output.jed`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [jedecText]);

  /**
   * Copy to clipboard.
   */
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
            className="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded text-gray-200 transition-colors"
          >
            Copy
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
