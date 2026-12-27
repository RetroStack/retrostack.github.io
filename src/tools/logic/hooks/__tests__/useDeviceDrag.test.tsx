/**
 * Dragging a device takes its wires with it.
 *
 * The drag moved a wire's end onto its pin with a loop of its own, a copy of
 * what `reattachWiresToDevice` does for Align, Rotate and the rest, and both
 * copies looked at one end of a wire only. A wire from a device's output back
 * to its own input kept its second end where the pin had been.
 */
import { act, renderHook } from "@testing-library/react";
import { useDeviceDrag } from "@/tools/logic/hooks/useDeviceDrag";
import { getDeviceDefinition, getInitialLayout } from "@/tools/logic/lib/devices/index";
import { getPinAbsolutePosition } from "@/tools/logic/lib/wire-utils";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";
import type { DeviceId, DevicePosition, Point, WireId, WireSegment } from "@/tools/logic/lib/types";

const GATE = "D0" as DeviceId;
const LAYOUT = getInitialLayout(getDeviceDefinition("AND")!);
const pinAt = (position: Point, pinName: string) =>
  getPinAbsolutePosition(position, LAYOUT.pins, pinName, LAYOUT.width, LAYOUT.height, getEffectiveTransform(undefined))!;

/** An AND gate at `start` with the given wires, dragged by `by`. Returns where each wire ended up. */
function dragGate(start: Point, by: Point, wires: WireSegment[]) {
  let position: DevicePosition = { ...start };
  const written = new Map<WireId, Point[]>();
  const { result } = renderHook(() =>
    useDeviceDrag({
      onPositionChange: (_id, next) => (position = { ...position, ...next }),
      getWiresConnectedToDevice: () => wires,
      onWireUpdate: (wireId, points) => written.set(wireId, points),
      getDeviceType: () => "AND",
      getDevicePosition: () => position,
      getDeviceLayout: () => LAYOUT,
    }),
  );
  act(() => result.current.startDrag(GATE, { x: start.x + 5, y: start.y + 5 }));
  act(() => result.current.updateDrag({ x: start.x + 5 + by.x, y: start.y + 5 + by.y }));
  act(() => result.current.endDrag());
  return { position, written };
}

