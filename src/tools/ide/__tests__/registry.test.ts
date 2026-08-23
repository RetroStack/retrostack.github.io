import { ComponentRegistry } from "@/tools/ide/lib/core/emulator/registry";
import { GenericRAM } from "@/tools/ide/lib/core/emulator/components/generic/ram";
import { GenericROM } from "@/tools/ide/lib/core/emulator/components/generic/rom";

describe("ComponentRegistry", () => {
  it("registers and creates components", () => {
    const reg = new ComponentRegistry();
    reg.register("generic-ram", (id, config) => new GenericRAM(id, config));
    const ram = reg.create("generic-ram", "main-ram", { start: 0, size: 256 });
    expect(ram.id).toBe("main-ram");
    expect(ram.type).toBe("generic-ram");
  });

  it("throws for unknown types", () => {
    const reg = new ComponentRegistry();
    expect(() => reg.create("nonexistent", "x", {})).toThrow('Unknown component type: "nonexistent"');
  });

  it("checks if a type is registered", () => {
    const reg = new ComponentRegistry();
    expect(reg.has("generic-ram")).toBe(false);
    reg.register("generic-ram", (id, config) => new GenericRAM(id, config));
    expect(reg.has("generic-ram")).toBe(true);
  });

  it("lists registered types", () => {
    const reg = new ComponentRegistry();
    reg.register("generic-ram", (id, config) => new GenericRAM(id, config));
    reg.register("generic-rom", (id, config) => new GenericROM(id, config));
    const types = reg.getRegisteredTypes();
    expect(types).toContain("generic-ram");
    expect(types).toContain("generic-rom");
    expect(types).toHaveLength(2);
  });
});
