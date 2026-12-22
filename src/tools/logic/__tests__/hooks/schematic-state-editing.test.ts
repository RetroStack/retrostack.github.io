/** @jest-environment jsdom */

/**
 * The editor's whole state machine.
 *
 * `useSchematicState` composes fourteen smaller hooks — junctions, alignment,
 * transforms, decorations, wire drawing, wire-segment dragging, device
 * placement, bezier point editing, selection, the clipboard, file ops — and
 * hands them out as eight slices. Testing it here rather than each sub-hook
 * against hand-built deps is deliberate: the deps are the composition, and a
 * sub-hook test that constructs them by hand asserts against my idea of the
 * wiring rather than the wiring itself.
 *
 * Everything runs over a real `LogicRuntime`, so an operation that claims to
 * have connected two pins has to have actually connected them.
 */
import { act, renderHook } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { useSchematicState } from "@/tools/logic/hooks/useSchematicState";
import type {
  DecorationId,
  RectangleDecoration,
  DecorationStyle,
  DeviceId,
  GroupId,
  JunctionId,
  Point,
  SchematicData,
  SelectionTarget,
  WireId,
} from "@/tools/logic/lib/types";

const STYLE: DecorationStyle = { strokeColor: "#fff", strokeWidth: 1, opacity: 1 };

/*
 * Saving goes through `@/core/lib/download`, which builds a Blob and an object
 * URL. jsdom has neither `URL.createObjectURL` nor a Blob that can be read
 * synchronously, so the blob is captured here and read back from the call.
 */
let savedBlob: Blob | null = null;
const createObjectURL = jest.fn((blob: unknown) => {
  savedBlob = blob as Blob;
  return "blob:schematic";
});

beforeAll(() => {
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createObjectURL });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: jest.fn() });
});

beforeEach(() => {
  createObjectURL.mockClear();
  savedBlob = null;
});

/** The text of whatever the last save handed to `createObjectURL`. */
async function savedText(): Promise<string> {
  return savedBlob!.text();
}

/** A `File` whose `text()` resolves to the given contents. */
function fileOf(contents: string): File {
  return {
    name: "schematic.json",
    text: async () => contents,
  } as unknown as File;
}

/** Two toggles into an AND gate into an LED, positioned on the sheet. */
function circuit(): { data: SchematicData; ids: Record<string, DeviceId> } {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("VALUE_TOGGLE");
  const b = runtime.addDevice("VALUE_TOGGLE");
  const gate = runtime.addDevice("AND");
  const led = runtime.addDevice("LED");
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" });
  runtime.addConnection({ deviceId: b, pinName: "OUT" }, { deviceId: gate, pinName: "IN1" });
  runtime.addConnection({ deviceId: gate, pinName: "Y" }, { deviceId: led, pinName: "IN" });
  const positions = new Map(
    [a, b, gate, led].map((id, i) => [id, { x: 40 + i * 100, y: 30 + i * 40 }]),
  );
  return { data: { version: 1, runtime: runtime.serialize(), positions }, ids: { a, b, gate, led } };
}

function mount(data: SchematicData = circuit().data, options?: Parameters<typeof useSchematicState>[1]) {
  return renderHook(() => useSchematicState(data, options));
}

type State = ReturnType<typeof mount>["result"];

/** The `LogicRuntime` itself, two hops below the runtime slice. */
function rt(result: State): LogicRuntime {
  return result.current.runtime.runtime.runtime;
}

/** The midpoint of a wire's first segment — a point guaranteed to be on it. */
function firstSegmentMidpoint(result: State, wireId: WireId): Point {
  const points = result.current.document.wires.get(wireId)!.points;
  return { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
}

/** A rectangle decoration, since every decoration test needs one. */
function addRect(result: State, position: Point = { x: 10, y: 10 }): DecorationId {
  let id!: DecorationId;
  act(() => {
    id = result.current.document.addDecoration({
      type: "rectangle",
      position,
      width: 40,
      height: 20,
      style: STYLE,
    } as Omit<RectangleDecoration, "id">);
  });
  return id;
}

describe("modes", () => {
  it("opens in edit mode with the select tool", () => {
    const { result } = mount();

    expect(result.current.mode.mode).toBe("edit");
    expect(result.current.mode.editMouseMode).toBe("select");
    expect(result.current.mode.bezierEditMode).toBe("normal");
    expect(result.current.mode.touchSelectMode).toBe(false);
  });

  it("opens in the mode it is given", () => {
    const { result } = mount(circuit().data, { initialMode: "debug" });

    expect(result.current.mode.mode).toBe("debug");
  });

  it("switches mode, tool and touch-select", () => {
    const { result } = mount();

    act(() => result.current.mode.setMode("run"));
    act(() => result.current.mode.setEditMouseMode("pan"));
    act(() => result.current.mode.setTouchSelectMode(true));
    act(() => result.current.mode.setBezierEditMode("add"));

    expect(result.current.mode.mode).toBe("run");
    expect(result.current.mode.editMouseMode).toBe("pan");
    expect(result.current.mode.touchSelectMode).toBe(true);
    expect(result.current.mode.bezierEditMode).toBe("add");
  });
});

describe("the document", () => {
  it("starts from the positions it was given", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    expect(result.current.document.positions.get(ids.gate)).toMatchObject({ x: 240, y: 110 });
  });

  it("seeds wires from the runtime's connections", () => {
    // The showcase format declares connected pins and no wire list, so a
    // schematic that draws nothing is the failure this seeding exists to stop.
    const { result } = mount();

    expect(result.current.document.wires.size).toBe(3);
  });

  it("moves a device", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.document.setDevicePosition(ids.led, { x: 500, y: 500 }));

    expect(result.current.document.positions.get(ids.led)).toMatchObject({ x: 500, y: 500 });
  });

  it("rotates and flips a device through its transform", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    expect(result.current.document.getDeviceTransform(ids.gate)).toMatchObject({
      rotation: 0,
      flipH: false,
      flipV: false,
    });

    act(() =>
      result.current.document.setDeviceTransform(ids.gate, { rotation: 90, flipH: true, flipV: false }),
    );

    expect(result.current.document.getDeviceTransform(ids.gate)).toMatchObject({ rotation: 90, flipH: true });
  });

  it("adds, updates and removes a wire", () => {
    const { result } = mount();
    const wire = { id: "W99" as WireId, points: [{ x: 0, y: 0 }, { x: 50, y: 0 }] };

    act(() => result.current.document.addWire(wire));
    expect(result.current.document.wires.get("W99" as WireId)).toBeDefined();

    act(() => result.current.document.updateWirePoints("W99" as WireId, [{ x: 0, y: 0 }, { x: 90, y: 0 }]));
    expect(result.current.document.wires.get("W99" as WireId)?.points[1]).toMatchObject({ x: 90 });

    act(() => result.current.document.removeWire("W99" as WireId));
    expect(result.current.document.wires.has("W99" as WireId)).toBe(false);
  });

  it("finds the wires attached to a device", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    // The gate has three pins in use: two in, one out.
    expect(result.current.document.getWiresConnectedToDevice(ids.gate)).toHaveLength(3);
    expect(result.current.document.getWiresConnectedToDevice(ids.led)).toHaveLength(1);
  });
});

describe("junctions", () => {
  it("adds one and finds it again by point", () => {
    const { result } = mount();

    let id!: ReturnType<typeof result.current.document.addJunction>;
    act(() => {
      id = result.current.document.addJunction({ x: 100, y: 100 });
    });

    expect(result.current.document.junctions.get(id)).toMatchObject({ position: { x: 100, y: 100 } });
    // Hit testing is by proximity, not by exact coordinate — a tap is never
    // exactly on the point.
    expect(result.current.document.getJunctionAtPoint({ x: 102, y: 101 })?.id).toBe(id);
    expect(result.current.document.getJunctionAtPoint({ x: 400, y: 400 })).toBeNull();
  });

  it("tracks which wires meet at it", () => {
    const { result } = mount();
    const [wireId] = [...mount().result.current.document.wires.keys()];

    let id!: ReturnType<typeof result.current.document.addJunction>;
    act(() => {
      id = result.current.document.addJunction({ x: 100, y: 100 });
    });
    act(() => result.current.document.addWireToJunction(id, wireId));
    expect(result.current.document.junctions.get(id)?.wireIds).toContain(wireId);

    act(() => result.current.document.removeWireFromJunction(id, wireId));
    expect(result.current.document.junctions.get(id)?.wireIds).not.toContain(wireId);
  });

  it("splits a wire in two when a junction is dropped on it", () => {
    const { result } = mount();
    // A wire of the tool's own drawing: grid-aligned, which the seeded ones
    // are not — see the defect below. The id is above the generator's next
    // value so the two halves cannot be handed the id being split.
    const wireId = "W900" as WireId;
    act(() =>
      result.current.document.addWire({
        id: wireId,
        points: [
          { x: 100, y: 100 },
          { x: 300, y: 100 },
        ],
      }),
    );
    const before = result.current.document.wires.size;

    let created: { junctionId: unknown } | null = null;
    act(() => {
      created = result.current.document.createJunctionOnWire({ x: 200, y: 100 }, wireId);
    });

    // One wire in, two out — and the original id is gone, which is why the
    // selection has to be cleared when this happens.
    expect(created).not.toBeNull();
    expect(result.current.document.wires.size).toBe(before + 1);
    expect(result.current.document.wires.has(wireId)).toBe(false);
  });

  it("reports nothing for a click that misses the wire", () => {
    const { result } = mount();
    const wireId = "W900" as WireId;
    act(() =>
      result.current.document.addWire({
        id: wireId,
        points: [
          { x: 100, y: 100 },
          { x: 300, y: 100 },
        ],
      }),
    );

    let created: unknown = "unset";
    act(() => {
      created = result.current.document.createJunctionOnWire({ x: 200, y: 400 }, wireId);
    });

    expect(created).toBeNull();
  });

  /*
   * `findNearestPointOnWire` snapped its result to the grid. On a wire that
   * is not on the grid, every wire seeded from a runtime connection, since
   * pin positions are wherever the device layout puts them, the snapped
   * point was off the wire: the split found nothing there, and the junction
   * was created and removed again. The user saw a click that did nothing.
   */
  it("places a junction on a wire that is not grid-aligned, on the wire", () => {
    const { result } = mount();
    const wireId = [...result.current.document.wires.keys()][0];
    const wire = result.current.document.wires.get(wireId)!;
    const onTheWire = firstSegmentMidpoint(result, wireId);
    // Genuinely off the grid.
    expect(onTheWire.y % 10).not.toBe(0);

    let created: { junctionId: JunctionId; position: Point } | null = null;
    act(() => {
      created = result.current.document.createJunctionOnWire(onTheWire, wireId);
    });

    expect(created).not.toBeNull();
    expect(result.current.document.junctions.size).toBe(1);
    // On the segment it was dropped on: the same y, and an x between its ends.
    const { position } = created!;
    expect(position.y).toBe(wire.points[0].y);
    expect(position.x).toBeGreaterThan(Math.min(wire.points[0].x, wire.points[1].x));
    expect(position.x).toBeLessThan(Math.max(wire.points[0].x, wire.points[1].x));
    // And the wire is two wires that meet there.
    const halves = [...result.current.document.wires.values()].filter((w) => w.toJunction === created!.junctionId || w.fromJunction === created!.junctionId);
    expect(halves).toHaveLength(2);
    expect(halves.map((w) => (w.toJunction ? w.points.at(-1) : w.points[0]))).toEqual([position, position]);
  });

  it("removes a junction", () => {
    const { result } = mount();

    let id!: ReturnType<typeof result.current.document.addJunction>;
    act(() => {
      id = result.current.document.addJunction({ x: 100, y: 100 });
    });
    act(() => result.current.document.removeJunction(id));

    expect(result.current.document.junctions.has(id)).toBe(false);
  });
});

