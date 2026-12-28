/**
 * The storage meter
 *
 * Two figures, deliberately. `navigator.storage.estimate()` reports the whole
 * origin - every IndexedDB store, the service worker's precache, localStorage -
 * so presenting the browser's number as "your files" would become a lie the
 * moment the precache grew. What the filesystem holds is counted exactly from
 * node metadata; what the browser has allowed is reported separately and
 * labelled as such.
 *
 * The browser half is absent in jsdom and in some WebKit builds, so it degrades
 * to the exact figure alone rather than to a fabricated ceiling.
 *
 * @module core/vfs/components/StorageMeter
 */

"use client";

import { useState } from "react";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { requestPersistence as askTheBrowser, type PersistenceAnswer } from "@/core/vfs/lib/persistence";
import type { VfsSpaceReport } from "@/core/vfs/lib/types";

export interface StorageMeterProps {
  /** Null while the first report is being read. */
  report: VfsSpaceReport | null;
  /** One line without the bar, for a dialog footer. */
  compact?: boolean;
  className?: string;
  /** The browser has agreed to keep the storage: read the report again. */
  onProtected?: () => void;
  /** Asks the browser to keep the site's storage. Injected by tests. */
  requestPersistence?: () => Promise<PersistenceAnswer>;
}

/** What came of asking, as the meter says it. */
const ANSWERS: Record<PersistenceAnswer, string> = {
  granted: "The browser will keep this site's storage.",
  refused: "The browser did not agree. It may once the site is installed or bookmarked, or has been used more.",
  unsupported: "This browser cannot be asked to keep a site's storage.",
};

/** Above this the bar warns; above the second, it alarms. */
const WARN_AT = 0.75;
const ALARM_AT = 0.9;

function fillColor(fraction: number): string {
  if (fraction >= ALARM_AT) return "bg-retro-pink";
  if (fraction >= WARN_AT) return "bg-retro-amber";
  return "bg-retro-cyan";
}

function countLabel(report: VfsSpaceReport): string {
  const files = `${report.fileCount} ${report.fileCount === 1 ? "file" : "files"}`;
  if (report.folderCount === 0) return files;
  const folders = `${report.folderCount} ${report.folderCount === 1 ? "folder" : "folders"}`;
  return `${files} in ${folders}`;
}

export function StorageMeter({ report, compact = false, className = "", onProtected, requestPersistence = askTheBrowser }: StorageMeterProps) {
  const [protection, setProtection] = useState<"idle" | "asking" | PersistenceAnswer>("idle");

  const protect = async () => {
    if (protection === "asking") return;
    setProtection("asking");
    const answer = await requestPersistence();
    setProtection(answer);
    if (answer === "granted") onProtected?.();
  };

  if (!report) {
    return (
      <div className={`text-xs text-gray-500 ${className}`} aria-busy="true">
        Measuring storage…
      </div>
    );
  }

  const used = formatFileSize(report.vfsBytes);
  const counts = countLabel(report);

  if (compact) {
    return (
      <div className={`text-xs text-gray-400 ${className}`}>
        <span className="text-retro-cyan">{used}</span> across {counts}
        {report.available !== null && (
          <span className="text-gray-500"> · {formatFileSize(report.available)} free</span>
        )}
      </div>
    );
  }

  // Without an estimate there is no ceiling to draw a bar against, so the bar
  // is omitted rather than shown full or empty, either of which would mislead.
  const fraction =
    report.quota !== null && report.quota > 0 && report.usage !== null
      ? Math.min(1, report.usage / report.quota)
      : null;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="text-gray-300">RetroStack files</span>
        <span className="text-retro-cyan tabular-nums">
          {used} <span className="text-gray-500">across {counts}</span>
        </span>
      </div>

      {fraction !== null && (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-retro-navy"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fraction * 100)}
          aria-label="Site storage used"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${fillColor(fraction)}`}
            style={{ width: `${Math.max(fraction * 100, 1)}%` }}
          />
        </div>
      )}

      <div className="flex items-baseline justify-between gap-3 text-xs text-gray-500">
        <span>Site storage</span>
        <span className="tabular-nums">
          {report.estimateAvailable && report.usage !== null && report.quota !== null ? (
            <>
              {formatFileSize(report.usage)} of about {formatFileSize(report.quota)}
              {report.persisted && <span className="text-retro-cyan"> · persisted</span>}
            </>
          ) : (
            "This browser does not report a storage limit"
          )}
        </span>
      </div>

      {/*
        The storage is the browser's to clear until it has promised not to.
        The site asks after the first save; this asks again, and says what
        the browser answered. A yes stays said after the report has caught up.
      */}
      {report.estimateAvailable && (!report.persisted || protection === "granted") && (
        <div className="flex flex-col items-start gap-1 text-xs text-gray-500">
          {!report.persisted && (
            <>
              <p>The browser may clear this when the device runs short of room.</p>
              <button
                type="button"
                onClick={() => void protect()}
                disabled={protection === "asking"}
                className="text-retro-cyan underline transition-colors hover:text-retro-pink disabled:opacity-60"
              >
                {protection === "asking" ? "Asking..." : "Protect from Eviction"}
              </button>
            </>
          )}
          <p role="status">{protection === "idle" || protection === "asking" ? "" : ANSWERS[protection]}</p>
        </div>
      )}
    </div>
  );
}
