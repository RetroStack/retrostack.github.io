/**
 * Files
 *
 * The one place every document in the app can be seen at once, whichever tool
 * made it. Two modes over the same panes: browsing a folder, and searching
 * across all of them - which is what makes "show me every character generator"
 * a question the app can answer rather than something the user has to remember
 * where they put.
 *
 * @module tools/files/views/Page
 */

"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { useToast } from "@/core/components/toast/useToast";
import { StorageMeter } from "@/core/vfs/components/StorageMeter";
import { VfsBrowserPanes } from "@/core/vfs/components/VfsBrowserPanes";
import { VfsFileList } from "@/core/vfs/components/VfsFileList";
import { useVfsBrowser } from "@/core/vfs/hooks/useVfsBrowser";
import { useFileSystem, useVfsSearch } from "@/core/vfs/hooks/useFileSystem";
import { useVfsSpace } from "@/core/vfs/hooks/useVfsSpace";
import { payloadToBlob } from "@/core/vfs/lib/blob";
import { triggerDownload } from "@/core/lib/download";
import { openHrefFor } from "@/core/vfs/lib/fileTypes";
import { isVfsError } from "@/core/vfs/lib/errors";
import { joinPath } from "@/core/vfs/lib/path";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import type { VfsNode } from "@/core/vfs/lib/types";
import { FileDetails } from "@/tools/files/views/components/FileDetails";
import { FilesSearchBar } from "@/tools/files/views/components/FilesSearchBar";
import { NameModal } from "@/tools/files/views/components/NameModal";

type NameModalMode = "new-folder" | "rename" | null;

export interface PageProps {
  /** Injected in tests. Production opens the shared filesystem. */
  fs?: FileSystem;
}

