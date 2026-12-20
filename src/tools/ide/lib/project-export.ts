/**
 * Project export/import as ZIP.
 *
 * The archive holds `project.json` — a versioned manifest — plus one entry per project
 * file. fflate does the container work: the hand-rolled reader this replaces accepted
 * STORE entries only (a normal deflated archive imported as "valid manifest, zero files"),
 * ignored the central directory and trusted local-header sizes, which are wrong for
 * entries written with a data descriptor.
 */

import { strFromU8, strToU8, zipSync } from "fflate";
import { InflateLimitError, unzipCapped } from "@/core/lib/inflateCapped";
import { isRecord } from "@/tools/ide/lib/persistence";
import { getMachineIds } from "@/tools/ide/lib/machine-manifest";
import type { Project, ProjectFile } from "@/tools/ide/store/project-store";

/** Bump when the manifest or archive layout changes shape. */
export const MANIFEST_VERSION = 1;
const MANIFEST_NAME = "project.json";

export interface ProjectManifest {
  version: number;
  name: string;
  machineId: string;
  mainFile: string;
  createdAt: number;
}

export function isProjectManifest(v: unknown): v is ProjectManifest {
  return (
    isRecord(v) &&
    typeof v.version === "number" &&
    typeof v.name === "string" &&
    typeof v.machineId === "string" &&
    typeof v.mainFile === "string" &&
    typeof v.createdAt === "number"
  );
}

export function exportProjectAsZip(project: Project): Blob {
  const manifest: ProjectManifest = {
    version: MANIFEST_VERSION,
    name: project.name,
    machineId: project.machineId,
    mainFile: project.mainFile,
    createdAt: project.createdAt,
  };
  const entries: Record<string, Uint8Array> = {
    [MANIFEST_NAME]: strToU8(JSON.stringify(manifest, null, 2)),
  };
  for (const file of project.files) entries[file.name] = strToU8(file.content);
  return new Blob([zipSync(entries) as BlobPart], { type: "application/zip" });
}

export type ImportResult =
  | { ok: true; manifest: ProjectManifest; files: ProjectFile[] }
  | { ok: false; error: string };

/** What a project archive may unpack to: source files, not megabytes each or thousands of them. */
const ZIP_LIMITS = { maxEntryBytes: 8 * 1024 * 1024, maxTotalBytes: 32 * 1024 * 1024, maxEntries: 2000 };

/** Validate an archive end to end; the caller decides how to show `error`. */
export function importProjectFromZip(zipData: Uint8Array): ImportResult {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipCapped(zipData, ZIP_LIMITS);
  } catch (error) {
    if (error instanceof InflateLimitError) return { ok: false, error: `The archive is too large to import: ${error.message}.` };
    return { ok: false, error: "Not a ZIP archive." };
  }

  const raw = entries[MANIFEST_NAME];
  if (!raw) return { ok: false, error: `No ${MANIFEST_NAME} in the archive.` };
  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(raw));
  } catch {
    return { ok: false, error: `${MANIFEST_NAME} is not valid JSON.` };
  }
  // Archives written before the manifest carried a version are the only version-1 shape.
  const manifest = isRecord(parsed) && parsed.version === undefined ? { ...parsed, version: MANIFEST_VERSION } : parsed;
  if (!isProjectManifest(manifest)) return { ok: false, error: `${MANIFEST_NAME} is not a project manifest.` };
  if (manifest.version !== MANIFEST_VERSION) {
    return {
      ok: false,
      error: `Project format version ${manifest.version} is not supported (this build reads version ${MANIFEST_VERSION}).`,
    };
  }
  if (!getMachineIds().includes(manifest.machineId)) {
    return { ok: false, error: `The project targets a machine this build does not have ("${manifest.machineId}").` };
  }

  const files: ProjectFile[] = Object.entries(entries)
    .filter(([name]) => name !== MANIFEST_NAME && !name.endsWith("/"))
    .map(([name, data]) => ({ name, content: strFromU8(data) }));
  if (!files.some((f) => f.name === manifest.mainFile)) {
    return { ok: false, error: `The main file "${manifest.mainFile}" is not in the archive.` };
  }
  return { ok: true, manifest, files };
}
