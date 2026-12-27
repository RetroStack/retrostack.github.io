/**
 * What the side panel's Properties tab says of a selection.
 *
 * A junction can be selected, and the tab answered "Unknown selection type".
 * A selection of several things may hold junctions and decorations, and the
 * tab counted and listed its devices and wires alone.
 */
import "@testing-library/jest-dom";
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, render, screen, within } from "@testing-library/react";
import { TabbedSidePanel } from "@/tools/logic/components/TabbedSidePanel";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import type { DecorationId, DeviceId, JunctionId, Point, RectangleDecoration, SchematicData, SelectionTarget, WireId } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
});

const RECTANGLE: Omit<RectangleDecoration, "id"> = { type: "rectangle", style: { strokeColor: "#fff", strokeWidth: 2, opacity: 1 }, position: { x: 300, y: 200 }, width: 80, height: 40 };

/** A point well inside a wire: a junction is not made at a wire's end. */
function middleOfLongestSegment(points: readonly Point[]): Point {
  let best = { length: -1, at: points[0]! };
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    const length = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    if (length > best.length) best = { length, at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }
  return best.at;
}

interface Sheet {
  wireIds: () => WireId[];
  addJunction: (wireId: WireId) => JunctionId;
  addRectangle: () => DecorationId;
  select: (target: SelectionTarget) => void;
}

function Handle({ ref }: { ref: Ref<Sheet> }) {
  const { wires, createJunctionOnWire, addDecoration } = useSchematicDocument();
  const { setSelection } = useSchematicSelection();
  useImperativeHandle(
    ref,
    () => ({
      wireIds: () => [...wires.keys()],
      addJunction: (wireId) => createJunctionOnWire(middleOfLongestSegment(wires.get(wireId)!.points), wireId)!.junctionId,
      addRectangle: () => addDecoration(RECTANGLE),
      select: setSelection,
    }),
    [wires, createJunctionOnWire, addDecoration, setSelection],
  );
  return null;
}

/** A toggle wired to an LED, with the toggle given a reference of its own. */
function mount() {
  const runtime = new LogicRuntime();
  const source = runtime.addDevice("VALUE_TOGGLE", { ref: "SW1" });
  const led = runtime.addDevice("LED");
  runtime.addConnection({ deviceId: source, pinName: "OUT" }, { deviceId: led, pinName: "IN" });
  const data: SchematicData = {
    version: 1,
    runtime: runtime.serialize(),
    positions: new Map([
      [source, { x: 40, y: 60 }],
      [led, { x: 240, y: 120 }],
    ]),
  };
  const sheet = createRef<Sheet>();
  render(
    <SchematicProvider schematicData={data} options={{ initialMode: "edit" }}>
      <Handle ref={sheet} />
      <TabbedSidePanel />
    </SchematicProvider>,
  );
  const junction = () => {
    let junctionId!: JunctionId;
    act(() => {
      junctionId = sheet.current!.addJunction(sheet.current!.wireIds()[0]!);
    });
    return junctionId;
  };
  return { source, led, current: () => sheet.current!, junction };
}

/** The section of the panel under `title`: a module's title is inside its header button, the panel's own is the section's first child. */
const section = (title: string) => {
  const heading = screen.getByText(title);
  return (heading.closest("button")?.parentElement ?? heading.parentElement) as HTMLElement;
};

describe("the Properties tab with a junction selected", () => {
  it("shows its id, where it is and how many wires meet at it", () => {
    const { current, junction } = mount();
    const junctionId = junction();

    act(() => current().select({ type: "junction", junctionId }));

    expect(screen.queryByText("Unknown selection type")).toBeNull();
    const info = within(section("Junction"));
    expect(info.getByText(junctionId)).toBeInTheDocument();
    expect(info.getByText("Position").nextSibling).toHaveTextContent(/^-?\d+, -?\d+$/);
    expect(info.getByText("Wires").nextSibling).toHaveTextContent("2");
  });

  it("lists the wires that meet at it, each with what is at its other end", () => {
    const { current, junction, source, led } = mount();
    const junctionId = junction();

    act(() => current().select({ type: "junction", junctionId }));

    const wires = within(section("Connected Wires"));
    const listed = current().wireIds();
    expect(listed).toHaveLength(2);
    for (const wireId of listed) expect(wires.getByText(wireId)).toBeInTheDocument();
    // The toggle with its reference, as the wire's own properties name it; the LED by its id.
    expect(wires.getByText(`${source} (SW1)-OUT`)).toBeInTheDocument();
    expect(wires.getByText(`${led}-IN`)).toBeInTheDocument();
  });

  it("names another junction or an open end where a wire does not end at a pin", () => {
    const { current, junction } = mount();
    const first = junction();
    // A second junction on the wire from the first to the LED: the wire between them ends at neither pin.
    let second!: JunctionId;
    act(() => {
      const between = current().wireIds().find((id) => id !== current().wireIds()[0])!;
      second = current().addJunction(between);
    });

    act(() => current().select({ type: "junction", junctionId: second }));

    expect(within(section("Connected Wires")).getByText(first)).toBeInTheDocument();
  });

  it("says so when the junction is gone", () => {
    const { current } = mount();

    act(() => current().select({ type: "junction", junctionId: "J99" as JunctionId }));

    expect(screen.getByText("Junction not found")).toBeInTheDocument();
  });
});

describe("the Properties tab with several things selected", () => {
  it("counts and lists the junctions and decorations among them", () => {
    const { current, junction, source, led } = mount();
    const junctionId = junction();
    let decorationId!: DecorationId;
    act(() => {
      decorationId = current().addRectangle();
    });

    act(() => current().select({ type: "multi", deviceIds: [source, led] as DeviceId[], wireIds: current().wireIds(), junctionIds: [junctionId], decorationIds: [decorationId] }));

    const summary = within(section("Selection Summary"));
    expect(summary.getByText("Junctions").nextSibling).toHaveTextContent("1");
    expect(summary.getByText("Decorations").nextSibling).toHaveTextContent("1");
    expect(within(section("Selected Junctions")).getByText(junctionId)).toBeInTheDocument();
    const decorations = within(section("Selected Decorations"));
    expect(decorations.getByText(decorationId)).toBeInTheDocument();
    expect(decorations.getByText("rectangle")).toBeInTheDocument();
  });

  it("says nothing of junctions or decorations when none is selected", () => {
    const { current, source, led } = mount();

    act(() => current().select({ type: "multi", deviceIds: [source, led] as DeviceId[], wireIds: [] }));

    expect(screen.getByText("Selection Summary")).toBeInTheDocument();
    for (const absent of ["Junctions", "Decorations", "Selected Junctions", "Selected Decorations"]) expect(screen.queryByText(absent)).toBeNull();
  });
});
