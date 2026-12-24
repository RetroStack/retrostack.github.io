/**
 * Download names
 *
 * The file name a download gets for something the user named: a song, a
 * project, a character set. A name may hold what a file system will not take
 * (`/`, `:`, `?`), nothing a file name can be made of, or far too much.
 *
 * Kept apart from `download.ts`, which touches the document: this is text in
 * and text out, and tests that stand in for the download itself still get
 * the real names.
 *
 * Names inside Files (the VFS) follow their own rule, which keeps far more.
 *
 * @module core/lib/downloadName
 */

/** The longest a download's name gets, before its extension. */
export const SAFE_FILE_NAME_LENGTH = 64;

/**
 * A name with only what is safe in a file name left in it: Latin letters,
 * digits, `_`, `.` and `-`, each run of spaces as one dash, and no dash or
 * dot at either end. Empty where nothing of the name is left.
 */
export function safeFileStem(name: string): string {
  return name
    .trim()
    .replace(/[^\w\s.-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
}

/** `name` as a download's file name with `extension`, or `fallback` with it where nothing of the name is left. */
export function toSafeFileName(name: string, extension: string, fallback: string): string {
  return `${safeFileStem(name).slice(0, SAFE_FILE_NAME_LENGTH) || fallback}.${extension}`;
}
