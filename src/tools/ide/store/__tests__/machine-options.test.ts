/**
 * What the Config panel, the floppy drives and the Example button work out,
 * now that they live outside the panels: blank disks, character sets out of a
 * bank, peripherals plugged in, and examples per editor mode.
 */
import { blankDisk, diskFormatFromName, emptyDrive } from "@/tools/ide/lib/blank-disk";
import { createDiskImage } from "@/tools/ide/lib/core/emulator/disk/detect";
import { convertDisk } from "@/tools/ide/lib/disk-converter/convert";
import { charRomForChoice, loadCharRomBank, type CharRomBank } from "@/tools/ide/lib/char-rom-bank";
import { registerAllPeripherals } from "@/tools/ide/lib/core/emulator/components/peripherals/register";
import { examplesFor } from "@/tools/ide/lib/examples";
import { getEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import type { WorkerCommand } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";

registerAllPeripherals();

describe("blank disks", () => {
  it("reads the format from the extension, JV1 by default", () => {
    expect(diskFormatFromName("game.JV3")).toBe("jv3");
    expect(diskFormatFromName("boot.dmk")).toBe("dmk");
    expect(diskFormatFromName("data.bin")).toBe("jv1");
  });

  it("names no format for .dsk, which all three are saved as: the drive goes by the content", () => {
    expect(diskFormatFromName("boot.dsk")).toBe("");
    expect(diskFormatFromName("BOOT.DSK")).toBe("");

    // What the drive then makes of each, as the worker's diskLoad does.
    const jv1 = new Uint8Array(35 * 10 * 256).fill(0xe5);
    jv1.set([0x00, 0xfe, 0x11], 0);
    const images = { jv1, jv3: convertDisk(jv1, "jv1", "jv3"), dmk: convertDisk(jv1, "jv1", "dmk") };
    const mounted = Object.fromEntries(Object.entries(images).map(([id, data]) => [id, createDiskImage(data, diskFormatFromName("boot.dsk")).constructor.name]));

    expect(mounted).toEqual({ jv1: "JV1DiskImage", jv3: "JV3DiskImage", dmk: "DMKDiskImage" });
  });

  it("makes a JV1 of 10 sectors of 256 bytes a track", () => {
    const { data, name } = blankDisk("jv1", 35);
    expect(data.length).toBe(35 * 10 * 256);
    expect(name).toBe("blank-35t.jv1");
  });

  it("makes a JV3 whose header lists every sector and frees the rest", () => {
    const { data } = blankDisk("jv3", 40);
    expect(data.length).toBe(2901 * 3 + 1 + 40 * 10 * 256);
    // Track 1, sector 2 is entry 12.
    // Size code 0 is 256 bytes in a used entry.
    expect([...data.subarray(12 * 3, 12 * 3 + 3)]).toEqual([1, 2, 0x00]);
    // Past the 400 sectors, entries are free.
    expect([...data.subarray(400 * 3, 400 * 3 + 3)]).toEqual([0xff, 0xff, 0xfc]);
  });

  it("goes in the first empty drive, and nowhere when all are full", () => {
    expect(emptyDrive([{ loaded: true }, { loaded: false }, { loaded: false }])).toBe(1);
    // It answered drive 0, and the new disk went in over the one that was there.
    expect(emptyDrive([{ loaded: true }, { loaded: true }])).toBeNull();
  });
});

describe("character sets from a bank", () => {
  const bank: CharRomBank = { base64: btoa(String.fromCharCode(...Array.from({ length: 16 }, (_, i) => i))), slotSize: 4 };

  it("decodes an inline bank and fetches a served one", async () => {
    expect([...(await loadCharRomBank(bank))!]).toHaveLength(16);
    const fetchFn = jest.fn(async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([9, 9]).buffer })) as unknown as typeof fetch;
    expect([...(await loadCharRomBank({ file: "set.bin" }, fetchFn))!]).toEqual([9, 9]);
    expect(fetchFn).toHaveBeenCalledWith("/roms/set.bin");
  });

  it("is no bank at all when its file is not there, and says which file", async () => {
    // public/roms is not shipped. An empty bank was handed on as if it were one,
    // and the screen drew every character from nothing: blank, and silent.
    const warned = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const missing = jest.fn(async () => ({ ok: false, status: 404 })) as unknown as typeof fetch;
    const offline = jest.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;

    expect(await loadCharRomBank({ file: "set.bin" }, missing)).toBeNull();
    expect(await loadCharRomBank({ file: "set.bin" }, offline)).toBeNull();

    // Which file, and why: the status the server gave, or what the fetch threw, kept whole for its stack.
    expect(warned.mock.calls).toEqual([
      ["[ide] the character ROM bank /roms/set.bin could not be loaded: HTTP 404"],
      ["[ide] the character ROM bank /roms/set.bin could not be loaded", expect.objectContaining({ message: "Failed to fetch" })],
    ]);
    warned.mockRestore();
  });

  it("is the machine's own set when the bank is too short to hold the chosen slot", () => {
    // Slots of four bytes: a bank of ten holds slots 0 and 1, and not all of slot 2.
    const short = new Uint8Array(10).fill(7);

    expect([...charRomForChoice(short, bank, { mode: "named", bits: 0, named: 1 })!]).toEqual([7, 7, 7, 7]);
    expect(charRomForChoice(short, bank, { mode: "named", bits: 0, named: 2 })).toBeNull();
    expect(charRomForChoice(new Uint8Array(0), bank, { mode: "combinations", bits: 0, named: -1 })).toBeNull();
    expect(charRomForChoice(null, bank, { mode: "combinations", bits: 0, named: -1 })).toBeNull();
  });

  it("is the machine's own set until one is chosen, and for the default named set", () => {
    const data = new Uint8Array(16);
    expect(charRomForChoice(data, bank, null)).toBeNull();
    expect(charRomForChoice(data, bank, { mode: "named", bits: 3, named: -1 })).toBeNull();
  });

  it("takes the slot the toggle bits make, or the named set's slot", async () => {
    const data = await loadCharRomBank(bank);
    expect([...charRomForChoice(data, bank, { mode: "combinations", bits: 2, named: -1 })!]).toEqual([8, 9, 10, 11]);
    expect([...charRomForChoice(data, bank, { mode: "named", bits: 2, named: 1 })!]).toEqual([4, 5, 6, 7]);
  });
});

