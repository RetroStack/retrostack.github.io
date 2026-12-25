/**
 * The documents opened lately that the library still holds.
 *
 * The editor writes down each document it opens; the list is of ids, so one
 * deleted since is passed over and one renamed is shown by its name now.
 *
 * @module tools/binary-editor/hooks/useRecentDocuments
 */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createLogger } from "@/core/lib/log";
import type { RecentFile } from "@/tools/binary-editor/lib/storage/interfaces";
import { settingsStorage as defaultStorage } from "@/tools/binary-editor/lib/storage/settings";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

const log = createLogger("binary-editor");

export interface UseRecentDocumentsOptions {
  /** Where the list is kept; the editor's settings unless given. */
  storage?: { getRecentFiles(): Promise<RecentFile[]>; clearRecentFiles(): Promise<void> };
}

export interface UseRecentDocumentsResult {
  /** The library's documents that were opened lately, most recent first. */
  recent: SerializedBinaryDocument[];
  /** Forget the list. */
  clear: () => Promise<void>;
}

export function useRecentDocuments(documents: readonly SerializedBinaryDocument[], options?: UseRecentDocumentsOptions): UseRecentDocumentsResult {
  const storage = options?.storage ?? defaultStorage;
  const [opened, setOpened] = useState<RecentFile[]>([]);

  useEffect(() => {
    let superseded = false;
    storage.getRecentFiles().then(
      (files) => {
        if (!superseded) setOpened(files);
      },
      // The list is a convenience: without it the library is as it was.
      (error: unknown) => log.warn("the recently opened documents could not be read:", error),
    );
    return () => {
      superseded = true;
    };
  }, [storage]);

  const recent = useMemo(() => {
    const byId = new Map(documents.map((doc) => [doc.metadata.id, doc]));
    return opened.flatMap((file) => byId.get(file.id) ?? []);
  }, [documents, opened]);

  const clear = useCallback(async () => {
    await storage.clearRecentFiles();
    setOpened([]);
  }, [storage]);

  return { recent, clear };
}
