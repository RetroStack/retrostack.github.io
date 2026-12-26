/**
 * A machine's saved states, kept in the browser for the next visit.
 *
 * They were kept by the worker alone, in memory: a reload emptied every slot.
 * They are kept in the IDE's database too, beside the ROMs, under a key that
 * says the machine and the slot.
 */
import { closeRomDb, loadRom, saveRom, saveStored } from "@/tools/ide/lib/persistence";
import { forgetState, storedStates, storeState } from "@/tools/ide/lib/saved-state-store";
import { ideStateKey } from "@/tools/ide/lib/storage/keys";
import type { StateSnapshot } from "@/tools/ide/lib/core/emulator/worker/protocol";

const snapshot = (byte: number): StateSnapshot => ({
  cpuState: { pc: 0x4200 + byte, a: byte, halted: false },
  memory: [
    ["main-ram", Uint8Array.of(byte, byte + 1, byte + 2)],
    ["video-ram", new Uint8Array(4).fill(byte)],
  ],
  totalCycles: 1000 + byte,
  timestamp: 1_700_000_000_000 + byte,
});

beforeEach(async () => {
  closeRomDb();
  indexedDB.deleteDatabase("retro-asm-ide");
  await new Promise((r) => setTimeout(r, 0));
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("a machine's saved states, in the browser", () => {
  it("are kept as they were saved, bytes and all, and given back by slot", async () => {
    await storeState("trs80-model1", "before-the-boss", snapshot(1));
    await storeState("trs80-model1", "after", snapshot(2));

    const kept = await storedStates("trs80-model1");

    expect(kept.map((state) => state.slotName).sort()).toEqual(["after", "before-the-boss"]);
    const before = kept.find((state) => state.slotName === "before-the-boss")!.state;
    expect(before).toEqual(snapshot(1));
    expect(before.memory[0]![1]).toBeInstanceOf(Uint8Array);
  });

  it("are each machine's own: a machine whose name another's begins with has none of its", async () => {
    await storeState("trs80-model1", "plain", snapshot(1));
    await storeState("trs80-model1-ei", "with-drives", snapshot(2));

    expect((await storedStates("trs80-model1")).map((state) => state.slotName)).toEqual(["plain"]);
    expect((await storedStates("trs80-model1-ei")).map((state) => state.slotName)).toEqual(["with-drives"]);
    expect(await storedStates("c64")).toEqual([]);
  });

  it("are written over by a save to the same slot", async () => {
    await storeState("c64", "slot", snapshot(1));
    await storeState("c64", "slot", snapshot(9));

    expect(await storedStates("c64")).toEqual([{ slotName: "slot", state: snapshot(9) }]);
  });

  it("keep a slot's name whatever is in it", async () => {
    await storeState("c64", "level 2: the cave / take #3", snapshot(1));

    expect((await storedStates("c64")).map((state) => state.slotName)).toEqual(["level 2: the cave / take #3"]);
  });

  it("are forgotten one at a time", async () => {
    await storeState("c64", "keep", snapshot(1));
    await storeState("c64", "drop", snapshot(2));

    await forgetState("c64", "drop");

    expect((await storedStates("c64")).map((state) => state.slotName)).toEqual(["keep"]);
  });

  it("live beside the ROMs without being taken for one, or one for them", async () => {
    await saveRom("rom-user:c64:kernal", Uint8Array.of(1, 2, 3));
    await storeState("c64", "slot", snapshot(1));

    expect((await storedStates("c64")).map((state) => state.slotName)).toEqual(["slot"]);
    expect(await loadRom("rom-user:c64:kernal")).toEqual(Uint8Array.of(1, 2, 3));
  });

  it("leave out what is under a state's key and is no state, and say so in the console", async () => {
    await storeState("c64", "good", snapshot(1));
    await saveStored(ideStateKey("c64", "damaged"), { cpuState: "not a state" });
    await saveStored(ideStateKey("c64", "bytes"), Uint8Array.of(1, 2, 3));
    await saveStored(ideStateKey("c64", "short"), { cpuState: {}, memory: [["ram", "not bytes"]], totalCycles: 1, timestamp: 1 });

    expect((await storedStates("c64")).map((state) => state.slotName)).toEqual(["good"]);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("[ide]"), expect.stringContaining("damaged"));
  });
});
