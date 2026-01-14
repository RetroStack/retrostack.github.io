/**
 * Binary Editor Library
 *
 * Component for browsing and managing saved ROM documents.
 * Features:
 * - List saved documents
 * - Open, rename, delete documents
 * - Sort and filter
 * - Recent files
 * - Storage usage
 *
 * @module components/binary-editor/library/BinaryEditorLibrary
 */
"use client";

import { useState, useEffect, useCallback, memo } from "react";
import { useRouter } from "next/navigation";
import { formatFileSize, formatRelativeTime } from "@/lib/binary-editor/utils/formatting";
import {
  listDocuments,
  deleteDocument,
  getRecentFiles,
  clearRecentFiles,
  type DocumentStorageResult,
  type RecentFile,
} from "@/lib/binary-editor/storage/storage";
import { useToast } from "@/hooks/useToast";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/**
 * Props for BinaryEditorLibrary
 */
export interface BinaryEditorLibraryProps {
  /** Callback when document is selected */
  onSelectDocument: (id: string) => void;
  /** Whether to show as modal/sidebar */
  variant?: "full" | "compact";
  /** Close callback for modal */
  onClose?: () => void;
}

/**
 * Sort options
 */
type SortBy = "updated" | "name" | "size";

/**
 * Document card component
 */
interface DocumentCardProps {
  document: DocumentStorageResult;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}

const DocumentCard = memo(function DocumentCard({
  document,
  onOpen,
  onDelete,
}: DocumentCardProps) {
  return (
    <div className="group flex items-center justify-between p-3 rounded-lg bg-retro-dark border border-retro-grid/30 hover:border-retro-cyan/50 transition-colors">
      <div
        className="flex-1 min-w-0 cursor-pointer"
        onClick={() => onOpen(document.id)}
      >
        <div className="flex items-center gap-2">
          <svg
            className="w-5 h-5 text-retro-pink flex-shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"
            />
          </svg>
          <div className="min-w-0">
            <h4 className="text-white font-medium truncate">{document.name}</h4>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>{formatFileSize(document.size)}</span>
              <span>•</span>
              <span>{formatRelativeTime(new Date(document.updatedAt).getTime())}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={() => onOpen(document.id)}
          className="p-2 text-gray-400 hover:text-retro-cyan transition-colors"
          title="Open"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
        </button>
        <button
          onClick={() => onDelete(document.id)}
          className="p-2 text-gray-400 hover:text-red-400 transition-colors"
          title="Delete"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        </button>
      </div>
    </div>
  );
});

/**
 * Recent file item component
 */
interface RecentFileItemProps {
  file: RecentFile;
  onOpen: (id: string) => void;
}

const RecentFileItem = memo(function RecentFileItem({
  file,
  onOpen,
}: RecentFileItemProps) {
  return (
    <button
      onClick={() => onOpen(file.id)}
      className="flex items-center gap-2 px-3 py-2 rounded hover:bg-retro-grid/20 transition-colors text-left w-full"
    >
      <svg
        className="w-4 h-4 text-gray-500 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span className="text-sm text-gray-300 truncate">{file.name}</span>
      <span className="text-xs text-gray-500 flex-shrink-0">
        {formatRelativeTime(new Date(file.openedAt).getTime())}
      </span>
    </button>
  );
});

/**
 * Empty state component
 */
function EmptyState({ onOpenFile }: { onOpenFile: () => void }) {
  return (
    <div className="text-center py-12">
      <svg
        className="w-16 h-16 mx-auto text-gray-600 mb-4"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
        />
      </svg>
      <h3 className="text-lg font-medium text-white mb-2">No saved documents</h3>
      <p className="text-gray-400 mb-4">
        Open a ROM file to get started
      </p>
      <Button variant="pink" onClick={onOpenFile}>
        Open File
      </Button>
    </div>
  );
}

/**
 * BinaryEditorLibrary Component
 */
