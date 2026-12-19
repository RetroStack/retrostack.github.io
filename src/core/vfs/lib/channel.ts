/**
 * Telling the other tabs what this one committed
 *
 * Each tab builds its index once, when it opens, and answers every read from
 * it. Without this a tab kept saving from the copy it had loaded: a rename made
 * in another tab was undone by the next save here, and a file deleted there
 * came back.
 *
 * The message carries the node records themselves. They are small by design,
 * and the receiving tab needs nothing else: content and metadata are read from
 * the database when asked for, so there is no cached copy of those to correct.
 *
 * @module core/vfs/lib/channel
 */

import { VFS_CHANNEL_NAME } from "@/core/vfs/lib/keys";
import type { VfsNodeRecord } from "@/core/vfs/lib/records";

/** One commit that reached the database: what it wrote and what it removed. */
export interface VfsChannelMessage {
  puts: VfsNodeRecord[];
  deletes: string[];
}

/** The line between tabs. Injected, so tests connect two filesystems directly. */
export interface VfsChannel {
  /** Tell every other tab. Never this one. */
  post(message: VfsChannelMessage): void;
  /** Hear the other tabs. Returns the function that stops listening. */
  listen(handler: (message: VfsChannelMessage) => void): () => void;
}

/**
 * Whether something that arrived is a message this release understands.
 *
 * A tab left open across a deploy runs an older build, and whatever it posts
 * arrives here unchecked.
 */
export function isVfsChannelMessage(value: unknown): value is VfsChannelMessage {
  if (typeof value !== "object" || value === null) return false;
  const { puts, deletes } = value as Partial<VfsChannelMessage>;
  return (
    Array.isArray(puts) &&
    puts.every((record) => typeof record === "object" && record !== null && typeof record.id === "string") &&
    Array.isArray(deletes) &&
    deletes.every((id) => typeof id === "string")
  );
}

/** The channel between this browser's tabs, or null where there is no BroadcastChannel. */
export function createBroadcastVfsChannel(): VfsChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;

  const channel = new BroadcastChannel(VFS_CHANNEL_NAME);
  return {
    post: (message) => {
      try {
        channel.postMessage(message);
      } catch (error) {
        // The commit has landed; only the other tabs' view of it is late.
        console.warn("[vfs] could not tell other tabs about a change", error);
      }
    },
    listen: (handler) => {
      const onMessage = (event: MessageEvent) => handler(event.data as VfsChannelMessage);
      channel.addEventListener("message", onMessage);
      return () => channel.removeEventListener("message", onMessage);
    },
  };
}
