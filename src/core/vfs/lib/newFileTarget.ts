/**
 * Where a new file goes, from a path somebody gave
 *
 * A tool's Save As asks for a folder, a name and a type in a dialog, and the
 * dialog refuses what cannot be saved. A caller that gives a path instead (an
 * agent's tool) gets the same answers here, as the refusals the file store
 * itself would give: the folder has to be there, the name has to be one a
 * file can have, and a file that is there is never written over.
 *
 * The type's extension is added to a name that has none of the type's.
 *
 * @module core/vfs/lib/newFileTarget
 */

import { VfsError } from "@/core/vfs/lib/errors";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileType } from "@/core/vfs/lib/fileTypes";
import { basenameOf, joinPath, matchExtension, nameProblem, normalizePath, parentOf, withExtension } from "@/core/vfs/lib/path";

/** A place for a new file: what the Save As dialog hands back for one too. */
export interface NewFileTarget {
  /** The full path to write to, extension already applied. */
  path: string;
  folder: string;
  name: string;
  typeId: string;
  /** Never: a file that is there is refused. */
  overwrites: false;
}

/** The target of a save to a new file at `path`, of type `typeId`. Throws a VfsError that says why there is none. */
export function newFileTarget(fs: Pick<FileSystem, "stat">, path: string, typeId: string): NewFileTarget {
  const full = normalizePath(path);
  const folder = parentOf(full);
  if (folder === null) throw new VfsError("INVALID_PATH", "Give the path of a file, not of the root folder.", full);

  const type = getFileType(typeId);
  const given = basenameOf(full);
  // The name as it is where it ends in an extension the type may have, and with the type's own otherwise.
  const name = !type || matchExtension(given, type.extensions) ? given : withExtension(given, type.primaryExtension);
  const problem = nameProblem(name);
  if (problem) throw new VfsError("INVALID_NAME", problem, full);

  if (fs.stat(folder)?.kind !== "folder") throw new VfsError("NOT_FOUND", `There is no folder "${folder}" in Files.`, folder);
  const target = joinPath(folder, name);
  if (fs.stat(target)) throw new VfsError("EXISTS", `"${target}" is already there. Give another name, or open that file and save to it.`, target);
  return { path: target, folder, name, typeId, overwrites: false };
}
