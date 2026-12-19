/**
 * The line between tabs, over the browser's own BroadcastChannel.
 *
 * `FileSystem.tabs.test.ts` connects two filesystems with a channel of its
 * own; this is the wrapper the app actually uses.
 */
import { createBroadcastVfsChannel, isVfsChannelMessage, type VfsChannelMessage } from "../channel";
import { VFS_CHANNEL_NAME } from "../keys";
import { fileRecord } from "./helpers/records";

/** A BroadcastChannel as the specification describes it: every other object on the name hears a copy. */
class FakeBroadcastChannel extends EventTarget {
  static open: FakeBroadcastChannel[] = [];
  constructor(readonly name: string) {
    super();
    FakeBroadcastChannel.open.push(this);
  }
  postMessage(data: unknown): void {
    for (const other of FakeBroadcastChannel.open) {
      if (other === this || other.name !== this.name) continue;
      other.dispatchEvent(new MessageEvent("message", { data: structuredClone(data) }));
    }
  }
}

const original = globalThis.BroadcastChannel;

afterEach(() => {
  globalThis.BroadcastChannel = original;
  FakeBroadcastChannel.open = [];
});

describe("createBroadcastVfsChannel", () => {
  it("is absent, not broken, in a browser with no BroadcastChannel", () => {
    (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel = undefined;

    expect(createBroadcastVfsChannel()).toBeNull();
  });

  it("reaches the other tabs on the file store's channel, and never the sender", () => {
    globalThis.BroadcastChannel = FakeBroadcastChannel as unknown as typeof BroadcastChannel;
    const tabA = createBroadcastVfsChannel()!;
    const tabB = createBroadcastVfsChannel()!;
    const heardByA: VfsChannelMessage[] = [];
    const heardByB: VfsChannelMessage[] = [];
    tabA.listen((message) => heardByA.push(message));
    tabB.listen((message) => heardByB.push(message));
    const message: VfsChannelMessage = { puts: [fileRecord({ id: "a" })], deletes: ["b"] };

    tabA.post(message);

    expect(FakeBroadcastChannel.open.map((channel) => channel.name)).toEqual([VFS_CHANNEL_NAME, VFS_CHANNEL_NAME]);
    expect(heardByB).toEqual([message]);
    expect(heardByA).toEqual([]);
  });

  it("stops hearing once told to", () => {
    globalThis.BroadcastChannel = FakeBroadcastChannel as unknown as typeof BroadcastChannel;
    const tabA = createBroadcastVfsChannel()!;
    const tabB = createBroadcastVfsChannel()!;
    const heard: VfsChannelMessage[] = [];
    const stop = tabB.listen((message) => heard.push(message));

    stop();
    tabA.post({ puts: [], deletes: ["b"] });

    expect(heard).toEqual([]);
  });

  it("does not fail the save when the message cannot be posted", () => {
    class Refusing extends FakeBroadcastChannel {
      postMessage(): void {
        throw new DOMException("The channel is closed", "InvalidStateError");
      }
    }
    globalThis.BroadcastChannel = Refusing as unknown as typeof BroadcastChannel;
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    expect(() => createBroadcastVfsChannel()!.post({ puts: [], deletes: [] })).not.toThrow();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("isVfsChannelMessage", () => {
  it("accepts what a commit posts", () => {
    expect(isVfsChannelMessage({ puts: [fileRecord({ id: "a" })], deletes: ["b"] })).toBe(true);
    expect(isVfsChannelMessage({ puts: [], deletes: [] })).toBe(true);
  });

  it.each([
    ["nothing", null],
    ["a string", "reload"],
    ["another shape", { type: "reload" }],
    ["records that are not records", { puts: ["a"], deletes: [] }],
    ["a record with no id", { puts: [{ name: "a.bin" }], deletes: [] }],
    ["ids that are not strings", { puts: [], deletes: [1] }],
    ["a missing half", { puts: [] }],
  ])("refuses %s, which a tab on another release might send", (_label, value) => {
    expect(isVfsChannelMessage(value)).toBe(false);
  });
});