describe("decorations", () => {
  it("adds, updates and removes one", () => {
    const { result } = mount();
    const id = addRect(result);

    expect(result.current.document.decorations.get(id)).toMatchObject({ type: "rectangle", width: 40 });

    act(() => result.current.document.updateDecoration(id, { width: 200 } as never));
    expect(result.current.document.decorations.get(id)).toMatchObject({ width: 200 });

    act(() => result.current.document.removeDecoration(id));
    expect(result.current.document.decorations.has(id)).toBe(false);
  });

  it("restyles one without touching its geometry", () => {
    const { result } = mount();
    const id = addRect(result);

    act(() => result.current.document.updateDecorationStyle(id, { strokeColor: "#f0f" }));

    expect(result.current.document.decorations.get(id)?.style.strokeColor).toBe("#f0f");
    expect(result.current.document.decorations.get(id)).toMatchObject({ width: 40 });
  });

  it("orders them front to back", () => {
    const { result } = mount();
    const first = addRect(result, { x: 0, y: 0 });
    const second = addRect(result, { x: 5, y: 5 });

    const z = (id: DecorationId) => result.current.document.decorations.get(id)?.zIndex ?? 0;

    act(() => result.current.document.bringDecorationToFront(first));
    expect(z(first)).toBeGreaterThan(z(second));

    act(() => result.current.document.sendDecorationToBack(first));
    expect(z(first)).toBeLessThan(z(second));

    act(() => result.current.document.bringDecorationForward(first));
    act(() => result.current.document.sendDecorationBackward(first));
    expect(z(first)).toBeLessThan(z(second));
  });

  it("remembers the style the next shape should use", () => {
    const { result } = mount();

    act(() => result.current.document.setDefaultDecorationStyle({ ...STYLE, strokeColor: "#0ff" }));

    expect(result.current.document.defaultDecorationStyle.strokeColor).toBe("#0ff");
  });
});

describe("selection", () => {
  it("selects a device and clears again", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.gate }));
    expect(result.current.selection.isDeviceSelected(ids.gate)).toBe(true);
    expect(result.current.selection.isDeviceSelected(ids.led)).toBe(false);

    act(() => result.current.selection.clearSelection());
    expect(result.current.selection.selection).toBeNull();
  });

  it("grows and shrinks a multi-selection", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.selection.addToSelection(ids.a));
    act(() => result.current.selection.addToSelection(ids.b));
    expect(result.current.selection.isDeviceSelected(ids.a)).toBe(true);
    expect(result.current.selection.isDeviceSelected(ids.b)).toBe(true);

    act(() => result.current.selection.removeFromSelection(ids.a));
    expect(result.current.selection.isDeviceSelected(ids.a)).toBe(false);
    expect(result.current.selection.isDeviceSelected(ids.b)).toBe(true);
  });

  it("toggles a device in and out", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.selection.toggleDeviceSelection(ids.gate));
    expect(result.current.selection.isDeviceSelected(ids.gate)).toBe(true);
    act(() => result.current.selection.toggleDeviceSelection(ids.gate));
    expect(result.current.selection.isDeviceSelected(ids.gate)).toBe(false);
  });

  /*
   * The helpers rebuilt the selection from its device ids, on the selection
   * of the last render. A decoration, a wire or a junction beside the device
   * was dropped, and of several calls in one event the last one counted.
   */
  describe("beside what is not a device", () => {
    it("adds a device to a selected decoration and takes it out again", () => {
      const { data, ids } = circuit();
      const { result } = mount(data);
      const rect = addRect(result);
      act(() => result.current.selection.setSelection({ type: "decoration", decorationId: rect }));

      act(() => result.current.selection.addToSelection(ids.a));
      expect(result.current.selection.selection).toEqual({ type: "multi", deviceIds: [ids.a], wireIds: [], decorationIds: [rect] });

      act(() => result.current.selection.removeFromSelection(ids.a));
      expect(result.current.selection.selection).toEqual({ type: "decoration", decorationId: rect });
    });

    it("toggles a device beside selected wires and junctions, and leaves them", () => {
      const { data, ids } = circuit();
      const { result } = mount(data);
      const [wireId] = [...result.current.document.wires.keys()];
      const beside: SelectionTarget = { type: "multi", deviceIds: [ids.a], wireIds: [wireId], junctionIds: ["J0" as JunctionId] };
      act(() => result.current.selection.setSelection(beside));

      act(() => result.current.selection.toggleDeviceSelection(ids.gate));
      expect(result.current.selection.selection).toEqual({ ...beside, deviceIds: [ids.a, ids.gate] });

      act(() => result.current.selection.toggleDeviceSelection(ids.gate));
      expect(result.current.selection.selection).toEqual(beside);
    });

    it("adds up several calls made in one event", () => {
      const { data, ids } = circuit();
      const { result } = mount(data);

      act(() => {
        result.current.selection.addToSelection(ids.a);
        result.current.selection.addToSelection(ids.b);
        result.current.selection.addToSelection(ids.gate);
      });

      expect(result.current.selection.selection).toEqual({ type: "multi", deviceIds: [ids.a, ids.b, ids.gate], wireIds: [] });
    });

    it("keeps the selected decorations when a rubber band adds devices with Shift", () => {
      const { data, ids } = circuit();
      const { result } = mount(data);
      const rect = addRect(result, { x: 2000, y: 2000 });
      act(() => result.current.selection.setSelection({ type: "decoration", decorationId: rect }));

      act(() => result.current.interaction.startRectangleSelect({ x: 0, y: 0 }, "left", "add"));
      act(() => result.current.interaction.updateRectangleSelect({ x: 900, y: 900 }));
      act(() => result.current.interaction.completeRectangleSelect());

      expect(result.current.selection.selection).toEqual({ type: "multi", deviceIds: Object.values(ids), wireIds: [], decorationIds: [rect] });
    });

    it("takes the devices a rubber band catches with Ctrl out of the selection, and leaves the rest", () => {
      const { data, ids } = circuit();
      const { result } = mount(data);
      const rect = addRect(result, { x: 2000, y: 2000 });
      act(() => result.current.selection.setSelection({ type: "multi", deviceIds: [ids.a, ids.led], wireIds: [], decorationIds: [rect] }));

      act(() => result.current.interaction.startRectangleSelect({ x: 0, y: 0 }, "left", "remove"));
      act(() => result.current.interaction.updateRectangleSelect({ x: 900, y: 900 }));
      act(() => result.current.interaction.completeRectangleSelect());

      expect(result.current.selection.selection).toEqual({ type: "decoration", decorationId: rect });
    });
  });

  it("carries the hover highlights", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.selection.setHighlightedPin({ deviceId: ids.gate, pinName: "Y" }));
    expect(result.current.selection.highlightedPin).toMatchObject({ pinName: "Y" });

    act(() => result.current.selection.setHighlightedConnection("C0" as never));
    expect(result.current.selection.highlightedConnection).toBe("C0");
  });

  it("drops a selection whose device has been deleted", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.led }));
    act(() => result.current.actions.deleteSelected());

    // A selection cannot outlive what it points at — every panel reading it
    // would otherwise render against a device the runtime no longer has.
    expect(result.current.selection.selection).toBeNull();
  });
});

