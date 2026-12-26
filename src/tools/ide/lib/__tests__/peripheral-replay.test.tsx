/**
 * Enabled peripherals have to be re-added to the machine, not just remembered.
 *
 * The selection was persisted and read back into the ConfigPanel's checkboxes, but nothing
 * ever replayed it into the worker. The worker rebuilds its component list from the machine
 * config, which knows nothing about optional peripherals — so after a reload, or any
 * machine switch, the panel showed a printer as enabled while the emulator had no printer
 * at all.
 */
import "@/tools/ide/testing/dom-setup";
import {
  getEnabledPeripherals, saveEnabledPeripherals, addPeripheral, removePeripheral,
  replayPeripherals,
} from "@/tools/ide/lib/peripherals";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { registerAllPeripherals } from "@/tools/ide/lib/core/emulator/components/peripherals/register";
import type { WorkerCommand } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { useLayoutStore } from "@/tools/ide/store/layout-store";

registerAllPeripherals();

const MACHINE = "trs80-model1-ei";

/** A peripheral this machine actually offers, so the test is not asserting on a fiction. */
function firstPeripheralFor(machineId: string) {
  const list = peripheralRegistry.getForMachine(machineId);
  expect(list.length).toBeGreaterThan(0); // `${machineId} has no peripherals to test with`
  return list[0];
}

let sent: WorkerCommand[];
const send = (cmd: WorkerCommand) => { sent.push(cmd); };

beforeEach(() => {
  sent = [];
});

describe("peripheral selection storage", () => {
  it("round-trips a selection per machine", () => {
    saveEnabledPeripherals(MACHINE, new Set(["a", "b"]));
    saveEnabledPeripherals("apple1", new Set(["c"]));

    expect(getEnabledPeripherals(MACHINE)).toEqual(new Set(["a", "b"]));
    expect(getEnabledPeripherals("apple1")).toEqual(new Set(["c"]));
    expect(getEnabledPeripherals("c64")).toEqual(new Set());
  });

  it("survives a corrupt store rather than throwing", () => {
    localStorage.setItem("retrostack-ide-peripherals", "{not json");
    const quiet = jest.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(getEnabledPeripherals(MACHINE)).toEqual(new Set());
    } finally {
      quiet.mockRestore();
    }
  });

  it("survives a map of the wrong shape, and writes a fresh one on the next save", () => {
    localStorage.setItem("retrostack-ide-peripherals", JSON.stringify({ [MACHINE]: "epson-mx80" }));
    const quiet = jest.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(getEnabledPeripherals(MACHINE)).toEqual(new Set());
      saveEnabledPeripherals(MACHINE, new Set(["a"]));
    } finally {
      quiet.mockRestore();
    }
    expect(getEnabledPeripherals(MACHINE)).toEqual(new Set(["a"]));
  });
});

describe("adding and removing", () => {
  it("adds the component and wires its default connections", () => {
    const peripheral = firstPeripheralFor(MACHINE);
    expect(addPeripheral(send, peripheral.id)).toBe(true);

    const add = sent.find((c) => c.type === "addComponent");
    expect(add).toMatchObject({
      componentType: peripheral.component.type,
      componentId: peripheral.component.id,
    });
    expect(sent.filter((c) => c.type === "connectPorts")).toHaveLength(
      peripheral.connections?.length ?? 0,
    );
  });

  it("removes by component id", () => {
    const peripheral = firstPeripheralFor(MACHINE);
    expect(removePeripheral(send, peripheral.id)).toBe(true);
    expect(sent).toEqual([
      { type: "removeComponent", componentId: peripheral.component.id },
    ]);
  });

  it("reports an unknown peripheral instead of sending nothing quietly", () => {
    expect(addPeripheral(send, "no-such-peripheral")).toBe(false);
    expect(removePeripheral(send, "no-such-peripheral")).toBe(false);
    expect(sent).toEqual([]);
  });
});

describe("replay", () => {
  it("re-adds everything enabled for the machine", () => {
    const peripheral = firstPeripheralFor(MACHINE);
    saveEnabledPeripherals(MACHINE, new Set([peripheral.id]));

    expect(replayPeripherals(send, MACHINE)).toEqual([peripheral.id]);
    expect(sent.filter((c) => c.type === "addComponent")).toHaveLength(1);
  });

  it("sends nothing for a machine with no selection", () => {
    expect(replayPeripherals(send, "c64")).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("drops a peripheral that no longer exists in the registry", () => {
    // A stored selection outlives the build that wrote it; a removed peripheral must not
    // take the rest of the replay down with it.
    const peripheral = firstPeripheralFor(MACHINE);
    saveEnabledPeripherals(MACHINE, new Set(["retired-peripheral", peripheral.id]));

    expect(replayPeripherals(send, MACHINE)).toEqual([peripheral.id]);
    expect(sent.filter((c) => c.type === "addComponent")).toHaveLength(1);
    // ...and forgets it, rather than re-trying it on every load forever.
    expect(getEnabledPeripherals(MACHINE)).toEqual(new Set([peripheral.id]));
  });
});

describe("the peripheral's panel", () => {
  /** The one peripheral that declares a panel; the registry test covers the others. */
  function printer() {
    const p = peripheralRegistry.get("epson-mx80");
    expect(p?.panel?.id).toBe("printer-output");
    return p!;
  }

  it("is docked when the user enables the peripheral, and only then", () => {
    const addPanel = jest.fn();
    useLayoutStore.setState({ addPanel });

    expect(addPeripheral(send, printer().id, { openPanel: true })).toBe(true);
    expect(addPanel).toHaveBeenCalledTimes(1);
    expect(addPanel).toHaveBeenCalledWith("printer-output");

    addPeripheral(send, printer().id);
    expect(addPanel).toHaveBeenCalledTimes(1);
  });

  it("is never re-opened by a replay, so a closed panel stays closed across reloads", () => {
    const addPanel = jest.fn();
    useLayoutStore.setState({ addPanel });
    saveEnabledPeripherals(MACHINE, new Set([printer().id]));

    expect(replayPeripherals(send, MACHINE)).toEqual([printer().id]);
    expect(addPanel).not.toHaveBeenCalled();
  });
});
