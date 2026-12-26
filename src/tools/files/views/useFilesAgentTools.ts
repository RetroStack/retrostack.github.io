/**
 * The Files page's agent tools, bound to its state.
 *
 * Every change goes through the page's own actions, so the toasts and
 * refusals are the buttons'. Where a button is disabled, as Delete is on a
 * locked file, the tool refuses with the button's reason before calling.
 *
 * @module tools/files/views/useFilesAgentTools
 */

import { deleteNodeQuestion } from "@/tools/files/lib/deleteQuestion";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, readFileArgument, textOutput } from "@/core/agent/lib/files";
import { EVERYTHING_ARCHIVE_NAME, zipOfFolder } from "@/core/vfs/lib/archive";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { UseVfsBrowserResult } from "@/core/vfs/hooks/useVfsBrowser";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { fileTypesForExtension, getFileType, isAmbiguousName, openActionFor, proposeTypeId, resolveExtension, UNKNOWN_TYPE_ID, UNKNOWN_TYPE_LABEL } from "@/core/vfs/lib/fileTypes";
import { basenameOf, parentOf } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";
import { CHARACTER_ROM_TYPE_ID, FILES_REASONS, typeMismatch, UploadRefusal, type FilesActions } from "@/tools/files/lib/actions";
import { FILES_SPECS, MAX_LISTED } from "@/tools/files/lib/agent/specs";
import { useLatest } from "@/core/hooks/useLatest";

export interface FilesAgentState {
  fs: FileSystem | null;
  ready: boolean;
  /** Why storage could not be opened, as the page says it. */
  error: string | null;
  actions: FilesActions | null;
  browser: UseVfsBrowserResult;
  setQuery(query: string): void;
  setTypeId(typeId: string | null): void;
  isSearching: boolean;
  push(href: string): void;
}

/** An item as the lists show it. */
function describeNode(node: VfsNode) {
  return {
    name: node.name,
    path: node.path,
    kind: node.kind,
    type: node.kind === "file" ? (getFileType(node.typeId)?.label ?? UNKNOWN_TYPE_LABEL) : "Folder",
    size: node.size,
    modified: new Date(node.updatedAt).toISOString(),
    builtIn: node.readOnly,
    locked: node.locked,
    pinned: node.isPinned,
  };
}

const byName = { sort: { field: "name", direction: "asc" } } as const;