export function Page({ fs: provided }: PageProps = {}) {
  const router = useRouter();
  const { showToast } = useToast();
  const { fs, ready, error, retry } = useFileSystem(provided);
  const { report } = useVfsSpace(provided);

  const browser = useVfsBrowser({ fs: provided });
  const [query, setQuery] = useState("");
  const [typeId, setTypeId] = useState<string | null>(null);
  const [nameModal, setNameModal] = useState<NameModalMode>(null);
  const [pendingDelete, setPendingDelete] = useState<VfsNode | null>(null);

  const isSearching = query.trim().length > 0 || typeId !== null;
  const results = useVfsSearch(
    {
      name: query.trim() || undefined,
      typeIds: typeId ? [typeId] : undefined,
      sort: { field: "updatedAt", direction: "desc" },
      limit: 200,
    },
    fs ?? undefined,
  );

  const selected = browser.selected;

  const openInTool = useCallback(
    (node: VfsNode) => {
      const href = openHrefFor(node);
      if (!href) {
        showToast("No tool in the app opens this kind of file.", "info");
        return;
      }
      router.push(href);
    },
    [router, showToast],
  );

  const activate = useCallback(
    (node: VfsNode) => {
      if (node.kind === "folder") {
        browser.navigate(node.path);
        return;
      }
      openInTool(node);
    },
    [browser, openInTool],
  );

  const download = useCallback(async () => {
    if (!fs || selected?.kind !== "file") return;
    try {
      const file = await fs.readFile(selected.path);
      triggerDownload(payloadToBlob(file.payload), selected.name);
      showToast(`Downloaded ${selected.name}`, "success");
    } catch (cause) {
      showToast(messageFor(cause, "That file could not be read."), "error");
    }
  }, [fs, selected, showToast]);

  const submitName = useCallback(
    async (name: string) => {
      if (!fs) return;
      try {
        if (nameModal === "new-folder") {
          const path = joinPath(browser.path, name);
          await fs.createFolder(path);
          showToast(`Created ${name}`, "success");
        } else if (selected) {
          await fs.rename(selected.path, name);
          showToast(`Renamed to ${name}`, "success");
        }
        setNameModal(null);
      } catch (cause) {
        showToast(messageFor(cause, "That name could not be used."), "error");
      }
    },
    [fs, nameModal, browser.path, selected, showToast],
  );

  const confirmDelete = useCallback(async () => {
    if (!fs || !pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await fs.remove(target.path, { recursive: target.kind === "folder" });
      browser.select(null);
      showToast(`Deleted ${target.name}`, "success");
    } catch (cause) {
      showToast(messageFor(cause, "That could not be deleted."), "error");
    }
  }, [fs, pendingDelete, browser, showToast]);

  const setFlag = useCallback(
    async (change: "lock" | "pin") => {
      if (!fs || !selected) return;
      try {
        if (change === "lock") {
          await fs.setLocked(selected.path, !selected.locked);
          showToast(selected.locked ? "Unlocked" : "Locked", "success");
        } else {
          await fs.setUserMeta(selected.path, { isPinned: !selected.isPinned });
          showToast(selected.isPinned ? "Unpinned" : "Pinned", "success");
        }
      } catch (cause) {
        showToast(messageFor(cause, "That change could not be made."), "error");
      }
    },
    [fs, selected, showToast],
  );

  if (error) {
    return (
      <PageLayout title="Files" titleColor="cyan" backUrl="/tools" backText="Back to Tools">
        <div className="border-retro-grid/50 flex flex-col items-start gap-3 rounded-lg border p-6">
          <p className="text-retro-pink text-sm">{error.message}</p>
          <p className="text-sm text-gray-400">
            Private browsing and blocked site data both prevent the app from storing files.
          </p>
          <Button onClick={retry}>Try again</Button>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Files"
      titleColor="cyan"
      description="Everything the tools have saved, in one place."
      backUrl="/tools"
      backText="Back to Tools"
      containerSize="wide"
      headerActions={
        <Button onClick={() => setNameModal("new-folder")} disabled={!ready}>
          New folder
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <FilesSearchBar
          query={query}
          onQueryChange={setQuery}
          typeId={typeId}
          onTypeIdChange={setTypeId}
        />

        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="min-w-0 flex-1">
            {isSearching ? (
              <div className="border-retro-grid/50 overflow-hidden rounded-lg border">
                <p className="border-retro-grid/50 border-b px-3 py-2 text-xs text-gray-500">
                  {results.total === 1 ? "1 match" : `${results.total} matches`} across every folder
                </p>
                <VfsFileList
                  nodes={results.nodes}
                  selectedId={selected?.id ?? null}
                  onSelect={browser.select}
                  onActivate={activate}
                  emptyMessage="Nothing matches that search."
                  showPath
                />
              </div>
            ) : (
              <VfsBrowserPanes
                browser={browser}
                onActivateFile={openInTool}
                fs={provided}
                className="h-[32rem]"
              />
            )}
          </div>

          <aside aria-label="Selected item" className="flex w-full shrink-0 flex-col gap-4 lg:w-72">
            <FileDetails
              node={selected}
              onOpen={openInTool}
              onDownload={download}
              onRename={() => setNameModal("rename")}
              onDelete={() => setPendingDelete(selected)}
              onToggleLock={() => setFlag("lock")}
              onTogglePin={() => setFlag("pin")}
            />
            <div className="border-retro-grid/50 rounded-lg border p-3">
              <StorageMeter report={report} />
            </div>
          </aside>
        </div>
      </div>

      <NameModal
        isOpen={nameModal !== null}
        title={nameModal === "rename" ? "Rename" : "New folder"}
        confirmLabel={nameModal === "rename" ? "Rename" : "Create"}
        initialValue={nameModal === "rename" ? (selected?.name ?? "") : ""}
        onSubmit={submitName}
        onClose={() => setNameModal(null)}
      />

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title={pendingDelete?.kind === "folder" ? "Delete folder" : "Delete file"}
        message={
          pendingDelete?.kind === "folder"
            ? `Delete "${pendingDelete.name}" and everything inside it? This cannot be undone.`
            : `Delete "${pendingDelete?.name}"? This cannot be undone.`
        }
        confirmLabel="Delete"
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </PageLayout>
  );
}

/** A filesystem error already says what went wrong; anything else does not. */
function messageFor(cause: unknown, fallback: string): string {
  return isVfsError(cause) ? cause.message : fallback;
}
