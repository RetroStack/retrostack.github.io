/**
 * Identifiers
 *
 * `newId()` is a random version 4 UUID.
 *
 * `crypto.randomUUID` is the obvious source and is not always there: a
 * browser offers it only in a secure context, and the site served over plain
 * HTTP from another machine on a home network is not one. Everything that
 * made an id threw there, showing a toast included. `crypto.getRandomValues`
 * is available in both, so the id is built from that when it has to be.
 *
 * Reads `globalThis.crypto`, so worker bundles can import it.
 *
 * @module core/lib/id
 */

/** A new random id: a version 4 UUID, 36 characters, lower case. */
export function newId(): string {
  const source = globalThis.crypto;
  if (typeof source.randomUUID === "function") return source.randomUUID();

  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // the RFC 4122 variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
