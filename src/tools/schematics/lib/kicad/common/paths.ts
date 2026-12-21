/**
 * Paths between a project's files.
 *
 * KiCad writes a path relative to the file that holds it: a sheet's file
 * relative to the sheet that places it. These are plain strings with forward
 * slashes, relative to the top of the project folder ("" is the top), so the
 * Node importer, the import worker and the viewer resolve them alike.
 */

/** The folder a path is in; "" for a file at the top. */
export const dirOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));

/** `path` joined onto `dir`, with "." and ".." resolved; undefined when it climbs out of the top. */
export function resolvePath(dir: string, path: string): string | undefined {
  const parts: string[] = [];
  for (const part of [...dir.split("/"), ...path.split("/")]) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (parts.length === 0) return undefined;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}
