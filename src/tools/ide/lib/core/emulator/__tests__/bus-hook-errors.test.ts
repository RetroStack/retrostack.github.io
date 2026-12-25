/**
 * A hook on the bus that throws does not break the read or the write it was
 * called for. It used to vanish as well: the bus caught it and told nobody.
 */
import { SystemBus } from "@/tools/ide/lib/core/emulator/bus";
import { GenericRAM } from "@/tools/ide/lib/core/emulator/components/generic/ram";

function busWithRam() {
  const bus = new SystemBus();
  bus.addComponent(new GenericRAM("ram", { start: 0x4000, size: 0x100 }));
  return bus;
}

describe("a bus hook that throws", () => {
  it("is reported to whoever asked to hear of it, and the write still lands", () => {
    const bus = busWithRam();
    const heard: [string, unknown][] = [];
    bus.onHookError = (kind, error) => heard.push([kind, error]);
    bus.onWrite = () => {
      throw new Error("write hook broke");
    };

    bus.writeByte(0x4000, 0x42);

    expect(bus.readByteRaw(0x4000)).toBe(0x42);
    expect(heard).toEqual([["write", new Error("write hook broke")]]);
  });

  it("is reported for a read too, and the read still answers", () => {
    const bus = busWithRam();
    const heard: string[] = [];
    bus.onHookError = (kind) => heard.push(kind);
    bus.writeByte(0x4001, 0x07);
    bus.onRead = () => {
      throw new Error("read hook broke");
    };
    bus.readHooksActive = true;

    expect(bus.readByte(0x4001)).toBe(0x07);
    expect(heard).toEqual(["read"]);
  });

  it("goes unheard, as before, where nobody asked", () => {
    const bus = busWithRam();
    bus.onWrite = () => {
      throw new Error("write hook broke");
    };

    expect(() => bus.writeByte(0x4000, 1)).not.toThrow();
  });
});