describe("peripherals", () => {
  const sent: WorkerCommand[] = [];
  beforeEach(() => {
    sent.length = 0;
    localStorage.clear();
    useActionsStore.getState().register({ send: (cmd) => sent.push(cmd) });
  });

  it("plugs one into the machine and remembers it for that machine alone", () => {
    const before = useMachineOptionsStore.getState().peripheralsVersion;
    expect(useMachineOptionsStore.getState().setPeripheral("trs80-model1", "epson-mx80", true)).toBe(true);
    expect(sent.map((cmd) => cmd.type)).toContain("addComponent");
    expect([...getEnabledPeripherals("trs80-model1")]).toEqual(["epson-mx80"]);
    expect(getEnabledPeripherals("c64").size).toBe(0);
    expect(useMachineOptionsStore.getState().peripheralsVersion).toBe(before + 1);
  });

  it("takes one out, and does nothing for one already in the state asked", () => {
    useMachineOptionsStore.getState().setPeripheral("trs80-model1", "epson-mx80", true);
    sent.length = 0;
    useMachineOptionsStore.getState().setPeripheral("trs80-model1", "epson-mx80", true);
    expect(sent).toEqual([]);
    useMachineOptionsStore.getState().setPeripheral("trs80-model1", "epson-mx80", false);
    expect(sent).toEqual([{ type: "removeComponent", componentId: expect.any(String) }]);
    expect(getEnabledPeripherals("trs80-model1").size).toBe(0);
  });

  it("refuses a peripheral that does not exist", () => {
    expect(useMachineOptionsStore.getState().setPeripheral("trs80-model1", "no-such-thing", true)).toBe(false);
    expect(sent).toEqual([]);
  });
});

describe("examples", () => {
  const config = {
    examples: [{ title: "Lines", source: ["one", "two"] }],
    basicExamples: [{ title: "Hello", source: '10 PRINT "HI"' }],
  } as unknown as MachineConfig;

  it("offers the mode's examples with their lines joined", () => {
    expect(examplesFor(config, "assembly")).toEqual([{ title: "Lines", source: "one\ntwo" }]);
    expect(examplesFor(config, "basic")).toEqual([{ title: "Hello", source: '10 PRINT "HI"' }]);
    expect(examplesFor({} as MachineConfig, "basic")).toEqual([]);
  });
});
