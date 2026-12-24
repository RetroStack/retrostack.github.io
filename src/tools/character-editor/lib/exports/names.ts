/**
 * A name as part of a file's name.
 *
 * @module tools/character-editor/lib/exports/names
 */

/**
 * `name` in lower case, with each run of anything but a letter or a digit as
 * one `separator`, and none at either end. A name with no Latin letter or
 * digit in it leaves nothing, and is `fallback`.
 */
export function fileSlug(name: string, separator: "-" | "_", fallback = ""): string {
  const slug = name
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "")
    .replace(/[^a-z0-9]+/g, separator);
  return slug || fallback;
}
