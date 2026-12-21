/**
 * Constants for the logic simulation system
 */

/** Signal colors based on logic value */
export const SIGNAL_COLORS = {
  high: "#22c55e", // green for logic 1
  low: "#6b7280", // gray for logic 0
  highZ: "#3b82f6", // blue for unconnected/tri-state
  invalid: "#eab308", // yellow for invalid/conflict
  edit: "#6b7280", // gray for edit mode (all signals shown as low)
} as const;

/**
 * Text and icons that stand on a solid accent or status fill: the mode in
 * use, an active tool, a primary button. It is the page's own background
 * colour, which is dark where the fills are bright and white where they are
 * deep, so it reads on each of them in either theme. The page's text colour
 * does not: on cyan it is about 1.2 to 1 in the dark theme.
 */
export const ON_FILL_COLOR = "var(--retro-dark)";

/**
 * The fill behind something destructive or failed: a tint of the error
 * colour, which leaves the colour itself for the icon or the text on it.
 * Both were the colour, and an enabled Delete was a blank red square.
 */
export const DESTRUCTIVE_TINT = "color-mix(in srgb, var(--status-error) 18%, transparent)";

/** Radius of the input inversion bubble */
export const INPUT_BUBBLE_RADIUS = 5;

/** Radius of the open-collector diamond indicator */
export const OPEN_COLLECTOR_RADIUS = 5;

/** Length of pin lines */
export const PIN_LINE_LENGTH = 15;

/** Default tick interval in milliseconds */
export const DEFAULT_TICK_INTERVAL_MS = 16;

// ============================================================================
// Selection and Interaction Constants
// ============================================================================

/** Padding around device bounding box for selection highlight */
export const SELECTION_PADDING = 6;

/** Maximum size for selection bracket corners */
export const BRACKET_SIZE_MAX = 12;

/** Default offset when duplicating devices */
export const DEFAULT_DEVICE_OFFSET = 20;

/** Update interval for Hz display in debug mode (milliseconds) */
export const HZ_UPDATE_INTERVAL_MS = 200;

// ============================================================================
// Bus Wire Constants
// ============================================================================

/** Stroke width for bus wires (thicker than single-bit) */
export const BUS_WIRE_STROKE_WIDTH = 4;

/** Color for bus wires with mixed signal values (some HIGH, some LOW) */
export const BUS_WIRE_MIXED_COLOR = "#a855f7"; // Purple

/** Interval for bus slash marks along the wire (pixels between marks) */
export const BUS_SLASH_INTERVAL = 40;