describe("editing the selection", () => {
  it("deletes a device and its wires from the runtime", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.gate }));
    act(() => result.current.actions.deleteSelected());

    expect(rt(result).getDevice(ids.gate)).toBeFalsy();
    expect(result.current.document.positions.has(ids.gate)).toBe(false);
    // All three of the gate's wires go with it.
    expect(result.current.document.wires.size).toBe(0);
  });

  it("duplicates a device, offset from the original", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    const original = result.current.document.positions.get(ids.gate)!;

    let copies: DeviceId[] | null = null;
    act(() => {
      copies = result.current.actions.duplicateSelected();
    });
    expect(copies).toBeNull(); // nothing selected

    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.gate }));
    act(() => {
      copies = result.current.actions.duplicateSelected();
    });

    expect(copies).toHaveLength(1);
    const copy = result.current.document.positions.get(copies![0])!;
    expect(copy.x !== original.x || copy.y !== original.y).toBe(true);
    expect(rt(result).getDevice(copies![0])?.type).toBe("AND");
  });

  it("aligns a multi-selection to one edge", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() =>
      result.current.selection.setSelection({
        type: "multi",
        deviceIds: [ids.a, ids.b, ids.gate],
        wireIds: [],
      }),
    );
    act(() => result.current.actions.alignSelected("left"));

    const xs = [ids.a, ids.b, ids.gate].map((id) => result.current.document.positions.get(id)!.x);
    expect(new Set(xs).size).toBe(1);
    expect(xs[0]).toBe(40); // the leftmost of the three
  });

  it("aligns to the top edge", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() =>
      result.current.selection.setSelection({ type: "multi", deviceIds: [ids.a, ids.led], wireIds: [] }),
    );
    act(() => result.current.actions.alignSelected("top"));

    expect(result.current.document.positions.get(ids.led)!.y).toBe(30);
  });

  it("distributes three devices evenly", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => result.current.document.setDevicePosition(ids.b, { x: 60, y: 30 }));

    act(() =>
      result.current.selection.setSelection({
        type: "multi",
        deviceIds: [ids.a, ids.b, ids.gate],
        wireIds: [],
      }),
    );
    act(() => result.current.actions.distributeSelected("horizontal"));

    const [x0, x1, x2] = [ids.a, ids.b, ids.gate]
      .map((id) => result.current.document.positions.get(id)!.x)
      .sort((p, q) => p - q);
    expect(x1 - x0).toBeCloseTo(x2 - x1, 0);
  });

  it("does nothing when fewer than three items are selected", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    const before = result.current.document.positions.get(ids.b)!.x;

    act(() =>
      result.current.selection.setSelection({ type: "multi", deviceIds: [ids.a, ids.b], wireIds: [] }),
    );
    act(() => result.current.actions.distributeSelected("horizontal"));

    expect(result.current.document.positions.get(ids.b)!.x).toBe(before);
  });

  it("rotates a device through the four quarter turns and back", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.gate }));

    for (const expected of [90, 180, 270, 0]) {
      act(() => result.current.actions.rotateSelected("cw"));
      expect(result.current.document.getDeviceTransform(ids.gate).rotation).toBe(expected);
    }

    act(() => result.current.actions.rotateSelected("ccw"));
    expect(result.current.document.getDeviceTransform(ids.gate).rotation).toBe(270);
  });

  it("flips a device on each axis", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.gate }));

    act(() => result.current.actions.flipSelected("horizontal"));
    expect(result.current.document.getDeviceTransform(ids.gate).flipH).toBe(true);

    act(() => result.current.actions.flipSelected("vertical"));
    expect(result.current.document.getDeviceTransform(ids.gate).flipV).toBe(true);

    act(() => result.current.actions.flipSelected("horizontal"));
    expect(result.current.document.getDeviceTransform(ids.gate).flipH).toBe(false);
  });
});

describe("the clipboard", () => {
  it("has nothing to paste until something is copied", () => {
    const { result } = mount();
    expect(result.current.actions.canPaste).toBe(false);
  });

  it("copies a device and pastes a second one", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    const before = rt(result).getAllDevices().length;

    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.gate }));
    act(() => result.current.actions.copy());
    expect(result.current.actions.canPaste).toBe(true);

    act(() => result.current.actions.paste());

    expect(rt(result).getAllDevices()).toHaveLength(before + 1);
  });

  it("cuts, which removes the original and still leaves something to paste", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.led }));
    act(() => result.current.actions.cut());

    expect(rt(result).getDevice(ids.led)).toBeFalsy();
    expect(result.current.actions.canPaste).toBe(true);
  });

  it("pastes the device's configuration, not just its type", () => {
    const runtime = new LogicRuntime();
    const clock = runtime.addDevice("FREE_CLOCK");
    const data: SchematicData = {
      version: 1,
      runtime: runtime.serialize(),
      positions: new Map([[clock, { x: 10, y: 10 }]]),
    };
    const { result } = mount(data);
    act(() => rt(result).setConfig(clock, "period", 7));

    act(() => result.current.selection.setSelection({ type: "device", deviceId: clock }));
    act(() => result.current.actions.copy());
    act(() => result.current.actions.paste());

    const pasted = rt(result)
      .getAllDevices()
      .find((id) => id !== clock)!;
    expect(rt(result).getDevice(pasted)?.context.config.get("period")).toBe(7);
  });

  it("copies a decoration too", () => {
    const { result } = mount();
    const id = addRect(result);

    act(() => result.current.selection.setSelection({ type: "decoration", decorationId: id }));
    act(() => result.current.actions.copy());
    act(() => result.current.actions.paste());

    expect(result.current.document.decorations.size).toBe(2);
  });

  /*
   * A new decoration took its id from the counter as the last render had it.
   * Several made in one event - a duplicate or a paste of more than one - all
   * got the same id, each replaced the one before, and one copy was left. A
   * pasted decoration was moved by its `x` and `y`, which no decoration has,
   * so it landed exactly on its original.
   */
  describe("several decorations at once", () => {
    function threeRects() {
      const { result } = mount();
      const originals = [addRect(result, { x: 10, y: 10 }), addRect(result, { x: 110, y: 10 }), addRect(result, { x: 210, y: 10 })];
      act(() => result.current.selection.setSelection({ type: "multi", deviceIds: [], wireIds: [], decorationIds: originals }));
      return { result, originals };
    }
    const positions = (result: State, ids: readonly DecorationId[]) => ids.map((id) => (result.current.document.decorations.get(id) as RectangleDecoration).position);
    const selected = (result: State) => {
      const selection = result.current.selection.selection;
      return selection?.type === "multi" ? selection.decorationIds ?? [] : [];
    };

    it("duplicates each of them, a step down and to the right, and selects the copies", () => {
      const { result, originals } = threeRects();

      act(() => {
        result.current.actions.duplicateSelected();
      });

      expect(result.current.document.decorations.size).toBe(6);
      const copies = selected(result);
      expect(new Set(copies).size).toBe(3);
      expect(copies.filter((id) => originals.includes(id))).toEqual([]);
      expect(positions(result, copies)).toEqual([{ x: 30, y: 30 }, { x: 130, y: 30 }, { x: 230, y: 30 }]);
      expect(positions(result, originals)).toEqual([{ x: 10, y: 10 }, { x: 110, y: 10 }, { x: 210, y: 10 }]);
    });

    it("pastes each of them, a step further with every paste", () => {
      const { result, originals } = threeRects();
      act(() => result.current.actions.copy());

      act(() => result.current.actions.paste());
      const first = selected(result);
      act(() => result.current.actions.paste());
      const second = selected(result);

      expect(result.current.document.decorations.size).toBe(9);
      expect(new Set([...originals, ...first, ...second]).size).toBe(9);
      expect(positions(result, first)).toEqual([{ x: 30, y: 30 }, { x: 130, y: 30 }, { x: 230, y: 30 }]);
      expect(positions(result, second)).toEqual([{ x: 50, y: 50 }, { x: 150, y: 50 }, { x: 250, y: 50 }]);
    });

    it("gives the next one drawn an id no copy has", () => {
      const { result, originals } = threeRects();

      act(() => {
        result.current.actions.duplicateSelected();
      });
      const next = addRect(result, { x: 400, y: 400 });

      expect([...originals, ...selected(result)]).not.toContain(next);
      expect(result.current.document.decorations.size).toBe(7);
    });

    it("goes on from the ids of a sheet that is opened", async () => {
      // The id is made from a counter that is read at once, so the counter has to follow the sheet when it is replaced.
      const { result: other } = threeRects();
      act(() => other.current.file.saveSchematic());
      const text = await savedText();
      const { result } = mount();
      await act(async () => {
        await result.current.file.loadSchematic(fileOf(text));
      });
      const opened = [...result.current.document.decorations.keys()];

      const next = addRect(result, { x: 400, y: 400 });

      expect(opened).toHaveLength(3);
      expect(opened).not.toContain(next);
      expect(result.current.document.decorations.size).toBe(4);
    });
  });
});

/*
 * A device being placed and a drawing tool both wait for a click on the
 * sheet, and in the Pan mouse mode a click pans. Add Device there showed the
 * device following the pointer and a drawing tool showed its crosshair, and
 * no click ever finished either.
 */
describe("tools that wait for a click, and the Pan mouse mode", () => {
  const inPan = () => {
    const view = mount();
    act(() => view.result.current.mode.setEditMouseMode("pan"));
    return view;
  };

  it("goes back to Select when a device is to be placed", () => {
    const { result } = inPan();

    act(() => result.current.interaction.startDevicePlacement("LED"));

    expect(result.current.mode.editMouseMode).toBe("select");
    expect(result.current.interaction.placementState.isPlacing).toBe(true);
  });

  it("goes back to Select when a drawing tool is chosen, and stays in Pan when one is put away", () => {
    const { result } = inPan();

    act(() => result.current.interaction.setActiveDecorationTool("rectangle"));
    expect(result.current.mode.editMouseMode).toBe("select");

    act(() => result.current.mode.setEditMouseMode("pan"));
    act(() => result.current.interaction.setActiveDecorationTool(null));
    expect(result.current.mode.editMouseMode).toBe("pan");
  });

  it("puts the drawing tool away when Pan is picked", () => {
    const { result } = mount();
    act(() => result.current.interaction.setActiveDecorationTool("line"));

    act(() => result.current.mode.setEditMouseMode("pan"));

    expect(result.current.interaction.activeDecorationTool).toBeNull();
    expect(result.current.mode.editMouseMode).toBe("pan");
  });

  it("gives up a placement when Pan is picked", () => {
    const { result } = mount();
    act(() => result.current.interaction.startDevicePlacement("LED"));

    act(() => result.current.mode.setEditMouseMode("pan"));

    expect(result.current.interaction.placementState.isPlacing).toBe(false);
  });

  it("keeps the tool when Select is picked", () => {
    const { result } = mount();
    act(() => result.current.interaction.setActiveDecorationTool("line"));

    act(() => result.current.mode.setEditMouseMode("select"));

    expect(result.current.interaction.activeDecorationTool).toBe("line");
  });
});

