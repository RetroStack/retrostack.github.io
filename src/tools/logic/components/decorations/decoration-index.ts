/**
 * Decoration definition registry: the React half of a decoration type.
 *
 * core/decoration-geometry.ts holds everything React-free (bounds, move,
 * resize, serialisation, label, icon). This index pairs each geometry entry
 * with the components that render it on the canvas and while it is being
 * drawn. The two live apart because the state hook and the parser import the
 * geometry and must not pull React components in with it.
 *
 * Typed against `DecorationType`: a decoration type without an entry here is
 * a compile error.
 */

import type { ComponentType } from "react";
import type { Decoration, DecorationId, DecorationType, Point, ResizeHandle } from "@/tools/logic/lib/types";
import { DECORATION_GEOMETRY, type DecorationGeometry, type DecorationOfType } from "@/tools/logic/lib/decoration-geometry";
import { LineDecorationComponent } from "@/tools/logic/components/decorations/LineDecorationComponent";
import { RectangleDecorationComponent } from "@/tools/logic/components/decorations/RectangleDecorationComponent";
import { CircleDecorationComponent } from "@/tools/logic/components/decorations/CircleDecorationComponent";
import { EllipseDecorationComponent } from "@/tools/logic/components/decorations/EllipseDecorationComponent";
import { TextDecorationComponent } from "@/tools/logic/components/decorations/TextDecorationComponent";
import { BezierDecorationComponent } from "@/tools/logic/components/decorations/BezierDecorationComponent";
import { ImageDecorationComponent } from "@/tools/logic/components/decorations/ImageDecorationComponent";
import {
  BezierDrawPreview,
  CircleDrawPreview,
  EllipseDrawPreview,
  ImageDrawPreview,
  LineDrawPreview,
  RectangleDrawPreview,
  TextDrawPreview,
  type DecorationPreviewProps,
} from "@/tools/logic/components/decorations/DecorationTypePreviews";

/** Props every decoration component accepts; `onTextChange` is only consumed by text. */
export interface DecorationComponentProps<D extends Decoration> {
  decoration: D;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
  onTextChange?: (decorationId: DecorationId, text: string) => void;
  /** Where a point of the window is on the sheet, with the canvas's zoom and pan undone. */
  toSheetPoint?: (clientX: number, clientY: number) => Point;
}

export interface DecorationDefinition<D extends Decoration> {
  geometry: DecorationGeometry<D>;
  /** Renders the decoration on the canvas, with its selection handles. */
  Component: ComponentType<DecorationComponentProps<D>>;
  /** Renders the in-progress shape while the user drags the drawing tool. */
  Preview: ComponentType<DecorationPreviewProps>;
}

type DecorationDefinitionRegistry = {
  [T in DecorationType]: DecorationDefinition<DecorationOfType<T>>;
};

export const DECORATION_DEFINITIONS: DecorationDefinitionRegistry = {
  line: { geometry: DECORATION_GEOMETRY.line, Component: LineDecorationComponent, Preview: LineDrawPreview },
  rectangle: { geometry: DECORATION_GEOMETRY.rectangle, Component: RectangleDecorationComponent, Preview: RectangleDrawPreview },
  circle: { geometry: DECORATION_GEOMETRY.circle, Component: CircleDecorationComponent, Preview: CircleDrawPreview },
  ellipse: { geometry: DECORATION_GEOMETRY.ellipse, Component: EllipseDecorationComponent, Preview: EllipseDrawPreview },
  text: { geometry: DECORATION_GEOMETRY.text, Component: TextDecorationComponent, Preview: TextDrawPreview },
  bezier: { geometry: DECORATION_GEOMETRY.bezier, Component: BezierDecorationComponent, Preview: BezierDrawPreview },
  image: { geometry: DECORATION_GEOMETRY.image, Component: ImageDecorationComponent, Preview: ImageDrawPreview },
};

/** The definition for a decoration, narrowed to its type. */
export function getDecorationDefinition<D extends Decoration>(decoration: D): DecorationDefinition<D> {
  // Indexed by the discriminant D carries; the cast restates that for the compiler.
  return DECORATION_DEFINITIONS[decoration.type] as unknown as DecorationDefinition<D>;
}
