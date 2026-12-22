/** @jest-environment jsdom */

/**
 * Clicks with a modifier on the sheet, for every kind of item.
 *
 * Shift adds to the selection, Ctrl takes out of it, and in the Multi-Select
 * mode a click does whichever applies. Devices did all three. A decoration
 * did Shift alone, and replaced a selected device with it; a wire and a
 * junction replaced whatever was selected; and a Shift-click on a device
 * dropped the selected decorations, because the selection was rebuilt from
 * its devices.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicMode, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import { ActionToolbar } from "@/tools/logic/components/ActionToolbar";
import { ItemListPanel } from "@/tools/logic/components/ItemListPanel";
import { SchematicCanvas } from "@/tools/logic/components/SchematicCanvas";
import { selectionItems } from "@/tools/logic/lib/selection";
import type { DecorationId, DeviceId, JunctionId, RectangleDecoration, SchematicData, SelectionTarget, WireId } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
});

const BOX: Omit<RectangleDecoration, "id"> = { type: "rectangle", style: { strokeColor: "#fff", strokeWidth: 2, opacity: 1 }, position: { x: 60, y: 200 }, width: 40, height: 40 };

/** Two toggles into an AND gate into an LED, in a row. */
function circuit(): { data: SchematicData; ids: DeviceId[] } {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("VALUE_TOGGLE");
  const b = runtime.addDevice("VALUE_TOGGLE");
  const gate = runtime.addDevice("AND");
  const led = runtime.addDevice("LED");
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" });
  runtime.addConnection({ deviceId: b, pinName: "OUT" }, { deviceId: gate, pinName: "IN1" });
  runtime.addConnection({ deviceId: gate, pinName: "Y" }, { deviceId: led, pinName: "IN" });
  const ids = [a, b, gate, led];
  return { data: { version: 1, runtime: runtime.serialize(), positions: new Map(ids.map((id, i) => [id, { x: 40 + i * 90, y: 60 }])) }, ids };
}

interface Sheet {
  selection: SelectionTarget;
  select: (target: SelectionTarget) => void;
  /** Puts a box on the sheet, `dx` to the right of the first. */
  addBox: (dx?: number) => DecorationId;
  wireIds: () => WireId[];
  /** Puts a junction on a wire, at the wire's second point. */
  addJunction: (wireId: WireId) => JunctionId;
  multiSelectMode: (on: boolean) => void;
}

/** The sheet's own operations, handed out of the provider. */
function Handle({ ref }: { ref: Ref<Sheet> }) {
  const { wires, addDecoration, createJunctionOnWire } = useSchematicDocument();
  const { selection, setSelection } = useSchematicSelection();
  const { setTouchSelectMode } = useSchematicMode();
  useImperativeHandle(
    ref,
    () => ({
      selection,
      select: setSelection,
      addBox: (dx = 0) => {
        const box: Omit<RectangleDecoration, "id"> = { ...BOX, position: { x: BOX.position.x + dx, y: BOX.position.y } };
        return addDecoration(box);
      },
      wireIds: () => [...wires.keys()],
      addJunction: (wireId) => createJunctionOnWire(wires.get(wireId)!.points[1], wireId)!.junctionId,
      multiSelectMode: setTouchSelectMode,
    }),
    [selection, setSelection, wires, addDecoration, createJunctionOnWire, setTouchSelectMode],
  );
  return null;
}

