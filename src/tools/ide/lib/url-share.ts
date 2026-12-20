/**
 * URL-based code sharing using base64-encoded data in the URL hash.
 *
 * Format: #share=<base64(JSON({source, machineId, cpu, syntax}))>, with
 * `mode: "basic"` and `basicSource` added when the program is a BASIC one.
 */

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

/** UTF-8 text to base64: `btoa` only accepts Latin-1, so the text is encoded to bytes first. */
function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function decodeBase64Utf8(encoded: string): string {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeShareUrl(data: ShareData): string {
  const encoded = encodeBase64Utf8(JSON.stringify(data));
  return `${window.location.origin}${window.location.pathname}#share=${encoded}`;
}

export function decodeShareUrl(hash: string): ShareData | null {
  if (!hash.startsWith("#share=")) return null;
  try {
    const encoded = hash.slice(7);
    const json = decodeBase64Utf8(encoded);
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
