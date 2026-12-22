/** @jest-environment jsdom */

/**
 * The "Fill %" of a circle's or an ellipse's arc.
 *
 * The slider wrote a start angle of 0 whatever the arc's start was: an arc
 * from 90 to 180 jumped to start at 0 at the slider's first move. And the
 * figure beside it was (end - start) / 360, which for an arc from 300 round
 * to 60, one the angle fields allow and the sheet draws through the top,
 * read -67%.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument } from "@/tools/logic/lib/SchematicContext";
import { DecorationProperties } from "@/tools/logic/components/property-panel/DecorationProperties";
import { arcEndFor, arcSpanPercent } from "@/tools/logic/lib/decoration-geometry";
import type { CircleDecoration, Decoration, EllipseDecoration, SchematicData } from "@/tools/logic/lib/types";

const STYLE = { strokeColor: "#fff", strokeWidth: 1, opacity: 1 };
const circle = (startAngle?: number, endAngle?: number): Omit<CircleDecoration, "id"> => ({ type: "circle", style: STYLE, center: { x: 100, y: 100 }, radius: 40, startAngle, endAngle });
const ellipse = (startAngle?: number, endAngle?: number): Omit<EllipseDecoration, "id"> => ({ type: "ellipse", style: STYLE, center: { x: 100, y: 100 }, radiusX: 60, radiusY: 30, startAngle, endAngle });

type Arc = CircleDecoration | EllipseDecoration;
interface Sheet {
  add: (shape: Omit<Decoration, "id">) => void;
  arc: () => Arc;
}

function Panel({ ref }: { ref: Ref<Sheet> }) {
  const { decorations, addDecoration } = useSchematicDocument();
  const [id] = [...decorations.keys()];
  useImperativeHandle(ref, () => ({ add: addDecoration, arc: () => [...decorations.values()][0] as Arc }), [decorations, addDecoration]);
  return id ? <DecorationProperties decorationId={id} /> : null;
}

function mount(shape: Omit<Decoration, "id">) {
  const data: SchematicData = { version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() };
  const sheet = createRef<Sheet>();
  render(
    <SchematicProvider schematicData={data} options={{ initialMode: "edit" }}>
      <Panel ref={sheet} />
    </SchematicProvider>,
  );
  act(() => sheet.current!.add(shape));
  /** The row of the panel that is labelled "Fill %": the slider, and the figure after it. */
  const row = () => screen.getByText("Fill %").parentElement!;
  const slide = (percent: number) => fireEvent.change(row().querySelector('input[type="range"]')!, { target: { value: String(percent) } });
  const figure = () => row().lastElementChild!.textContent;
  return { arc: () => sheet.current!.arc(), slide, figure };
}

describe.each([
  ["circle", circle],
  ["ellipse", ellipse],
] as const)("the Fill %% of a %s's arc", (_kind, shape) => {
  it("keeps the arc's start when the slider is moved", () => {
    const { arc, slide, figure } = mount(shape(90, 180) as Omit<Decoration, "id">);
    expect(figure()).toBe("25%");

    slide(50);

    expect(arc()).toMatchObject({ startAngle: 90, endAngle: 270 });
    expect(figure()).toBe("50%");
  });

  it("reads the span of an arc that runs through 0, where it read a negative figure", () => {
    const { figure } = mount(shape(300, 60) as Omit<Decoration, "id">);

    expect(figure()).toBe("33%");
  });

  it("starts a whole shape's arc at 0, and makes the shape whole again at 100", () => {
    const { arc, slide, figure } = mount(shape() as Omit<Decoration, "id">);
    expect(figure()).toBe("100%");

    slide(25);
    expect(arc()).toMatchObject({ startAngle: 0, endAngle: 90 });

    slide(100);
    expect(arc().startAngle).toBeUndefined();
    expect(arc().endAngle).toBeUndefined();
  });
});

describe("an arc's span", () => {
  it("is the way round from its start to its end, as a share of a turn", () => {
    expect(arcSpanPercent(0, 90)).toBe(25);
    expect(arcSpanPercent(90, 180)).toBe(25);
    expect(arcSpanPercent(300, 60)).toBe(33);
    expect(arcSpanPercent(300, 540)).toBe(67);
    expect(arcSpanPercent(0, 360)).toBe(100);
  });

  it("ends a span past its start, beyond 360 where the span is the long way round", () => {
    expect(arcEndFor(90, 50)).toBe(270);
    expect(arcEndFor(0, 25)).toBe(90);
    // Not brought back under 360: the sheet tells the long way round from the short by end - start.
    expect(arcEndFor(300, 75)).toBe(570);
  });
});
