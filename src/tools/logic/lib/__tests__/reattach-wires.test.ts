/**
 * Wires that stayed behind.
 *
 * Dragging a device re-routes its wires. Align, Distribute, Rotate and changing
 * a device's pin count did not: the wire `d` attributes came out byte-identical
 * while the device rectangles moved.
 *
 * That produced a silently wrong drawing. The logical connections survive all
 * of those operations, so the runtime still simulated correctly and the status
 * bar still read "No issues" — only the picture was wrong, and it looked like
 * the user's own untidiness rather than a bug. With no undo in the tool at the
 * time, one click on Align could ruin a schematic past repair.
 */
import { reattachWiresToDevice } from "@/tools/logic/lib/reattach-wires";
import type { DeviceLayout } from "@/tools/logic/lib/devices/device-definition";
import type {
  CompositePin,
  DeviceId,
  Point,
  WireId,
  WireSegment,
} from "@/tools/logic/lib/types";

const DEVICE = "D0" as DeviceId;

/** A 40x20 device with an output on its right edge and an input on its left. */
const LAYOUT = {
  width: 40,
  height: 20,
  pins: {
    OUT: { x: 40, y: 10, direction: "output" as const },
    IN: { x: 0, y: 10, direction: "input" as const },
  },
} as unknown as DeviceLayout;

const pin = (deviceId: string, pinName: string) =>
  ({ deviceId: deviceId as DeviceId, pinName }) as CompositePin;

/** One wire leaving D0's OUT and running to a fixed point elsewhere. */
function wireFromDevice(points: Point[]): WireSegment {
  return {
    id: "W0" as WireId,
    points,
    fromPin: pin("D0", "OUT"),
    toPin: pin("D9", "IN"),
  };
}

/** Collect what would be written back. */
function capture() {
  const updates: Array<{ wireId: WireId; points: Point[] }> = [];
  return {
    updates,
    onWireUpdate: (wireId: WireId, points: Point[]) => updates.push({ wireId, points }),
  };
}

describe("reattachWiresToDevice", () => {
  it("moves the wire's endpoint onto the pin's new position", () => {
    const { updates, onWireUpdate } = capture();

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 100, y: 200 },
      layout: LAYOUT,
      wires: [wireFromDevice([{ x: 40, y: 10 }, { x: 200, y: 10 }])],
      onWireUpdate,
    });

    expect(updates).toHaveLength(1);
    // The device moved to (100, 200), so OUT is now at (140, 210).
    expect(updates[0].points[0]).toEqual({ x: 140, y: 210 });
  });

  it("leaves the far end where it was", () => {
    // Only the moved device's end should follow it; the other device has not
    // moved and its wire must stay on its pin.
    const { updates, onWireUpdate } = capture();
    const far = { x: 200, y: 10 };

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 100, y: 200 },
      layout: LAYOUT,
      wires: [wireFromDevice([{ x: 40, y: 10 }, far])],
      onWireUpdate,
    });

    const points = updates[0].points;
    expect(points[points.length - 1]).toEqual(far);
  });

  it("follows the end of the wire when the device is on that end", () => {
    const { updates, onWireUpdate } = capture();

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 100, y: 200 },
      layout: LAYOUT,
      wires: [
        {
          id: "W1" as WireId,
          points: [{ x: 300, y: 10 }, { x: 0, y: 10 }],
          fromPin: pin("D9", "OUT"),
          toPin: pin("D0", "IN"),
        },
      ],
      onWireUpdate,
    });

    const points = updates[0].points;
    // IN sits at the device's left edge, mid-height: (100, 210).
    expect(points[points.length - 1]).toEqual({ x: 100, y: 210 });
    expect(points[0]).toEqual({ x: 300, y: 10 });
  });

  it("takes the transform into account", () => {
    // Rotating a device puts its pins somewhere else entirely. A wire drawn to
    // the untransformed position ends beside the symbol rather than on it.
    const { updates: plain, onWireUpdate: onPlain } = capture();
    const { updates: rotated, onWireUpdate: onRotated } = capture();
    const wire = () => [wireFromDevice([{ x: 40, y: 10 }, { x: 200, y: 10 }])];

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 0, y: 0 },
      layout: LAYOUT,
      wires: wire(),
      onWireUpdate: onPlain,
    });
    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 0, y: 0 },
      layout: LAYOUT,
      transform: { rotation: 90, flipH: false, flipV: false },
      wires: wire(),
      onWireUpdate: onRotated,
    });

    expect(rotated[0].points[0]).not.toEqual(plain[0].points[0]);
  });

  it("reshapes the whole path, not just the endpoint", () => {
    // Rotate used to assign `points[0]` and leave the middle points alone, so a
    // rotated device left its wires running diagonally across the sheet.
    const { updates, onWireUpdate } = capture();

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 0, y: 120 },
      layout: LAYOUT,
      wires: [
        wireFromDevice([
          { x: 40, y: 10 },
          { x: 120, y: 10 },
          { x: 120, y: 90 },
          { x: 200, y: 90 },
        ]),
      ],
      onWireUpdate,
    });

    const points = updates[0].points;
    for (let i = 1; i < points.length; i++) {
      const previous = points[i - 1];
      const current = points[i];
      expect(previous.x === current.x || previous.y === current.y).toBe(true);
    }
  });

  it("ignores a wire that does not touch the device", () => {
    const { updates, onWireUpdate } = capture();

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 100, y: 200 },
      layout: LAYOUT,
      wires: [
        {
          id: "W2" as WireId,
          points: [{ x: 300, y: 10 }, { x: 400, y: 10 }],
          fromPin: pin("D7", "OUT"),
          toPin: pin("D9", "IN"),
        },
      ],
      onWireUpdate,
    });

    expect(updates).toEqual([]);
  });

  it("leaves a wire on a pin the device no longer has", () => {
    // What happens when a pin count shrinks. A stranded wire is at least
    // visible; moving it somewhere arbitrary is not.
    const { updates, onWireUpdate } = capture();

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 100, y: 200 },
      layout: LAYOUT,
      wires: [
        {
          id: "W3" as WireId,
          points: [{ x: 40, y: 10 }, { x: 200, y: 10 }],
          fromPin: pin("D0", "IN7"),
          toPin: pin("D9", "IN"),
        },
      ],
      onWireUpdate,
    });

    expect(updates).toEqual([]);
  });

  it("does nothing without a layout", () => {
    const { updates, onWireUpdate } = capture();

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 100, y: 200 },
      layout: null,
      wires: [wireFromDevice([{ x: 40, y: 10 }, { x: 200, y: 10 }])],
      onWireUpdate,
    });

    expect(updates).toEqual([]);
  });
});

