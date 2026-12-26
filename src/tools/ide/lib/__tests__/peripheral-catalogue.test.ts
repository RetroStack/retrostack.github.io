/**
 * The page knows the peripherals there are.
 *
 * The catalogue of peripherals was filled in by the emulator's start-up, which
 * runs in the worker. The page has its own copy of every module, and nothing
 * on the page filled its copy: the Config panel's Peripherals section, which
 * lists what the catalogue holds for the machine, listed nothing, and no
 * printer, synthesiser, joystick or drive could be plugged in by anyone. The
 * suites did not see it: they run the emulator in the page's own realm, or
 * filled the catalogue themselves.
 *
 * This file imports what the page imports and nothing of the worker's.
 */
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { getEnabledPeripherals } from "@/tools/ide/lib/peripherals";

beforeEach(() => localStorage.clear());

describe("the catalogue of peripherals, on the page", () => {
  it("lists what plugs into a Model I with its expansion interface", () => {
    expect(peripheralRegistry.getForMachine("trs80-model1-ei").map((peripheral) => peripheral.id).sort()).toEqual([
      "epson-mx80",
      "orchestra-85",
      "screen-printer",
      "stringy-floppy",
      "trs80-joystick",
      "votrax-sc01",
    ]);
  });

  it("lists what plugs into a Model I without one, and nothing for a machine nothing plugs into", () => {
    expect(peripheralRegistry.getForMachine("trs80-model1").map((peripheral) => peripheral.id).sort()).toEqual(["screen-printer", "trs80-joystick"]);
    expect(peripheralRegistry.getForMachine("altair8800")).toEqual([]);
  });

  it("knows each one by its id", () => {
    expect(peripheralRegistry.has("epson-mx80")).toBe(true);
    expect(peripheralRegistry.get("votrax-sc01")).toMatchObject({ name: "Votrax SC-01 Voice Synthesizer", category: "speech" });
    expect(peripheralRegistry.has("no-such-printer")).toBe(false);
  });

  it("lets the Config panel's switch plug one in: the page's own store takes it", () => {
    // It refused every one: none was in the catalogue it looked them up in.
    expect(useMachineOptionsStore.getState().setPeripheral("trs80-model1-ei", "epson-mx80", true)).toBe(true);

    expect([...getEnabledPeripherals("trs80-model1-ei")]).toEqual(["epson-mx80"]);
  });
});
