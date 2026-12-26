/**
 * Referential-stability guards on the stores the worker drives per frame, plus the
 * display-store's handling of persisted versions.
 */
import "@/tools/ide/testing/dom-setup";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";

describe("disk store", () => {
  it("returns identical references when nothing changed", () => {
    // The worker posts diskState every frame. Allocating a new array and new drive
    // objects unconditionally re-rendered all four FloppyDrivePanels at 60Hz.
    const payload = [
      { drive: 0, track: 3, loaded: true, active: false },
      { drive: 1, track: 0, loaded: false, active: false },
    ];
    useDiskStore.getState().setDrives(payload);

    const first = useDiskStore.getState().drives;
    useDiskStore.getState().setDrives(payload);
    const second = useDiskStore.getState().drives;

    expect(second).toBe(first);
    expect(second[0]).toBe(first[0]);
  });

  it("does not notify subscribers on an unchanged update", () => {
    useDiskStore.getState().setDrives([{ drive: 0, track: 1, loaded: true, active: false }]);
    const listener = jest.fn();
    const unsub = useDiskStore.subscribe(listener);
    useDiskStore.getState().setDrives([{ drive: 0, track: 1, loaded: true, active: false }]);
    unsub();
    expect(listener).not.toHaveBeenCalled();
  });

  it("still updates when a value genuinely changes, and only for that drive", () => {
    useDiskStore.getState().setDrives([
      { drive: 0, track: 1, loaded: true, active: false },
      { drive: 1, track: 5, loaded: true, active: false },
    ]);
    const before = useDiskStore.getState().drives;

    useDiskStore.getState().setDrives([
      { drive: 0, track: 2, loaded: true, active: false },
      { drive: 1, track: 5, loaded: true, active: false },
    ]);
    const after = useDiskStore.getState().drives;

    expect(after).not.toBe(before);
    expect(after[0].track).toBe(2);
    // Untouched drives keep their identity, so their panels do not re-render.
    expect(after[1]).toBe(before[1]);
  });

  it("guards setFileName the same way", () => {
    useDiskStore.getState().setFileName(0, "disk.dsk");
    const before = useDiskStore.getState().drives;
    useDiskStore.getState().setFileName(0, "disk.dsk");
    expect(useDiskStore.getState().drives).toBe(before);
  });
});

describe("a drive coming into use", () => {
  // The panel's light follows this, and the drive's row is drawn again only for it.
  it("is a change to that drive, and to no other", () => {
    useDiskStore.getState().setDrives([
      { drive: 0, track: 0, loaded: true, active: false },
      { drive: 1, track: 0, loaded: true, active: false },
    ]);
    const before = useDiskStore.getState().drives;

    useDiskStore.getState().setDrives([
      { drive: 0, track: 0, loaded: true, active: true },
      { drive: 1, track: 0, loaded: true, active: false },
    ]);

    const after = useDiskStore.getState().drives;
    expect(after[0]).toMatchObject({ active: true });
    expect(after[1]).toBe(before[1]);
  });
});

