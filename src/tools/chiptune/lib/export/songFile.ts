/**
 * The song file, and the share link.
 *
 * Both carry the same payload — a validated `Song` — through different
 * envelopes: a `.rsong.json` file for keeping and passing around, and a
 * compressed fragment for a link. There is no hosted share endpoint, so the URL
 * *is* the storage; everything the recipient needs has to be in it.
 */

import {
  base64urlDecode,
  base64urlEncode,
  compressData,
  decompressData,
  extractFromUrl,
  getUrlLengthStatus,
  MAX_COMPRESSED_SHARE_BYTES,
  type UrlLengthStatus,
} from "@/core/lib/storage/sharingUtils";
import { validateSong, type ValidationIssue } from "@/tools/chiptune/lib/model/validate";
import { createMetadata } from "@/tools/chiptune/lib/model/defaults";
import type { Song } from "@/tools/chiptune/lib/types";

/** Extension and MIME type for a saved song. */
export const SONG_FILE_EXTENSION = "rsong.json";
export const SONG_FILE_MIME = "application/json";

/** Marks the envelope, so a stray JSON file is rejected with a real message. */
const FILE_KIND = "retrostack-chiptune-song";
const FILE_VERSION = 1;

export interface SongFile {
  kind: typeof FILE_KIND;
  version: number;
  song: Song;
}

export interface SongFileResult {
  song: Song;
  /** Anything the validator had to repair, so an import can say what changed. */
  issues: ValidationIssue[];
}

/** A song in the envelope a `.rsong.json` file holds it in. */
export function toSongFile(song: Song): SongFile {
  return { kind: FILE_KIND, version: FILE_VERSION, song };
}

/** Serialise a song as the text of a `.rsong.json` file. */
export function encodeSongFile(song: Song): string {
  return `${JSON.stringify(toSongFile(song), null, 2)}\n`;
}

/** What a parsed song file holds as its song: the envelope's, or the whole of it where there is no envelope. */
export function songInFile(parsed: unknown): unknown {
  return parsed && typeof parsed === "object" && "kind" in parsed && (parsed as SongFile).kind === FILE_KIND ? (parsed as SongFile).song : parsed;
}

/**
 * Read a song file.
 *
 * A bare `Song` is accepted as well as the envelope: someone will paste the
 * inner object, and refusing it on a technicality helps nobody. What is not
 * accepted is JSON that is not a song at all — that gets a message saying so.
 */
export function decodeSongFile(text: string, source: "file" | "link" = "file"): SongFileResult {
  // `source` is what the user gave: a share link is read here too, and is not to be called a file.
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`That ${source} is not valid JSON.`);
  }

  const candidate = songInFile(parsed);

  if (!candidate || typeof candidate !== "object" || !("tracks" in candidate)) {
    throw new Error(`That ${source} does not look like a Chiptune Studio song.`);
  }

  const { song, issues } = validateSong(candidate);
  // The validator repairs what it can and returns null only when the input was
  // never song-shaped — which the check above should already have caught.
  if (!song) throw new Error(`That ${source} does not look like a Chiptune Studio song.`);
  return { song, issues };
}

/**
 * A fresh copy of a song, for importing.
 *
 * New ids and timestamps, and never marked built-in: an imported song is the
 * recipient's own document, not a read-only example.
 */
export function asImportedSong(song: Song, nameSuffix = ""): Song {
  const metadata = createMetadata(`${song.metadata.name}${nameSuffix}`);
  return {
    ...song,
    metadata: {
      ...metadata,
      description: song.metadata.description,
      author: song.metadata.author,
      tags: song.metadata.tags,
      source: song.metadata.source,
    },
  };
}

// ---------------------------------------------------------------------------
// Share links
// ---------------------------------------------------------------------------

/**
 * What a link's fragment begins with: the version of what follows it.
 *
 * A link made before had none, and was the payload alone. Base64url holds no
 * colon, so the two cannot be taken for one another, and the old ones still
 * open.
 */
const SHARE_VERSION_PREFIX = "1:";

export interface ShareEncoding {
  /** The link's fragment: its version, then base64url of the compressed JSON. */
  payload: string;
  /** Complete URL, for copying. */
  url: string;
  /** How comfortably it fits: browsers and chat apps differ on the limit. */
  status: UrlLengthStatus;
  byteLength: number;
}

/**
 * Pack a song into a share URL.
 *
 * The song is stripped to what a recipient needs before compressing —
 * timestamps and the local id say nothing to anyone else and cost real
 * characters in a link that has a hard ceiling.
 */
export function encodeShareUrl(song: Song, origin: string, path: string): ShareEncoding {
  const shareable: Song = {
    ...song,
    metadata: {
      id: "",
      name: song.metadata.name,
      description: song.metadata.description,
      author: song.metadata.author,
      tags: song.metadata.tags,
      createdAt: 0,
      updatedAt: 0,
    },
  };

  const json = new TextEncoder().encode(JSON.stringify(shareable));
  const compressed = compressData(json);
  const payload = `${SHARE_VERSION_PREFIX}${base64urlEncode(compressed)}`;
  const url = `${origin}${path}#${payload}`;

  return { payload, url, status: getUrlLengthStatus(url), byteLength: compressed.length };
}

/** Whether a song is small enough to share at all. */
export function fitsInShareLink(byteLength: number): boolean {
  return byteLength <= MAX_COMPRESSED_SHARE_BYTES;
}

/**
 * A song's share link and whether it can be sent, as the Share dialog shows it.
 *
 * Too big means over the compressed ceiling or over the URL length browsers
 * accept: either way the link would arrive broken.
 */
export function shareLinkFor(song: Song, origin: string, path: string): ShareEncoding & { tooBig: boolean } {
  const encoded = encodeShareUrl(song, origin, path);
  return { ...encoded, tooBig: !fitsInShareLink(encoded.byteLength) || encoded.status === "error" };
}

/**
 * Unpack a share URL or a bare fragment.
 *
 * Every failure is a message a person can act on, because the input is a link
 * someone pasted and "unexpected token" is not help.
 */
export function decodeShareUrl(input: string): SongFileResult {
  // A base64url payload never contains a slash, so anything path-shaped without
  // a fragment is a link that simply has no song in it.
  const hashIndex = input.indexOf("#");
  const payload =
    hashIndex >= 0 ? (extractFromUrl(input) ?? "").trim() : input.includes("/") ? "" : input.trim();
  if (!payload) throw new Error("That link has no song in it.");

  let json: string;
  try {
    // A version this page does not read is no link it can open as if it did.
    if (payload.includes(":") && !payload.startsWith(SHARE_VERSION_PREFIX)) throw new Error("a share link of another version");
    const packed = payload.startsWith(SHARE_VERSION_PREFIX) ? payload.slice(SHARE_VERSION_PREFIX.length) : payload;
    // Cut off after its version: there is a link here, and none of its song.
    if (!packed) throw new Error("a share link with nothing after its version");
    json = new TextDecoder().decode(decompressData(base64urlDecode(packed)));
  } catch {
    throw new Error("That link is damaged or incomplete. Ask for it again.");
  }

  return decodeSongFile(json, "link");
}
