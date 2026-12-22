/** @jest-environment jsdom */

/**
 * What is selected when a sheet is exported.
 *
 * The export leaves out everything that is the editor's and not the
 * drawing's, by a mark on the element. Every decoration's handles carry it,
 * and a device's brackets are in a layer that does. The glow behind a
 * selected wire and the ring round a selected junction did not, so a PNG,
 * SVG or PDF made with one of them selected had the selection in it.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, render } from "@testing-library/react";
import { SchematicCanvas } from "@/tools/logic/components/SchematicCanvas";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import { prepareSvgForExport } from "@/tools/logic/lib/svg-export";
import type { JunctionId, SchematicData, SelectionTarget, WireId } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
});

interface Sheet {
  wireIds: () => WireId[];
  addJunction: (wireId: WireId) => JunctionId;
  select: (target: SelectionTarget) => void;
}

function Handle({ ref }: { ref: Ref<Sheet> }) {
  const { wires, createJunctionOnWire } = useSchematicDocument();
  const { setSelection } = useSchematicSelection();
  useImperativeHandle(
    ref,
    () => ({ wireIds: () => [...wires.keys()], addJunction: (wireId) => createJunctionOnWire(wires.get(wireId)!.points[1], wireId)!.junctionId, select: setSelection }),
    [wires, createJunctionOnWire, setSelection],
  );
  return null;
}

function mount() {
  const runtime = new LogicRuntime();
  const source = runtime.addDevice("VALUE_TOGGLE");
  const led = runtime.addDevice("LED");
  runtime.addConnection({ deviceId: source, pinName: "OUT" }, { deviceId: led, pinName: "IN" });
  const data: SchematicData = { version: 1, runtime: runtime.serialize(), positions: new Map([[source, { x: 40, y: 60 }], [led, { x: 240, y: 120 }]]) };
  const sheet = createRef<Sheet>();
  const { container } = render(
    <SchematicProvider schematicData={data} options={{ initialMode: "edit" }}>
      <Handle ref={sheet} />
      <SchematicCanvas width={600} height={400} />
    </SchematicProvider>,
  );
  const canvas = () => container.querySelector("svg[data-schematic-canvas]") as SVGSVGElement;
  /** Everything drawn in the selection's colour. */
  const glowing = (svg: SVGSVGElement, layer: string) => [...svg.querySelectorAll(`${layer} [stroke="var(--retro-cyan)"]`)];
  const exported = () => prepareSvgForExport(canvas(), { x: 0, y: 0, width: 600, height: 400 });
  return { sheet: sheet.current!, current: () => sheet.current!, canvas, glowing, exported };
}

describe("an export with something selected", () => {
  it("has the wire, and not the glow that marks it selected", () => {
    const { current, canvas, glowing, exported } = mount();
    const [wireId] = current().wireIds();
    act(() => current().select({ type: "wire", wireId: wireId! }));
    expect(glowing(canvas(), "g.wire-segment")).toHaveLength(1);

    const svg = exported();

    expect(glowing(svg, "g.wire-segment")).toEqual([]);
    expect(svg.querySelectorAll("g.wire-segment path").length).toBeGreaterThan(0);
  });

  it("has the junction, and not the ring that marks it selected", () => {
    const { current, canvas, glowing, exported } = mount();
    let junctionId!: JunctionId;
    act(() => {
      junctionId = current().addJunction(current().wireIds()[0]!);
    });
    act(() => current().select({ type: "junction", junctionId }));
    expect(glowing(canvas(), "g.junction")).toHaveLength(1);

    const svg = exported();

    expect(glowing(svg, "g.junction")).toEqual([]);
    expect(svg.querySelectorAll("g.junction circle").length).toBeGreaterThan(0);
  });
});
