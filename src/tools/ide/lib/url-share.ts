/**
 * URL-based code sharing: the program in the URL hash.
 *
 * What is shared is JSON({source, machineId, cpu, syntax}), with
 * `mode: "basic"` and `basicSource` added when the program is a BASIC one.
 *
 * A link made now is `#share=2:<base64url(deflate(JSON))>`: versioned,
 * compressed and URL-safe, as the other tools' links are, and measured before
 * it is handed over. Every link made before is `#share=<base64(JSON)>`, with
 * no version and no limit to its length, and is still read: plain base64
 * holds no colon, so the one cannot be taken for the other.
 */

import { base64ToUtf8 } from "@/core/lib/encoding/base64";
import {
  base64urlDecode,
  base64urlEncode,
  compressData,
  decompressData,
  getUrlLengthStatus,
  MAX_COMPRESSED_SHARE_BYTES,
  type UrlLengthStatus,
} from "@/core/lib/storage/sharingUtils";

/** What follows `#share=` in a link made now: the version of what comes after it. */
const VERSION_PREFIX = "2:";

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

/** A link, and whether it can be sent. */
export interface ShareLink {
  url: string;
  /** How comfortably it fits: browsers, chats and mail differ on how long a link they carry. */
  status: UrlLengthStatus;
  /** Too long to arrive whole, or more than a link is unpacked from: either way it would open as a damaged one. */
  tooBig: boolean;
}

/** A link to a program on this page, with how long it came out. */
export function shareLinkFor(data: ShareData): ShareLink {
  const compressed = compressData(new TextEncoder().encode(JSON.stringify(data)));
  const url = `${window.location.origin}${window.location.pathname}#share=${VERSION_PREFIX}${base64urlEncode(compressed)}`;
  const status = getUrlLengthStatus(url);
  return { url, status, tooBig: status === "error" || compressed.length > MAX_COMPRESSED_SHARE_BYTES };
}

export function encodeShareUrl(data: ShareData): string {
  return shareLinkFor(data).url;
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
    // Unpacked no further than a share may hold: a link is a thing anyone can make.
    const json = encoded.startsWith(VERSION_PREFIX)
      ? new TextDecoder().decode(decompressData(base64urlDecode(encoded.slice(VERSION_PREFIX.length))))
      : base64ToUtf8(encoded);
    const data = JSON.parse(json);
    if (!data || typeof data.source !== "string") return { kind: "damaged" };
    // A link is a BASIC one only when it carries the program to show for it.
    if (data.mode === "basic" && typeof data.basicSource === "string") return { kind: "share", data: data as ShareData };
    const assembly = { ...data };
    delete assembly.mode;
    delete assembly.basicSource;
    return { kind: "share", data: assembly as ShareData };
  } catch {
    // Not base64, not what a link is packed as, not UTF-8 or not JSON: the link did not arrive whole.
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
