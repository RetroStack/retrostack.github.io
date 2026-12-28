/**
 * The number fields of a shape's properties: a number can be typed.
 *
 * Each field clamped and applied its fallback on every keystroke, and the
 * page then rewrote the field under the cursor. Select all and type "12" in
 * Font Size: the 1 became 8, and the 2 made it 82. A width of 25 became 105,
 * an end angle of 0 became 360, and the minus sign of a coordinate became 0.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument } from "@/tools/logic/lib/SchematicContext";
import { DecorationProperties } from "@/tools/logic/components/property-panel/DecorationProperties";
import type {
  CircleDecoration,
  Decoration,
  ImageDecoration,
  LineDecoration,
  RectangleDecoration,
  SchematicData,
  TextDecoration,
} from "@/tools/logic/lib/types";

const STYLE = { strokeColor: "#fff", strokeWidth: 1, opacity: 1 };
const TEXT: Omit<TextDecoration, "id"> = { type: "text", style: STYLE, position: { x: 40, y: 50 }, text: "Clock", fontSize: 14, fontFamily: "monospace", borderColor: "#fff" };
const RECTANGLE: Omit<RectangleDecoration, "id"> = { type: "rectangle", style: STYLE, position: { x: 0, y: 0 }, width: 100, height: 60 };
const CIRCLE: Omit<CircleDecoration, "id"> = { type: "circle", style: STYLE, center: { x: 100, y: 100 }, radius: 50, startAngle: 90, endAngle: 180 };
const LINE: Omit<LineDecoration, "id"> = { type: "line", style: STYLE, start: { x: 5, y: 5 }, end: { x: 60, y: 5 } };
const IMAGE: Omit<ImageDecoration, "id"> = { type: "image", style: STYLE, position: { x: 10, y: 10 }, width: 200, height: 100, imageData: "data:image/png;base64,iVBORw0KGgo=" };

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
  /** The number field in the row with this label. */
  const field = (label: string) => screen.getByText(label).parentElement!.querySelector('input[type="number"]') as HTMLInputElement;
  return { shape: () => sheet.current!.shape() as T, field };
}

/**
 * Select everything in a number field, type over it one key at a time, and
 * leave it.
 *
 * A number input holds the text that was typed and reports "" while that text
 * is no number yet ("-", "62."). When the page writes another value into the
 * field, the next key lands after that value: that is how 12 became 82.
 */
/** What HTML calls a valid floating-point number: the texts a number input reports as they are. */
const A_NUMBER = /^-?(\d+|\d*\.\d+)([eE][-+]?\d+)?$/;

function typeOver(field: HTMLInputElement, text: string) {
  fireEvent.focus(field);
  let raw = "";
  for (const key of text) {
    raw += key;
    fireEvent.change(field, { target: { value: raw } });
    const reported = A_NUMBER.test(raw) ? raw : "";
    if (field.value !== reported) raw = field.value;
  }
  fireEvent.blur(field);
}

describe("typing a number into a shape's properties", () => {
  it("takes 12 for a font size", () => {
    const { shape, field } = mount<TextDecoration>(TEXT);

    typeOver(field("Font Size"), "12");

    expect(shape().fontSize).toBe(12);
  });

  it("takes a negative coordinate", () => {
    const { shape, field } = mount<TextDecoration>(TEXT);

    typeOver(field("X"), "-30");

    expect(shape().position).toEqual({ x: -30, y: 50 });
  });

  it("takes 25 for a rectangle's width", () => {
    const { shape, field } = mount<RectangleDecoration>(RECTANGLE);

    typeOver(field("Width"), "25");

    expect(shape().width).toBe(25);
  });

  it("takes 25 for a circle's radius", () => {
    const { shape, field } = mount<CircleDecoration>(CIRCLE);

    typeOver(field("Radius"), "25");

    expect(shape().radius).toBe(25);
  });

  it("takes 30 for an image's width", () => {
    const { shape, field } = mount<ImageDecoration>(IMAGE);

    typeOver(field("Width"), "30");

    expect(shape().width).toBe(30);
  });

  it("takes 0 for an arc's end angle", () => {
    const { shape, field } = mount<CircleDecoration>(CIRCLE);

    typeOver(field("End Angle"), "0");

    expect(shape().endAngle).toBe(0);
  });

  it("takes a fraction for a line's end", () => {
    const { shape, field } = mount<LineDecoration>(LINE);

    typeOver(field("End X"), "62.5");

    expect(shape().end).toEqual({ x: 62.5, y: 5 });
  });

  it("turns a rotation typed below zero the other way round the circle", () => {
    const { shape, field } = mount<RectangleDecoration>(RECTANGLE);

    typeOver(field("Rotation"), "-90");

    expect(shape().rotation).toBe(270);
  });

  it("still wraps a rotation past a full turn, and stores no rotation for a whole turn", () => {
    const { shape, field } = mount<RectangleDecoration>(RECTANGLE);

    typeOver(field("Rotation"), "370");
    expect(shape().rotation).toBe(10);

    typeOver(field("Rotation"), "360");
    expect(shape().rotation).toBeUndefined();
  });
});

describe("the limits of a shape's number fields", () => {
  it("keeps a size at its minimum", () => {
    const { shape, field } = mount<RectangleDecoration>(RECTANGLE);

    typeOver(field("Width"), "3");

    expect(shape().width).toBe(10);
  });

  it.each([
    ["Font Size", "99", "fontSize", 72],
    ["Border Width", "12", "borderWidth", 10],
    ["Padding", "60", "padding", 50],
  ] as const)("holds %s to its stated maximum", (label, typed, key, most) => {
    const { shape, field } = mount<TextDecoration>(TEXT);

    typeOver(field(label), typed);

    expect(shape()[key]).toBe(most);
  });

  it("holds a stroke width to its stated maximum", () => {
    const { shape, field } = mount<RectangleDecoration>(RECTANGLE);

    typeOver(field("Stroke Width"), "25");

    expect(shape().style.strokeWidth).toBe(20);
  });

  // An image's border is not drawn at a width of 0. The field stopped at 1, so
  // the panel could not take the border off: every new image has one.
  it("takes 0 for an image's stroke width, which is no border", () => {
    const { shape, field } = mount<ImageDecoration>(IMAGE);

    typeOver(field("Stroke Width"), "0");

    expect(shape().style.strokeWidth).toBe(0);
  });

  it("gives an image its border back when a width is typed again", () => {
    const { shape, field } = mount<ImageDecoration>(IMAGE);

    typeOver(field("Stroke Width"), "0");
    typeOver(field("Stroke Width"), "3");

    expect(shape().style.strokeWidth).toBe(3);
  });

  it("keeps the stroke width of a shape that is its outline at 1 or more, as it was", () => {
    const { shape, field } = mount<RectangleDecoration>(RECTANGLE);

    typeOver(field("Stroke Width"), "0");

    expect(shape().style.strokeWidth).toBe(1);
  });

  it("leaves a value alone when its field is emptied and left", () => {
    const { shape, field } = mount<RectangleDecoration>(RECTANGLE);
    const width = field("Width");

    fireEvent.focus(width);
    fireEvent.change(width, { target: { value: "" } });
    fireEvent.blur(width);

    expect(shape().width).toBe(100);
    expect(width.value).toBe("100");
  });
});
