import {
  DIP_BODY_WIDTH,
  DIP_PIN_LENGTH,
  DIP_PIN_SPACING,
  dipLayout,
  type DipPinTable,
} from "@/tools/logic/lib/devices/shared/dip-package";

describe("dipLayout", () => {
  it("puts left pins before the body and right pins after it, one slot per spacing", () => {
    const layout = dipLayout({
      pinCount: 14,
      left: [
        { name: "1A", slot: -3 },
        { name: "1Y", slot: -1, kind: "output" },
      ],
      right: [{ name: "4B", slot: 2 }],
    });

    expect(layout.width).toBe(DIP_BODY_WIDTH);
    expect(layout.pins).toEqual({
      "1A": { x: -DIP_PIN_LENGTH, y: -3 * DIP_PIN_SPACING, direction: "input" },
      "1Y": { x: -DIP_PIN_LENGTH, y: -DIP_PIN_SPACING, direction: "output", initiator: false },
      "4B": { x: DIP_BODY_WIDTH + DIP_PIN_LENGTH, y: 2 * DIP_PIN_SPACING, direction: "input" },
    });
  });

  it.each([
    [14, 112],
    [16, 128],
    [20, 160],
    [24, 192],
  ] as const)("a %i-pin package is %i high", (pinCount, height) => {
    expect(dipLayout({ pinCount, left: [], right: [] }).height).toBe(height);
  });

  it("accepts half-integer slots", () => {
    const layout = dipLayout({
      pinCount: 20,
      left: [{ name: "A1", slot: -3.5 }],
      right: [{ name: "Y4", slot: 4.5, kind: "output" }],
    });
    expect(layout.pins.A1.y).toBe(-56);
    expect(layout.pins.Y4.y).toBe(72);
  });

  it("rejects a slot that is not a multiple of one half", () => {
    expect(() => dipLayout({ pinCount: 14, left: [{ name: "A", slot: 0.25 }], right: [] })).toThrow("A");
  });

  it("moves the right pins out with a wider body", () => {
    const layout = dipLayout({ pinCount: 24, bodyWidth: 70, left: [], right: [{ name: "Q", slot: 0, kind: "output" }] });
    expect(layout.width).toBe(70);
    expect(layout.pins.Q.x).toBe(70 + DIP_PIN_LENGTH);
  });

  it("carries initiator on outputs and bidirectional pins through unchanged", () => {
    const table: DipPinTable = {
      pinCount: 16,
      left: [{ name: "Z", slot: 0.5, kind: "output", initiator: true }],
      right: [{ name: "A1", slot: -3.5, kind: "bidirectional" }],
    };
    const layout = dipLayout(table);
    expect(layout.pins.Z).toEqual({ x: -20, y: 8, direction: "output", initiator: true });
    expect(layout.pins.A1).toEqual({ x: 80, y: -56, direction: "bidirectional" });
  });

  it("says in the layout which pins are open collector, and nothing of the others", () => {
    // The runtime reads the layout, not the table: without it there the
    // part's wired-AND was taken for a clash of drivers.
    const layout = dipLayout({
      pinCount: 16,
      left: [{ name: "Y", slot: 0.5, kind: "output", openCollector: true }],
      right: [
        { name: "IO", slot: -3.5, kind: "bidirectional", openCollector: true },
        { name: "Q", slot: -2.5, kind: "output" },
      ],
    });
    expect(layout.pins.Y).toEqual({ x: -20, y: 8, direction: "output", initiator: false, openCollector: true });
    expect(layout.pins.IO).toEqual({ x: 80, y: -56, direction: "bidirectional", openCollector: true });
    expect(layout.pins.Q).toEqual({ x: 80, y: -40, direction: "output", initiator: false });
  });

  it("rejects initiator on an input and open-collector on an input", () => {
    expect(() => dipLayout({ pinCount: 14, left: [{ name: "A", slot: 0, initiator: true }], right: [] })).toThrow("A");
    expect(() => dipLayout({ pinCount: 14, left: [{ name: "B", slot: 0, openCollector: true }], right: [] })).toThrow("B");
  });

  // A slot past the body's last one drew the pin in the air below it, and nothing said so.
  it("rejects a slot that is off the body: a package has half its pins to a side", () => {
    expect(() => dipLayout({ pinCount: 20, left: [{ name: "CLK", slot: 5.5 }], right: [] })).toThrow("CLK");
    expect(() => dipLayout({ pinCount: 14, left: [], right: [{ name: "Q", slot: -3.5, kind: "output" }] })).toThrow("off the body");
    // The last slot of each size is on it.
    for (const [pinCount, last] of [[14, 3], [16, 3.5], [20, 4.5], [24, 5.5], [28, 6.5]] as const) {
      expect(() => dipLayout({ pinCount, left: [{ name: "A", slot: -last }], right: [{ name: "B", slot: last }] })).not.toThrow();
    }
  });

  it("rejects a pin listed twice", () => {
    expect(() =>
      dipLayout({ pinCount: 14, left: [{ name: "A", slot: 0 }], right: [{ name: "A", slot: 1 }] }),
    ).toThrow("twice");
  });
});