describe("a wire from a device back to itself", () => {
  // A feedback wire: the device's own output to its own input. Only one end
  // was looked at, the first that matched, so after a move, a rotate, an
  // align or a change of pin count the other end stayed at the old pin, in
  // mid-air beside the device.
  const loop = (points: Point[]): WireSegment => ({
    id: "W0" as WireId,
    points,
    fromPin: pin("D0", "OUT"),
    toPin: pin("D0", "IN"),
  });

  it("ends on both of its pins after the device moves", () => {
    // The device at (100, 100): OUT at (140, 110), IN at (100, 110), the wire round the top.
    const wire = loop([{ x: 140, y: 110 }, { x: 160, y: 110 }, { x: 160, y: 80 }, { x: 80, y: 80 }, { x: 80, y: 110 }, { x: 100, y: 110 }]);
    const { updates, onWireUpdate } = capture();

    reattachWiresToDevice({ deviceId: DEVICE, position: { x: 200, y: 300 }, layout: LAYOUT, wires: [wire], onWireUpdate });

    const points = updates.at(-1)!.points;
    expect(points[0]).toEqual({ x: 240, y: 310 });
    expect(points.at(-1)).toEqual({ x: 200, y: 310 });
  });

  it("is written back once, with both ends moved", () => {
    const wire = loop([{ x: 140, y: 110 }, { x: 160, y: 110 }, { x: 160, y: 80 }, { x: 100, y: 110 }]);
    const written: Point[][] = [];

    reattachWiresToDevice({
      deviceId: DEVICE,
      position: { x: 200, y: 300 },
      layout: LAYOUT,
      wires: [wire],
      onWireUpdate: (_id, points) => written.push(points),
    });

    expect(written).toHaveLength(1);
    expect(written[0]![0]).toEqual({ x: 240, y: 310 });
    expect(written[0]!.at(-1)).toEqual({ x: 200, y: 310 });
  });

  it("moves the one end it still has when the other pin is gone", () => {
    const wire: WireSegment = { ...loop([{ x: 140, y: 110 }, { x: 100, y: 110 }]), toPin: pin("D0", "GONE") };
    const { updates, onWireUpdate } = capture();

    reattachWiresToDevice({ deviceId: DEVICE, position: { x: 200, y: 300 }, layout: LAYOUT, wires: [wire], onWireUpdate });

    expect(updates).toHaveLength(1);
    expect(updates[0]!.points[0]).toEqual({ x: 240, y: 310 });
  });
});
