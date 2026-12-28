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

import { plainQuote } from "@/core/agent/lib/confirmText";
import { deleteNodeQuestion } from "@/tools/files/lib/deleteQuestion";
import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/layout/PageLayout";
import { ChangeTypeModal, type ChangeTypeModalProps } from "@/tools/files/views/components/ChangeTypeModal";
import { MoveModal } from "@/tools/files/views/components/MoveModal";
import { UploadModal } from "@/tools/files/views/components/UploadModal";
import { StorageFallbackNotice } from "@/core/library/components/StorageFallbackNotice";
import { Button } from "@/core/components/Button";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { useToast } from "@/core/components/toast/useToast";
import { StorageMeter } from "@/core/vfs/components/StorageMeter";
import { VfsBrowserPanes } from "@/core/vfs/components/VfsBrowserPanes";
import { VfsFileList } from "@/core/vfs/components/VfsFileList";
import { useVfsBrowser } from "@/core/vfs/hooks/useVfsBrowser";
import { useFileSystem, useVfsSearch } from "@/core/vfs/hooks/useFileSystem";
import { useVfsSpace } from "@/core/vfs/hooks/useVfsSpace";
import { openActionFor } from "@/core/vfs/lib/fileTypes";
import { failureText } from "@/tools/files/lib/failures";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createFilesActions, FILES_REASONS, typeChoicesFor } from "@/tools/files/lib/actions";
import { useFilesAgentTools } from "@/tools/files/views/useFilesAgentTools";
import type { VfsNode } from "@/core/vfs/lib/types";
import { FileDetails } from "@/tools/files/views/components/FileDetails";
import { FilesSearchBar } from "@/tools/files/views/components/FilesSearchBar";
import { NameModal } from "@/tools/files/views/components/NameModal";

type NameModalMode = "new-folder" | "rename" | null;

export interface PageProps {
  /** Injected in tests. Production opens the shared filesystem. */
  fs?: FileSystem;
}

/** How many search matches are listed at once, and how many more each "Show more" adds. */
const SEARCH_PAGE_SIZE = 200;

