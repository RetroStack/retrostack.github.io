/**
 * What the Files page does to an item, apart from its buttons.
 *
 * Each action takes the item it acts on, says what it did in a toast, and
 * throws the file system's own error when it cannot. The buttons show that
 * error in a toast; the agent tools return it.
 *
 * @module tools/files/lib/actions
 */

import { ITEM_MESSAGES } from "@/core/library/lib/messages";
import { triggerDownload } from "@/core/lib/download";
import { payloadToBlob } from "@/core/vfs/lib/blob";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { joinPath } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";

/**
 * Why Files will not do something to an item: the details pane's buttons say
 * it in their titles, the agent tools refuse with it, and the page's toast
 * shows it. They were typed out in each place, and one of the titles stopped
 * short.
 */
export const FILES_REASONS = {
  noOpener: "No tool in the app opens this kind of file.",
  downloadFolder: "Only files can be downloaded.",
  lockFolder: "Only files can be locked.",
  lockBuiltIn: "Built-in files are already protected.",
  renameBuiltIn: "Built-in files cannot be renamed.",
  deleteBuiltIn: "Built-in files cannot be deleted.",
  deleteLocked: "Unlock it first.",
} as const;

export type FilesActions = ReturnType<typeof createFilesActions>;

export function createFilesActions(fs: FileSystem, notify: (message: string) => void) {
  return {
    async download(node: VfsNode): Promise<void> {
      const file = await fs.readFile(node.path);
      triggerDownload(payloadToBlob(file.payload), node.name);
      notify(ITEM_MESSAGES.downloaded(node.name));
    },
    async createFolder(parentPath: string, name: string): Promise<VfsNode> {
      const folder = await fs.createFolder(joinPath(parentPath, name));
      notify(ITEM_MESSAGES.created(name));
      return folder;
    },
    async rename(node: VfsNode, name: string): Promise<VfsNode> {
      const renamed = await fs.rename(node.path, name);
      notify(ITEM_MESSAGES.renamedTo(name));
      return renamed;
    },
    async remove(node: VfsNode): Promise<void> {
      await fs.remove(node.path, { recursive: node.kind === "folder" });
      notify(ITEM_MESSAGES.deleted(node.name));
    },
    async setLocked(node: VfsNode, locked: boolean): Promise<VfsNode> {
      const changed = await fs.setLocked(node.path, locked);
      notify(locked ? "Locked" : "Unlocked");
      return changed;
    },
    async setPinned(node: VfsNode, pinned: boolean): Promise<VfsNode> {
      const changed = await fs.setUserMeta(node.path, { isPinned: pinned });
      notify(pinned ? "Pinned" : "Unpinned");
      return changed;
    },
  };
}
