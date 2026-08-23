/**
 * Binary Editor - inline edit-view panels
 *
 * The three components the edit page used to declare in its own file:
 * a file-info readout, a minimal data inspector, and the empty state.
 *
 * Extracted so the page can be recomposed onto `EditorPageLayout` without a
 * 900-line diff, and because the first two are stubs due for replacement -
 * `components/panels/FileInfoPanel.tsx` and `DataInspectorPanel.tsx` are the
 * real implementations, wired to `useChecksum` and `useDataInspector`, and they
 * are connected in a later commit. Keeping the stubs addressable makes that
 * swap a one-line change per panel rather than surgery on the page.
 *
 * The stub limits are worth stating plainly: the file-info panel reports
 * "Not calculated yet" for every checksum, and the data inspector only ever
 * decodes byte 0.
 *
 * @module tools/binary-editor/views/edit/components/InlinePanels
 */
"use client";

import { Button } from "@/core/components/Button";
import { ChipIcon } from "@/core/components/icons/UIIcons";
import type { BinaryDocument, ByteSelection, DisplaySettings } from "@/tools/binary-editor/lib/types";
import { formatFileSize, formatOffset, formatSelectionRange } from "@/tools/binary-editor/lib/utils/formatting";

// =============================================================================
// Sub-components
// =============================================================================

interface FileInfoPanelProps {
  document: BinaryDocument | null;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
}

export function FileInfoPanel({ document, selection, displaySettings }: FileInfoPanelProps) {
  if (!document) {
    return <div className="p-4 text-gray-500 text-sm">No document loaded</div>;
  }

  return (
    <div className="p-4 space-y-4 text-sm">
      <div>
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">File Name</div>
        <div className="text-white font-medium truncate">{document.metadata.fileName || document.name}</div>
      </div>

      <div>
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">File Size</div>
        <div className="text-white">{formatFileSize(document.data.length)}</div>
        <div className="text-gray-500 text-xs">{document.data.length.toLocaleString()} bytes</div>
      </div>

      {selection && (
        <div>
          <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">Selection</div>
          <div className="text-retro-cyan text-xs font-mono">
            {formatSelectionRange(selection.start, selection.end, displaySettings.offsetBase)}
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-retro-grid/30">
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-2">Checksums</div>
        <div className="text-gray-400 text-xs italic">Not calculated yet</div>
      </div>
    </div>
  );
}

interface DataInspectorPanelProps {
  document: BinaryDocument | null;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
}

export function DataInspectorPanel({ document, selection, displaySettings }: DataInspectorPanelProps) {
  if (!document || !selection) {
    return <div className="p-4 text-gray-500 text-sm">Select bytes to inspect their values</div>;
  }

  // Get the selected bytes (up to 8 for display)
  const startOffset = Math.min(selection.start, selection.end);
  const selectedBytes = document.data.slice(startOffset, startOffset + 8);

  if (selectedBytes.length === 0) {
    return <div className="p-4 text-gray-500 text-sm">No bytes selected</div>;
  }

  return (
    <div className="p-4 space-y-3 text-sm font-mono">
      <div className="text-gray-500 text-xs uppercase tracking-wide mb-2">
        At offset {formatOffset(startOffset, displaySettings.offsetBase, document.data.length)}
      </div>

      <InspectorRow label="uint8" value={selectedBytes[0]?.toString() ?? "-"} />
      <InspectorRow
        label="int8"
        value={
          selectedBytes[0] !== undefined
            ? (selectedBytes[0] > 127 ? selectedBytes[0] - 256 : selectedBytes[0]).toString()
            : "-"
        }
      />
      <InspectorRow label="hex" value={selectedBytes[0]?.toString(16).toUpperCase().padStart(2, "0") ?? "-"} />
      <InspectorRow label="binary" value={selectedBytes[0]?.toString(2).padStart(8, "0") ?? "-"} />
      <InspectorRow
        label="ASCII"
        value={
          selectedBytes[0] !== undefined && selectedBytes[0] >= 32 && selectedBytes[0] < 127
            ? String.fromCharCode(selectedBytes[0])
            : "."
        }
      />
    </div>
  );
}

function InspectorRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className="text-white">{value}</span>
    </div>
  );
}

interface EmptyStateProps {
  onOpenFile: () => void;
}

export function EmptyState({ onOpenFile }: EmptyStateProps) {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <ChipIcon className="w-16 h-16 mx-auto text-gray-600 mb-4" />
        <p className="text-gray-400 mb-4">No file loaded</p>
        <Button variant="pink" onClick={onOpenFile}>
          Open File
        </Button>
      </div>
    </div>
  );
}
