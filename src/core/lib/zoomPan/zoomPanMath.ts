/**
 * Zoom/pan arithmetic, separated from the hook so it can be tested without a
 * DOM and shared by every zoomable surface (the schematic canvas, the chip
 * internals viewer).
 *
 * A transform maps content coordinates to viewport pixels:
 *   viewport = content * scale + translate
 */

export interface ZoomPanTransform {
  scale: number;
  translateX: number;
  translateY: number;
}

export interface ScaleLimits {
  minScale: number;
  maxScale: number;
}

export interface ContentBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

/** Padding kept around fitted content, in viewport pixels. */
export const FIT_PADDING = 40;

export function clampScale(scale: number, limits: ScaleLimits): number {
  return Math.min(Math.max(scale, limits.minScale), limits.maxScale);
}

/**
 * Change the scale so that whatever content sits under the viewport point
 * (px, py) stays under it - the zoom-towards-cursor rule.
 */
export function zoomAboutPoint(transform: ZoomPanTransform, newScale: number, px: number, py: number): ZoomPanTransform {
  const factor = newScale / transform.scale;
  return {
    scale: newScale,
    translateX: px - (px - transform.translateX) * factor,
    translateY: py - (py - transform.translateY) * factor,
  };
}

/**
 * The transform that shows all of `bounds` inside `viewport`, centred, with
 * `padding` pixels to spare on each side and the scale clamped to `limits`.
 * Null when the bounds enclose no area - there is nothing to fit.
 */
export function fitBoundsToRect(
  bounds: ContentBounds,
  viewport: ViewportSize,
  limits: ScaleLimits,
  padding: number = FIT_PADDING
): ZoomPanTransform | null {
  const contentWidth = bounds.maxX - bounds.minX;
  const contentHeight = bounds.maxY - bounds.minY;
  if (contentWidth <= 0 || contentHeight <= 0) return null;

  const scaleX = (viewport.width - padding * 2) / contentWidth;
  const scaleY = (viewport.height - padding * 2) / contentHeight;
  const scale = clampScale(Math.min(scaleX, scaleY), limits);

  const contentCenterX = (bounds.minX + bounds.maxX) / 2;
  const contentCenterY = (bounds.minY + bounds.maxY) / 2;
  return {
    scale,
    translateX: viewport.width / 2 - contentCenterX * scale,
    translateY: viewport.height / 2 - contentCenterY * scale,
  };
}
