/**
 * URL-based code sharing using base64-encoded compressed data in the URL hash.
 *
 * Format: #share=<base64(JSON({source, machineId, cpu, syntax}))>
 *
 * For small programs (<6KB source), encodes directly in URL.
 * For larger programs, shows a copyable link.
 */

export interface ShareData {
  source: string;
  machineId: string;
  cpu: string;
  syntax: string;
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
    if (data && typeof data.source === "string") return data as ShareData;
  } catch {
    // Invalid share data
  }
  return null;
}

export function getShareDataFromUrl(): ShareData | null {
  if (typeof window === "undefined") return null;
  return decodeShareUrl(window.location.hash);
}