describe("grouping", () => {
  /*
   * Deleting a member of a group left it listed in the group. The file was
   * saved with it, and Open refused the file: "Group 'G0' lists device 'D1',
   * which the circuit does not have".
   */
  describe("when a member is deleted", () => {
    function grouped(memberCount: 2 | 3) {
      const { data, ids } = circuit();
      const { result } = mount(data);
      const rect = addRect(result);
      const deviceIds = memberCount === 3 ? [ids.a, ids.b] : [ids.a];
      act(() => result.current.selection.setSelection({ type: "multi", deviceIds, wireIds: [], decorationIds: [rect] }));
      let groupId!: GroupId;
      act(() => {
        groupId = result.current.actions.createGroup()!;
      });
      return { result, ids, rect, groupId };
    }
    const reopens = async (result: State) => {
      act(() => result.current.file.saveSchematic());
      const text = await savedText();
      let outcome!: Awaited<ReturnType<typeof result.current.file.loadSchematic>>;
      await act(async () => {
        outcome = await result.current.file.loadSchematic(fileOf(text));
      });
      return outcome;
    };

    it("a deleted device leaves its group, and the saved file opens", async () => {
      const { result, ids, rect, groupId } = grouped(3);

      act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.a }));
      act(() => result.current.actions.deleteSelected());

      expect(result.current.document.groups.get(groupId)).toEqual({ id: groupId, deviceIds: [ids.b], decorationIds: [rect] });
      expect(await reopens(result)).toMatchObject({ ok: true });
    });

    it("a deleted decoration leaves its group, and the saved file opens", async () => {
      const { result, ids, rect, groupId } = grouped(3);

      act(() => result.current.selection.setSelection({ type: "decoration", decorationId: rect }));
      act(() => result.current.actions.deleteSelected());

      expect(result.current.document.groups.get(groupId)).toEqual({ id: groupId, deviceIds: [ids.a, ids.b], decorationIds: [] });
      expect(await reopens(result)).toMatchObject({ ok: true });
    });

    it("a group left with one member is no group any more", async () => {
      const { result, ids, groupId } = grouped(2);

      act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.a }));
      act(() => result.current.actions.deleteSelected());

      expect(result.current.document.groups.has(groupId)).toBe(false);
      expect(await reopens(result)).toMatchObject({ ok: true });
    });

    it("members deleted together in a multi-selection all leave", async () => {
      const { result, ids, rect, groupId } = grouped(3);

      act(() => result.current.selection.setSelection({ type: "multi", deviceIds: [ids.a], wireIds: [], decorationIds: [rect] }));
      act(() => result.current.actions.deleteSelected());

      expect(result.current.document.groups.has(groupId)).toBe(false);
      expect(await reopens(result)).toMatchObject({ ok: true });
    });

    it("a decoration removed from the sheet directly leaves its group as well", () => {
      const { result, ids, rect, groupId } = grouped(3);

      act(() => result.current.document.removeDecoration(rect));

      expect(result.current.document.groups.get(groupId)).toEqual({ id: groupId, deviceIds: [ids.a, ids.b], decorationIds: [] });
    });
  });

  it("groups a multi-selection and reports the group for each member", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() =>
      result.current.selection.setSelection({ type: "multi", deviceIds: [ids.a, ids.b], wireIds: [] }),
    );
    let groupId: ReturnType<typeof result.current.actions.createGroup> = null;
    act(() => {
      groupId = result.current.actions.createGroup();
    });

    expect(groupId).not.toBeNull();
    expect(result.current.document.getGroupForItem(ids.a)).toBe(groupId);
    expect(result.current.document.getGroupForItem(ids.b)).toBe(groupId);
  });

  it("refuses to group a single device", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.selection.setSelection({ type: "device", deviceId: ids.a }));
    let groupId: ReturnType<typeof result.current.actions.createGroup> = null;
    act(() => {
      groupId = result.current.actions.createGroup();
    });

    expect(groupId).toBeNull();
  });

  it("ungroups again", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() =>
      result.current.selection.setSelection({ type: "multi", deviceIds: [ids.a, ids.b], wireIds: [] }),
    );
    act(() => result.current.actions.createGroup());
    act(() => result.current.actions.ungroupSelected());

    expect(result.current.document.getGroupForItem(ids.a)).toBeNull();
  });
});

