/**
 * Tool Page Wrapper Component
 *
 * Centralizes common page-level concerns for tool pages:
 * - ToolProvider context for tool configuration
 * - Database corruption handling with automatic dialog
 * - A reload banner once another tab has upgraded or reset the database
 *
 * This wrapper should be used in route files (app/) to wrap tool page views.
 *
 * @module core/components/ToolPageWrapper
 *
 * @example
 * ```tsx
 * // In app/tools/character-rom-editor/page.tsx
 * import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
 * import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
 * import { Page as CharacterEditorLibrary } from "@/tools/character-editor/views/Page";
 *
 * export default function Page() {
 *   return (
 *     <ToolPageWrapper config={characterEditorConfig}>
 *       <CharacterEditorLibrary />
 *     </ToolPageWrapper>
 *   );
 * }
 * ```
 */
"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { ToolConfig } from "@/core/lib/toolConfig/types";
import { ToolProvider, useToolConfig, useToolDatabaseCorruption } from "@/core/hooks/useToolContext";
import { DatabaseCorruptionDialog } from "@/core/components/dialogs/DatabaseCorruptionDialog";
import { ReloadBanner } from "@/core/components/ReloadBanner";
import { staleTab, type StaleTabState } from "@/core/lib/storage/staleTab";
import { FILE_SYSTEM_RESET_EFFECTS, resetFileSystem } from "@/core/vfs/lib/instance";
import { downloadEverything } from "@/core/vfs/lib/archive";

export interface ToolPageWrapperProps {
  /** Tool configuration */
  config: ToolConfig;
  /** Child components (the tool page view) */
  children: ReactNode;
}

const NOT_STALE: StaleTabState = { isStale: false };

/**
 * Internal component that renders the page content and corruption dialog.
 * Must be used within ToolProvider to access tool context.
 */
function ToolPageContent({ children }: { children: ReactNode }) {
  const config = useToolConfig();
  const { isCorrupted, errorMessage, source } = useToolDatabaseCorruption();
  const stale = useSyncExternalStore(staleTab.subscribe, staleTab.getState, () => NOT_STALE);

  // A fault the file store reported is fixed by the file store's reset. The
  // tool's own never touches those stores: it ran, reloaded, and the same
  // dialog came back. Both reload the page when they are done.
  const fromFiles = source === "files";
  const handleReset = () => (fromFiles ? resetFileSystem() : config.databaseHandlers.resetDatabase());

  return (
    <>
      {children}
      {stale.isStale && stale.message && <ReloadBanner message={stale.message} />}
      <DatabaseCorruptionDialog
        isOpen={isCorrupted}
        errorMessage={errorMessage}
        onReset={handleReset}
        resetEffects={fromFiles ? FILE_SYSTEM_RESET_EFFECTS : config.resetEffects}
        // The file store's reset deletes the files. A tool's own deletes snapshots and recovery copies, and leaves them.
        onDownloadFiles={fromFiles ? downloadEverything : undefined}
      />
    </>
  );
}

/**
 * Wrapper component for tool pages that provides:
 * - ToolProvider context with tool configuration
 * - Database corruption detection and recovery dialog
 *
 * Use this in route files to wrap tool page views.
 */
export function ToolPageWrapper({ config, children }: ToolPageWrapperProps) {
  return (
    <ToolProvider config={config}>
      <ToolPageContent>{children}</ToolPageContent>
    </ToolProvider>
  );
}
