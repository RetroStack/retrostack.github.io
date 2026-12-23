/**
 * Browser download helper
 *
 * The one place the app hands a Blob to the browser as a file download.
 * Firefox and Safari enforce two things Chrome does not: the anchor must be
 * in the document when it is clicked, and the object URL must outlive the
 * click - revoking it synchronously cancels the download. Every export path
 * calls this so the contract lives once; `download-sites.test.ts` keeps it
 * that way. `downloadFile.ts` builds the Blob for the two common cases, bytes
 * and text, and hands it here.
 *
 * @module core/lib/download
 */

/** Hand `blob` to the browser as a download named `filename`. */
export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
