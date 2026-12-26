/**
 * How large an image a ROM file may describe.
 *
 * An Intel HEX or S-record file gives addresses, and the image is everything
 * between its lowest and its highest: two records a megabyte apart are a
 * megabyte, whatever the file's own size. A reader refuses past a limit, in
 * these words.
 *
 * @module core/lib/rom/imageSize
 */

import { formatFileSize } from "@/core/lib/utils/formatting";

/** The largest image a reader takes, unless whoever reads says otherwise. */
export const MAX_IMAGE_BYTES = 16 * 1024 * 1024;

/** What a reader says of a file whose data would come to more than it takes. */
export function dataTooLargeMessage(bytes: number, maxBytes: number = MAX_IMAGE_BYTES): string {
  return `Data too large: ${bytes.toLocaleString("en-US")} bytes is over the ${formatFileSize(maxBytes)} limit`;
}
