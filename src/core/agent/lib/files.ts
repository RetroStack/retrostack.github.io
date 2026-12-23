/**
 * Files in and out of agent calls.
 *
 * An agent has no file picker to click and no click to start a download, so
 * every tool that takes or produces a file uses the shapes here:
 *
 * - **In**: `{ name?, base64? | text? | path? }`, exactly one source, up to
 *   16 MB. `path` names a file in the site's Files.
 * - **Text out**: paged by `offset` and `limit`, 64 KB at a time.
 * - **Binary out**: up to 64 KB comes back inline as base64 with its SHA-256.
 *   Anything bigger is saved through the browser's download, and only when
 *   the call asks with `download: true`.
 *
 * @module core/agent/lib/files
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import { s, type Infer } from "@/core/agent/lib/schema";
import { triggerDownload } from "@/core/lib/download";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileSystem } from "@/core/vfs/lib/instance";

export const MAX_FILE_INPUT_BYTES = 16 * 1024 * 1024;
export const MAX_INLINE_BYTES = 64 * 1024;
export const TEXT_PAGE_CHARS = 64 * 1024;

/** A file argument. Give exactly one of `base64`, `text` or `path`. */
export function fileArgument(description: string) {
  return s.object(
    {
      name: s.string({ description: "File name; its extension picks the format where that matters", minLength: 1, maxLength: 255 }),
      base64: s.string({ description: `The file's bytes, base64-encoded (up to ${MAX_FILE_INPUT_BYTES / 1024 / 1024} MB)` }),
      text: s.string({ description: "The file's contents, for text formats" }),
      path: s.string({ description: "A file in the site's Files, such as /Character ROMs/font.bin", minLength: 1 }),
    },
    { description: `${description}. Give exactly one of base64, text or path.` },
  );
}

export type FileArgument = Infer<ReturnType<typeof fileArgument>>;

export interface AgentFile {
  name: string;
  bytes: Uint8Array;
}

/** Arguments that page a long text result. */
export const pageArguments = {
  offset: s.integer({ description: "Character to start from (default 0)", minimum: 0 }),
  limit: s.integer({ description: `Characters to return (default and maximum ${TEXT_PAGE_CHARS})`, minimum: 1, maximum: TEXT_PAGE_CHARS }),
};

/** Asks for a file result through the browser's download rather than inline. */
export const downloadArgument = s.boolean({
  description: `Save the file through the browser's download instead of returning it (needed above ${MAX_INLINE_BYTES / 1024} KB)`,
});

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const DATA_URL = /^data:[^,]*;base64,/;

