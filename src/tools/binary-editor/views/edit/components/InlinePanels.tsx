/**
 * Binary Editor - edit-view empty state
 *
 * What is left of the components the edit page used to declare inline. The
 * file-info and data-inspector stubs that lived here have been replaced by the
 * real panels in `components/panels/`, which are wired to `useChecksum` and
 * `useDataInspector`.
 *
 * @module tools/binary-editor/views/edit/components/InlinePanels
 */
"use client";

import { Button } from "@/core/components/Button";
import { ChipIcon } from "@/core/components/icons/UIIcons";

// =============================================================================
// Sub-components
// =============================================================================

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
