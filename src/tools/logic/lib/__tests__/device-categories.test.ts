/*
 * What each device category is called. The picker had one table of names,
 * the showcase another, and the Properties panel made a third from the
 * category's key: a flip-flop was under "Flip-Flops", "Flip-Flops & Latches"
 * and "Flip Flops", and a multiplexer's category read "Mux".
 */
import { DEVICE_CATEGORY_LABELS } from "@/tools/logic/lib/devices/categories";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";

describe("the device categories' names", () => {
  it("name every category a device is in", () => {
    const used = new Set(Object.values(DEVICE_INDEX).map((definition) => definition.category));
    expect(used.size).toBeGreaterThan(20);
    for (const category of used) expect(DEVICE_CATEGORY_LABELS[category]).toMatch(/\S/);
  });

  it("give each category a name of its own", () => {
    const names = Object.values(DEVICE_CATEGORY_LABELS);
    expect(new Set(names).size).toBe(names.length);
  });

  // The showcase's search matches these, and an agent's devices_list_showcases with it.
  it("are the fuller names the showcase lists its demos under", () => {
    expect(DEVICE_CATEGORY_LABELS).toMatchObject({
      sources: "Power Sources",
      generators: "Signal Generators",
      "flip-flops": "Flip-Flops & Latches",
      mux: "Multiplexers",
      passive: "Passive Components",
      "74xx-gates": "74xx Gates",
      "74xx-buffers": "74xx Buffers & Drivers",
      "74xx-special": "74xx Special Functions",
    });
  });
});
