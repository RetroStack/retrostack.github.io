/**
 * The JEDEC file as it leaves the page: the compile's own, or the same with
 * the security fuse set.
 *
 * The compile always writes `*G0`. A part programmed with `*G1` cannot be read
 * back, so the fuse is the user's to ask for, on the JEDEC tab or in an
 * agent's export, and the compile itself stays as it is.
 *
 * @module tools/gal/lib/jedecOutput
 */

import { formatJedec } from "@/tools/gal/lib/compiler/jedec";
import type { CompileResult } from "@/tools/gal/lib/compiler/types";

export interface JedecOutput {
  text: string;
  fuseChecksum: number;
  /** Of this text: it differs from the compile's when the security fuse is set. */
  fileChecksum: number;
}

/** The file for a compiled design. Without the fuse it is the compile's own text, to the byte. */
export function jedecOutput(result: CompileResult, securityFuse: boolean): JedecOutput {
  if (!securityFuse) return { text: result.jedecText, fuseChecksum: result.fuseChecksum, fileChecksum: result.fileChecksum };
  return formatJedec(result.galType, result.jedec, true);
}
