/**
 * URL-based code sharing using base64-encoded data in the URL hash.
 *
 * Format: #share=<base64(JSON({source, machineId, cpu, syntax}))>, with
 * `mode: "basic"` and `basicSource` added when the program is a BASIC one.
 */

import { base64ToUtf8, utf8ToBase64 } from "@/core/lib/encoding/base64";

export interface ShareData {
  /** The assembly program. Empty in a link to a BASIC program. */
  source: string;
  machineId: string;
  cpu: string;
  syntax: string;
  /** Present, with `basicSource`, when the link is to a BASIC program. Absent in every link made before. */
  mode?: "basic";
  basicSource?: string;
}

export function encodeShareUrl(data: ShareData): string {
  const encoded = utf8ToBase64(JSON.stringify(data));
  return `${window.location.origin}${window.location.pathname}#share=${encoded}`;
}

/**
 * What a hash holds: no share link, a link whose program was read, or a link
 * that will not decode. The last is not the first: a link cut short on its
 * way (pasted through something that truncates, wrapped by a mail client)
 * was tried, and whoever followed it is owed a word that it failed.
 */
export type ShareReading = { kind: "none" } | { kind: "share"; data: ShareData } | { kind: "damaged" };

/** What is said of a link that will not decode, wherever one is met. */
export const DAMAGED_SHARE_LINK = "This share link is damaged or incomplete.";

export function readShareHash(hash: string): ShareReading {
  if (!hash.startsWith("#share=")) return { kind: "none" };
  try {
    const encoded = hash.slice(7);
    const json = base64ToUtf8(encoded);
    const data = JSON.parse(json);
    if (!data || typeof data.source !== "string") return { kind: "damaged" };
    // A link is a BASIC one only when it carries the program to show for it.
    if (data.mode === "basic" && typeof data.basicSource === "string") return { kind: "share", data: data as ShareData };
    const assembly = { ...data };
    delete assembly.mode;
    delete assembly.basicSource;
    return { kind: "share", data: assembly as ShareData };
  } catch {
    // Not base64, not UTF-8 or not JSON: the link did not arrive whole.
    return { kind: "damaged" };
  }
}

/** A link's program, or null where the hash holds none that can be read. `readShareHash` says which. */
export function decodeShareUrl(hash: string): ShareData | null {
  const reading = readShareHash(hash);
  return reading.kind === "share" ? reading.data : null;
}

/** What the page's own address holds. */
export function readShareFromUrl(): ShareReading {
  if (typeof window === "undefined") return { kind: "none" };
  return readShareHash(window.location.hash);
}