describe("dragging a device", () => {
  const START = { x: 100, y: 100 };
  const BY = { x: 60, y: 40 };
  const END = { x: 160, y: 140 };

  it("moves the end of a wire that is on it, and leaves the far end", () => {
    const far = { x: 400, y: 100 };
    const wire: WireSegment = { id: "W0" as WireId, points: [pinAt(START, "Y"), far], fromPin: { deviceId: GATE, pinName: "Y" }, toPin: { deviceId: "D9" as DeviceId, pinName: "IN" } };

    const { position, written } = dragGate(START, BY, [wire]);

    expect(position).toMatchObject(END);
    expect(written.get(wire.id)![0]).toEqual(pinAt(END, "Y"));
    expect(written.get(wire.id)!.at(-1)).toEqual(far);
  });

  it("moves both ends of a wire from its output back to its own input", () => {
    const out = pinAt(START, "Y");
    const back = pinAt(START, "IN0");
    const wire: WireSegment = {
      id: "W1" as WireId,
      points: [out, { x: out.x + 20, y: out.y }, { x: out.x + 20, y: back.y - 40 }, { x: back.x - 20, y: back.y - 40 }, { x: back.x - 20, y: back.y }, back],
      fromPin: { deviceId: GATE, pinName: "Y" },
      toPin: { deviceId: GATE, pinName: "IN0" },
    };

    const { written } = dragGate(START, BY, [wire]);

    expect(written.get(wire.id)![0]).toEqual(pinAt(END, "Y"));
    // This end stayed at the pin's old place.
    expect(written.get(wire.id)!.at(-1)).toEqual(pinAt(END, "IN0"));
  });

  it("puts a wire back where it was when the drag is cancelled", () => {
    const original = [pinAt(START, "Y"), { x: 400, y: 100 }];
    const wire: WireSegment = { id: "W0" as WireId, points: original, fromPin: { deviceId: GATE, pinName: "Y" }, toPin: { deviceId: "D9" as DeviceId, pinName: "IN" } };
    let position: DevicePosition = { ...START };
    const written = new Map<WireId, Point[]>();
    const { result } = renderHook(() =>
      useDeviceDrag({
        onPositionChange: (_id, next) => (position = { ...position, ...next }),
        getWiresConnectedToDevice: () => [wire],
        onWireUpdate: (wireId, points) => written.set(wireId, points),
        getDeviceType: () => "AND",
        getDevicePosition: () => position,
        getDeviceLayout: () => LAYOUT,
      }),
    );

    act(() => result.current.startDrag(GATE, { x: 105, y: 105 }));
    act(() => result.current.updateDrag({ x: 165, y: 145 }));
    act(() => result.current.cancelDrag());

    expect(position).toMatchObject(START);
    expect(written.get(wire.id)).toEqual(original);
  });

  // What else is selected moves by as much as the dragged device: the drag says where it put it.
  it("says where it put the device, on the grid, and nothing when no device is held", () => {
    let position: DevicePosition = { ...START };
    const { result } = renderHook(() =>
      useDeviceDrag({
        onPositionChange: (_id, next) => (position = { ...position, ...next }),
        getDeviceType: () => "AND",
        getDevicePosition: () => position,
        getDeviceLayout: () => LAYOUT,
      }),
    );
    let placed: Point | null = null;
    act(() => {
      placed = result.current.updateDrag({ x: 300, y: 300 });
    });
    expect(placed).toBeNull();

    act(() => result.current.startDrag(GATE, { x: START.x + 5, y: START.y + 5 }));
    act(() => {
      // Off the grid by three and four: it lands on the grid.
      placed = result.current.updateDrag({ x: START.x + 5 + 63, y: START.y + 5 + 44 });
    });

    expect(placed).toEqual({ x: 160, y: 140 });
    expect(position).toMatchObject({ x: 160, y: 140 });
  });
});

describe("a drag that the document is replaced under", () => {
  it("ends when its end signal changes, and moves nothing after that", () => {
    // Undo is a key on the window: it runs in the middle of a drag. The drag
    // went on writing a position for the device it held, which the undo may
    // just have removed.
    const moved: Point[] = [];
    const { result, rerender } = renderHook(
      ({ endSignal }: { endSignal: number }) =>
        useDeviceDrag({
          onPositionChange: (_id, next) => moved.push(next),
          getWiresConnectedToDevice: () => [],
          onWireUpdate: () => {},
          getDeviceType: () => "AND",
          getDevicePosition: () => ({ x: 100, y: 100 }),
          getDeviceLayout: () => LAYOUT,
          endSignal,
        }),
      { initialProps: { endSignal: 0 } },
    );
    act(() => result.current.startDrag(GATE, { x: 105, y: 105 }));
    act(() => result.current.updateDrag({ x: 145, y: 105 }));
    expect(moved).toEqual([{ x: 140, y: 100 }]);

    rerender({ endSignal: 1 });
    act(() => result.current.updateDrag({ x: 205, y: 105 }));

    expect(result.current.state.isDragging).toBe(false);
    expect(moved).toEqual([{ x: 140, y: 100 }]);
  });

  it("goes on while the signal stays as it was", () => {
    const moved: Point[] = [];
    const { result, rerender } = renderHook(
      ({ endSignal }: { endSignal: number }) =>
        useDeviceDrag({
          onPositionChange: (_id, next) => moved.push(next),
          getDeviceType: () => "AND",
          getDevicePosition: () => ({ x: 100, y: 100 }),
          getDeviceLayout: () => LAYOUT,
          endSignal,
        }),
      { initialProps: { endSignal: 0 } },
    );
    act(() => result.current.startDrag(GATE, { x: 105, y: 105 }));

    rerender({ endSignal: 0 });
    act(() => result.current.updateDrag({ x: 145, y: 105 }));

    expect(result.current.state.isDragging).toBe(true);
    expect(moved).toEqual([{ x: 140, y: 100 }]);
  });
});