function mount() {
  const { data, ids } = circuit();
  const sheet = createRef<Sheet>();
  const { container } = render(
    <SchematicProvider schematicData={data}>
      <Handle ref={sheet} />
      <SchematicCanvas width={600} height={400} />
      <ItemListPanel />
      <ActionToolbar />
    </SchematicProvider>,
  );
  let first!: DecorationId;
  let second!: DecorationId;
  act(() => {
    first = sheet.current!.addBox();
    second = sheet.current!.addBox(100);
  });
  const selected = () => selectionItems(sheet.current!.selection);
  const select = (target: SelectionTarget) => act(() => sheet.current!.select(target));
  // Not on a pin: a click on a pin's own stub starts a wire.
  const device = (i: number) => ({ target: container.querySelectorAll("g.devices-layer > g")[i], at: { clientX: 45 + i * 90, clientY: 65 } });
  const clickDevice = (i: number, keys: object = {}) => fireEvent.click(device(i).target, { ...device(i).at, ...keys });
  const boxes = () => [...container.querySelectorAll("g.decorations-layer > g")].filter((group) => group.querySelector("rect"));
  const clickBox = (i: number, keys: object = {}) => fireEvent.click(boxes()[i], keys);
  const wireHitAreas = () => container.querySelectorAll('g.wire-segment path[stroke="transparent"]');
  const clickWire = (i: number, keys: object = {}) => fireEvent.click(wireHitAreas()[i], keys);
  const clickJunction = (keys: object = {}) => fireEvent.click(container.querySelector('g.junction circle[fill="transparent"]')!, keys);
  return { container, sheet, ids, first, second, selected, select, clickDevice, clickBox, clickWire, clickJunction };
}

const device = (deviceId: DeviceId) => ({ type: "device", deviceId }) as const;
const decoration = (decorationId: DecorationId) => ({ type: "decoration", decorationId }) as const;
const wire = (wireId: WireId) => ({ type: "wire", wireId }) as const;
const junction = (junctionId: JunctionId) => ({ type: "junction", junctionId }) as const;

describe("a click on the sheet", () => {
  it("selects the one item, of any kind, when no key is held", () => {
    const { sheet, ids, first, selected, clickDevice, clickBox, clickWire } = mount();

    clickDevice(0);
    expect(selected()).toEqual([device(ids[0])]);
    clickBox(0);
    expect(selected()).toEqual([decoration(first)]);
    clickWire(0);
    expect(selected()).toEqual([wire(sheet.current!.wireIds()[0])]);
  });

  describe("with Shift", () => {
    it("adds a decoration to a selected device, where it took the device's place", () => {
      const { ids, first, selected, clickDevice, clickBox } = mount();
      clickDevice(0);

      clickBox(0, { shiftKey: true });

      expect(selected()).toEqual([device(ids[0]), decoration(first)]);
    });

    it("adds a device to selected decorations, where it dropped them", () => {
      const { ids, first, second, selected, clickDevice, clickBox } = mount();
      clickBox(0);
      clickBox(1, { shiftKey: true });

      clickDevice(2, { shiftKey: true });

      expect(selected()).toEqual([device(ids[2]), decoration(first), decoration(second)]);
    });

    it("adds a wire and a junction, where each took the selection's place", () => {
      const { sheet, ids, selected, clickDevice, clickWire, clickJunction } = mount();
      let junctionId!: JunctionId;
      act(() => {
        junctionId = sheet.current!.addJunction(sheet.current!.wireIds()[0]);
      });
      const [firstWire] = sheet.current!.wireIds();
      clickDevice(0);

      clickWire(0, { shiftKey: true });
      clickJunction({ shiftKey: true });

      expect(selected()).toEqual([device(ids[0]), wire(firstWire), junction(junctionId)]);
    });

    it("draws a wire and a junction as selected among several", () => {
      const { container, sheet, clickDevice, clickWire, clickJunction } = mount();
      act(() => {
        sheet.current!.addJunction(sheet.current!.wireIds()[0]);
      });
      const highlights = () => container.querySelectorAll('g.wire-segment path[opacity="0.5"], g.junction circle[opacity="0.5"]');
      clickDevice(0);
      expect(highlights()).toHaveLength(0);

      clickWire(0, { shiftKey: true });
      clickJunction({ shiftKey: true });

      expect(highlights()).toHaveLength(2);
    });
  });

  describe("with Ctrl or Cmd", () => {
    it("takes a decoration out of the selection, where it did nothing", () => {
      const { ids, second, selected, clickDevice, clickBox } = mount();
      clickDevice(0);
      clickBox(0, { shiftKey: true });
      clickBox(1, { shiftKey: true });

      clickBox(0, { ctrlKey: true });
      expect(selected()).toEqual([device(ids[0]), decoration(second)]);

      clickBox(1, { metaKey: true });
      expect(selected()).toEqual([device(ids[0])]);
    });

    it("takes a device out and leaves the decorations", () => {
      const { ids, first, selected, clickDevice, clickBox } = mount();
      clickDevice(0);
      clickBox(0, { shiftKey: true });
      expect(selected()).toEqual([device(ids[0]), decoration(first)]);

      clickDevice(0, { ctrlKey: true });

      expect(selected()).toEqual([decoration(first)]);
    });

    it("takes a wire out", () => {
      const { ids, selected, clickDevice, clickWire } = mount();
      clickDevice(0);
      clickWire(0, { shiftKey: true });

      clickWire(0, { ctrlKey: true });

      expect(selected()).toEqual([device(ids[0])]);
    });
  });

  describe("in the Multi-Select mode", () => {
    it("puts a decoration in, and takes it out at the second click", () => {
      const { sheet, ids, first, selected, clickDevice, clickBox } = mount();
      act(() => sheet.current!.multiSelectMode(true));
      clickDevice(0);

      clickBox(0);
      expect(selected()).toEqual([device(ids[0]), decoration(first)]);

      clickBox(0);
      expect(selected()).toEqual([device(ids[0])]);
    });

    it("does the same for a wire", () => {
      const { sheet, ids, selected, clickDevice, clickWire } = mount();
      act(() => sheet.current!.multiSelectMode(true));
      clickDevice(0);

      clickWire(1);
      expect(selected()).toEqual([device(ids[0]), wire(sheet.current!.wireIds()[1])]);

      clickWire(1);
      expect(selected()).toEqual([device(ids[0])]);
    });
  });
});

