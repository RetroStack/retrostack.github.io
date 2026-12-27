/**
 * A JEDEC file opened to look at.
 *
 * The output tabs show the design read from its fuses in place of the
 * compile of the source, read-only, until the source changes or the file is
 * closed. The source is never touched by it. The page's Open .jed entry and
 * the agent's gal_open_jedec both open a file here.
 *
 * @module tools/gal/lib/openedJedec
 */

import { designFromJedec } from "@/tools/gal/lib/compiler/jedecDesign";
import { JedecParseError, JEDEC_TOO_LARGE, MAX_JEDEC_CHARS, parseJedec } from "@/tools/gal/lib/compiler/jedecParse";
import type { CompileResult } from "@/tools/gal/lib/compiler/types";

export interface OpenedJedec {
  /** The file's name, as it was given. */
  name: string;
  /** The design its fuses program, as the views take a compiled one; its `jedecText` is the file as it is. */
  design: CompileResult;
  /** Whether the file sets the security fuse. */
  securityFuse: boolean;
  /** What is to be said of the file besides: that the checksum it states is not the sum of its fuses. */
  note: string | null;
}

const hex4 = (value: number) => value.toString(16).toUpperCase().padStart(4, "0");

/** Refuses a file by its size, before any of it is read. Throws a JedecParseError. */
export function assertJedecSize(bytes: number): void {
  if (bytes > MAX_JEDEC_CHARS) throw new JedecParseError(JEDEC_TOO_LARGE);
}

/** Opens a JEDEC file's text. Throws a JedecParseError that says what is wrong with the file. */
export function openJedec(name: string, text: string): OpenedJedec {
  const parsed = parseJedec(text);
  const stated = parsed.statedFuseChecksum;
  return {
    name,
    design: designFromJedec(parsed, text),
    securityFuse: parsed.securityFuse,
    note:
      stated !== undefined && stated !== parsed.fuseChecksum
        ? `The file states the fuse checksum ${hex4(stated)}, and its fuses sum to ${hex4(parsed.fuseChecksum)}: it was changed after it was written.`
        : null,
  };
}
