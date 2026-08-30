/**
 * How much room is left
 *
 * `FileSystem.space()` does the counting; this keeps the answer current. It
 * refreshes on every change event rather than on a timer, because the only
 * thing that moves the number is a write, and a poll would either lag a save or
 * spin while nothing happens.
 *
 * @module core/vfs/hooks/useVfsSpace
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { useFileSystem } from "@/core/vfs/hooks/useFileSystem";
import type { VfsSpaceReport } from "@/core/vfs/lib/types";

export interface UseVfsSpaceResult {
  /** Null until the first report has been read. */
  report: VfsSpaceReport | null;
  refresh: () => void;
}

export function useVfsSpace(provided?: FileSystem): UseVfsSpaceResult {
  const { fs } = useFileSystem(provided);
  const [report, setReport] = useState<VfsSpaceReport | null>(null);

  // `space()` awaits navigator.storage.estimate(), so two changes in quick
  // succession can resolve out of order. Only the newest request may write.
  const latest = useRef(0);

  const read = useCallback(
    (filesystem: FileSystem) => {
      const ticket = (latest.current += 1);
      void filesystem.space().then((next) => {
        if (ticket === latest.current) setReport(next);
      });
    },
    [],
  );

  const refresh = useCallback(() => {
    if (fs) read(fs);
  }, [fs, read]);

  useEffect(() => {
    if (!fs) return;
    read(fs);
    return fs.subscribe(() => read(fs));
  }, [fs, read]);

  return { report, refresh };
}
