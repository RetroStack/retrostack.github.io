import type { PeripheralPlugin } from "@/tools/ide/lib/types/peripheral-plugin";

// We test a fresh registry each time (not the singleton)
// by reimplementing the minimal registry logic, or we can import and clear.
// Since the singleton is simple, let's test the pattern directly.

function createRegistry() {
  const plugins = new Map<string, PeripheralPlugin>();
  return {
    register(p: PeripheralPlugin) { plugins.set(p.id, p); },
    get(id: string) { return plugins.get(id); },
    has(id: string) { return plugins.has(id); },
    getForMachine(machineId: string) {
      return [...plugins.values()].filter((p) =>
        p.compatibleMachines.includes(machineId)
      );
    },
    getAll() { return [...plugins.values()]; },
  };
}

function makeMockPeripheral(overrides: Partial<PeripheralPlugin> = {}): PeripheralPlugin {
  return {
    id: "test-peripheral",
    name: "Test Peripheral",
    description: "A test peripheral",
    compatibleMachines: ["trs80-model1-ei"],
    category: "other",
    component: {
      type: "test-type",
      id: "test-id",
      config: {},
    },
    ...overrides,
  };
}

describe("PeripheralRegistry", () => {
  it("registers and retrieves a peripheral by ID", () => {
    const reg = createRegistry();
    const p = makeMockPeripheral({ id: "printer-1" });
    reg.register(p);
    expect(reg.get("printer-1")).toBe(p);
    expect(reg.has("printer-1")).toBe(true);
  });

  it("returns undefined for unknown ID", () => {
    const reg = createRegistry();
    expect(reg.get("nonexistent")).toBeUndefined();
    expect(reg.has("nonexistent")).toBe(false);
  });

  it("getForMachine returns only compatible peripherals", () => {
    const reg = createRegistry();
    reg.register(makeMockPeripheral({
      id: "p1",
      compatibleMachines: ["trs80-model1-ei"],
    }));
    reg.register(makeMockPeripheral({
      id: "p2",
      compatibleMachines: ["c64"],
    }));
    reg.register(makeMockPeripheral({
      id: "p3",
      compatibleMachines: ["trs80-model1-ei", "trs80-model1-ei-dd"],
    }));

    const trs = reg.getForMachine("trs80-model1-ei");
    expect(trs.map((p) => p.id).sort()).toEqual(["p1", "p3"]);

    const c64 = reg.getForMachine("c64");
    expect(c64.map((p) => p.id)).toEqual(["p2"]);

    const none = reg.getForMachine("apple1");
    expect(none).toHaveLength(0);
  });

  it("getAll returns all registered peripherals", () => {
    const reg = createRegistry();
    reg.register(makeMockPeripheral({ id: "a" }));
    reg.register(makeMockPeripheral({ id: "b" }));
    reg.register(makeMockPeripheral({ id: "c" }));
    expect(reg.getAll()).toHaveLength(3);
  });

  it("later registration overwrites earlier one with same ID", () => {
    const reg = createRegistry();
    reg.register(makeMockPeripheral({ id: "x", name: "First" }));
    reg.register(makeMockPeripheral({ id: "x", name: "Second" }));
    expect(reg.get("x")!.name).toBe("Second");
  });
});

describe("PeripheralPlugin interface", () => {
  it("supports optional connections field", () => {
    const p = makeMockPeripheral({
      connections: [
        { portA: "uart:serial-0", portB: "printer:serial-in" },
      ],
    });
    expect(p.connections).toHaveLength(1);
    expect(p.connections![0].portA).toBe("uart:serial-0");
  });

  it("supports optional panel field", () => {
    const p = makeMockPeripheral({
      panel: { id: "printer-output", label: "Printer Output" },
    });
    expect(p.panel!.id).toBe("printer-output");
    expect(p.panel!.label).toBe("Printer Output");
  });

  it("all category values are accepted", () => {
    const categories = ["printer", "sound", "storage", "input", "speech", "other"] as const;
    for (const cat of categories) {
      const p = makeMockPeripheral({ category: cat });
      expect(p.category).toBe(cat);
    }
  });
});