describe("the Items list", () => {
  /** The four device rows, in the order of the list: each is labelled with its id and its type. */
  const rows = () => screen.getAllByText(/^D\d+ (VALUE_TOGGLE|AND|LED)$/);

  it("selects the whole range from the last click to a Shift-click, where it selected the two ends", () => {
    const { ids, selected } = mount();

    fireEvent.click(rows()[0]);
    fireEvent.click(rows()[3], { shiftKey: true });

    expect(selected()).toEqual(ids.map(device));
  });

  it("adds the range to what is selected, decorations included", () => {
    const { ids, first, selected, select } = mount();
    fireEvent.click(rows()[1]);
    select({ type: "multi", deviceIds: [ids[1]], wireIds: [], decorationIds: [first] });

    fireEvent.click(rows()[3], { shiftKey: true });

    expect(selected()).toEqual([device(ids[1]), device(ids[2]), device(ids[3]), decoration(first)]);
  });

  it("puts a device in and takes it out with Ctrl, and leaves the rest", () => {
    const { ids, first, selected, select } = mount();
    select({ type: "multi", deviceIds: [ids[0]], wireIds: [], decorationIds: [first] });

    fireEvent.click(rows()[2], { ctrlKey: true });
    expect(selected()).toEqual([device(ids[0]), device(ids[2]), decoration(first)]);

    fireEvent.click(rows()[0], { ctrlKey: true });
    expect(selected()).toEqual([device(ids[2]), decoration(first)]);
  });
});

describe("Duplicate", () => {
  it("is offered for several decorations, which it copies", () => {
    const { container, first, second, select } = mount();
    const duplicate = () => screen.getByRole("button", { name: "Duplicate" });
    expect(duplicate()).toBeDisabled();

    select({ type: "multi", deviceIds: [], wireIds: [], decorationIds: [first, second] });
    expect(duplicate()).toBeEnabled();

    fireEvent.click(duplicate());
    expect([...container.querySelectorAll("g.decorations-layer > g")].filter((group) => group.querySelector("rect"))).toHaveLength(4);
  });
});