export function Page({ fs: provided }: PageProps = {}) {
  const router = useRouter();
  const { showToast } = useToast();
  const { fs, ready, error, retry } = useFileSystem(provided);
  const { report, refresh: refreshSpace } = useVfsSpace(provided);

  const browser = useVfsBrowser({ fs: provided });
  const [query, setQuery] = useState("");
  const [typeId, setTypeId] = useState<string | null>(null);
  const [nameModal, setNameModal] = useState<NameModalMode>(null);
  const [pendingDelete, setPendingDelete] = useState<VfsNode | null>(null);
  const [typeTarget, setTypeTarget] = useState<ChangeTypeModalProps["target"]>(null);
  const [uploading, setUploading] = useState(false);
  const [moving, setMoving] = useState<VfsNode | null>(null);

  const isSearching = query.trim().length > 0 || typeId !== null;
  /*
   * How many matches are listed. A search with more said "250 matches" over a
   * list of 200, with no word that the list was cut and no way to the rest.
   * "Show more" moves the limit on, and a new search starts from the top
   * (previous-value pattern, during render).
   */
  const [searchLimit, setSearchLimit] = useState(SEARCH_PAGE_SIZE);
  const searched = `${query.trim()}|${typeId ?? ""}`;
  const [limitFor, setLimitFor] = useState(searched);
  if (limitFor !== searched) {
    setLimitFor(searched);
    setSearchLimit(SEARCH_PAGE_SIZE);
  }
  const results = useVfsSearch(
    {
      name: query.trim() || undefined,
      typeIds: typeId ? [typeId] : undefined,
      sort: { field: "updatedAt", direction: "desc" },
      limit: searchLimit,
    },
    fs ?? undefined,
  );

  const selected = browser.selected;

  const actions = useMemo(() => (fs ? createFilesActions(fs, (message) => showToast(message, "success")) : null), [fs, showToast]);

  // The details button: Open, or "Go to <tool>" for a tool that does not load files.
  const openInTool = useCallback(
    (node: VfsNode) => {
      const action = openActionFor(node);
      if (!action) {
        showToast(FILES_REASONS.noOpener, "info");
        return;
      }
      router.push(action.href);
    },
    [router, showToast],
  );

  // Opening the file itself, by a double click or Enter. Where its tool would not
  // load it, going there would look like an open that lost the file: stay and say why.
  const openFile = useCallback(
    (node: VfsNode) => {
      const action = openActionFor(node);
      if (action?.note) {
        showToast(action.note, "info");
        return;
      }
      openInTool(node);
    },
    [openInTool, showToast],
  );

  const activate = useCallback(
    (node: VfsNode) => {
      if (node.kind === "folder") {
        browser.navigate(node.path);
        return;
      }
      openFile(node);
    },
    [browser, openFile],
  );

  const download = useCallback(async () => {
    if (!actions || !selected) return;
    try {
      await actions.download(selected);
    } catch (cause) {
      showToast(failureText(cause, selected.kind === "file" ? "That file could not be read." : "That folder could not be read.", `download "${selected.path}"`), "error");
    }
  }, [actions, selected, showToast]);

  const downloadAll = useCallback(async () => {
    if (!actions) return;
    try {
      await actions.downloadAll();
    } catch (cause) {
      showToast(failureText(cause, "The files could not be read.", "download everything in Files"), "error");
    }
  }, [actions, showToast]);

  const submitName = useCallback(
    async (name: string) => {
      if (!actions) return;
      try {
        if (nameModal === "new-folder") await actions.createFolder(browser.path, name);
        else if (selected) await actions.rename(selected, name);
        setNameModal(null);
      } catch (cause) {
        showToast(failureText(cause, "That name could not be used.", nameModal === "new-folder" ? `create "${name}" in "${browser.path}"` : `rename "${selected?.path}" to "${name}"`), "error");
      }
    },
    [actions, nameModal, browser.path, selected, showToast],
  );

  const confirmDelete = useCallback(async () => {
    if (!actions || !pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await actions.remove(target);
      browser.select(null);
    } catch (cause) {
      showToast(failureText(cause, "That could not be deleted.", `delete "${target.path}"`), "error");
    }
  }, [actions, pendingDelete, browser, showToast]);

  const submitMove = useCallback(
    async (folderPath: string) => {
      if (!actions || !moving) return;
      const target = moving;
      setMoving(null);
      try {
        await actions.move(target, folderPath);
      } catch (cause) {
        showToast(failureText(cause, "That could not be moved.", `move "${target.path}" to "${folderPath}"`), "error");
      }
    },
    [actions, moving, showToast],
  );

  const duplicate = useCallback(async () => {
    if (!actions || !selected) return;
    try {
      await actions.duplicate(selected);
    } catch (cause) {
      showToast(failureText(cause, "That could not be duplicated.", `duplicate "${selected.path}"`), "error");
    }
  }, [actions, selected, showToast]);

  // Change Type: the types offered are those that hold what the file holds, which is read from the file.
  const askForType = useCallback(async () => {
    if (!fs || selected?.kind !== "file") return;
    try {
      const { payload } = await fs.readFile(selected.path);
      setTypeTarget({ node: selected, typeIds: typeChoicesFor(payload.encoding).map((type) => type.id) });
    } catch (cause) {
      showToast(failureText(cause, "That file could not be read.", `read "${selected.path}"`), "error");
    }
  }, [fs, selected, showToast]);

  const submitType = useCallback(
    async (typeId: string) => {
      const target = typeTarget?.node;
      if (!actions || !target) return;
      setTypeTarget(null);
      try {
        await actions.changeType(target, typeId);
      } catch (cause) {
        showToast(failureText(cause, "That type could not be set.", `change the type of "${target.path}"`), "error");
      }
    },
    [actions, typeTarget, showToast],
  );

  const setFlag = useCallback(
    async (change: "lock" | "pin") => {
      if (!actions || !selected) return;
      try {
        if (change === "lock") await actions.setLocked(selected, !selected.locked);
        else await actions.setPinned(selected, !selected.isPinned);
      } catch (cause) {
        showToast(failureText(cause, "That change could not be made.", `${change} "${selected.path}"`), "error");
      }
    },
    [actions, selected, showToast],
  );

  useFilesAgentTools({
    fs,
    ready,
    error: error?.message ?? null,
    actions,
    browser,
    setQuery,
    setTypeId,
    isSearching,
    push: router.push,
  });

  if (error) {
    return (
      <PageLayout title="Files" titleColor="cyan" backUrl="/tools" backText="Back to Tools">
        <div className="border-retro-grid/50 flex flex-col items-start gap-3 rounded-lg border p-6">
          <p className="text-retro-pink text-sm">{error.message}</p>
          <Button onClick={retry}>Try Again</Button>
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
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={downloadAll} disabled={!ready} title="Every file in Files, in its folders, as one .zip">
            Download Everything
          </Button>
          <Button variant="violet" onClick={() => setUploading(true)} disabled={!ready}>
            Upload
          </Button>
          <Button onClick={() => setNameModal("new-folder")} disabled={!ready}>
            New Folder
          </Button>
        </div>
      }
    >
      {/* A browser with no IndexedDB is given a store for the visit: what is saved here is gone with the tab. */}
      <StorageFallbackNotice backend={fs && !fs.persistent ? "memory" : null} itemsLabel="files" />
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
                {results.nodes.length < results.total && (
                  <div className="border-retro-grid/50 flex flex-wrap items-center gap-3 border-t px-3 py-2">
                    <p className="text-xs text-gray-500" role="status">
                      Showing {results.nodes.length} of {results.total}.
                    </p>
                    <Button variant="ghost" size="sm" onClick={() => setSearchLimit((limit) => limit + SEARCH_PAGE_SIZE)}>
                      Show More
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <VfsBrowserPanes
                browser={browser}
                onActivateFile={openFile}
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
              onMove={() => setMoving(selected)}
              onDuplicate={duplicate}
              onChangeType={askForType}
              onDelete={() => setPendingDelete(selected)}
              onToggleLock={() => setFlag("lock")}
              onTogglePin={() => setFlag("pin")}
            />
            <div className="border-retro-grid/50 rounded-lg border p-3">
              <StorageMeter report={report} onProtected={refreshSpace} />
            </div>
          </aside>
        </div>
      </div>

      <NameModal
        isOpen={nameModal !== null}
        title={nameModal === "rename" ? "Rename" : "New Folder"}
        confirmLabel={nameModal === "rename" ? "Rename" : "Create"}
        initialValue={nameModal === "rename" ? (selected?.name ?? "") : ""}
        onSubmit={submitName}
        onClose={() => setNameModal(null)}
      />

      <ChangeTypeModal target={typeTarget} onSubmit={submitType} onClose={() => setTypeTarget(null)} />

      {fs && <MoveModal node={moving} fs={fs} onSubmit={submitMove} onClose={() => setMoving(null)} />}

      {actions && <UploadModal isOpen={uploading} folder={browser.path} onUpload={actions.upload} onClose={() => setUploading(false)} />}

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        {...deleteNodeQuestion({ name: pendingDelete?.name ?? "", kind: pendingDelete?.kind }, plainQuote)}
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </PageLayout>
  );
}
