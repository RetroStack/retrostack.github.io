/**
 * An image's border.
 *
 * The Style section of the properties panel is the same for every shape that
 * is not a text, Line Style among it. The image's border took the colour and
 * the width and no line style: Dashed and Dotted did nothing to it.
 */
import { render } from "@testing-library/react";
import { ImageDecorationComponent } from "@/tools/logic/components/decorations/ImageDecorationComponent";
import { RectangleDecorationComponent } from "@/tools/logic/components/decorations/RectangleDecorationComponent";
import type { DecorationId, DecorationStyle, ImageDecoration, RectangleDecoration, StrokeStyle } from "@/tools/logic/lib/types";

/** A colour no other part of the drawing has, to find the border by. */
const BORDER = "#123456";
const FRAME = { position: { x: 10, y: 10 }, width: 80, height: 40 };

function borderOfImage(style: Partial<DecorationStyle>) {
  const decoration: ImageDecoration = { id: "X0" as DecorationId, type: "image", imageData: "data:image/png;base64,iVBORw0KGgo=", ...FRAME, style: { strokeColor: BORDER, strokeWidth: 2, opacity: 1, ...style } };
  const { container } = render(
    <svg>
      <ImageDecorationComponent decoration={decoration} isSelected={false} />
    </svg>,
  );
  return container.querySelector(`rect[stroke="${BORDER}"]`);
}

function outlineOfRectangle(style: Partial<DecorationStyle>) {
  const decoration: RectangleDecoration = { id: "X1" as DecorationId, type: "rectangle", ...FRAME, style: { strokeColor: BORDER, strokeWidth: 2, opacity: 1, ...style } };
  const { container } = render(
    <svg>
      <RectangleDecorationComponent decoration={decoration} isSelected={false} />
    </svg>,
  );
  return container.querySelector(`rect[stroke="${BORDER}"]`);
}

describe("an image's border", () => {
  it.each<StrokeStyle>(["dashed", "dotted", "dash-dot", "dash-dot-dot"])("is drawn %s when that is its line style, as a rectangle's outline is", (strokeStyle) => {
    const dashes = borderOfImage({ strokeStyle })!.getAttribute("stroke-dasharray");

    expect(dashes).toBeTruthy();
    expect(dashes).toBe(outlineOfRectangle({ strokeStyle })!.getAttribute("stroke-dasharray"));
  });

  it("is one line when its line style is Solid, or none was chosen", () => {
    expect(borderOfImage({ strokeStyle: "solid" })!.hasAttribute("stroke-dasharray")).toBe(false);
    expect(borderOfImage({})!.hasAttribute("stroke-dasharray")).toBe(false);
  });

  it("keeps the dashes a file gave it where it names no line style, as a rectangle does", () => {
    expect(borderOfImage({ strokeDasharray: "5,5" })!.getAttribute("stroke-dasharray")).toBe("5,5");
    expect(outlineOfRectangle({ strokeDasharray: "5,5" })!.getAttribute("stroke-dasharray")).toBe("5,5");
  });

  it("is not drawn at a stroke width of 0", () => {
    expect(borderOfImage({ strokeWidth: 0 })).toBeNull();
    expect(borderOfImage({ strokeWidth: 0, strokeStyle: "dashed" })).toBeNull();
  });
});
