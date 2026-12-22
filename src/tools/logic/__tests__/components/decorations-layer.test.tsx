/** @jest-environment jsdom */

/**
 * Where a click on a shape lands, when the sheet is zoomed or panned or the
 * shape is turned.
 *
 * The zoom and the pan are a transform on a group inside the canvas's <svg>,
 * and a shape's own rotation and flip are one on its group. Two gestures read
 * the pointer against the outer <svg> and so saw neither: the start of a
 * resize, which made the shape jump by the pan and the zoom on the first move,
 * and "add point" on a curve, which put the new anchor where the pointer would
 * have been on an unzoomed sheet with the curve unturned.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicInteraction, useSchematicMode, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import { DecorationsLayer } from "@/tools/logic/components/decorations/DecorationsLayer";
import type { BezierDecoration, Decoration, DecorationId, Point, RectangleDecoration, SchematicData } from "@/tools/logic/lib/types";

const STYLE = { strokeColor: "#fff", strokeWidth: 2, opacity: 1 };
/** A curve that is a straight line from (0,0) to (100,0), so that its point at t is (100t, 0). */
const LINE: Omit<BezierDecoration, "id"> = {
  type: "bezier",
  style: STYLE,
  start: { x: 0, y: 0 },
  end: { x: 100, y: 0 },
  controlPoint1: { x: 100 / 3, y: 0 },
  controlPoint2: { x: 200 / 3, y: 0 },
};
const BOX: Omit<RectangleDecoration, "id"> = { type: "rectangle", style: STYLE, position: { x: 60, y: 60 }, width: 40, height: 40 };

/** The sheet at twice its size, moved by (50, 30): what the canvas's own conversion undoes. */
const ZOOMED = (clientX: number, clientY: number): Point => ({ x: (clientX - 50) / 2, y: (clientY - 30) / 2 });
const onScreen = (sheet: Point) => ({ clientX: 50 + 2 * sheet.x, clientY: 30 + 2 * sheet.y });
const UNZOOMED = (clientX: number, clientY: number): Point => ({ x: clientX, y: clientY });

interface Sheet {
  /** Puts the shape on the sheet and selects it; a curve goes into its "add point" mode. */
  prepare: () => void;
  decoration: () => Decoration;
  moveResizeTo: (point: Point) => void;
}

/** The sheet's own operations, handed out of the provider. */
function Harness({ shape, ref }: { shape: Omit<Decoration, "id">; ref: Ref<Sheet> }) {
  const { decorations, addDecoration } = useSchematicDocument();
  const { setSelection } = useSchematicSelection();
  const { setBezierEditMode } = useSchematicMode();
  const { updateDecorationResize } = useSchematicInteraction();
  useImperativeHandle(
    ref,
    () => ({
      prepare: () => {
        const id: DecorationId = addDecoration(shape);
        setSelection({ type: "decoration", decorationId: id });
        if (shape.type === "bezier") setBezierEditMode("add");
      },
      decoration: () => [...decorations.values()][0],
      moveResizeTo: updateDecorationResize,
    }),
    [shape, decorations, addDecoration, setSelection, setBezierEditMode, updateDecorationResize],
  );
  return null;
}

/** The layer over a sheet with one shape on it, selected. */
function mount(shape: Omit<Decoration, "id">, toSheetPoint: (clientX: number, clientY: number) => Point) {
  const data: SchematicData = { version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() };
  const sheet = createRef<Sheet>();
  const view = render(
    <SchematicProvider schematicData={data} options={{ initialMode: "edit" }}>
      <svg>
        <DecorationsLayer toSheetPoint={toSheetPoint} />
      </svg>
      <Harness shape={shape} ref={sheet} />
    </SchematicProvider>,
  );
  act(() => sheet.current!.prepare());
  return { ...view, handle: { decoration: () => sheet.current!.decoration(), moveResizeTo: (point: Point) => sheet.current!.moveResizeTo(point) } };
}

/** The anchors of the curve, in its own coordinates. */
const anchors = (decoration: Decoration) => (decoration as BezierDecoration).points!.map((point) => ({ x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10 }));
/** The path that takes the pointer: the wide invisible one. */
const curve = (container: HTMLElement) => container.querySelector('path[stroke="transparent"]')!;

describe("adding a point to a curve", () => {
  it("puts the anchor under the pointer on a sheet that is zoomed and panned", () => {
    const { container, handle } = mount(LINE, ZOOMED);

    fireEvent.mouseDown(curve(container), onScreen({ x: 80, y: 0 }));

    expect(anchors(handle.decoration())).toEqual([
      { x: 0, y: 0 },
      { x: 80, y: 0 },
      { x: 100, y: 0 },
    ]);
  });

  it("puts it under the pointer on a curve that is turned a quarter", () => {
    // Turned about its middle, (50,0), the curve runs down the sheet from (50,-50) to (50,50).
    const { container, handle } = mount({ ...LINE, rotation: 90 } as Omit<Decoration, "id">, UNZOOMED);

    fireEvent.mouseDown(curve(container), { clientX: 50, clientY: 30 });

    expect(anchors(handle.decoration())[1]).toEqual({ x: 80, y: 0 });
  });

  it("puts it under the pointer on a curve that is flipped", () => {
    // Flipped left to right about (50,0), what is drawn at x = 20 is the curve's x = 80.
    const { container, handle } = mount({ ...LINE, flipH: true } as Omit<Decoration, "id">, UNZOOMED);

    fireEvent.mouseDown(curve(container), { clientX: 20, clientY: 0 });

    expect(anchors(handle.decoration())[1]).toEqual({ x: 80, y: 0 });
  });

  it("puts it under the pointer with all of it at once", () => {
    const { container, handle } = mount({ ...LINE, rotation: 90, flipH: true } as Omit<Decoration, "id">, ZOOMED);

    // Turned, then flipped left to right (which a line down the middle does not show): sheet (50, -20) is the curve's x = 30.
    fireEvent.mouseDown(curve(container), onScreen({ x: 50, y: -20 }));

    expect(anchors(handle.decoration())[1]).toEqual({ x: 30, y: 0 });
  });
});

describe("starting to resize a shape", () => {
  /** The handle at the box's bottom right corner, (100, 100). */
  const corner = (container: HTMLElement) => [...container.querySelectorAll("rect[data-export-exclude]")].find((rect) => rect.getAttribute("x") === "96" && rect.getAttribute("y") === "96")!;

  it("leaves the shape as it is until the pointer moves, on a sheet that is zoomed and panned", () => {
    // The start was taken in the window's pixels and every move in the sheet's:
    // the first move, of no distance, shrank the box to its smallest.
    const { container, handle } = mount(BOX, ZOOMED);
    expect(corner(container)).toBeDefined();

    fireEvent.mouseDown(corner(container), onScreen({ x: 100, y: 100 }));
    act(() => handle.moveResizeTo({ x: 100, y: 100 }));

    expect(handle.decoration()).toMatchObject({ position: { x: 60, y: 60 }, width: 40, height: 40 });
  });

  it("follows the pointer from there", () => {
    const { container, handle } = mount(BOX, ZOOMED);

    fireEvent.mouseDown(corner(container), onScreen({ x: 100, y: 100 }));
    act(() => handle.moveResizeTo({ x: 120, y: 110 }));

    expect(handle.decoration()).toMatchObject({ position: { x: 60, y: 60 }, width: 60, height: 50 });
  });
});