function decodeBase64(value: string): Uint8Array {
  const clean = value.replace(DATA_URL, "").replace(/\s+/g, "");
  if (!BASE64.test(clean) || clean.length % 4 === 1) throw new AgentToolError("invalid-input", "base64 is not valid base64.");
  if (Math.floor((clean.length * 3) / 4) > MAX_FILE_INPUT_BYTES + 2) tooBig();
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function tooBig(what = "The file is", how = ""): never {
  throw new AgentToolError("too-large", `${what} over ${MAX_FILE_INPUT_BYTES / 1024 / 1024} MB${how}.`);
}

/**
 * Refuse texts that a call hands over as files when together they are over
 * the limit one file argument has. For a tool that takes several.
 */
export function assertFileInputTexts(texts: readonly string[]): void {
  const refuse = () => tooBig("The files are", " together");
  // A character is a byte at least, so this is enough to refuse without encoding anything.
  if (texts.reduce((sum, text) => sum + text.length, 0) > MAX_FILE_INPUT_BYTES) refuse();
  const encoder = new TextEncoder();
  let bytes = 0;
  for (const text of texts) {
    bytes += encoder.encode(text).length;
    if (bytes > MAX_FILE_INPUT_BYTES) refuse();
  }
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Read a file argument into bytes, from whichever source it gives. */
export async function readFileArgument(
  file: FileArgument,
  deps: { openFileSystem?: () => Promise<FileSystem> } = {},
): Promise<AgentFile> {
  const sources = (["base64", "text", "path"] as const).filter((key) => file[key] !== undefined);
  if (sources.length !== 1) {
    throw new AgentToolError("invalid-input", `Give exactly one of base64, text or path, not ${sources.length === 0 ? "none" : sources.join(" and ")}.`);
  }

  let bytes: Uint8Array;
  let name = file.name;
  if (file.base64 !== undefined) {
    bytes = decodeBase64(file.base64);
  } else if (file.text !== undefined) {
    bytes = new TextEncoder().encode(file.text);
  } else {
    const fs = await (deps.openFileSystem ?? getFileSystem)();
    // By its recorded size, before any of it is read into memory.
    if ((fs.stat(file.path as string)?.size ?? 0) > MAX_FILE_INPUT_BYTES) tooBig();
    const { node, payload } = await fs.readFile(file.path as string);
    name ??= node.name;
    if (payload.encoding === "bytes") bytes = payload.data;
    else bytes = new TextEncoder().encode(payload.encoding === "text" ? payload.data : JSON.stringify(payload.data));
  }
  if (bytes.length > MAX_FILE_INPUT_BYTES) tooBig();
  return { name: name ?? "file", bytes };
}

export interface TextPage {
  text: string;
  offset: number;
  /** Length of the whole text. */
  total: number;
  /** Where the next page starts, or null on the last page. */
  nextOffset: number | null;
}

/** One page of a long text. Never splits a surrogate pair. */
export function pageText(text: string, options: { offset?: number; limit?: number } = {}): TextPage {
  const offset = Math.min(options.offset ?? 0, text.length);
  let end = Math.min(offset + Math.min(options.limit ?? TEXT_PAGE_CHARS, TEXT_PAGE_CHARS), text.length);
  const last = text.charCodeAt(end - 1);
  if (end < text.length && end - 1 > offset && last >= 0xd800 && last <= 0xdbff) end--;
  return { text: text.slice(offset, end), offset, total: text.length, nextOffset: end < text.length ? end : null };
}

/** Lowercase hex SHA-256, so an agent can check a file it received or saved. */
export async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface FileOutput {
  name: string;
  size: number;
  sha256: string;
  /** The bytes, when they fit inline and no download was asked for. */
  base64?: string;
  /** Whether the browser was handed the file to save. */
  downloaded: boolean;
  /** What to do when the file was neither returned nor saved. */
  note?: string;
}

/**
 * A produced file: inline when small, saved when asked, otherwise described
 * with how to get it.
 */
export async function fileOutput(
  bytes: Uint8Array,
  options: { name: string; type?: string; download?: boolean },
  deps: { download?: (blob: Blob, filename: string) => void } = {},
): Promise<FileOutput> {
  const out: FileOutput = { name: options.name, size: bytes.length, sha256: await sha256(bytes), downloaded: false };
  if (options.download) {
    (deps.download ?? triggerDownload)(new Blob([new Uint8Array(bytes)], { type: options.type ?? "application/octet-stream" }), options.name);
    out.downloaded = true;
  } else if (bytes.length <= MAX_INLINE_BYTES) {
    out.base64 = encodeBase64(bytes);
  } else {
    out.note = `Too large to return inline (over ${MAX_INLINE_BYTES / 1024} KB). Call again with download: true to save it.`;
  }
  return out;
}

export interface TextOutput extends TextPage {
  name: string;
  downloaded: boolean;
}

/** A produced text file: one page of it returned, and the whole of it saved when asked. */
export function textOutput(
  text: string,
  options: { name: string; type?: string; download?: boolean; offset?: number; limit?: number },
  deps: { download?: (blob: Blob, filename: string) => void } = {},
): TextOutput {
  if (options.download) (deps.download ?? triggerDownload)(new Blob([text], { type: options.type ?? "text/plain" }), options.name);
  return { name: options.name, downloaded: options.download ?? false, ...pageText(text, options) };
}
