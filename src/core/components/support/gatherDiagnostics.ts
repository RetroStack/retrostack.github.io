/**
 * This browser's diagnostics, with the two facts `collectDiagnostics` is
 * handed: how Files stores its files on this page, and whether the browser
 * has WebMCP, which is looked for only through the agent's bridge.
 *
 * @module core/components/support/gatherDiagnostics
 */
import { findModelContext } from "@/core/agent/lib/webmcp";
import { collectDiagnostics, type Diagnostics } from "@/core/lib/support/diagnostics";
import { getOpenFileSystem } from "@/core/vfs/lib/instance";

/** @param error what was thrown, where the diagnostics are of a failure */
export function gatherDiagnostics(error?: unknown): Promise<Diagnostics> {
  // Read and not opened: a page that failed, or whose storage failed, must not start it again to say so.
  const files = getOpenFileSystem();
  return collectDiagnostics({
    files: files ? (files.persistent ? "stored" : "session-only") : "not-open",
    webmcp: findModelContext() !== null,
    error,
  });
}
