/**
 * A character set as a file
 *
 * The payload is the **ROM itself**, not an envelope around it. A `.chr` in the
 * filesystem is the bytes a real character generator holds, so it downloads as
 * a usable ROM and the binary editor can open it without unwrapping anything.
 * Everything else about the set is filesystem metadata:
 *
 * | Character set        | Filesystem                                  |
 * |----------------------|---------------------------------------------|
 * | `metadata.id`        | the node's id                               |
 * | `metadata.name`      | the file's name                             |
 * | `binaryData`         | the payload, as bytes rather than base64    |
 * | width, height, …     | facets, so the library filters on the index |
 * | description, config  | meta, read only when a set is opened        |
 * | `isPinned`, `tags`   | the node's own user-owned fields            |
 * | `isLocked`           | the node's lock, read only                  |
 * | `notes`              | the node's notes                            |
 * | `isBuiltIn`          | `readOnly` / `origin`                       |
 *
 * Pure, so the mapping is testable without a filesystem, and so the one place
 * that decides what is a facet and what is meta can be read in full.
 *
 * @module tools/character-editor/lib/storage/vfsMapping
 */

import type {
  CharacterSetConfig,
  CharacterSetMetadata,
  CharacterSetNote,
  CharacterSetOrigin,
  SerializedCharacterSet,
} from "@/core/lib/rom/types";
import { bytesPerCharacter, createDefaultConfig } from "@/core/lib/rom/types";
import { stripExtension, toValidName } from "@/core/vfs/lib/path";
import type { VfsFacets, VfsMeta, VfsNode, VfsNote, VfsPayload } from "@/core/vfs/lib/types";

/** The type every character set is stored under. */
export const CHARACTER_SET_TYPE_ID = "character-rom";
export const CHARACTER_SET_TOOL_ID = "character-editor";
export const CHARACTER_SET_EXTENSION = "chr";

/**
 * The bulky half, kept out of the index and read only when a set is opened.
 *
 * The read side's shape. `metaFor` hands the filesystem a plain record, which
 * is what `VfsWriteOptions.meta` takes.
 */
export interface CharacterSetMeta {
  description: string;
  config: CharacterSetConfig;
  copiedFromId?: string;
  copiedFromName?: string;
}

/**
 * The scalars the library filters and sorts on.
 *
 * Nine of the sixteen a node may carry. `characterCount` is derived rather
 * than stored on the set, but the library sorts by it, and recomputing it per
 * card would mean decoding every ROM on the page.
 */
export function facetsFor(set: SerializedCharacterSet): VfsFacets {
  const { metadata, config } = set;
  const facets: Record<string, string | number> = {
    width: config.width,
    height: config.height,
    characterCount: characterCountOf(set),
  };

  // Empty strings are omitted rather than stored: a facet bucket keyed on ""
  // would collect every set that never named a manufacturer.
  addIfSet(facets, "manufacturer", metadata.manufacturer);
  addIfSet(facets, "system", metadata.system);
  addIfSet(facets, "chip", metadata.chip);
  addIfSet(facets, "locale", metadata.locale);
  addIfSet(facets, "source", metadata.source);
  addIfSet(facets, "origin", metadata.origin ?? "");

  return facets;
}

export function metaFor(set: SerializedCharacterSet): Record<string, unknown> {
  const meta: CharacterSetMeta = {
    description: set.metadata.description,
    config: set.config,
  };
  if (set.metadata.copiedFromId) meta.copiedFromId = set.metadata.copiedFromId;
  if (set.metadata.copiedFromName) meta.copiedFromName = set.metadata.copiedFromName;
  return { ...meta };
}

/** The ROM bytes, decoded from the base64 the tool works in. */
export function payloadFor(set: SerializedCharacterSet): VfsPayload {
  return { encoding: "bytes", data: base64ToBytes(set.binaryData) };
}

/**
 * The file name a set is saved under.
 *
 * A set's name is free text and can come from a share link, so whatever a file
 * name cannot hold is replaced rather than refused.
 */
export function fileNameFor(name: string): string {
  const safe = toValidName(name, "Untitled");
  return safe.toLowerCase().endsWith(`.${CHARACTER_SET_EXTENSION}`)
    ? safe
    : `${safe}.${CHARACTER_SET_EXTENSION}`;
}