describe("gestures in progress", () => {
  it("draws a wire between two pins and connects them in the runtime", () => {
    const runtime = new LogicRuntime();
    const toggle = runtime.addDevice("VALUE_TOGGLE");
    const led = runtime.addDevice("LED");
    const data: SchematicData = {
      version: 1,
      runtime: runtime.serialize(),
      positions: new Map([
        [toggle, { x: 20, y: 20 }],
        [led, { x: 200, y: 20 }],
      ]),
    };
    const { result } = mount(data);

    act(() =>
      result.current.interaction.startWireDraw({ deviceId: toggle, pinName: "OUT" }, { x: 60, y: 30 }),
    );
    expect(result.current.interaction.wireDrawState.isDrawing).toBe(true);

    act(() => result.current.interaction.updateWirePreview({ x: 120, y: 30 }));
    let wireId: WireId | null = null;
    act(() => {
      wireId = result.current.interaction.completeWireDraw(
        { deviceId: led, pinName: "IN" },
        { x: 200, y: 30 },
      );
    });

    expect(wireId).not.toBeNull();
    expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);
    expect(rt(result).getConnections()).toHaveLength(1);
  });

  /*
   * A wire finished where it started. A second click on the pin a wire was
   * started from stored a wire of one point, which draws nothing, and
   * connected the pin to itself; the file saved with it was refused on Open
   * ("Wire 'W0' must have at least two points").
   */
  describe("a wire finished where it started", () => {
    function toggleAndLed() {
      const runtime = new LogicRuntime();
      const toggle = runtime.addDevice("VALUE_TOGGLE");
      const led = runtime.addDevice("LED");
      const data: SchematicData = {
        version: 1,
        runtime: runtime.serialize(),
        positions: new Map([
          [toggle, { x: 20, y: 20 }],
          [led, { x: 200, y: 20 }],
        ]),
      };
      return { ...mount(data), toggle, led };
    }
    const finish = (result: State, ...end: Parameters<typeof result.current.interaction.completeWireDraw>) => {
      let wireId: WireId | null = "unset" as WireId;
      act(() => {
        wireId = result.current.interaction.completeWireDraw(...end);
      });
      return wireId;
    };

    it("draws nothing and connects nothing on the pin it started from, and ends the drawing", () => {
      const { result, toggle } = toggleAndLed();
      const pin = { deviceId: toggle, pinName: "OUT" };
      act(() => result.current.interaction.startWireDraw(pin, { x: 60, y: 35 }));

      const wireId = finish(result, pin, { x: 60, y: 35 });

      expect(wireId).toBeNull();
      expect(result.current.document.wires.size).toBe(0);
      expect(rt(result).getConnections()).toEqual([]);
      expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);
    });

    it("does the same for the pin when its point is off the grid, where the path would have two points", () => {
      const { result, toggle } = toggleAndLed();
      const pin = { deviceId: toggle, pinName: "OUT" };
      act(() => result.current.interaction.startWireDraw(pin, { x: 63, y: 37 }));

      expect(finish(result, pin, { x: 63, y: 37 })).toBeNull();
      expect(result.current.document.wires.size).toBe(0);
      expect(rt(result).getConnections()).toEqual([]);
    });

    it("draws nothing on the junction it started from", () => {
      const { result } = toggleAndLed();
      let junctionId!: JunctionId;
      act(() => {
        junctionId = result.current.document.addJunction({ x: 100, y: 100 });
      });
      act(() => result.current.interaction.startWireDrawFromJunction(junctionId, { x: 100, y: 100 }));

      expect(finish(result, null, { x: 100, y: 100 }, junctionId)).toBeNull();
      expect(result.current.document.wires.size).toBe(0);
      expect(result.current.document.junctions.get(junctionId)!.wireIds).toEqual([]);
      expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);
    });

    it("draws nothing to another pin that lies on the very point it started from", () => {
      // No wire can be drawn between two points that are one: it would have no length to save.
      const { result, toggle, led } = toggleAndLed();
      act(() => result.current.interaction.startWireDraw({ deviceId: toggle, pinName: "OUT" }, { x: 60, y: 30 }));

      expect(finish(result, { deviceId: led, pinName: "IN" }, { x: 60, y: 30 })).toBeNull();
      expect(result.current.document.wires.size).toBe(0);
      expect(rt(result).getConnections()).toEqual([]);
    });

    it("still draws to another pin", () => {
      const { result, toggle, led } = toggleAndLed();
      act(() => result.current.interaction.startWireDraw({ deviceId: toggle, pinName: "OUT" }, { x: 60, y: 30 }));

      expect(finish(result, { deviceId: led, pinName: "IN" }, { x: 200, y: 30 })).not.toBeNull();
      expect(result.current.document.wires.size).toBe(1);
    });
  });

  it("cancels a half-drawn wire without leaving one behind", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    const before = result.current.document.wires.size;

    act(() =>
      result.current.interaction.startWireDraw({ deviceId: ids.gate, pinName: "Y" }, { x: 0, y: 0 }),
    );
    act(() => result.current.interaction.cancelWireDraw());

    expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);
    expect(result.current.document.wires.size).toBe(before);
  });

  it("places a device where it is dropped, and remembers the type", () => {
    const { result } = mount();
    const before = rt(result).getAllDevices().length;

    act(() => result.current.interaction.startDevicePlacement("OR"));
    expect(result.current.interaction.placementState.isPlacing).toBe(true);

    act(() => result.current.interaction.updatePlacementPreview({ x: 300, y: 300 }));
    let placed: DeviceId | null = null;
    act(() => {
      placed = result.current.interaction.completeDevicePlacement({ x: 300, y: 300 });
    });

    expect(rt(result).getAllDevices()).toHaveLength(before + 1);
    expect(result.current.document.positions.get(placed!)).toMatchObject({ x: 300, y: 300 });
    // Re-placing the same part is the common case, so the toolbar offers it.
    expect(result.current.interaction.lastAddedDeviceType).toBe("OR");
  });

  it("cancels a placement without adding the device", () => {
    const { result } = mount();
    const before = rt(result).getAllDevices().length;

    act(() => result.current.interaction.startDevicePlacement("OR"));
    act(() => result.current.interaction.cancelDevicePlacement());

    expect(result.current.interaction.placementState.isPlacing).toBe(false);
    expect(rt(result).getAllDevices()).toHaveLength(before);
  });

  it("rubber-band selects everything inside the box", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.interaction.startRectangleSelect({ x: 0, y: 0 }, "left"));
    act(() => result.current.interaction.updateRectangleSelect({ x: 900, y: 900 }));
    expect(result.current.interaction.rectangleSelectState.isSelecting).toBe(true);
    act(() => result.current.interaction.completeRectangleSelect());

    expect(result.current.interaction.rectangleSelectState.isSelecting).toBe(false);
    for (const id of Object.values(ids)) {
      expect(result.current.selection.isDeviceSelected(id)).toBe(true);
    }
  });

  it("cancels a rubber band without changing the selection", () => {
    const { result } = mount();

    act(() => result.current.interaction.startRectangleSelect({ x: 0, y: 0 }, "left"));
    act(() => result.current.interaction.cancelRectangleSelect());

    expect(result.current.interaction.rectangleSelectState.isSelecting).toBe(false);
    expect(result.current.selection.selection).toBeNull();
  });

  it("drags a wire segment along its constraint axis", () => {
    const { result } = mount();
    const wireId = [...result.current.document.wires.keys()][0];
    const grab = firstSegmentMidpoint(result, wireId);

    act(() => {
      expect(result.current.interaction.startWireSegmentDrag(wireId, grab)).toBe(true);
    });
    expect(result.current.interaction.wireSegmentDragState.isDragging).toBe(true);
    expect(result.current.interaction.wireSegmentDragState.axis).not.toBeNull();

    act(() => result.current.interaction.updateWireSegmentDrag({ x: grab.x + 40, y: grab.y + 40 }));
    act(() => result.current.interaction.completeWireSegmentDrag());

    expect(result.current.interaction.wireSegmentDragState.isDragging).toBe(false);
  });

  it("refuses to start a drag from a point that is not on the wire", () => {
    const { result } = mount();
    const wireId = [...result.current.document.wires.keys()][0];

    act(() => {
      expect(result.current.interaction.startWireSegmentDrag(wireId, { x: 5000, y: 5000 })).toBe(false);
    });
    expect(result.current.interaction.wireSegmentDragState.isDragging).toBe(false);
  });

  it("puts a dragged segment back when the drag is cancelled", () => {
    const { result } = mount();
    const wireId = [...result.current.document.wires.keys()][0];
    const before = result.current.document.wires.get(wireId)!.points;
    const grab = firstSegmentMidpoint(result, wireId);

    act(() => result.current.interaction.startWireSegmentDrag(wireId, grab));
    act(() => result.current.interaction.updateWireSegmentDrag({ x: grab.x + 60, y: grab.y + 60 }));
    act(() => result.current.interaction.cancelWireSegmentDrag());

    expect(result.current.document.wires.get(wireId)!.points).toEqual(before);
  });

  it("draws a decoration with the active tool", () => {
    const { result } = mount();

    act(() => result.current.interaction.setActiveDecorationTool("rectangle"));
    expect(result.current.interaction.activeDecorationTool).toBe("rectangle");

    act(() => result.current.interaction.startDecorationDraw("rectangle", { x: 10, y: 10 }));
    act(() => result.current.interaction.updateDecorationDraw({ x: 90, y: 60 }));
    act(() => result.current.interaction.completeDecorationDraw({ x: 90, y: 60 }));

    expect(result.current.document.decorations.size).toBe(1);
    // The tool clears after one shape, so the next click is a select.
    expect(result.current.interaction.decorationDrawState.isDrawing).toBe(false);
  });

  it("cancels a decoration mid-draw", () => {
    const { result } = mount();

    act(() => result.current.interaction.setActiveDecorationTool("rectangle"));
    act(() => result.current.interaction.startDecorationDraw("rectangle", { x: 10, y: 10 }));
    act(() => result.current.interaction.cancelDecorationDraw());

    expect(result.current.document.decorations.size).toBe(0);
  });

  it("drags a decoration and puts it back on cancel", () => {
    const { result } = mount();
    const id = addRect(result, { x: 100, y: 100 });

    act(() => result.current.interaction.startDecorationDrag(id, { x: 100, y: 100 }));
    act(() => result.current.interaction.updateDecorationDrag({ x: 160, y: 140 }));
    act(() => result.current.interaction.completeDecorationDrag());
    const moved = result.current.document.decorations.get(id) as { position: Point };
    expect(moved.position).not.toMatchObject({ x: 100, y: 100 });

    act(() => result.current.interaction.startDecorationDrag(id, moved.position));
    act(() => result.current.interaction.updateDecorationDrag({ x: 400, y: 400 }));
    act(() => result.current.interaction.cancelDecorationDrag());
    expect((result.current.document.decorations.get(id) as { position: Point }).position).toMatchObject(
      moved.position,
    );
  });

  it("resizes a decoration by a handle", () => {
    const { result } = mount();
    const id = addRect(result, { x: 100, y: 100 });

    act(() => result.current.interaction.startDecorationResize(id, "se", { x: 140, y: 120 }));
    expect(result.current.interaction.decorationResizeState.isResizing).toBe(true);
    act(() => result.current.interaction.updateDecorationResize({ x: 200, y: 200 }));
    act(() => result.current.interaction.completeDecorationResize());

    const resized = result.current.document.decorations.get(id) as { width: number; height: number };
    expect(resized.width).toBeGreaterThan(40);
    expect(result.current.interaction.decorationResizeState.isResizing).toBe(false);
  });

  it("does not resize a locked decoration, as it does not drag one", () => {
    // The lock stopped a drag and not a resize: a locked shape still grew by its handles.
    const { result } = mount();
    const id = addRect(result, { x: 100, y: 100 });
    act(() => result.current.document.updateDecoration(id, { locked: true }));

    act(() => result.current.interaction.startDecorationResize(id, "se", { x: 140, y: 120 }));
    expect(result.current.interaction.decorationResizeState.isResizing).toBe(false);
    act(() => result.current.interaction.updateDecorationResize({ x: 200, y: 200 }));
    act(() => result.current.interaction.completeDecorationResize());

    expect(result.current.document.decorations.get(id)).toMatchObject({ width: 40, height: 20 });
  });
});

/*
 * Undo, Redo, New and Open are keys on the window: they run whatever the
 * pointer is in the middle of. They put another document in place, and the
 * gesture went on against it with what it had kept from the old one: a wire
 * begun at a device that was no longer there was added on the next click, and
 * the file then saved would not open.
 */
describe("a gesture in progress when the document is replaced under it", () => {
  /** A sheet with one device placed by hand, so that there is a step to undo. */
  function withPlacedGate() {
    const view = mount();
    let placed!: DeviceId;
    act(() => view.result.current.interaction.startDevicePlacement("OR"));
    act(() => {
      placed = view.result.current.interaction.completeDevicePlacement({ x: 300, y: 300 })!;
    });
    return { ...view, placed };
  }

  it("does not draw a wire from a device that an undo has taken away, and the file still opens", async () => {
    const { result, placed } = withPlacedGate();
    const wires = result.current.document.wires.size;
    act(() => result.current.interaction.startWireDraw({ deviceId: placed, pinName: "Y" }, { x: 340, y: 300 }));

    act(() => result.current.file.undo());
    expect(rt(result).getDevice(placed)).toBeUndefined();
    let drawn: WireId | null = "W999" as WireId;
    act(() => {
      drawn = result.current.interaction.completeWireDraw(null, { x: 500, y: 300 });
    });

    expect(drawn).toBeNull();
    expect(result.current.document.wires.size).toBe(wires);
    expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);

    act(() => result.current.file.saveSchematic());
    const text = await savedText();
    let outcome!: Awaited<ReturnType<typeof result.current.file.loadSchematic>>;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileOf(text));
    });
    expect(outcome).toMatchObject({ ok: true });
  });

  it("ends a wire being drawn and a device being placed on New", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => result.current.interaction.startWireDraw({ deviceId: ids.gate, pinName: "Y" }, { x: 0, y: 0 }));
    act(() => result.current.interaction.startDevicePlacement("OR"));

    act(() => result.current.file.newSchematic());
    act(() => {
      result.current.interaction.completeWireDraw(null, { x: 500, y: 300 });
    });

    expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);
    expect(result.current.interaction.placementState.isPlacing).toBe(false);
    expect(result.current.document.wires.size).toBe(0);
  });

  it("ends them on Open", async () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => result.current.file.saveSchematic());
    const text = await savedText();
    act(() => result.current.interaction.startWireDraw({ deviceId: ids.gate, pinName: "Y" }, { x: 0, y: 0 }));
    act(() => result.current.interaction.startDevicePlacement("OR"));

    await act(async () => {
      await result.current.file.loadSchematic(fileOf(text));
    });

    expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);
    expect(result.current.interaction.placementState.isPlacing).toBe(false);
  });

  it("ends them on Redo", () => {
    const { result } = withPlacedGate();
    act(() => result.current.file.undo());
    act(() => result.current.interaction.startDevicePlacement("AND"));

    act(() => result.current.file.redo());

    expect(result.current.interaction.placementState.isPlacing).toBe(false);
  });

  it("ends a rectangle being drawn for a selection, and a shape being drawn", () => {
    const { result } = mount();
    act(() => result.current.interaction.startRectangleSelect({ x: 0, y: 0 }, "left"));
    act(() => result.current.interaction.startDecorationDraw("rectangle", { x: 10, y: 10 }));

    act(() => result.current.file.newSchematic());

    expect(result.current.interaction.rectangleSelectState.isSelecting).toBe(false);
    expect(result.current.interaction.decorationDrawState.isDrawing).toBe(false);
  });

  it("lets go of a shape being dragged without putting it back into the new document", () => {
    const { result } = mount();
    const id = addRect(result, { x: 100, y: 100 });
    act(() => result.current.interaction.startDecorationDrag(id, { x: 100, y: 100 }));
    act(() => result.current.interaction.updateDecorationDrag({ x: 140, y: 140 }));

    act(() => result.current.file.newSchematic());
    expect(result.current.interaction.decorationDragState.isDragging).toBe(false);
    // What Escape does, which puts back the shape as it was when the drag began.
    act(() => result.current.interaction.cancelDecorationDrag());

    expect(result.current.document.decorations.size).toBe(0);
  });

  it("lets go of a shape being resized in the same way", () => {
    const { result } = mount();
    const id = addRect(result, { x: 100, y: 100 });
    act(() => result.current.interaction.startDecorationResize(id, "se", { x: 140, y: 120 }));

    act(() => result.current.file.newSchematic());
    expect(result.current.interaction.decorationResizeState.isResizing).toBe(false);
    act(() => result.current.interaction.cancelDecorationResize());

    expect(result.current.document.decorations.size).toBe(0);
  });

  it("lets go of a wire segment being dragged without putting its old route back", () => {
    const { result } = mount();
    const wireId = [...result.current.document.wires.keys()][0];
    act(() => {
      result.current.interaction.startWireSegmentDrag(wireId, firstSegmentMidpoint(result, wireId));
    });

    expect(result.current.interaction.wireSegmentDragState.isDragging).toBe(true);
    act(() => result.current.file.newSchematic());
    expect(result.current.interaction.wireSegmentDragState.isDragging).toBe(false);
    act(() => result.current.interaction.cancelWireSegmentDrag());

    expect(result.current.document.wires.size).toBe(0);
  });

  it("ends a gesture when the mode changes, with the tool that was chosen left as it is", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => result.current.interaction.setActiveDecorationTool("rectangle"));
    act(() => result.current.interaction.startWireDraw({ deviceId: ids.gate, pinName: "Y" }, { x: 0, y: 0 }));
    act(() => result.current.interaction.startDevicePlacement("OR"));

    act(() => result.current.mode.setMode("run"));

    expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);
    expect(result.current.interaction.placementState.isPlacing).toBe(false);
    expect(result.current.interaction.activeDecorationTool).toBe("rectangle");
  });

  it("counts each time gestures were ended, for the canvas to end the drag it keeps itself", () => {
    const { result } = withPlacedGate();
    const before = result.current.interaction.gesturesEnded;

    act(() => result.current.file.undo());
    act(() => result.current.mode.setMode("debug"));

    expect(result.current.interaction.gesturesEnded).toBe(before + 2);
  });
});

