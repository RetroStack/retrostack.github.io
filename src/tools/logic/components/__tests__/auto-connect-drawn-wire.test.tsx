/**
 * A wire drawn into empty space, and a device then moved so that a pin of it
 * lands on the wire's end.
 *
 * Moving a device connects its pins to the loose wire ends they land on. A
 * wire finished on no pin ends on a junction of its own, which nothing else
 * meets, and only an end with no junction counted as loose. So the one kind
 * of loose end a user draws was never picked up: the pin sat on the wire's
 * end, and nothing was connected.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, render } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { useWireDrawing } from "@/tools/logic/hooks/useWireDrawing";
import { getPinAbsolutePosition } from "@/tools/logic/lib/wire-utils";
import type { DeviceId, Point, SchematicData, WireId } from "@/tools/logic/lib/types";

interface Sheet {
  document: ReturnType<typeof useSchematicDocument>;
  runtime: ReturnType<typeof useSchematicRuntime>["runtime"];
  wireDrawing: ReturnType<typeof useWireDrawing>;
}

/** The sheet's own operations, handed out of the provider: what the canvas calls for a click and a drop. */
function Handle({ ref }: { ref: Ref<Sheet> }) {
  const document = useSchematicDocument();
  const { runtime } = useSchematicRuntime();
  const wireDrawing = useWireDrawing();
  useImperativeHandle(ref, () => ({ document, runtime, wireDrawing }), [document, runtime, wireDrawing]);
  return null;
}

/** A toggle and two LEDs, none of them wired. */
function mount() {
  const built = new LogicRuntime();
  const toggle = built.addDevice("VALUE_TOGGLE");
  const led = built.addDevice("LED");
  const other = built.addDevice("LED");
  const data: SchematicData = {
    version: 1,
    runtime: built.serialize(),
    positions: new Map([
      [toggle, { x: 40, y: 60 }],
      [led, { x: 400, y: 300 }],
      [other, { x: 400, y: 400 }],
    ]),
  };
  const sheet = createRef<Sheet>();
  render(
    <SchematicProvider schematicData={data}>
      <Handle ref={sheet} />
    </SchematicProvider>,
  );
  const now = () => sheet.current!;
  /** The queued junction work is done a task later. */
  const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 0))));

  /** Where a pin of a device is on the sheet. */
  const pinAt = (deviceId: DeviceId, pinName: string): Point => {
    const layout = now().runtime.runtime.getDeviceLayout(deviceId)!;
    return getPinAbsolutePosition(now().document.positions.get(deviceId)!, layout.pins, pinName, layout.width, layout.height)!;
  };
  /** Draw a wire from a pin to a point, as a click on the pin and then one on the sheet do. */
  const draw = async (from: DeviceId, pinName: string, to: Point): Promise<WireId> => {
    act(() => now().wireDrawing.startFromPin({ deviceId: from, pinName }));
    let wireId: WireId | null = null;
    act(() => void (wireId = now().wireDrawing.completeAtPoint(to)));
    await settle();
    return wireId!;
  };
  /** Move a device so that a pin of it is at a point, and let it pick up what it lands on, as the end of a drag does. */
  const dropPinOn = async (deviceId: DeviceId, pinName: string, at: Point) => {
    const position = now().document.positions.get(deviceId)!;
    const pin = pinAt(deviceId, pinName);
    act(() => now().document.setDevicePosition(deviceId, { x: position.x + at.x - pin.x, y: position.y + at.y - pin.y }));
    act(() => now().document.autoConnectWiresToDevice(deviceId));
    await settle();
  };
  const connections = () => now().runtime.runtime.getConnections().map((c) => `${c.from.deviceId}.${c.from.pinName} > ${c.to.deviceId}.${c.to.pinName}`);
  return { now, toggle, led, other, pinAt, draw, dropPinOn, connections };
}

describe("a wire drawn from a pin into empty space", () => {
  const END = { x: 200, y: 200 };

  it("ends on a junction that is its own: nothing else meets there", async () => {
    const { now, toggle, draw } = mount();

    const wireId = await draw(toggle, "OUT", END);

    const wire = now().document.wires.get(wireId)!;
    expect(wire.toPin).toBeUndefined();
    expect(now().document.junctions.get(wire.toJunction!)?.wireIds).toEqual([wireId]);
    expect(wire.points.at(-1)).toEqual(END);
  });

  it("is connected to a pin that is moved onto its end", async () => {
    const { now, toggle, led, draw, dropPinOn, connections, pinAt } = mount();
    const wireId = await draw(toggle, "OUT", END);

    await dropPinOn(led, "IN", END);

    expect(connections()).toEqual([`${toggle}.OUT > ${led}.IN`]);
    const wire = now().document.wires.get(wireId)!;
    expect(wire.toPin).toEqual({ deviceId: led, pinName: "IN" });
    expect(wire.points.at(-1)).toEqual(pinAt(led, "IN"));
  });

  it("gives up the junction it ended on, which was a place for an end and is one no more", async () => {
    const { now, toggle, led, draw, dropPinOn } = mount();
    const wireId = await draw(toggle, "OUT", END);

    await dropPinOn(led, "IN", END);

    expect(now().document.wires.get(wireId)!.toJunction).toBeUndefined();
    expect(now().document.junctions.size).toBe(0);
  });

  it("is still connected by a pin that lands within reach of the end, and not by one that lands beyond it", async () => {
    const near = mount();
    await near.draw(near.toggle, "OUT", END);
    await near.dropPinOn(near.led, "IN", { x: END.x + 5, y: END.y });
    expect(near.connections()).toHaveLength(1);

    const far = mount();
    await far.draw(far.toggle, "OUT", END);
    await far.dropPinOn(far.led, "IN", { x: END.x + 30, y: END.y });
    expect(far.connections()).toEqual([]);
    expect(far.now().document.junctions.size).toBe(1);
  });

  it("carries its signal once it is connected", async () => {
    const { now, toggle, led, draw, dropPinOn } = mount();
    await draw(toggle, "OUT", END);
    await dropPinOn(led, "IN", END);

    act(() => now().runtime.setConfig(toggle, "value", true));
    act(() => void now().runtime.runtime.loop());

    expect(now().runtime.runtime.getDevice(led)!.context.input.get("IN")).toBe(true);
  });
});

describe("a junction where wires meet", () => {
  it("is not taken for a loose end: a pin moved onto it connects nothing, as before", async () => {
    const { now, toggle, led, other, draw, dropPinOn, connections } = mount();
    const END = { x: 200, y: 200 };
    const first = await draw(toggle, "OUT", END);
    // A second wire from the junction to the other LED: two wires meet there now.
    const junction = now().document.junctions.get(now().document.wires.get(first)!.toJunction!)!;
    act(() => now().wireDrawing.startFromJunction(junction));
    act(() => void now().wireDrawing.completeAtPin({ deviceId: other, pinName: "IN" }));
    await act(async () => void (await new Promise((done) => setTimeout(done, 0))));
    expect(connections()).toEqual([`${toggle}.OUT > ${other}.IN`]);

    await dropPinOn(led, "IN", END);

    expect(connections()).toEqual([`${toggle}.OUT > ${other}.IN`]);
    expect(now().document.junctions.size).toBe(1);
  });
});
