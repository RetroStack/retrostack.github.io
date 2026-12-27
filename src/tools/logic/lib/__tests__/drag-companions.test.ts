/**
 * What else moves when one of several selected items is dragged.
 *
 * A drag moved the item under the pointer and nothing else: rubber-band three
 * devices and drag one, and the other two stayed where they were.
 */
import { gatherCompanions, moveCompanions, restoreCompanions, type CompanionSheet } from "@/tools/logic/lib/drag-companions";
import { getDeviceDefinition, getInitialLayout } from "@/tools/logic/lib/devices/index";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";
import { getPinAbsolutePosition } from "@/tools/logic/lib/wire-utils";
import type { Decoration, DecorationId, DeviceId, DevicePosition, Point, RectangleDecoration, SelectionTarget, WireId, WireSegment } from "@/tools/logic/lib/types";

const [A, B, C] = ["D0", "D1", "D2"] as DeviceId[];
const [BOX, LOCKED, OTHER] = ["R0", "R1", "R2"] as DecorationId[];
const LAYOUT = getInitialLayout(getDeviceDefinition("AND")!);
const pinAt = (position: Point, pinName: string) =>
  getPinAbsolutePosition(position, LAYOUT.pins, pinName, LAYOUT.width, LAYOUT.height, getEffectiveTransform(undefined))!;

const box = (id: DecorationId, x: number, locked = false): RectangleDecoration => ({
  id,
  type: "rectangle",
  style: { strokeColor: "#fff", strokeWidth: 2, opacity: 1 },
  position: { x, y: 300 },
  width: 40,
  height: 40,
  ...(locked && { locked }),
});

/**
 * Three AND gates in a row, A into B into C, and three boxes. The sheet keeps
 * what is written to it, as the editor's state does.
 */
function sheet() {
  const positions = new Map<DeviceId, DevicePosition>([
    [A, { x: 100, y: 100 }],
    [B, { x: 300, y: 100 }],
    [C, { x: 500, y: 100 }],
  ]);
  const wire = (id: string, from: DeviceId, to: DeviceId): WireSegment => {
    const start = pinAt(positions.get(from)!, "Y");
    const end = pinAt(positions.get(to)!, "IN0");
    const middle = (start.x + end.x) / 2;
    return { id: id as WireId, fromPin: { deviceId: from, pinName: "Y" }, toPin: { deviceId: to, pinName: "IN0" }, points: [start, { x: middle, y: start.y }, { x: middle, y: end.y }, end] };
  };
  const wires = new Map<WireId, WireSegment>([wire("W0", A, B), wire("W1", B, C)].map((segment) => [segment.id, segment]));
  const decorations = new Map<DecorationId, Decoration>([box(BOX, 100), box(LOCKED, 200, true), box(OTHER, 300)].map((decoration) => [decoration.id, decoration]));
  const on = (deviceId: DeviceId) => [...wires.values()].filter((segment) => segment.fromPin?.deviceId === deviceId || segment.toPin?.deviceId === deviceId);
  const state: CompanionSheet = {
    positions,
    decorations,
    wiresOf: on,
    layoutOf: () => LAYOUT,
    setDevicePosition: (deviceId, position) => positions.set(deviceId, { ...positions.get(deviceId), ...position }),
    setWirePoints: (wireId, points) => wires.set(wireId, { ...wires.get(wireId)!, points }),
    updateDecoration: (decorationId, updates) => decorations.set(decorationId, { ...decorations.get(decorationId)!, ...updates } as Decoration),
  };
  return { state, positions, wires, decorations };
}

const several = (deviceIds: DeviceId[], decorationIds: DecorationId[] = []): SelectionTarget => ({ type: "multi", deviceIds, wireIds: [], decorationIds });
const shifted = (points: Point[], dx: number, dy: number) => points.map((point) => ({ x: point.x + dx, y: point.y + dy }));

