/**
 * Inflating what came from outside, up to a size.
 *
 * A compressed stream says nothing true about how large it unpacks. DEFLATE
 * expands about a thousandfold, and the sizes a gzip trailer or a zip
 * directory state are whatever the file's writer put there. fflate's
 * one-shot calls inflate everything and leave the looking to the caller, so
 * these read the input a slice at a time and stop at the limit: a megabyte
 * dropped on the page costs a few megabytes of work, not a gigabyte.
 *
 * Pure, and free of the DOM: the emulator's worker reads tapes through it.
 */

import { Gunzip, Inflate, Unzip, UnzipInflate, Unzlib } from "fflate";

/** Thrown when the input unpacks to more than it may. Any other error means the input is damaged. */
export class InflateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InflateLimitError";
  }
}

/**
 * How much input is read between two looks at the output. DEFLATE turns one
 * byte into 1,032 at the most, so a slice is about four megabytes at worst.
 */
const SLICE_BYTES = 4096;

/**
 * How many slices in a row may yield nothing before the input is taken for
 * damaged.
 *
 * The inflater keeps the input it has not used and joins each new slice to
 * it. Input it will never use - bytes after the stream's end, a gzip header
 * that never closes - makes that join longer with every slice, so megabytes
 * of rubbish cost their square in copying while nothing comes out for a size
 * limit to count. Real data goes quiet for one reason: a stored block, which
 * yields nothing until all of its 65,535 bytes at most have arrived. That is
 * sixteen slices; this is twice it.
 */
const MAX_IDLE_SLICES = 32;

const DAMAGED = "The compressed data is damaged: it goes on where nothing more unpacks";

const megabytes = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;

function joined(chunks: Uint8Array[], total: number): Uint8Array {
  if (chunks.length === 1) return chunks[0];
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export interface InflateOptions {
  /** How the DEFLATE data is wrapped: not at all, as zlib (RFC 1950) or as gzip (RFC 1952). */
  format: "raw" | "zlib" | "gzip";
  /** The most the data may unpack to. */
  maxBytes: number;
}

/** Feed `data` to an inflater a slice at a time. `collect` may throw to stop it. */
function inflateInSlices(data: Uint8Array, format: InflateOptions["format"], collect: (chunk: Uint8Array) => void): void {
  let produced = 0;
  const count = (chunk: Uint8Array) => {
    produced += chunk.length;
    collect(chunk);
  };
  const stream = format === "gzip" ? new Gunzip(count) : format === "zlib" ? new Unzlib(count) : new Inflate(count);
  if (data.length === 0) stream.push(data, true);

  let idle = 0;
  for (let at = 0; at < data.length; at += SLICE_BYTES) {
    const end = Math.min(at + SLICE_BYTES, data.length);
    const before = produced;
    stream.push(data.subarray(at, end), end === data.length);
    idle = produced === before ? idle + 1 : 0;
    if (idle > MAX_IDLE_SLICES) throw new Error(DAMAGED);
  }
}

/**
 * Inflate `data`, or throw an InflateLimitError once it has unpacked to more
 * than `maxBytes`. A gzip trailer's stated size is not consulted.
 */
export function inflateCapped(data: Uint8Array, { format, maxBytes }: InflateOptions): Uint8Array {
  const chunks: Uint8Array[] = [];
  let total = 0;
  inflateInSlices(data, format, (chunk) => {
    total += chunk.length;
    if (total > maxBytes) throw new InflateLimitError(`The data unpacks to more than ${megabytes(maxBytes)}`);
    chunks.push(chunk);
  });
  return joined(chunks, total);
}

/**
 * The first `bytes` of what `data` unpacks to, without unpacking the rest:
 * enough to tell what a compressed file is. Shorter when the data is, and
 * when it is damaged past its start.
 */
export function inflatePrefix(data: Uint8Array, { format, bytes }: { format: InflateOptions["format"]; bytes: number }): Uint8Array {
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    inflateInSlices(data, format, (chunk) => {
      total += chunk.length;
      chunks.push(chunk);
      // Stops the reading: nothing after the slice that produced this is touched.
      if (total >= bytes) throw new Error("enough");
    });
  } catch {
    // Enough was read, or the data is damaged: what came out stands.
  }
  return joined(chunks, total).subarray(0, bytes);
}

export interface UnzipLimits {
  /** Which entries to unpack, by name. The rest are passed over without being inflated or counted. */
  filter?: (name: string) => boolean;
  /** The most one entry may unpack to. */
  maxEntryBytes: number;
  /** The most all unpacked entries may come to. */
  maxTotalBytes: number;
  /** The most entries that may be unpacked. */
  maxEntries: number;
}

/** A zip ends with a directory record that carries this signature, within a comment's length of the end. */
function hasEndOfDirectory(data: Uint8Array): boolean {
  for (let at = data.length - 22; at >= Math.max(0, data.length - 65_558); at--) {
    if (data[at] === 0x50 && data[at + 1] === 0x4b && data[at + 2] === 0x05 && data[at + 3] === 0x06) return true;
  }
  return false;
}

/**
 * Unpack a zip archive's entries, by name, within `limits`.
 *
 * What an entry unpacks to is measured as it is inflated. The sizes the
 * archive states are not used: an entry that claims ten bytes and holds a
 * gigabyte is stopped at the limit like any other.
 *
 * Throws an InflateLimitError over a limit, and a plain Error for input that
 * is not a zip archive or is cut short.
 */
export function unzipCapped(data: Uint8Array, limits: UnzipLimits): Record<string, Uint8Array> {
  if (!hasEndOfDirectory(data)) throw new Error("Not a zip archive");

  const entries: Record<string, Uint8Array> = {};
  let total = 0;
  let count = 0;
  let unfinished = 0;

  const unzipper = new Unzip((file) => {
    if (limits.filter && !limits.filter(file.name)) return;
    if (++count > limits.maxEntries) throw new InflateLimitError(`The archive holds more than ${limits.maxEntries.toLocaleString("en-US")} files to unpack`);

    const chunks: Uint8Array[] = [];
    let size = 0;
    let idle = 0;
    unfinished++;
    file.ondata = (error, chunk, final) => {
      if (error) throw error;
      // An entry's inflater is fed a slice at a time and answers each, with nothing when it has nothing.
      idle = chunk.length === 0 && !final ? idle + 1 : 0;
      if (idle > MAX_IDLE_SLICES) throw new Error(DAMAGED);
      size += chunk.length;
      total += chunk.length;
      if (size > limits.maxEntryBytes) throw new InflateLimitError(`${file.name} unpacks to more than ${megabytes(limits.maxEntryBytes)}`);
      if (total > limits.maxTotalBytes) throw new InflateLimitError(`The archive unpacks to more than ${megabytes(limits.maxTotalBytes)}`);
      chunks.push(chunk);
      if (final) {
        entries[file.name] = joined(chunks, size);
        unfinished--;
      }
    };
    file.start();
  });
  unzipper.register(UnzipInflate);

  for (let at = 0; at < data.length; at += SLICE_BYTES) {
    const end = Math.min(at + SLICE_BYTES, data.length);
    unzipper.push(data.subarray(at, end), end === data.length);
  }
  if (unfinished > 0) throw new Error("The zip archive is cut short");
  return entries;
}
