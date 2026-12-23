/**
 * Downloads of bytes and of text
 *
 * Most downloads are one of two things: some bytes, or some text. These make
 * the Blob and hand it to `triggerDownload`, which is still the one place a
 * Blob goes to the browser.
 *
 * They are apart from `download.ts` so that a test which stands in for
 * `triggerDownload`, to see what would have been saved, sees these too.
 *
 * @module core/lib/downloadFile
 */
import { triggerDownload } from "@/core/lib/download";

/**
 * Bytes as a Blob.
 *
 * Copies them, and that is the point. A Blob made from the array's `.buffer`
 * looks like the same thing and is not: that is the whole buffer, whatever
 * part of it the array is a view of, so a selection of a ROM is written out
 * as the whole ROM. The multi-ROM export shipped that way once. The copy is
 * also what lets a plain `Uint8Array`, which may sit on a shared buffer, be a
 * Blob part.
 */
export function bytesToBlob(bytes: Uint8Array, type: string = "application/octet-stream"): Blob {
  return new Blob([new Uint8Array(bytes)], { type });
}

/** Hand bytes to the browser as a download named `filename`. */
export function downloadBytes(bytes: Uint8Array, filename: string, type?: string): void {
  triggerDownload(bytesToBlob(bytes, type), filename);
}

/** Hand text to the browser as a download named `filename`. */
export function downloadText(text: string, filename: string, type: string = "text/plain"): void {
  triggerDownload(new Blob([text], { type }), filename);
}
