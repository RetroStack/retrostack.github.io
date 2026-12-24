/**
 * The layout of a device as a file describes it.
 *
 * The file readers check a wire's pins against the layout of the config the
 * file gives a device, before any device exists. The runtime builds the
 * device from that config laid over the type's initial one. The readers left
 * the initial config out, so the two disagreed wherever a getLayout's own
 * fallback was not the initial value: a ROM or a RAM written without
 * dataBits had eight data pins to the reader and four once it was built, and
 * a wire to Q5 passed the check and then named a pin the device lacks.
 */
import { DEVICE_INDEX, getInitialLayout, getLayoutForConfigRecord } from "@/tools/logic/lib/devices/index";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { validateSerializedRuntime } from "@/tools/logic/lib/schematic-parser";

const pinsBuilt = (type: string, config: Record<string, unknown>) => {
  const runtime = new LogicRuntime();
  return Object.keys(runtime.getDeviceLayout(runtime.addDevice(type, config))!.pins);
};

describe("the layout of a config as a file gives it", () => {
  it.each(Object.keys(DEVICE_INDEX))("is the layout of the %s built from a file that sets nothing", (type) => {
    const fromRecord = Object.keys(getLayoutForConfigRecord(DEVICE_INDEX[type as keyof typeof DEVICE_INDEX], {}).pins);

    expect(fromRecord).toEqual(pinsBuilt(type, {}));
  });

  it.each(["ROM", "RAM"])("has a %s's four data pins where the file leaves the data width out", (type) => {
    const definition = DEVICE_INDEX[type as keyof typeof DEVICE_INDEX];
    const dataPins = (pins: string[]) => pins.filter((name) => /^Q\d+$/.test(name));

    const fromRecord = Object.keys(getLayoutForConfigRecord(definition, { addrBits: 2 }).pins);

    expect(dataPins(fromRecord)).toEqual(["Q0", "Q1", "Q2", "Q3"]);
    expect(fromRecord).toEqual(pinsBuilt(type, { addrBits: 2 }));
  });

  it("still follows what the file does set", () => {
    const fromRecord = Object.keys(getLayoutForConfigRecord(DEVICE_INDEX.ROM, { addrBits: 2, dataBits: 8 }).pins);

    expect(fromRecord.filter((name) => /^Q\d+$/.test(name))).toHaveLength(8);
    expect(fromRecord).toEqual(pinsBuilt("ROM", { addrBits: 2, dataBits: 8 }));
  });

  it("is the initial layout for the initial config", () => {
    expect(getLayoutForConfigRecord(DEVICE_INDEX.RAM, DEVICE_INDEX.RAM.getInitialConfig!())).toEqual(getInitialLayout(DEVICE_INDEX.RAM));
  });
});

describe("a file with a wire to a pin its device will not have", () => {
  it("is refused: a ROM written without its data width has no Q5", () => {
    const file = {
      nextDeviceId: 2,
      devices: [
        { id: "D0", type: "ROM", config: { addrBits: 2 }, pinConfig: {} },
        { id: "D1", type: "LED", config: {}, pinConfig: {} },
      ],
      connections: [{ from: { deviceId: "D0", pinName: "Q5" }, to: { deviceId: "D1", pinName: "IN" } }],
    };

    expect(validateSerializedRuntime(2, file)).toMatchObject({ success: false });
    // And the same wire to a pin it has is taken.
    file.connections[0]!.from.pinName = "Q3";
    expect(validateSerializedRuntime(2, file)).toMatchObject({ success: true });
  });
});

/*
 * A Reference Point's pin took its width from the list of signal names and
 * not from Bus Width. A file that gives the width alone, which is how the
 * README writes one, got the one name of the initial config: a bus of one
 * line under a width of 8, and a wire from an 8-line bus was a mismatch.
 */
describe("a Reference Point's bus", () => {
  const widthOf = (config: Record<string, unknown>) => {
    const runtime = new LogicRuntime();
    return runtime.getDeviceLayout(runtime.addDevice("REFERENCE_POINT", config))!.pins.P!.width;
  };

  it("is as wide as Bus Width says, with a name made up for each line that has none", () => {
    expect(widthOf({ busWidth: 8 })).toEqual(["D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7"]);
    expect(widthOf({ busWidth: 4, signalNames: ["CLK", "RST"] })).toEqual(["CLK", "RST", "D2", "D3"]);
  });

  it("is no wider than Bus Width where the names run on", () => {
    expect(widthOf({ busWidth: 2, signalNames: ["A", "B", "C", "D"] })).toEqual(["A", "B"]);
  });

  it("is a single line at a width of 1, whatever names are left over", () => {
    expect(widthOf({ busWidth: 1, signalNames: ["A", "B"] })).toBeUndefined();
    expect(widthOf({})).toBeUndefined();
  });

  it("reads the same to the file readers", () => {
    expect(getLayoutForConfigRecord(DEVICE_INDEX.REFERENCE_POINT, { busWidth: 8 }).pins.P!.width).toEqual(widthOf({ busWidth: 8 }));
  });

  it("takes a wire from a bus of its width in a file that gives the width alone", () => {
    const names = ["D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7"];
    const file = {
      nextDeviceId: 2,
      devices: [
        { id: "D0", type: "BUS_MAKER", config: { busWidth: 8, signalNames: names }, pinConfig: {} },
        { id: "D1", type: "REFERENCE_POINT", config: { name: "DATA", busWidth: 8 }, pinConfig: {} },
      ],
      connections: [{ from: { deviceId: "D0", pinName: "BUS" }, to: { deviceId: "D1", pinName: "P" } }],
    };
    const parsed = validateSerializedRuntime(2, file);
    expect(parsed).toMatchObject({ success: true });

    const runtime = LogicRuntime.fromSerialized(JSON.parse(JSON.stringify(file)));

    expect(runtime.validate().errors.filter((error) => error.code === "BUS_WIDTH_MISMATCH")).toEqual([]);
    expect(runtime.getConnections()).toHaveLength(1);
  });
});
