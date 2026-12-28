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
import type { DecorationId, DeviceId, JunctionId, Point, RectangleDecoration, SchematicData, SelectionTarget, WireId, WireSegment } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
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
  /** Where a device is on the sheet. */
  positionOf: (deviceId: DeviceId) => { x: number; y: number };
  /** The wire from one device to another, as it is drawn now. */
  wireBetween: (from: DeviceId, to: DeviceId) => WireSegment;
  /** Where a box is on the sheet. */
  boxAt: (decorationId: DecorationId) => { x: number; y: number };
  lock: (decorationId: DecorationId) => void;
  /** Puts a junction on a wire, at the wire's second point. */
  addJunction: (wireId: WireId) => JunctionId;
  multiSelectMode: (on: boolean) => void;
}

/** The sheet's own operations, handed out of the provider. */
function Handle({ ref }: { ref: Ref<Sheet> }) {
  const { wires, positions, decorations, addDecoration, updateDecoration, createJunctionOnWire } = useSchematicDocument();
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
      positionOf: (deviceId) => ({ x: positions.get(deviceId)!.x, y: positions.get(deviceId)!.y }),
      wireBetween: (from, to) => [...wires.values()].find((wire) => wire.fromPin?.deviceId === from && wire.toPin?.deviceId === to)!,
      boxAt: (decorationId) => ({ ...(decorations.get(decorationId) as RectangleDecoration).position }),
      lock: (decorationId) => updateDecoration(decorationId, { locked: true }),
      addJunction: (wireId) => createJunctionOnWire(wires.get(wireId)!.points[1], wireId)!.junctionId,
      multiSelectMode: setTouchSelectMode,
    }),
    [selection, setSelection, wires, positions, decorations, addDecoration, updateDecoration, createJunctionOnWire, setTouchSelectMode],
  );
  return null;
}

