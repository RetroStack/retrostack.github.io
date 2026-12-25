/**
 * Path rules
 *
 * Paths are never stored - they are derived from the node graph - so this
 * module is pure string work with no filesystem dependency. It is the single
 * place that decides what a legal name is, how a path splits, and how an
 * extension is recognised.
 *
 * Extensions are compared in a case-insensitive, NFC-normalised form, and a
 * name may carry a two-part extension (`song.rsong.json`). `extensionOf`
 * returns the last segment; `matchExtension` is what resolves the longer form
 * against a list of known extensions.
 *
 * @module core/vfs/lib/path
 */

import { VfsError } from "@/core/vfs/lib/errors";

/** The root path. Every other path is absolute and has no trailing slash. */
export const ROOT_PATH = "/";

/** Longest name we accept, matching the practical limit on real filesystems. */
export const MAX_NAME_LENGTH = 255;

/**
 * Fold a name to its comparison key: NFC-normalised and lowercased.
 *
 * Two names that fold to the same key cannot live in one folder, so "Songs"
 * and "songs" collide - which is what a user expects, and what keeps a
 * case-insensitive host filesystem from surprising them on export.
 */
export function foldKey(value: string): string {
  return value.normalize("NFC").toLowerCase();
}

/** Names that would make a path ambiguous or unrepresentable. */
const RESERVED_NAMES = new Set([".", ".."]);

/** The separator, its Windows counterpart, and the C0 control range. */
const ILLEGAL_NAME = /[/\\\u0000-\u001f\u007f]/;

/**
 * Why `name` cannot be a file or folder name, as the sentence a person is
 * shown; null when it can. The first rule it breaks: every one of them used
 * to be reported as "cannot contain slashes or control characters".
 */
export function nameProblem(name: string): string | null {
  if (name.length === 0) return "A name cannot be empty.";
  if (name.length > MAX_NAME_LENGTH) return `A name can be ${MAX_NAME_LENGTH} characters at most; this one is ${name.length}.`;
  if (name !== name.trim()) return "A name cannot start or end with a space.";
  if (RESERVED_NAMES.has(name)) return `"${name}" is reserved and cannot be used as a name.`;
  if (ILLEGAL_NAME.test(name)) return "A name cannot contain slashes or control characters.";
  return null;
}

/** True when `name` is usable as a file or folder name. */
export function isValidName(name: string): boolean {
  return nameProblem(name) === null;
}

/** Throw `INVALID_NAME`, saying which rule was broken, unless `name` is usable. Returns the name unchanged. */
export function assertValidName(name: string): string {
  const problem = nameProblem(name);
  if (problem) throw new VfsError("INVALID_NAME", problem, name);
  return name;
}

/**
 * Normalise an absolute path: collapse repeated separators and drop a trailing
 * slash, rejecting anything relative or containing a `.`/`..` segment.
 *
 * Traversal segments are rejected rather than resolved. Resolving them would
 * let a caller reach outside the subtree it was handed, and no caller needs it.
 */
export function normalizePath(path: string): string {
  if (!path.startsWith("/")) {
    throw new VfsError("INVALID_PATH", `Path must be absolute: "${path}".`, path);
  }
  const segments = path.split("/").filter((segment) => segment.length > 0);
  for (const segment of segments) {
    if (RESERVED_NAMES.has(segment)) {
      throw new VfsError("INVALID_PATH", `Path may not contain "${segment}": "${path}".`, path);
    }
  }
  return segments.length === 0 ? ROOT_PATH : `/${segments.join("/")}`;
}

/** Split an absolute path into its segments. The root yields an empty array. */
export function splitPath(path: string): string[] {
  const normalized = normalizePath(path);
  return normalized === ROOT_PATH ? [] : normalized.slice(1).split("/");
}

/** Join a parent path and a name into an absolute path. */
export function joinPath(parentPath: string, name: string): string {
  const parent = normalizePath(parentPath);
  return parent === ROOT_PATH ? `/${name}` : `${parent}/${name}`;
}

/** The last segment of a path. The root's basename is the empty string. */
export function basenameOf(path: string): string {
  const segments = splitPath(path);
  return segments.length === 0 ? "" : segments[segments.length - 1];
}

/** The containing folder's path, or null for the root, which has no parent. */
export function parentOf(path: string): string | null {
  const segments = splitPath(path);
  if (segments.length === 0) return null;
  return segments.length === 1 ? ROOT_PATH : `/${segments.slice(0, -1).join("/")}`;
}

/**
 * The extension of a file name: lowercase, without the leading dot, and empty
 * when the name has none or begins with a dot (`.gitignore` is a name, not an
 * extension).
 */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return "";
  return foldKey(name.slice(dot + 1));
}

/**
 * The longest extension from `candidates` that `name` ends with, or "".
 *
 * This is what distinguishes `song.rsong.json` from a plain `.json`: both
 * match, and the longer one wins. Candidates are given without a leading dot.
 */
export function matchExtension(name: string, candidates: Iterable<string>): string {
  const folded = foldKey(name);
  let best = "";
  for (const candidate of candidates) {
    const suffix = `.${foldKey(candidate)}`;
    if (folded.endsWith(suffix) && candidate.length > best.length) {
      best = foldKey(candidate);
    }
  }
  return best;
}

/** A run of characters no name may hold; `toValidName` replaces each run. */
const ILLEGAL_RUN = /[/\\\u0000-\u001f\u007f]+/g;

/** Longest name `toValidName` produces, leaving room for an extension and a counter. */
const MAX_GENERATED_NAME_LENGTH = 200;

/**
 * Turn free text - a title, a name from a share link - into a name the
 * filesystem accepts: illegal runs become "-", and the length is capped.
 */
export function toValidName(text: string, fallback: string): string {
  return text.replace(ILLEGAL_RUN, "-").trim().slice(0, MAX_GENERATED_NAME_LENGTH) || fallback;
}

/**
 * A name no sibling holds: the name itself, else "name (2).ext", "name (3).ext"
 * and so on. `isTaken` answers for one candidate, so the caller says which
 * folder is being asked about.
 */
export function freeFileName(
  name: string,
  extension: string,
  isTaken: (candidate: string) => boolean,
): string {
  const base = stripExtension(name, extension);
  const suffix = name.slice(base.length);
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? name : `${base} (${n})${suffix}`;
    if (!isTaken(candidate)) return candidate;
  }
}

/** The name with `extension` appended, unless it already ends with it. */
export function withExtension(name: string, extension: string): string {
  if (extension.length === 0) return name;
  const suffix = `.${foldKey(extension)}`;
  return foldKey(name).endsWith(suffix) ? name : `${name}${suffix}`;
}

/** The name with its extension removed, for pre-filling a rename field. */
export function stripExtension(name: string, extension?: string): string {
  const suffix = extension === undefined ? extensionOf(name) : foldKey(extension);
  if (suffix.length === 0) return name;
  const withDot = `.${suffix}`;
  return foldKey(name).endsWith(withDot) ? name.slice(0, -withDot.length) : name;
}
