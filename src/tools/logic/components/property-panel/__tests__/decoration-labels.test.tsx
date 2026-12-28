/**
 * A shape's properties, by their names.
 *
 * Each field had its name written beside it and tied to nothing: about fifty
 * fields a screen reader came to as "edit text". A curve's panel has four called X
 * and four called Y, one pair for each of its points, and nothing told them
 * apart. Each row is its field's label now, and each section is a group named
 * by its title.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument } from "@/tools/logic/lib/SchematicContext";
import { DecorationProperties } from "@/tools/logic/components/property-panel/DecorationProperties";
import type { BezierDecoration, CircleDecoration, Decoration, ImageDecoration, LineDecoration, RectangleDecoration, SchematicData, TextDecoration } from "@/tools/logic/lib/types";

const STYLE = { strokeColor: "#ffffff", strokeWidth: 2, opacity: 1 };
const RECTANGLE: Omit<RectangleDecoration, "id"> = { type: "rectangle", style: { ...STYLE, fillColor: "#112233" }, position: { x: 30, y: 40 }, width: 100, height: 60 };
const LINE: Omit<LineDecoration, "id"> = { type: "line", style: STYLE, start: { x: 5, y: 6 }, end: { x: 60, y: 7 } };
const BEZIER: Omit<BezierDecoration, "id"> = { type: "bezier", style: STYLE, start: { x: 1, y: 2 }, end: { x: 3, y: 4 }, controlPoint1: { x: 5, y: 6 }, controlPoint2: { x: 7, y: 8 } };
const CIRCLE: Omit<CircleDecoration, "id"> = { type: "circle", style: STYLE, center: { x: 100, y: 110 }, radius: 50, startAngle: 0, endAngle: 180 };
const IMAGE: Omit<ImageDecoration, "id"> = { type: "image", style: STYLE, position: { x: 10, y: 11 }, width: 200, height: 100, imageData: "data:image/png;base64,AAAA" };
const TEXT: Omit<TextDecoration, "id"> = { type: "text", style: STYLE, position: { x: 40, y: 50 }, text: "Clock", fontSize: 14, fontFamily: "monospace" };

interface Sheet {
  add: (shape: Omit<Decoration, "id">) => void;
  shape: () => Decoration;
}

function Panel({ ref }: { ref: Ref<Sheet> }) {
  const { decorations, addDecoration } = useSchematicDocument();
  const [id] = [...decorations.keys()];
  useImperativeHandle(ref, () => ({ add: addDecoration, shape: () => [...decorations.values()][0] }), [decorations, addDecoration]);
  return id ? <DecorationProperties decorationId={id} /> : null;
}

function mount<T extends Decoration>(shape: Omit<T, "id">) {
  const data: SchematicData = { version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() };
  const sheet = createRef<Sheet>();
  render(
    <SchematicProvider schematicData={data} options={{ initialMode: "edit" }}>
      <Panel ref={sheet} />
    </SchematicProvider>,
  );
  act(() => sheet.current!.add(shape as Omit<Decoration, "id">));
  return () => sheet.current!.shape() as T;
}

/** What the field with this label holds, in the section with this title. */
const held = (section: string, label: string) => (within(screen.getByRole("group", { name: section })).getByLabelText(label) as HTMLInputElement).value;

describe("a shape's fields", () => {
  it("are each named by the text beside them, in a section named by its title", () => {
    mount(RECTANGLE);

    expect(["X", "Y", "Width", "Height"].map((label) => held("Position & Size", label))).toEqual(["30", "40", "100", "60"]);
    expect(held("Style", "Stroke Width")).toBe("2");
    expect(held("Style", "Stroke Color")).toBe("#ffffff");
  });

  it("change the property they are named for", () => {
    const shape = mount<RectangleDecoration>(RECTANGLE);
    const width = within(screen.getByRole("group", { name: "Position & Size" })).getByLabelText("Width");

    fireEvent.focus(width);
    fireEvent.change(width, { target: { value: "140" } });
    fireEvent.blur(width);

    expect(shape().width).toBe(140);
  });

  it("tell a line's four coordinates apart", () => {
    mount(LINE);

    expect(["Start X", "Start Y", "End X", "End Y"].map((label) => held("Position", label))).toEqual(["5", "6", "60", "7"]);
  });

  it("tell a curve's four points apart, each of which has an X and a Y", () => {
    mount(BEZIER);

    const points = ["Start Point", "End Point", "Control Point 1", "Control Point 2"].map((section) => [held(section, "X"), held(section, "Y")]);
    expect(points).toEqual([["1", "2"], ["3", "4"], ["5", "6"], ["7", "8"]]);
  });
});

describe("the fields that are not a number", () => {
  it("names an arc's slider, without the figure beside it", () => {
    mount(CIRCLE);

    expect(within(screen.getByRole("group", { name: "Arc" })).getByRole("slider", { name: "Fill %" })).toHaveValue("50");
  });

  it("names the opacity's slider, the rotation's field and the rotation's slider", () => {
    mount({ ...RECTANGLE, rotation: 45 });

    expect(within(screen.getByRole("group", { name: "Style" })).getByRole("slider", { name: "Opacity" })).toHaveValue("100");
    const transform = within(screen.getByRole("group", { name: "Transform" }));
    expect(transform.getByRole("spinbutton", { name: "Rotation" })).toHaveValue(45);
    expect(transform.getByRole("slider", { name: "Rotation" })).toHaveValue("45");
  });

  it("names a fill's color and the button that takes it away", () => {
    const shape = mount<RectangleDecoration>(RECTANGLE);
    const style = within(screen.getByRole("group", { name: "Style" }));

    expect(style.getByLabelText("Fill Color")).toHaveValue("#112233");
    fireEvent.click(style.getByRole("button", { name: "No fill color" }));

    expect(shape().style.fillColor).toBeUndefined();
  });

  it("names an image's switch once", () => {
    mount(IMAGE);

    expect(within(screen.getByRole("group", { name: "Options" })).getByRole("switch", { name: "Keep Aspect" })).toBeChecked();
  });

  it("names a text's box, its colors and its size", () => {
    mount(TEXT);

    expect(within(screen.getByRole("group", { name: "Text" })).getByRole("textbox", { name: "Text" })).toHaveValue("Clock");
    expect(held("Text", "Font Size")).toBe("14");
    expect(held("Colors", "Text Color")).toBe("#ffffff");
    expect(within(screen.getByRole("group", { name: "Colors" })).getByLabelText("Background")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Border" })).getByLabelText("Border Color")).toBeInTheDocument();
  });
});
