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

export function decodeShareUrl(hash: string): ShareData | null {
  if (!hash.startsWith("#share=")) return null;
  try {
    const encoded = hash.slice(7);
    const json = base64ToUtf8(encoded);
    const data = JSON.parse(json);
    if (!data || typeof data.source !== "string") return null;
    // A link is a BASIC one only when it carries the program to show for it.
    if (data.mode === "basic" && typeof data.basicSource === "string") return data as ShareData;
    const assembly = { ...data };
    delete assembly.mode;
    delete assembly.basicSource;
    return assembly as ShareData;
  } catch {
    // Invalid share data
  }
  return null;
}

export function getShareDataFromUrl(): ShareData | null {
  if (typeof window === "undefined") return null;
  return decodeShareUrl(window.location.hash);
}