/** The display name of a file, which is its name without the extension. */
export function displayNameOf(node: VfsNode): string {
  return stripExtension(node.name, CHARACTER_SET_EXTENSION);
}

/**
 * Put a set back together from what the filesystem holds.
 *
 * The node is authoritative for identity, name, timestamps and the user-owned
 * fields; meta supplies the config that the facets only summarise.
 */
export function toSerialized(
  node: VfsNode,
  meta: VfsMeta,
  bytes: Uint8Array,
): SerializedCharacterSet {
  const stored = meta.meta as Partial<CharacterSetMeta>;
  const config = stored.config ?? configFromFacets(node.facets);

  const metadata: CharacterSetMetadata = {
    id: node.id,
    name: displayNameOf(node),
    description: stored.description ?? "",
    source: facetString(node.facets, "source"),
    manufacturer: facetString(node.facets, "manufacturer"),
    system: facetString(node.facets, "system"),
    chip: facetString(node.facets, "chip"),
    locale: facetString(node.facets, "locale"),
    createdAt: node.createdAt,
    updatedAt: node.updatedAt,
    isBuiltIn: node.readOnly,
    isPinned: node.isPinned,
    notes: meta.notes.map(toCharacterSetNote),
    tags: [...node.tags],
  };

  if (node.locked) metadata.isLocked = true;
  if (node.builtinVersion > 0) metadata.builtInVersion = node.builtinVersion;
  const origin = facetString(node.facets, "origin");
  if (origin) metadata.origin = origin as CharacterSetOrigin;
  if (stored.copiedFromId) metadata.copiedFromId = stored.copiedFromId;
  if (stored.copiedFromName) metadata.copiedFromName = stored.copiedFromName;

  return { metadata, config, binaryData: bytesToBase64(bytes) };
}

/**
 * A set summarised from the node alone, with no payload read.
 *
 * What a library page gets for each of twenty-four cards. `binaryData` is
 * empty, because reading twenty-four ROMs to draw twenty-four cards is exactly
 * what the facets exist to avoid - `getCharacterCount` on the result would be
 * wrong, so the count comes from its facet instead.
 */
export function toSummary(node: VfsNode, meta?: VfsMeta): SerializedCharacterSet {
  return toSerialized(node, meta ?? { meta: {}, notes: [] }, new Uint8Array());
}

/** How many characters a set holds, without decoding it. */
export function characterCountFromFacets(facets: VfsFacets): number {
  const value = facets.characterCount;
  return typeof value === "number" ? value : 0;
}

function characterCountOf(set: SerializedCharacterSet): number {
  const perCharacter = bytesPerCharacter(set.config);
  if (perCharacter <= 0) return 0;
  return Math.floor(base64ByteLength(set.binaryData) / perCharacter);
}

/**
 * A config good enough to render with, for a file that has no stored one.
 *
 * A `.chr` dropped in by the Files browser or another tool has facets only if
 * something set them, so this is a floor rather than a guess at the truth.
 */
function configFromFacets(facets: VfsFacets): CharacterSetConfig {
  const fallback = createDefaultConfig();
  return {
    ...fallback,
    width: typeof facets.width === "number" ? facets.width : fallback.width,
    height: typeof facets.height === "number" ? facets.height : fallback.height,
  };
}

function facetString(facets: VfsFacets, key: string): string {
  const value = facets[key];
  return typeof value === "string" ? value : "";
}

function addIfSet(facets: Record<string, string | number>, key: string, value: string): void {
  if (value) facets[key] = value;
}

function toCharacterSetNote(note: VfsNote): CharacterSetNote {
  return { id: note.id, text: note.text, createdAt: note.createdAt, updatedAt: note.updatedAt };
}

// ---------------------------------------------------------------------------
// base64
// ---------------------------------------------------------------------------

/** How many bytes a base64 string decodes to, without decoding it. */
export function base64ByteLength(base64: string): number {
  if (base64.length === 0) return 0;
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return (base64.length * 3) / 4 - padding;
}

export function base64ToBytes(base64: string): Uint8Array {
  if (!base64) return new Uint8Array();
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  // In chunks: `String.fromCharCode(...bytes)` overflows the argument limit on
  // a ROM of any real size.
  const CHUNK = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK));
  }
  return btoa(binary);
}