/*
 * A net drawn through two junctions. Tapping a wire for a second input puts a
 * junction on it; tapping one of that junction's branches for a third puts
 * another on the branch, with a wire from junction to junction between them.
 * The connections of a junction were worked out from the pins one wire away
 * from it, so that wire brought nothing: the second junction joined the two
 * inputs on its side to each other and to no output. The drawing showed one
 * net, and the third input was driven by nothing.
 */
describe("a fan-out through more than one junction", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  /** Let the junctions' connections be rebuilt, which is queued for after the state has settled. */
  const settleJunctions = () => act(() => jest.runOnlyPendingTimers());

  /** A toggle and three LEDs, with a wire from the toggle to the first LED along y = 100. */
  function fanOut() {
    const runtime = new LogicRuntime();
    const source = runtime.addDevice("VALUE_TOGGLE");
    const leds = [runtime.addDevice("LED"), runtime.addDevice("LED"), runtime.addDevice("LED")];
    const data: SchematicData = {
      version: 1,
      runtime: runtime.serialize(),
      positions: new Map([
        [source, { x: 60, y: 85 }],
        [leds[0], { x: 500, y: 80 }],
        [leds[1], { x: 300, y: 300 }],
        [leds[2], { x: 400, y: 300 }],
      ]),
    };
    const view = mount(data);
    act(() => view.result.current.interaction.startWireDraw({ deviceId: source, pinName: "OUT" }, { x: 100, y: 100 }));
    act(() => {
      view.result.current.interaction.completeWireDraw({ deviceId: leds[0], pinName: "IN" }, { x: 500, y: 100 });
    });
    return { ...view, source, leds };
  }

  /** Draws a wire from an LED's input onto the wire that passes `at`, as a click on that wire does. */
  function tap(result: State, led: DeviceId, from: Point, at: Point): JunctionId {
    const target = [...result.current.document.wires.values()].find((wire) =>
      wire.points.some((point, i) => i > 0 && Math.min(wire.points[i - 1].x, point.x) <= at.x && at.x <= Math.max(wire.points[i - 1].x, point.x) && point.y === at.y && wire.points[i - 1].y === at.y),
    )!;
    act(() => result.current.interaction.startWireDraw({ deviceId: led, pinName: "IN" }, from));
    let junctionId!: JunctionId;
    act(() => {
      const made = result.current.document.createJunctionOnWire(at, target.id)!;
      junctionId = made.junctionId;
      result.current.interaction.completeWireDraw(null, made.position, made.junctionId);
    });
    settleJunctions();
    return junctionId;
  }

  /** The LEDs the toggle drives, by the runtime's own connections. */
  const driven = (result: State, source: DeviceId, leds: DeviceId[]) =>
    leds.map((led) => rt(result).getConnections().some((c) => c.from.deviceId === source && c.to.deviceId === led && c.to.pinName === "IN"));

  it("drives a second input from a tap on the wire", () => {
    const { result, source, leds } = fanOut();

    tap(result, leds[1], { x: 300, y: 300 }, { x: 300, y: 100 });

    expect(driven(result, source, leds)).toEqual([true, true, false]);
  });

  it("drives a third input from a tap on one of the junction's branches", () => {
    const { result, source, leds } = fanOut();
    tap(result, leds[1], { x: 300, y: 300 }, { x: 300, y: 100 });

    tap(result, leds[2], { x: 400, y: 300 }, { x: 400, y: 100 });

    expect(result.current.document.junctions.size).toBe(2);
    expect(driven(result, source, leds)).toEqual([true, true, true]);
    // And in the circuit itself: all three follow the toggle.
    act(() => {
      for (let i = 0; i < 4; i++) rt(result).loop();
    });
    expect(leds.map((led) => rt(result).getDevice(led)!.context.input.get("IN"))).toEqual([true, true, true]);
  });

  it("leaves each junction listing the wires that are there, and saves a file that opens", async () => {
    // The first junction went on listing the branch that the second tap had cut in two.
    const { result, leds } = fanOut();
    tap(result, leds[1], { x: 300, y: 300 }, { x: 300, y: 100 });
    tap(result, leds[2], { x: 400, y: 300 }, { x: 400, y: 100 });

    for (const junction of result.current.document.junctions.values()) {
      expect(junction.wireIds.filter((wireId) => !result.current.document.wires.has(wireId))).toEqual([]);
      expect(junction.wireIds).toHaveLength(3);
    }
    act(() => result.current.file.saveSchematic());
    const text = await savedText();
    let outcome!: Awaited<ReturnType<typeof result.current.file.loadSchematic>>;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileOf(text));
    });
    expect(outcome).toMatchObject({ ok: true });
  });

  it("splits the net in two when the wire between the junctions is deleted", () => {
    const { result, source, leds } = fanOut();
    const first = tap(result, leds[1], { x: 300, y: 300 }, { x: 300, y: 100 });
    const second = tap(result, leds[2], { x: 400, y: 300 }, { x: 400, y: 100 });
    const between = [...result.current.document.wires.values()].find((wire) => new Set([wire.fromJunction, wire.toJunction]).size === 2 && [first, second].every((id) => [wire.fromJunction, wire.toJunction].includes(id)))!;

    act(() => result.current.selection.setSelection({ type: "wire", wireId: between.id }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    // The toggle's side keeps its tap; the far side is two inputs joined to nothing.
    expect(driven(result, source, leds)).toEqual([false, true, false]);
  });

  it("disconnects the far side as well when the junction on the toggle's side is deleted", () => {
    // Its three wires are let go. Only the pins a wire away from it were
    // disconnected from each other, so the toggle went on driving the inputs
    // beyond the second junction with nothing drawn between them.
    const { result, source, leds } = fanOut();
    const first = tap(result, leds[1], { x: 300, y: 300 }, { x: 300, y: 100 });
    tap(result, leds[2], { x: 400, y: 300 }, { x: 400, y: 100 });

    act(() => result.current.selection.setSelection({ type: "junction", junctionId: first }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    expect(result.current.document.junctions.size).toBe(1);
    expect(driven(result, source, leds)).toEqual([false, false, false]);
  });

  it("keeps the net whole when the second junction goes with its tap, and the first lists the joined wire", async () => {
    const { result, source, leds } = fanOut();
    const first = tap(result, leds[1], { x: 300, y: 300 }, { x: 300, y: 100 });
    const second = tap(result, leds[2], { x: 400, y: 300 }, { x: 400, y: 100 });
    const tapWire = [...result.current.document.wires.values()].find((wire) => wire.fromPin?.deviceId === leds[2] || wire.toPin?.deviceId === leds[2])!;

    act(() => result.current.selection.setSelection({ type: "multi", deviceIds: [], wireIds: [tapWire.id], junctionIds: [second] }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    // The two wires left at the second junction are one again, from the first junction to the LED.
    expect([...result.current.document.junctions.keys()]).toEqual([first]);
    const listed = result.current.document.junctions.get(first)!.wireIds;
    expect(listed.filter((wireId) => !result.current.document.wires.has(wireId))).toEqual([]);
    expect(listed).toHaveLength(3);
    expect(driven(result, source, leds)).toEqual([true, true, false]);
    act(() => result.current.file.saveSchematic());
    let outcome!: Awaited<ReturnType<typeof result.current.file.loadSchematic>>;
    const text = await savedText();
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileOf(text));
    });
    expect(outcome).toMatchObject({ ok: true });
  });
});

describe("an image frame with no picture in it yet", () => {
  // An edit becomes a step of its own once the drawing has held still for a moment.
  const settleStep = () => act(() => jest.advanceTimersByTime(400));
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /** The frame as the image tool leaves it when the pointer is let go. */
  function drawFrame(result: State): DecorationId {
    act(() => result.current.interaction.startDecorationDraw("image", { x: 100, y: 100 }));
    act(() => result.current.interaction.updateDecorationDraw({ x: 200, y: 180 }));
    act(() => {
      result.current.interaction.completeDecorationDraw({ x: 200, y: 180 });
    });
    const [frame] = [...result.current.document.decorations.values()];
    expect(frame).toMatchObject({ type: "image", imageData: "" });
    settleStep();
    return frame.id;
  }

  it("is still there after a later edit is undone", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    const frame = drawFrame(result);
    const led = result.current.document.positions.get(ids.led)!;
    act(() => result.current.document.setDevicePosition(ids.led, { x: 700, y: 700 }));
    settleStep();

    act(() => result.current.file.undo());

    // The move is taken back, and the frame drawn before it is where it was.
    expect(result.current.document.positions.get(ids.led)).toMatchObject({ x: led.x, y: led.y });
    expect([...result.current.document.decorations.keys()]).toEqual([frame]);
  });

  it("comes back with a redo of its own drawing", () => {
    const { result } = mount();
    const frame = drawFrame(result);

    act(() => result.current.file.undo());
    expect(result.current.document.decorations.size).toBe(0);
    act(() => result.current.file.redo());

    expect([...result.current.document.decorations.keys()]).toEqual([frame]);
  });

  it("is in the file that is saved, and on the sheet when the file is opened", async () => {
    const { result } = mount();
    const frame = drawFrame(result);

    act(() => result.current.file.saveSchematic());
    const text = await savedText();
    act(() => result.current.file.newSchematic());
    let outcome!: Awaited<ReturnType<typeof result.current.file.loadSchematic>>;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileOf(text));
    });

    expect(outcome).toMatchObject({ ok: true });
    expect([...result.current.document.decorations.values()]).toEqual([expect.objectContaining({ id: frame, type: "image", imageData: "" })]);
  });
});

