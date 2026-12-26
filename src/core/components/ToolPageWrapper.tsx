/**
 * Tool Page Wrapper Component
 *
 * Centralizes common page-level concerns for tool pages:
 * - ToolProvider context for tool configuration
 * - Database corruption handling with automatic dialog
 * - A reload banner once another tab has upgraded or reset the database
 *
 * This wrapper should be used in route files (app/) to wrap tool page views.
 * A page that keeps nothing but files (Files itself, the KiCad Viewer) has no
 * tool configuration to give it: `FileStorePageWrapper` is the same dialog and
 * banner for those, with the file store's reset.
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
import { useDatabaseCorruption } from "@/core/hooks/useDatabaseCorruption";
import { sharedDatabaseCorruption, type CorruptionCallback, type CorruptionState } from "@/core/lib/storage/corruption";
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

/** A tool's own reset: what it runs, and what the dialog says it deletes. */
interface OwnReset {
  run: () => Promise<void>;
  effects: readonly string[];
}

/**
 * The page, the reload banner for a tab left behind, and the corruption
 * dialog with the reset that can fix the fault.
 *
 * A fault the file store reported is fixed by the file store's reset. A
 * tool's own never touches those stores: it ran, reloaded, and the same
 * dialog came back. A page with no reset of its own keeps nothing but files,
 * so the file store's is the one it offers whoever reported the fault. That
 * reset deletes the files, so the dialog offers them as a download first; a
 * tool's own deletes snapshots and recovery copies, and leaves them. Every
 * reset reloads the page when it is done.
 */
function PageWithStorageFaults({ corruption, ownReset, children }: { corruption: CorruptionState; ownReset: OwnReset | null; children: ReactNode }) {
  const stale = useSyncExternalStore(staleTab.subscribe, staleTab.getState, () => NOT_STALE);
  const reset = corruption.source === "files" ? null : ownReset;

  return (
    <>
      {children}
      {stale.isStale && stale.message && <ReloadBanner message={stale.message} />}
      <DatabaseCorruptionDialog
        isOpen={corruption.isCorrupted}
        errorMessage={corruption.errorMessage}
        onReset={reset ? reset.run : () => resetFileSystem()}
        resetEffects={reset ? reset.effects : FILE_SYSTEM_RESET_EFFECTS}
        onDownloadFiles={reset ? undefined : downloadEverything}
      />
    </>
  );
}

/**
 * Internal component that renders the page content and corruption dialog.
 * Must be used within ToolProvider to access tool context.
 */
function ToolPageContent({ children }: { children: ReactNode }) {
  const config = useToolConfig();
  const corruption = useToolDatabaseCorruption();

  return (
    <PageWithStorageFaults corruption={corruption} ownReset={{ run: () => config.databaseHandlers.resetDatabase(), effects: config.resetEffects }}>
      {children}
    </PageWithStorageFaults>
  );
}

const SHARED_DATABASE_HANDLERS = {
  onDatabaseCorruption: (callback: CorruptionCallback) => sharedDatabaseCorruption.subscribe(callback),
  getDatabaseCorruptionState: () => sharedDatabaseCorruption.getState(),
};

/**
 * The wrapper for a page that keeps nothing but files: the corruption dialog
 * with the file store's reset, and the reload banner. It takes no
 * configuration, so a route that exports `metadata` can render it as it is.
 */
export function FileStorePageWrapper({ children }: { children: ReactNode }) {
  const corruption = useDatabaseCorruption(SHARED_DATABASE_HANDLERS);
  return (
    <PageWithStorageFaults corruption={corruption} ownReset={null}>
      {children}
    </PageWithStorageFaults>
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