export function useFilesAgentTools(state: FilesAgentState): void {
  const latest = useLatest(state);

  const open = () => {
    const { fs, actions, error } = latest.current;
    if (!fs || !actions) throw new AgentToolError("unavailable", error ?? "The file store is not open yet.");
    return { fs, actions };
  };

  const item = (path: string): VfsNode => {
    const node = open().fs.stat(path);
    if (!node) throw new AgentToolError("not-found", `Nothing at ${path} (see files_list_folder).`);
    return node;
  };

  const file = (path: string): VfsNode => {
    const node = item(path);
    if (node.kind !== "file") throw new AgentToolError("conflict", `${path} is a folder, not a file.`);
    return node;
  };

  useAgentTools(
    FILES_SPECS,
    {
      files_list_folder: ({ path, offset = 0, limit = MAX_LISTED }) => {
        const { nodes, total } = open().fs.list(path, { ...byName, offset, limit });
        return { path, total, offset, items: nodes.map(describeNode), nextOffset: offset + nodes.length < total ? offset + nodes.length : null };
      },
      files_search_files: ({ name, type, offset = 0, limit = MAX_LISTED }) => {
        const { nodes, total } = open().fs.search({
          name: name?.trim() || undefined,
          typeIds: type ? [type] : undefined,
          sort: { field: "updatedAt", direction: "desc" },
          offset,
          limit,
        });
        return { total, offset, items: nodes.map(describeNode), nextOffset: offset + nodes.length < total ? offset + nodes.length : null };
      },
      files_get_item: ({ path }) => {
        const node = item(path);
        const action = node.kind === "file" ? openActionFor(node) : null;
        // `loadsFile` false: the tool does not read Files yet, and the link only goes to it.
        return { ...describeNode(node), opensIn: action?.href ?? null, ...(action && { loadsFile: action.note === null }) };
      },
      files_set_view: ({ folder, select, query, type }, ctx) => {
        const target = folder === undefined ? null : item(folder);
        if (target && target.kind !== "folder") throw new AgentToolError("conflict", `${folder} is a file; show its folder, ${parentOf(target.path) ?? "/"}.`);
        const chosen = select === undefined ? undefined : item(select);
        ctx.commit(() => {
          const current = latest.current;
          if (target) current.browser.navigate(target.path);
          if (query !== undefined) current.setQuery(query);
          if (type !== undefined) current.setTypeId(type === "any" ? null : type);
          if (chosen) current.browser.select(chosen);
        });
        const { browser, isSearching } = latest.current;
        return { folder: browser.path, selected: browser.selected?.path ?? null, searching: isSearching };
      },
      files_create_folder: async ({ path }) => {
        const parent = parentOf(path);
        if (parent === null) throw new AgentToolError("invalid-input", "The root folder already exists.");
        return describeNode(await open().actions.createFolder(parent, basenameOf(path)));
      },
      files_rename_item: async ({ path, name }) => {
        const node = item(path);
        if (node.readOnly) throw new AgentToolError("conflict", FILES_REASONS.renameBuiltIn);
        return describeNode(await open().actions.rename(node, name));
      },
      files_delete_item: {
        run: async ({ path }) => {
          const node = item(path);
          if (node.readOnly) throw new AgentToolError("conflict", FILES_REASONS.deleteBuiltIn);
          if (node.locked) throw new AgentToolError("conflict", `${node.name} is locked; unlock it first with files_set_flags.`);
          await open().actions.remove(node);
          if (latest.current.browser.selected?.id === node.id) latest.current.browser.select(null);
          return { deleted: path };
        },
        // Ask only about a deletion the page would allow; otherwise the call fails without a question.
        needsConfirm: ({ path }) => {
          const node = latest.current.fs?.stat(path);
          return Boolean(node && !node.readOnly && !node.locked);
        },
        // Of a file or of a folder, as the page's own dialog asks: a file was said to have things "inside it".
        confirmation: ({ path }) => {
          const node = latest.current.fs?.stat(path);
          return deleteNodeQuestion({ name: node?.name ?? basenameOf(path), kind: node?.kind, path });
        },
      },
      files_set_flags: async ({ path, locked, pinned }) => {
        let node = item(path);
        const { actions } = open();
        if (locked !== undefined && locked !== node.locked) {
          if (node.kind !== "file") throw new AgentToolError("conflict", FILES_REASONS.lockFolder);
          if (node.readOnly) throw new AgentToolError("conflict", FILES_REASONS.lockBuiltIn);
          node = await actions.setLocked(node, locked);
        }
        if (pinned !== undefined && pinned !== node.isPinned) node = await actions.setPinned(node, pinned);
        return describeNode(node);
      },
      files_move_item: async ({ path, to }) => {
        const node = item(path);
        const target = item(to);
        if (target.kind !== "folder") throw new AgentToolError("conflict", `${to} is a file, not a folder.`);
        if (node.readOnly) throw new AgentToolError("conflict", FILES_REASONS.moveBuiltIn);
        if (node.locked) throw new AgentToolError("conflict", `${node.name} is locked; unlock it first with files_set_flags.`);
        if (target.path === (parentOf(node.path) ?? "/")) return { ...describeNode(node), unchanged: true };
        return describeNode(await open().actions.move(node, target.path));
      },
      files_duplicate_item: async ({ path, name }) => describeNode(await open().actions.duplicate(item(path), name)),
      files_upload_file: async ({ folder, file: argument, name: asName, type: asked, width, height }) => {
        const target = item(folder);
        if (target.kind !== "folder") throw new AgentToolError("conflict", `${folder} is a file, not a folder.`);
        const read = await readFileArgument(argument, { openFileSystem: async () => open().fs });
        const name = asName ?? read.name;
        // As Upload has an ambiguous name's type checked: a guess would file a machine ROM as a font.
        if (asked === undefined && isAmbiguousName(name)) {
          const claimants = fileTypesForExtension(resolveExtension(name)).map((type) => type.id);
          throw new AgentToolError("invalid-input", `Several types use .${resolveExtension(name)}: say which this is with type (${claimants.join(", ")}).`);
        }
        const typeId = asked === undefined ? proposeTypeId(name, target.path) : asked === "none" ? UNKNOWN_TYPE_ID : asked;
        try {
          const characterSize = typeId === CHARACTER_ROM_TYPE_ID ? { width: width ?? 8, height: height ?? 8 } : undefined;
          return describeNode(await open().actions.upload({ folder: target.path, name, bytes: read.bytes, typeId, characterSize }));
        } catch (cause) {
          if (cause instanceof UploadRefusal) throw new AgentToolError(cause.reason === "name-taken" ? "conflict" : "invalid-input", cause.message);
          throw cause;
        }
      },
      files_set_type: async ({ path, type: asked }) => {
        const node = file(path);
        const type = asked === "none" ? UNKNOWN_TYPE_ID : asked;
        if (node.readOnly) throw new AgentToolError("conflict", FILES_REASONS.typeBuiltIn);
        if (node.locked) throw new AgentToolError("conflict", `${node.name} is locked; unlock it first with files_set_flags.`);
        if (node.typeId === type) return { ...describeNode(node), unchanged: true };
        const { fs, actions } = open();
        const mismatch = typeMismatch(node.name, (await fs.readFile(node.path)).payload.encoding, type);
        if (mismatch) throw new AgentToolError("invalid-input", mismatch);
        return describeNode(await actions.changeType(node, type));
      },
      files_open_item: ({ path }) => {
        const node = file(path);
        const action = openActionFor(node);
        if (!action) throw new AgentToolError("conflict", FILES_REASONS.noOpener);
        return navigateAfterCall(latest.current.push, action.href, action.note === null ? { loadsFile: true } : { loadsFile: false, note: action.note });
      },
      files_download_file: async ({ path, download, offset, limit }) => {
        const node = file(path);
        const { fs, actions } = open();
        if (download) {
          await actions.download(node);
          return { name: node.name, size: node.size, downloaded: true };
        }
        const { payload } = await fs.readFile(node.path);
        if (payload.encoding === "bytes") return fileOutput(payload.data, { name: node.name });
        const text = payload.encoding === "text" ? payload.data : JSON.stringify(payload.data, null, 2);
        return textOutput(text, { name: node.name, offset, limit });
      },
      files_download_all: async ({ folder, download }) => {
        const { fs, actions } = open();
        const target = folder === undefined ? null : item(folder);
        if (target && target.kind !== "folder") throw new AgentToolError("conflict", `${folder} is a file, not a folder; files_download_file gives a file.`);
        const { bytes, files } = await zipOfFolder(fs, target?.path);
        const name = target ? `${target.name}.zip` : EVERYTHING_ARCHIVE_NAME;
        // Saved the way the page saves it, so the page says so as it does for its own button.
        if (download) {
          if (target) await actions.download(target);
          else await actions.downloadAll();
          return { name, size: bytes.length, files, downloaded: true };
        }
        return { ...(await fileOutput(bytes, { name, type: "application/zip" })), files };
      },
      files_get_space: async () => open().fs.space(),
    },
    { ready: state.ready || state.error !== null },
  );
}