function mount() {
  const { data, ids } = circuit();
  const sheet = createRef<Sheet>();
  const { container } = render(
    <SchematicProvider schematicData={data}>
      <Handle ref={sheet} />
      <SchematicCanvas />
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

/*
 * A drag moved the item under the pointer and nothing else. Rubber-band
 * three devices and drag one: the other two stayed where they were, and the
 * click that ends the drag then selected the dragged one alone.
 */
describe("a drag on one of several selected items", () => {
  const BY = { x: 40, y: 20 };
  const plus = (point: Point, by = BY) => ({ x: point.x + by.x, y: point.y + by.y });
  const shifted = (points: Point[]) => points.map((point) => plus(point));

  function dragging() {
    const sheet = mount();
    const { container } = sheet;
    const deviceAt = (i: number) => ({ target: container.querySelectorAll("g.devices-layer > g")[i], from: { clientX: 45 + i * 90, clientY: 65 } });
    const boxAt = (i: number) => ({ target: [...container.querySelectorAll("g.decorations-layer > g")].filter((group) => group.querySelector("rect"))[i], from: { clientX: 70 + i * 100, clientY: 210 } });
    /** Presses on the item and moves by `BY`, with the button still down. */
    const pull = ({ target, from }: { target: Element; from: { clientX: number; clientY: number } }) => {
      const to = { clientX: from.clientX + BY.x, clientY: from.clientY + BY.y };
      fireEvent.mouseDown(target, { button: 0, buttons: 1, ...from });
      fireEvent.mouseMove(target, { buttons: 1, ...to });
      return { target, to };
    };
    /** Lets go: the release, and the click a browser sends after it. */
    const drop = ({ target, to }: { target: Element; to: { clientX: number; clientY: number } }) => {
      fireEvent.mouseUp(target, { button: 0, ...to });
      fireEvent.click(target, { button: 0, ...to });
    };
    const positions = () => sheet.ids.map((id) => sheet.sheet.current!.positionOf(id));
    return { ...sheet, deviceAt, boxAt, pull, drop, drag: (item: { target: Element; from: { clientX: number; clientY: number } }) => drop(pull(item)), positions };
  }

  it("moves every selected device by as much, and leaves the rest", () => {
    const { ids, select, deviceAt, drag, positions } = dragging();
    const before = positions();
    select({ type: "multi", deviceIds: [ids[0], ids[2]], wireIds: [] });

    drag(deviceAt(0));

    expect(positions()).toEqual([plus(before[0]), before[1], plus(before[2]), before[3]]);
  });

  it("leaves them all selected: the click that ends the drag is no click on the one", () => {
    const { ids, select, selected, deviceAt, drag } = dragging();
    select({ type: "multi", deviceIds: [ids[0], ids[2]], wireIds: [] });

    drag(deviceAt(0));

    expect(selected()).toEqual([device(ids[0]), device(ids[2])]);
  });

  it("still selects the one at a click with no move between press and release", () => {
    const { ids, select, selected, deviceAt, positions } = dragging();
    const before = positions();
    select({ type: "multi", deviceIds: [ids[0], ids[2]], wireIds: [] });

    const { target, from } = deviceAt(0);
    fireEvent.mouseDown(target, { button: 0, buttons: 1, ...from });
    fireEvent.mouseUp(target, { button: 0, ...from });
    fireEvent.click(target, { button: 0, ...from });

    expect(selected()).toEqual([device(ids[0])]);
    expect(positions()).toEqual(before);
  });

  it("moves a wire between two of them whole, and only the near end of a wire to a device that stays", () => {
    const { sheet, ids, select, deviceAt, drag } = dragging();
    const [a, b, gate, led] = ids;
    const before = { inner: sheet.current!.wireBetween(a, gate).points, fromB: sheet.current!.wireBetween(b, gate).points, toLed: sheet.current!.wireBetween(gate, led).points };
    select({ type: "multi", deviceIds: [a, gate], wireIds: [] });

    drag(deviceAt(0));

    expect(sheet.current!.wireBetween(a, gate).points).toEqual(shifted(before.inner));
    // From the toggle that stayed to the gate that moved.
    const fromB = sheet.current!.wireBetween(b, gate).points;
    expect(fromB[0]).toEqual(before.fromB[0]);
    expect(fromB[fromB.length - 1]).toEqual(plus(before.fromB[before.fromB.length - 1]));
    // From the gate that moved to the LED that stayed.
    const toLed = sheet.current!.wireBetween(gate, led).points;
    expect(toLed[0]).toEqual(plus(before.toLed[0]));
    expect(toLed[toLed.length - 1]).toEqual(before.toLed[before.toLed.length - 1]);
  });

  it("takes the selected decorations along, and leaves a locked one and the ones not selected", () => {
    const { container, sheet, ids, first, second, select, deviceAt, drag } = dragging();
    let third!: DecorationId;
    act(() => {
      third = sheet.current!.addBox(200);
    });
    act(() => sheet.current!.lock(second));
    const before = [first, second, third].map((id) => sheet.current!.boxAt(id));
    select({ type: "multi", deviceIds: [ids[0]], wireIds: [], decorationIds: [first, second] });
    expect(container.querySelectorAll("g.decorations-layer > g").length).toBeGreaterThanOrEqual(3);

    drag(deviceAt(0));

    expect([first, second, third].map((id) => sheet.current!.boxAt(id))).toEqual([plus(before[0]), before[1], before[2]]);
  });

  it("moves the selected devices and the other decorations with a dragged decoration", () => {
    const { sheet, ids, first, second, select, selected, boxAt, drag, positions } = dragging();
    const before = { devices: positions(), boxes: [first, second].map((id) => sheet.current!.boxAt(id)) };
    select({ type: "multi", deviceIds: [ids[0], ids[2]], wireIds: [], decorationIds: [first, second] });

    drag(boxAt(0));

    expect(positions()).toEqual([plus(before.devices[0]), before.devices[1], plus(before.devices[2]), before.devices[3]]);
    expect([first, second].map((id) => sheet.current!.boxAt(id))).toEqual(before.boxes.map((at) => plus(at)));
    expect(selected()).toEqual([device(ids[0]), device(ids[2]), decoration(first), decoration(second)]);
  });

  it("puts everything back at Escape", () => {
    const { container, sheet, ids, first, select, deviceAt, pull, positions } = dragging();
    const [a, , gate] = ids;
    const before = { devices: positions(), wire: sheet.current!.wireBetween(a, gate).points, box: sheet.current!.boxAt(first) };
    select({ type: "multi", deviceIds: [a, gate], wireIds: [], decorationIds: [first] });
    pull(deviceAt(0));
    expect(positions()[2]).toEqual(plus(before.devices[2]));

    fireEvent.keyDown(container.querySelector('[tabindex="0"]')!, { key: "Escape" });

    expect(positions()).toEqual(before.devices);
    expect(sheet.current!.wireBetween(a, gate).points).toEqual(before.wire);
    expect(sheet.current!.boxAt(first)).toEqual(before.box);
  });

  it("moves the one device when it alone is selected, and leaves it selected", () => {
    const { ids, selected, clickDevice, deviceAt, drag, positions } = dragging();
    const before = positions();
    clickDevice(0);

    drag(deviceAt(0));

    expect(positions()).toEqual([plus(before[0]), before[1], before[2], before[3]]);
    expect(selected()).toEqual([device(ids[0])]);
  });
});

/*
 * A group was made, saved with the file and taken apart again, and nothing
 * ever asked which group an item was in: a click on a grouped device selected
 * that device alone, and the group did nothing.
 */
describe("a click on a member of a group", () => {
  /** Groups the first toggle, the AND gate and the first box, then selects nothing. */
  function grouped() {
    const sheet = mount();
    sheet.select({ type: "multi", deviceIds: [sheet.ids[0], sheet.ids[2]], wireIds: [], decorationIds: [sheet.first] });
    fireEvent.click(screen.getByRole("button", { name: "Group" }));
    sheet.select(null);
    return sheet;
  }

  it("selects the whole group, its devices and its decorations", () => {
    const { ids, first, selected, clickDevice } = grouped();

    clickDevice(2);

    expect(selected()).toEqual([device(ids[0]), device(ids[2]), decoration(first)]);
  });

  it("selects it from a decoration of the group too", () => {
    const { ids, first, selected, clickBox } = grouped();

    clickBox(0);

    expect(selected()).toEqual([device(ids[0]), device(ids[2]), decoration(first)]);
  });

  it("selects an item that is in no group by itself, as before", () => {
    const { ids, second, selected, clickDevice, clickBox } = grouped();

    clickDevice(1);
    expect(selected()).toEqual([device(ids[1])]);
    clickBox(1);
    expect(selected()).toEqual([decoration(second)]);
  });

  it("is for the one member with Shift or Ctrl, which is how one is taken out of the selection", () => {
    const { ids, first, selected, clickDevice } = grouped();
    clickDevice(0);

    clickDevice(2, { ctrlKey: true });
    expect(selected()).toEqual([device(ids[0]), decoration(first)]);

    clickDevice(3, { shiftKey: true });
    expect(selected()).toEqual([device(ids[0]), device(ids[3]), decoration(first)]);
  });

  it("is the one item again once the group is taken apart", () => {
    const { ids, selected, clickDevice } = grouped();
    clickDevice(0);
    fireEvent.click(screen.getByRole("button", { name: "Ungroup" }));

    clickDevice(2);

    expect(selected()).toEqual([device(ids[2])]);
  });

  it("moves as one: a drag on a member takes the other device of the group with it", () => {
    const { container, sheet, ids, selected, first, clickDevice } = grouped();
    const before = ids.map((id) => sheet.current!.positionOf(id));
    const box = sheet.current!.boxAt(first);
    clickDevice(0);

    // A press on the member, a move of forty by twenty with the button down, the release and its click.
    const member = container.querySelectorAll("g.devices-layer > g")[0];
    fireEvent.mouseDown(member, { button: 0, buttons: 1, clientX: 45, clientY: 65 });
    fireEvent.mouseMove(member, { buttons: 1, clientX: 85, clientY: 85 });
    fireEvent.mouseUp(member, { button: 0, clientX: 85, clientY: 85 });
    fireEvent.click(member, { button: 0, clientX: 85, clientY: 85 });

    const by = (at: { x: number; y: number }) => ({ x: at.x + 40, y: at.y + 20 });
    // The two devices of the group, and neither of the others.
    expect(ids.map((id) => sheet.current!.positionOf(id))).toEqual([by(before[0]), before[1], by(before[2]), before[3]]);
    // And the group's box.
    expect(sheet.current!.boxAt(first)).toEqual(by(box));
    // Still the group, after the click that ends the drag.
    expect(selected()).toEqual([device(ids[0]), device(ids[2]), decoration(first)]);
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

/*
 * The sheet without a pointer. Escape was heard on the canvas alone, so it did
 * nothing after a click on a toolbar or a row of the items list, which is
 * where the focus is after most things. The list's rows were divs that took a
 * click and no key, and the canvas was a focus stop with no name.
 */
describe("the sheet from the keyboard", () => {
  it("clears the selection at Escape wherever the focus is, and not while a text box has it", () => {
    const { ids, select, selected } = mount();
    select({ type: "device", deviceId: ids[2] });

    // In the filter box Escape is the box's own.
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Filter items" }), { key: "Escape" });
    expect(selected()).toEqual([device(ids[2])]);

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(selected()).toEqual([]);
  });

  it("leaves Escape to a dialog that is open over the sheet", () => {
    const { ids, select, selected } = mount();
    select({ type: "device", deviceId: ids[2] });
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.innerHTML = "<button>Close</button>";
    document.body.appendChild(dialog);

    fireEvent.keyDown(dialog.querySelector("button")!, { key: "Escape" });

    expect(selected()).toEqual([device(ids[2])]);
    dialog.remove();
  });

  it("names the canvas for what it is: a drawing worked with its own keys", () => {
    mount();

    expect(screen.getByRole("application", { name: "Schematic" })).toHaveAttribute("tabindex", "0");
  });

  it("selects a device from its row in the items list with Enter or Space, and the row says so", () => {
    const { container, ids, selected } = mount();
    const rows = () => [...container.querySelectorAll<HTMLElement>('[data-item-row="device"]')];
    expect(rows()).toHaveLength(ids.length);
    expect(rows().every((row) => row.getAttribute("role") === "button" && row.tabIndex === 0 && row.getAttribute("aria-pressed") === "false")).toBe(true);

    fireEvent.keyDown(rows()[2]!, { key: "Enter" });
    expect(selected()).toEqual([device(ids[2])]);
    expect(rows()[2]).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(rows()[0]!, { key: " " });
    expect(selected()).toEqual([device(ids[0])]);
    // Any other key is not a press.
    fireEvent.keyDown(rows()[1]!, { key: "a" });
    expect(selected()).toEqual([device(ids[0])]);
  });

  it("selects a decoration from its row, and highlights a connection from its own", () => {
    const { container, ids, first, selected } = mount();
    const box = container.querySelector<HTMLElement>('[data-item-row="decoration"]')!;

    fireEvent.keyDown(box, { key: "Enter" });
    expect(selected()).toEqual([decoration(first)]);
    expect(box).toHaveAttribute("aria-pressed", "true");

    // A device's connections are listed once it is selected.
    fireEvent.keyDown(container.querySelectorAll<HTMLElement>('[data-item-row="device"]')[2]!, { key: "Enter" });
    expect(selected()).toEqual([device(ids[2])]);
    const wireRow = container.querySelector<HTMLElement>('[data-item-row="connection"]')!;
    expect(wireRow).toHaveAttribute("aria-pressed", "false");
    fireEvent.keyDown(wireRow, { key: "Enter" });
    expect(container.querySelector<HTMLElement>('[data-item-row="connection"]')).toHaveAttribute("aria-pressed", "true");
  });
});

