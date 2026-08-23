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

export function encodeShareUrl(data: ShareData): string {
  const json = JSON.stringify(data);
  const encoded = btoa(unescape(encodeURIComponent(json)));
  return `${window.location.origin}${window.location.pathname}#share=${encoded}`;
}

export function decodeShareUrl(hash: string): ShareData | null {
  if (!hash.startsWith("#share=")) return null;
  try {
    const encoded = hash.slice(7);
    const json = decodeURIComponent(escape(atob(encoded)));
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