export function BinaryEditorLibrary({
  onSelectDocument,
  variant = "full",
  onClose,
}: BinaryEditorLibraryProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [documents, setDocuments] = useState<DocumentStorageResult[]>([]);
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortBy, setSortBy] = useState<SortBy>("updated");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Load documents and recent files
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [docs, recent] = await Promise.all([
        listDocuments(),
        Promise.resolve(getRecentFiles()),
      ]);
      setDocuments(docs);
      setRecentFiles(recent);
    } catch (error) {
      console.error("Failed to load documents:", error);
      showToast("Failed to load documents", "error");
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Sort documents
  const sortedDocuments = [...documents].sort((a, b) => {
    switch (sortBy) {
      case "name":
        return a.name.localeCompare(b.name);
      case "size":
        return b.size - a.size;
      case "updated":
      default:
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    }
  });

  // Handle open document
  const handleOpen = useCallback(
    (id: string) => {
      onSelectDocument(id);
      router.push(`/tools/binary-rom-editor/edit?id=${id}`);
    },
    [onSelectDocument, router]
  );

  // Handle delete document
  const handleDelete = useCallback(async () => {
    if (!deleteId) return;

    try {
      await deleteDocument(deleteId);
      setDocuments((prev) => prev.filter((d) => d.id !== deleteId));
      showToast("Document deleted", "success");
    } catch (error) {
      console.error("Failed to delete document:", error);
      showToast("Failed to delete document", "error");
    } finally {
      setDeleteId(null);
    }
  }, [deleteId, showToast]);

  // Handle clear recent files
  const handleClearRecent = useCallback(() => {
    clearRecentFiles();
    setRecentFiles([]);
    showToast("Recent files cleared", "success");
  }, [showToast]);

  // Handle open file picker
  const handleOpenFile = useCallback(() => {
    router.push("/tools/binary-rom-editor");
  }, [router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <svg
          className="animate-spin h-8 w-8 text-retro-cyan"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      </div>
    );
  }

  if (variant === "compact") {
    // Compact sidebar view
    return (
      <div className="flex flex-col h-full bg-retro-navy">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-retro-grid/30">
          <h3 className="text-sm font-medium text-white">Library</h3>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 text-gray-400 hover:text-white transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Documents list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {documents.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              No saved documents
            </div>
          ) : (
            sortedDocuments.map((doc) => (
              <button
                key={doc.id}
                onClick={() => handleOpen(doc.id)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-retro-grid/20 transition-colors text-left"
              >
                <svg className="w-4 h-4 text-retro-pink flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7" />
                </svg>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-white truncate">{doc.name}</div>
                  <div className="text-xs text-gray-500">{formatFileSize(doc.size)}</div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Recent files */}
        {recentFiles.length > 0 && (
          <div className="border-t border-retro-grid/30">
            <div className="px-3 py-2 flex items-center justify-between">
              <span className="text-xs text-gray-400 uppercase tracking-wider">Recent</span>
              <button
                onClick={handleClearRecent}
                className="text-xs text-gray-500 hover:text-white"
              >
                Clear
              </button>
            </div>
            <div className="px-1 pb-2">
              {recentFiles.slice(0, 5).map((file) => (
                <RecentFileItem key={file.id} file={file} onOpen={handleOpen} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full page view
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Your Documents</h2>
          <p className="text-sm text-gray-400">
            {documents.length} saved document{documents.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Sort options */}
        {documents.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              className="bg-retro-dark border border-retro-grid/50 rounded px-2 py-1 text-sm text-white focus:outline-none focus:border-retro-cyan"
            >
              <option value="updated">Last Modified</option>
              <option value="name">Name</option>
              <option value="size">Size</option>
            </select>
          </div>
        )}
      </div>

      {/* Documents grid */}
      {documents.length === 0 ? (
        <EmptyState onOpenFile={handleOpenFile} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sortedDocuments.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              onOpen={handleOpen}
              onDelete={setDeleteId}
            />
          ))}
        </div>
      )}

      {/* Recent files section */}
      {recentFiles.length > 0 && (
        <div className="pt-6 border-t border-retro-grid/30">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-white">Recent Files</h3>
            <button
              onClick={handleClearRecent}
              className="text-sm text-gray-400 hover:text-white transition-colors"
            >
              Clear Recent
            </button>
          </div>
          <div className="space-y-1">
            {recentFiles.map((file) => (
              <RecentFileItem key={file.id} file={file} onOpen={handleOpen} />
            ))}
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Document"
        message="Are you sure you want to delete this document? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
        variant="danger"
      />
    </div>
  );
}

export default BinaryEditorLibrary;