describe("cassette store", () => {
  it("applies a transport update in a single notification pass", () => {
    // This used to be two separate set() calls per worker message, each notifying every
    // subscriber.
    const listener = jest.fn();
    const unsub = useCassetteStore.subscribe(listener);
    useCassetteStore.getState().setTransport("playing", 100, 5000, 1780000);
    unsub();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("skips the pass entirely when nothing moved", () => {
    useCassetteStore.getState().setTransport("playing", 100, 5000, 1780000);
    const listener = jest.fn();
    const unsub = useCassetteStore.subscribe(listener);
    useCassetteStore.getState().setTransport("playing", 100, 5000, 1780000);
    unsub();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("display-store persistence", () => {

  it("uses the namespaced key for new writes", async () => {
    jest.resetModules();
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");
    useDisplayStore.getState().setPhosphorType("white");
    expect(localStorage.getItem("retrostack-ide-display-settings")).toContain("white");
  });
});

/*
 * The persist middleware writes with a bare setItem. A full store threw out
 * of the setter that had been called: out of a click on the CRT switch.
 */
describe("display-store, when the browser will not store the settings", () => {
  const full = () =>
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("exceeded", "QuotaExceededError");
    });
  afterEach(() => jest.restoreAllMocks());

  it("keeps the setting for this visit and says it was not saved, once", async () => {
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");
    const { useToastStore } = await import("@/tools/ide/store/toast-store");
    const { resetStorageReports } = await import("@/tools/ide/lib/storage-report");
    resetStorageReports();
    useToastStore.setState({ toasts: [] });
    const setItem = full();
    try {
      expect(() => useDisplayStore.getState().setScreenScale(3)).not.toThrow();
      expect(() => useDisplayStore.getState().setCrtEffects(false)).not.toThrow();
    } finally {
      setItem.mockRestore();
    }

    expect(useDisplayStore.getState()).toMatchObject({ screenScale: 3, crtEffects: false });
    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual([
      "Browser storage is full. Your display settings were not saved. Delete saved programs (Load ▸ ×) or export your work to free space.",
    ]);
  });

  it("says so again when it fails after a write that worked", async () => {
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");
    const { useToastStore } = await import("@/tools/ide/store/toast-store");
    const { resetStorageReports } = await import("@/tools/ide/lib/storage-report");
    resetStorageReports();
    useToastStore.setState({ toasts: [] });

    let setItem = full();
    useDisplayStore.getState().setFontSize(15);
    setItem.mockRestore();
    useDisplayStore.getState().setFontSize(16);
    setItem = full();
    useDisplayStore.getState().setFontSize(17);
    setItem.mockRestore();

    expect(useToastStore.getState().toasts).toHaveLength(2);
  });
});

describe("display-store version migration", () => {
  const KEY = "retrostack-ide-display-settings";

  it("passes a version-0 record through, since only the key changed", async () => {
    localStorage.setItem(KEY, JSON.stringify({ state: { phosphorType: "amber" }, version: 0 }));
    jest.resetModules();
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");
    expect(useDisplayStore.getState().phosphorType).toBe("amber");
  });

  it("gives a record from a version this build does not know the defaults", async () => {
    // A rollback after a future shape change: the blind cast used to accept anything.
    localStorage.setItem(KEY, JSON.stringify({ state: { phosphorType: "amber" }, version: 7 }));
    jest.resetModules();
    const { useDisplayStore } = await import("@/tools/ide/store/display-store");
    expect(useDisplayStore.getState().phosphorType).toBe("green");
  });
});

/**
 * What a machine switch has to forget.
 *
 * `machineLoaded` set the run state and nothing else, so every debug panel went
 * on showing values read out of the machine that had just been replaced. After
 * Apple I to Altair 8800, CPU State still showed the 6502's `A: C5, SP: 00FB,
 * PC: FFF2` relabelled as 8080 registers, and the Disassembly panel showed
 * WozMon decoded with the 6502 table under an 8080 machine. Nothing threw and
 * nothing looked stale — it looked like the new machine's state.
 *
 * The dividing line: anything read *out of* the machine goes, anything the user
 * *told* the tool stays.
 *
 * A third category was missed first time round and cost the Memory panel both of
 * its pickers: the machine's *declared layout* — its address spaces and its named
 * regions. Those are not read out of the running machine, they are pushed in
 * during the load, and `resetForNewMachine()` has already cleared them by then.
 * Clearing them again on `machineLoaded` deleted what the load had just written:
 * `views/Page.tsx` sets `namedRegions` from the machine config when the config
 * resolves, and nothing sends it a second time, so the region jump never came
 * back and the address-space picker disappeared with it.
 */
describe("clearing state for a new machine", () => {
  it("drops everything read out of the old machine", () => {
    const emu = useEmulatorStore.getState();
    useEmulatorStore.setState({ cpuState: { pc: 0xfff2, a: 0xc5, sp: 0x00fb }, pc: 0xfff2 });
    emu.setTotalCycles(123456);
    useEmulatorStore.setState({ displayBuffer: new Uint8Array([1, 2, 3]) });
    emu.setEffectiveClockHz(1_480_000);

    useEmulatorStore.getState().clearMachineState();

    const after = useEmulatorStore.getState();
    expect(after.cpuState).toEqual({});
    expect(after.pc).toBeNull();
    expect(after.totalCycles).toBe(0);
    expect(after.displayBuffer).toBeNull();
    expect(after.effectiveClockHz).toBe(0);
  });

  it("drops the debug views that decoded the old machine's memory", () => {
    const dbg = useDebuggerStore.getState();
    dbg.setDisassembly([
      {
        address: 0xff00,
        bytes: [0xd8],
        mnemonic: "CLD",
        operands: "",
        isCurrentPC: false,
        hasBreakpoint: false,
      },
    ]);
    dbg.setMemoryData(new Uint8Array([0xd8, 0x58]));
    dbg.setStackData([{ address: 0x01ff, value: 0x42 }]);

    useDebuggerStore.getState().clearMachineState();

    const after = useDebuggerStore.getState();
    expect(after.disassembly).toEqual([]);
    expect(after.memoryData).toHaveLength(0);
    expect(after.stackData).toEqual([]);
  });

  it("keeps the layout the machine being loaded has already declared", () => {
    // The order that matters: `resetForNewMachine()` clears these when the load
    // starts, the load then fills them in, and `machineLoaded` arrives last. So
    // by the time this runs, what is here belongs to the *new* machine.
    const dbg = useDebuggerStore.getState();
    dbg.setAddressSpaces([{ id: "memory", label: "Memory", size: 0x10000, addressBits: 16 }]);
    dbg.setNamedRegions([{ label: "Level II BASIC", address: 0x0000 }]);
    dbg.setMemoryRegions([
      { id: "rom", type: "rom", start: 0x0000, size: 0x3000 },
    ] as Parameters<typeof dbg.setMemoryRegions>[0]);

    useDebuggerStore.getState().clearMachineState();

    const after = useDebuggerStore.getState();
    expect(after.addressSpaces).toHaveLength(1);
    expect(after.namedRegions).toHaveLength(1);
    expect(after.memoryRegions).toHaveLength(1);
  });

  it("drops the layout when a different machine is being loaded", () => {
    // The other half: this is the call that runs at the *start* of a load, and
    // it is where the previous machine's layout is supposed to go.
    const dbg = useDebuggerStore.getState();
    dbg.setAddressSpaces([{ id: "memory", label: "Memory", size: 0x10000, addressBits: 16 }]);
    dbg.setNamedRegions([{ label: "WozMon", address: 0xff00 }]);

    useDebuggerStore.getState().resetForNewMachine();

    const after = useDebuggerStore.getState();
    expect(after.addressSpaces).toEqual([]);
    expect(after.namedRegions).toEqual([]);
    expect(after.memoryRegions).toEqual([]);
  });

  it("keeps what the user set, because that is not the machine's", () => {
    const dbg = useDebuggerStore.getState();
    dbg.addWatch("PC", "program counter");
    dbg.addBreakpointAtAddress(0x4000);
    dbg.setMemoryViewAddress(0x8000);

    useDebuggerStore.getState().clearMachineState();

    const after = useDebuggerStore.getState();
    expect(after.watchExpressions).toHaveLength(1);
    expect(after.breakpoints).toHaveLength(1);
    expect(after.memoryViewAddress).toBe(0x8000);
  });
});