describe("gatherCompanions", () => {
  it("is nothing unless the dragged item is one of several selected", () => {
    const { state } = sheet();

    expect(gatherCompanions(null, A, state)).toBeNull();
    expect(gatherCompanions({ type: "device", deviceId: A }, A, state)).toBeNull();
    // Selected, but the pointer is on something else.
    expect(gatherCompanions(several([B, C]), A, state)).toBeNull();
    // Nothing else in the selection that can move.
    expect(gatherCompanions(several([A], [LOCKED]), A, state)).toBeNull();
  });

  it("is the other selected devices, where each stands, without the one under the pointer", () => {
    const { state } = sheet();

    const companions = gatherCompanions(several([A, B]), A, state)!;

    expect([...companions.devices]).toEqual([[B, { x: 300, y: 100 }]]);
  });

  it("is the other selected decorations as they are, and leaves a locked one where it is", () => {
    const { state, decorations } = sheet();

    const companions = gatherCompanions(several([A], [BOX, LOCKED, OTHER]), BOX, state)!;

    expect([...companions.devices.keys()]).toEqual([A]);
    expect([...companions.decorations]).toEqual([[OTHER, decorations.get(OTHER)]]);
  });

  it("keeps the wires on those devices as they are, and marks the ones that run between two moving devices", () => {
    const { state, wires } = sheet();

    // A is dragged and B goes with it: W0 runs between the two, W1 leaves B for C, which stays.
    const companions = gatherCompanions(several([A, B]), A, state)!;

    expect([...companions.wires.keys()].sort()).toEqual(["W0", "W1"]);
    expect(companions.wires.get("W0" as WireId)).toEqual(wires.get("W0" as WireId)!.points);
    expect([...companions.rigidWireIds]).toEqual(["W0"]);
  });
});

describe("moveCompanions", () => {
  it("puts each device as far from where it stood as the dragged item has come", () => {
    const { state, positions } = sheet();
    const companions = gatherCompanions(several([A, B, C]), A, state)!;

    moveCompanions(companions, 40, 20, state);
    // From where they stood, not from where the last move left them.
    moveCompanions(companions, 60, 30, state);

    expect(positions.get(B)).toEqual({ x: 360, y: 130 });
    expect(positions.get(C)).toEqual({ x: 560, y: 130 });
    // The dragged device is the drag's own.
    expect(positions.get(A)).toEqual({ x: 100, y: 100 });
  });

  it("moves a wire between two moving devices whole, and only the near end of a wire to a device that stays", () => {
    const { state, wires } = sheet();
    const before = { w0: wires.get("W0" as WireId)!.points, w1: wires.get("W1" as WireId)!.points };
    const companions = gatherCompanions(several([A, B]), A, state)!;

    moveCompanions(companions, 40, 20, state);

    expect(wires.get("W0" as WireId)!.points).toEqual(shifted(before.w0, 40, 20));
    const w1 = wires.get("W1" as WireId)!.points;
    // On B's output, where B now is; still on C's input, which has not moved.
    expect(w1[0]).toEqual(pinAt({ x: 340, y: 120 }, "Y"));
    expect(w1[w1.length - 1]).toEqual(before.w1[before.w1.length - 1]);
  });

  it("moves the decorations by as much", () => {
    const { state, decorations } = sheet();
    const companions = gatherCompanions(several([A], [BOX, OTHER]), A, state)!;

    moveCompanions(companions, 40, 20, state);
    moveCompanions(companions, 60, 30, state);

    expect(decorations.get(BOX)).toMatchObject({ position: { x: 160, y: 330 } });
    expect(decorations.get(OTHER)).toMatchObject({ position: { x: 360, y: 330 } });
  });
});

describe("restoreCompanions", () => {
  it("puts the devices, their wires and the decorations back where they were", () => {
    const { state, positions, wires, decorations } = sheet();
    const before = { b: positions.get(B), w0: wires.get("W0" as WireId)!.points, w1: wires.get("W1" as WireId)!.points, box: decorations.get(BOX) };
    const companions = gatherCompanions(several([A, B], [BOX]), A, state)!;
    moveCompanions(companions, 40, 20, state);

    restoreCompanions(companions, state);

    expect(positions.get(B)).toEqual(before.b);
    expect(wires.get("W0" as WireId)!.points).toEqual(before.w0);
    expect(wires.get("W1" as WireId)!.points).toEqual(before.w1);
    expect(decorations.get(BOX)).toEqual(before.box);
  });
});