describe("undo and redo", () => {
  it("starts with nothing to undo", () => {
    const { result } = mount();

    expect(result.current.file.canUndo).toBe(false);
    expect(result.current.file.canRedo).toBe(false);
  });

  it("takes back a device move", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    const original = result.current.document.positions.get(ids.led)!;

    act(() => result.current.document.setDevicePosition(ids.led, { x: 700, y: 700 }));
    act(() => result.current.file.undo());

    expect(result.current.document.positions.get(ids.led)).toMatchObject({
      x: original.x,
      y: original.y,
    });
    expect(result.current.file.canRedo).toBe(true);
  });

  it("puts it back again", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.document.setDevicePosition(ids.led, { x: 700, y: 700 }));
    act(() => result.current.file.undo());
    act(() => result.current.file.redo());

    expect(result.current.document.positions.get(ids.led)).toMatchObject({ x: 700, y: 700 });
  });
});

describe("deleting a junction", () => {
  // A junction can be selected, and Delete with one selected did nothing but
  // drop the selection: `deleteSelected` had no branch for it, though the
  // function that deletes a junction was written and never called.
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  /** Let the junction's connections be rebuilt, which is queued for after the state has settled. */
  const settleJunctions = () => act(() => jest.runOnlyPendingTimers());

  /** Toggle A wired to the LED along y = 100, with a junction dropped in the middle of the wire. */
  function wireWithJunction() {
    const { data, ids } = circuit();
    const mounted = mount(data);
    const { result } = mounted;
    act(() => rt(result).removeConnection({ deviceId: ids.gate, pinName: "Y" }, { deviceId: ids.led, pinName: "IN" }));
    act(() => {
      result.current.runtime.runtime.addConnection({ deviceId: ids.a, pinName: "OUT" }, { deviceId: ids.led, pinName: "IN" });
      result.current.document.addWire({
        id: "W900" as WireId,
        points: [{ x: 100, y: 100 }, { x: 300, y: 100 }],
        fromPin: { deviceId: ids.a, pinName: "OUT" },
        toPin: { deviceId: ids.led, pinName: "IN" },
      });
    });
    let junctionId!: JunctionId;
    act(() => {
      junctionId = result.current.document.createJunctionOnWire({ x: 200, y: 100 }, "W900" as WireId)!.junctionId;
    });
    settleJunctions();
    return { result, ids, junctionId };
  }
  /** A third wire from the junction down to the gate's first input. */
  function addBranch(result: State, ids: Record<string, DeviceId>, junctionId: JunctionId): WireId {
    const branch = "W901" as WireId;
    act(() => {
      result.current.document.addWire({ id: branch, points: [{ x: 200, y: 100 }, { x: 200, y: 200 }], fromJunction: junctionId, toPin: { deviceId: ids.gate, pinName: "IN0" } });
      result.current.document.addWireToJunction(junctionId, branch);
    });
    act(() => result.current.document.rebuildConnectionsForJunction(junctionId));
    settleJunctions();
    return branch;
  }
  const drivenBy = (result: State, source: DeviceId) => rt(result).getConnections().filter(({ from }) => from.deviceId === source).map(({ to }) => `${to.deviceId}.${to.pinName}`).sort();
  const junctionEnds = (result: State) => [...result.current.document.wires.values()].filter((wire) => wire.fromJunction || wire.toJunction).length;

  it("joins the two wires that met at it into one, still connected", () => {
    const { result, ids, junctionId } = wireWithJunction();
    const wiresBefore = result.current.document.wires.size;

    act(() => result.current.selection.setSelection({ type: "junction", junctionId }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    expect(result.current.document.junctions.size).toBe(0);
    expect(result.current.document.wires.size).toBe(wiresBefore - 1);
    const joined = [...result.current.document.wires.values()].find((wire) => wire.fromPin?.deviceId === ids.a && wire.toPin?.deviceId === ids.led);
    expect(joined?.points[0]).toEqual({ x: 100, y: 100 });
    expect(joined?.points.at(-1)).toEqual({ x: 300, y: 100 });
    expect(drivenBy(result, ids.a)).toContain(`${ids.led}.IN`);
    expect(result.current.selection.selection).toBeNull();
  });

  it("lets go of three wires that met at it: they stay, loose at that end, and nothing is connected through it", () => {
    const { result, ids, junctionId } = wireWithJunction();
    addBranch(result, ids, junctionId);
    expect(drivenBy(result, ids.a)).toEqual(expect.arrayContaining([`${ids.led}.IN`, `${ids.gate}.IN0`]));
    const wiresBefore = result.current.document.wires.size;

    act(() => result.current.selection.setSelection({ type: "junction", junctionId }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    expect(result.current.document.junctions.size).toBe(0);
    expect(result.current.document.wires.size).toBe(wiresBefore);
    expect(junctionEnds(result)).toBe(0);
    expect(drivenBy(result, ids.a)).not.toContain(`${ids.led}.IN`);
  });

  /** The wire the sheet starts with, straight from toggle A to the gate's first input. */
  const straightToGate = (result: State, ids: Record<string, DeviceId>) =>
    [...result.current.document.wires.values()].find((wire) => wire.fromPin && wire.toPin && [wire.fromPin.deviceId, wire.toPin.deviceId].sort().join() === [ids.a, ids.gate].sort().join())!.id;

  it("goes with a wire selected beside it, and joins the two that are left", () => {
    const { result, ids, junctionId } = wireWithJunction();
    // The branch is to be all that joins the toggle to the gate, so the wire
    // the sheet has straight from one to the other goes first.
    act(() => result.current.selection.setSelection({ type: "wire", wireId: straightToGate(result, ids) }));
    act(() => result.current.actions.deleteSelected());
    const branch = addBranch(result, ids, junctionId);
    const wiresBefore = result.current.document.wires.size;

    act(() => result.current.selection.setSelection({ type: "multi", deviceIds: [], wireIds: [branch], junctionIds: [junctionId] }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    expect(result.current.document.junctions.size).toBe(0);
    expect(result.current.document.wires.has(branch)).toBe(false);
    // The branch is gone and the two halves are one wire again.
    expect(result.current.document.wires.size).toBe(wiresBefore - 2);
    expect(junctionEnds(result)).toBe(0);
    expect(drivenBy(result, ids.a)).toContain(`${ids.led}.IN`);
    expect(drivenBy(result, ids.a)).not.toContain(`${ids.gate}.IN0`);
  });

  it("leaves connected what another wire still joins", () => {
    // The sheet has a wire straight from the toggle to the gate's input as
    // well as the branch. Deleting the branch disconnected the two, with the
    // other wire still drawn between them.
    const { result, ids, junctionId } = wireWithJunction();
    const branch = addBranch(result, ids, junctionId);

    act(() => result.current.selection.setSelection({ type: "wire", wireId: branch }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    expect(result.current.document.wires.has(branch)).toBe(false);
    expect(result.current.document.wires.has(straightToGate(result, ids))).toBe(true);
    expect(drivenBy(result, ids.a)).toContain(`${ids.gate}.IN0`);
  });

  it("goes when the devices on all but one of its wires are deleted together", () => {
    // Each device used to be deleted on its own, from the sheet as it was
    // when the key was pressed: each saw a junction that would still have two
    // wires and asked for it to be rebuilt. It was left standing on one wire,
    // and saved with the file.
    const { result, ids, junctionId } = wireWithJunction();
    addBranch(result, ids, junctionId);

    act(() => result.current.selection.setSelection({ type: "multi", deviceIds: [ids.led, ids.gate], wireIds: [] }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    expect(result.current.document.junctions.size).toBe(0);
    expect(junctionEnds(result)).toBe(0);
    // The toggle's half of the wire is still there, loose at the end the junction was on.
    const left = [...result.current.document.wires.values()].filter((wire) => wire.fromPin?.deviceId === ids.a || wire.toPin?.deviceId === ids.a);
    expect(left).toHaveLength(1);
    expect(result.current.document.positions.has(ids.led)).toBe(false);
    expect(result.current.document.positions.has(ids.gate)).toBe(false);
    expect(rt(result).getConnections()).toEqual([]);
  });

  it("stays, rebuilt, when two of its four wires go with their devices", () => {
    const { result, ids, junctionId } = wireWithJunction();
    addBranch(result, ids, junctionId);
    // A fourth wire, to the gate's other input.
    act(() => {
      result.current.document.addWire({ id: "W902" as WireId, points: [{ x: 200, y: 100 }, { x: 200, y: 260 }], fromJunction: junctionId, toPin: { deviceId: ids.gate, pinName: "IN1" } });
      result.current.document.addWireToJunction(junctionId, "W902" as WireId);
    });
    act(() => result.current.document.rebuildConnectionsForJunction(junctionId));
    settleJunctions();

    act(() => result.current.selection.setSelection({ type: "multi", deviceIds: [ids.gate], wireIds: [] }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    // Two wires left at it, to the toggle and to the LED: still a junction, still connecting them.
    expect(result.current.document.junctions.get(junctionId)?.wireIds).toHaveLength(2);
    expect(drivenBy(result, ids.a)).toEqual([`${ids.led}.IN`]);
  });

  it("leaves no wire pointing at a junction that is gone when two that share a wire go together", () => {
    const { result, ids, junctionId } = wireWithJunction();
    // A second junction on the half that runs on to the LED.
    const half = [...result.current.document.wires.values()].find((wire) => wire.fromJunction === junctionId)!;
    let second!: JunctionId;
    act(() => {
      second = result.current.document.createJunctionOnWire({ x: 250, y: 100 }, half.id)!.junctionId;
    });
    settleJunctions();
    // The first junction is told of the wire that replaced the one it listed. Splitting does not
    // tell it yet (ADD-139), and that is not what this case is about.
    const between = [...result.current.document.wires.values()].find((wire) => wire.fromJunction === junctionId && wire.toJunction === second)!;
    act(() => {
      result.current.document.removeWireFromJunction(junctionId, half.id);
      result.current.document.addWireToJunction(junctionId, between.id);
    });

    act(() => result.current.selection.setSelection({ type: "multi", deviceIds: [], wireIds: [], junctionIds: [junctionId, second] }));
    act(() => result.current.actions.deleteSelected());
    settleJunctions();

    expect(result.current.document.junctions.size).toBe(0);
    expect(junctionEnds(result)).toBe(0);
  });
});

describe("undo of what is set on a device", () => {
  // A config value or a pin option is in the document and moves nothing on
  // the drawing, and the drawing was all the history watched. The edit made
  // no step: Undo passed it by, and undoing the next thing that was a step
  // took the edit with it, because the step before held the sheet as it was
  // before both.
  /** Let an edit become a step, as it does once the sheet has held still. */
  const settleStep = () => act(() => jest.advanceTimersByTime(400));
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("takes back a config edit, and puts it back", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.runtime.runtime.setConfig(ids.gate, "inputCount", 4));
    settleStep();
    expect(result.current.file.canUndo).toBe(true);

    act(() => result.current.file.undo());
    expect(rt(result).getConfig(ids.gate, "inputCount")).toBe(2);
    expect(result.current.file.canRedo).toBe(true);

    act(() => result.current.file.redo());
    expect(rt(result).getConfig(ids.gate, "inputCount")).toBe(4);
  });

  it("takes back a pin option", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.runtime.runtime.setPinConfigOption(ids.gate, "IN0", "inverted", true));
    settleStep();
    act(() => result.current.file.undo());

    expect(rt(result).getPinConfig(ids.gate, "IN0")?.inverted ?? false).toBe(false);
  });

  it("keeps a config edit when the move made after it is undone", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.runtime.runtime.setConfig(ids.gate, "inputCount", 4));
    settleStep();
    act(() => result.current.document.setDevicePosition(ids.led, { x: 700, y: 700 }));
    settleStep();
    act(() => result.current.file.undo());

    expect(result.current.document.positions.get(ids.led)).not.toMatchObject({ x: 700, y: 700 });
    expect(rt(result).getConfig(ids.gate, "inputCount")).toBe(4);
  });

  it("is one step back and one forward: an undo does not count as an edit of its own", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => result.current.runtime.runtime.setConfig(ids.gate, "inputCount", 4));
    settleStep();
    act(() => result.current.document.setDevicePosition(ids.led, { x: 700, y: 700 }));
    settleStep();

    act(() => result.current.file.undo());
    settleStep();
    act(() => result.current.file.undo());
    settleStep();

    expect(result.current.file.canUndo).toBe(false);
    expect(rt(result).getConfig(ids.gate, "inputCount")).toBe(2);
    act(() => result.current.file.redo());
    settleStep();
    act(() => result.current.file.redo());
    expect(result.current.file.canRedo).toBe(false);
    expect(rt(result).getConfig(ids.gate, "inputCount")).toBe(4);
    expect(result.current.document.positions.get(ids.led)).toMatchObject({ x: 700, y: 700 });
  });

  it("makes no step of what a simulation sets: a switch clicked while running is not an edit", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => result.current.document.setDevicePosition(ids.led, { x: 700, y: 700 }));
    settleStep();

    act(() => result.current.mode.setMode("run"));
    act(() => result.current.runtime.runtime.setConfig(ids.a, "value", true));
    settleStep();
    act(() => result.current.mode.setMode("edit"));
    settleStep();

    // One step, the move; and undoing it leaves the switch as the run left it.
    act(() => result.current.file.undo());
    expect(result.current.document.positions.get(ids.led)).not.toMatchObject({ x: 700, y: 700 });
    expect(result.current.file.canUndo).toBe(false);
  });

  it("still makes a step of an edit made just before the sheet is run", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.document.setDevicePosition(ids.led, { x: 700, y: 700 }));
    act(() => result.current.mode.setMode("run"));
    settleStep();
    act(() => result.current.mode.setMode("edit"));
    settleStep();

    expect(result.current.file.canUndo).toBe(true);
    act(() => result.current.file.undo());
    expect(result.current.document.positions.get(ids.led)).not.toMatchObject({ x: 700, y: 700 });
  });
});

