/**
 * Drawing Tool Icons
 *
 * Icons for pixel drawing tools in the character editor.
 *
 * Icons included:
 * - PencilIcon: Single pixel drawing tool
 * - BrushIcon: Multi-pixel brush tool
 * - LineIcon: Straight line drawing tool
 * - RectangleIcon: Rectangle shape tool
 * - EllipseIcon: Ellipse/circle shape tool
 * - FillBucketIcon: Flood fill tool
 * - EraserIcon: Erase/clear tool
 *
 * @module components/ui/icons/DrawingIcons
 */
import { IconProps, getIconClass } from "./types";

/**
 * Pencil icon - single pixel drawing
 */
export function PencilIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
      />
    </svg>
  );
}

/**
 * Brush icon - multi-pixel brush (classic paint brush)
 */
export function BrushIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      {/* Handle */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 3l-6 6" />
      {/* Ferrule */}
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 9l-2 2" />
      {/* Bristles - pointed brush tip */}
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10 11l-2 2m2-2l-3 1m3-1l-1 3"
      />
      {/* Brush tip point */}
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M7 14l-3 3m3-3l-4 2m4-2l-2 4"
      />
    </svg>
  );
}

/**
 * Line icon - straight line drawing
 */
export function LineIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 20L20 4" />
      {/* End point markers */}
      <circle cx="4" cy="20" r="2" strokeWidth={2} />
      <circle cx="20" cy="4" r="2" strokeWidth={2} />
    </svg>
  );
}

/**
 * Rectangle icon - rectangle shape tool
 */
export function RectangleIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <rect x="4" y="6" width="16" height="12" rx="1" strokeWidth={2} />
    </svg>
  );
}

/**
 * Ellipse icon - ellipse/circle shape tool
 */
export function EllipseIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <ellipse cx="12" cy="12" rx="9" ry="6" strokeWidth={2} />
    </svg>
  );
}

/**
 * Fill bucket icon - flood fill tool (classic tilted paint bucket)
 */
export function FillBucketIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      {/* Tilted bucket */}
      <g transform="rotate(30 12 12)">
        {/* Bucket body */}
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M6 8l1.5 10h9l1.5-10"
        />
        {/* Bucket rim */}
        <ellipse cx="12" cy="8" rx="6" ry="2" strokeWidth={2} />
      </g>
      {/* Paint drop spilling */}
      <path
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={1}
        d="M20 12c0 0 2.5 3 2.5 5 0 1.4-1.1 2.5-2.5 2.5s-2.5-1.1-2.5-2.5c0-2 2.5-5 2.5-5z"
      />
    </svg>
  );
}

/**
 * Eraser icon - erase/clear pixels
 */
export function EraserIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M20 20H7l-5-5a1 1 0 010-1.4l10-10a1 1 0 011.4 0l7 7a1 1 0 010 1.4L13.4 19"
      />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 11l7 7" />
    </svg>
  );
}

/**
 * Outline mode icon - for shape fill mode toggle
 */
export function OutlineModeIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <rect x="4" y="4" width="16" height="16" rx="1" strokeWidth={2} strokeDasharray="4 2" />
    </svg>
  );
}

/**
 * Filled mode icon - for shape fill mode toggle
 */
export function FilledModeIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" {...props}>
      <rect x="4" y="4" width="16" height="16" rx="1" strokeWidth={2} />
    </svg>
  );
}

/**
 * Selection icon - rectangular selection tool
 */
export function SelectionIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      {/* Dashed selection rectangle */}
      <rect x="4" y="4" width="16" height="16" strokeWidth={2} strokeDasharray="3 3" />
      {/* Corner handles */}
      <rect x="2" y="2" width="4" height="4" fill="currentColor" stroke="none" />
      <rect x="18" y="2" width="4" height="4" fill="currentColor" stroke="none" />
      <rect x="2" y="18" width="4" height="4" fill="currentColor" stroke="none" />
      <rect x="18" y="18" width="4" height="4" fill="currentColor" stroke="none" />
    </svg>
  );
}