describe("the file slice", () => {
  it("clears the sheet for a new schematic", () => {
    const { result } = mount();

    act(() => result.current.file.newSchematic());

    expect(rt(result).getAllDevices()).toHaveLength(0);
    expect(result.current.document.wires.size).toBe(0);
    expect(result.current.selection.selection).toBeNull();
  });

  /*
   * Wires seeded from the runtime's connections were given ids of the form
   * `wire-connection-<n>`, and the save-file reader takes `W<number>` only.
   * A document whose wires came from seeding, every device showcase and any
   * circuit opened through `LogicSchematicLoader`, wrote a file the tool then
   * refused to open, naming the wire id as the reason.
   */
  it("reads back the file it writes for a circuit whose wires were seeded", async () => {
    const { result } = mount();
    const seeded = [...result.current.document.wires.keys()];
    expect(seeded).toEqual(["W0", "W1", "W2"]);

    act(() => result.current.file.saveSchematic());
    const text = await savedText();

    let outcome!: Awaited<ReturnType<typeof result.current.file.loadSchematic>>;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileOf(text));
    });

    expect(outcome).toMatchObject({ ok: true });
    expect([...result.current.document.wires.keys()]).toEqual(seeded);
  });

  it("gives a wire drawn on a seeded circuit an id of its own", () => {
    // The counter began at 0 whatever was seeded, which was harmless while the seeded ids had another form.
    const { result } = mount();
    const before = new Map(result.current.document.wires);
    const wireId = [...before.keys()][0]!;

    // Dropping a junction on a wire makes two new wires, each with a fresh id.
    act(() => {
      result.current.document.createJunctionOnWire(firstSegmentMidpoint(result, wireId), wireId);
    });

    const made = [...result.current.document.wires.keys()].filter((id) => !before.has(id));
    expect(made).toEqual(["W3", "W4"]);
    // And the two it did not touch are as they were.
    for (const id of ["W1", "W2"] as WireId[]) expect(result.current.document.wires.get(id)).toBe(before.get(id));
  });

  it("opens a file saved with the old ids, giving each such wire a free one and telling its junction", async () => {
    const { result } = mount();
    act(() => result.current.file.saveSchematic());
    const saved = JSON.parse(await savedText()) as { wires: { id: string }[]; junctions: unknown[]; nextWireId?: number };
    // As an older build wrote it: the seeded wires under their old ids, a junction listing one, and a drawn wire beside them.
    saved.wires.forEach((wire, index) => (wire.id = `wire-connection-${index}`));
    saved.wires.push({ id: "W0", points: [{ x: 0, y: 0 }, { x: 40, y: 0 }] } as never);
    saved.junctions.push({ id: "J0", position: { x: 0, y: 0 }, wireIds: ["wire-connection-1", "W0"] });
    delete saved.nextWireId;

    let outcome!: Awaited<ReturnType<typeof result.current.file.loadSchematic>>;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileOf(JSON.stringify(saved)));
    });

    expect(outcome).toMatchObject({ ok: true });
    const ids = [...result.current.document.wires.keys()];
    expect(ids).toHaveLength(4);
    expect(ids.every((id) => /^W\d+$/.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(4);
    // The drawn wire keeps its id; the junction lists it and the wire that was wire-connection-1 under its new id.
    const junction = result.current.document.junctions.get("J0" as JunctionId)!;
    expect(junction.wireIds).toHaveLength(2);
    expect(junction.wireIds).toContain("W0");
    expect(junction.wireIds.every((id) => result.current.document.wires.has(id))).toBe(true);
  });
});
