/**
 * Core type definitions for the logic simulation system
 */

import { DeviceDefinition } from "@/tools/logic/lib/devices";

/** Device ID format: "D0", "D1", "D2"... */
export type DeviceId = `D${number}`;

/**
 * Pin reference format: "D0-IN", "D1-OUT", etc.
 */
export type PinRef = `D${number}-${string}`;

/** Pin name - local to a device (e.g., "D", "CLK", "IN0", "Q") */
export type PinName = string;

export type CompositePin = {
  deviceId: DeviceId;
  pinName: PinName;
};

/**
 * Outcome of LogicRuntime.addConnection. A connection that cannot be made is
 * reported, never silently dropped, so the UI can tell the user why a wire
 * does nothing.
 */
export type ConnectResult =
  | { ok: true }
  | { ok: false; reason: "width-mismatch" | "unavailable"; message: string };

export type ComponentMode = "edit" | "run" | "debug";

/** Edit mode mouse behavior: select (pointer) or pan (hand) */
export type EditMouseMode = "select" | "pan";

/** Bezier curve editing pointer mode */
export type BezierEditMode = "normal" | "add" | "remove";

export type DeviceCategory =
  | "buffers"
  | "gates"
  | "flip-flops"
  | "sources"
  | "indicators"
  | "mux"
  | "passive"
  | "switches"
  | "generators"
  | "sheet"
  | "bus"
  | "counters"
  | "registers"
  | "arithmetic"
  | "encoders"
  | "memory"
  | "timing"
  | "displays"
  | "inputs"
  | "debug"
  | "74xx"
  | "74xx-gates"
  | "74xx-buffers"
  | "74xx-flip-flops"
  | "74xx-latches"
  | "74xx-counters"
  | "74xx-registers"
  | "74xx-mux"
  | "74xx-encoders"
  | "74xx-arithmetic"
  | "74xx-memory"
  | "74xx-special";

export type PinDirection = "input" | "output" | "bidirectional";

/**
 * Pin orientation relative to the device body
 * - "left": Wire is to the left of body (typical input)
 * - "right": Wire is to the right of body (typical output)
 * - "up": Wire is above body (e.g., EN pins)
 * - "down": Wire is below body (e.g., SEL pins)
 */
export type PinOrientation = "left" | "right" | "up" | "down";

/**
 * Multi-state logic value type
 * - true: Logic HIGH (1)
 * - false: Logic LOW (0)
 * - null: Unconnected / High-Z (tri-state)
 * - undefined: Invalid / Conflict
 */
export type LogicValue = boolean | null | undefined;

// ============================================================================
// Bus Types
// ============================================================================

/** Standard key for single-bit values when stored in bus format */
export const SINGLE_BIT_KEY = "_" as const;

/**
 * Bus value - a record of named signals
 * Each key is a signal name (e.g., "D0", "D1") and value is a LogicValue
 */
export type BusValue = Record<string, LogicValue>;

/**
 * Unified signal value - either single-bit or bus
 * Used for pin values that can carry multiple signals
 */
export type SignalValue = LogicValue | BusValue;

/**
 * Pin width specification
 * - number: Creates indexed signals (0 to width-1), e.g., width=4 → ["0", "1", "2", "3"]
 * - string[]: Creates named signals, e.g., ["D0", "D1", "D2", "D3"]
 * - undefined: Single-bit (scalar) signal
 */
export type PinWidth = number | string[];

/**
 * Type guard to check if a value is a BusValue
 */
export function isBusValue(value: SignalValue): value is BusValue {
  return value !== null && typeof value === "object";
}

/**
 * Type guard to check if a value is a single-bit LogicValue
 */
export function isSingleBitValue(value: SignalValue): value is LogicValue {
  return !isBusValue(value);
}

/**
 * Get the width of a signal value
 * - Single-bit values return 1
 * - Bus values return the number of signals
 */
export function getSignalWidth(value: SignalValue): number {
  if (isBusValue(value)) {
    return Object.keys(value).length;
  }
  return 1;
}

/**
 * Get the width from a PinWidth specification
 */
export function getPinWidth(width: PinWidth | undefined): number {
  if (width === undefined) return 1;
  if (typeof width === "number") return width;
  return width.length;
}

/**
 * Get signal names from a PinWidth specification
 */
export function getPinSignalNames(width: PinWidth | undefined): string[] {
  if (width === undefined) return [SINGLE_BIT_KEY];
  if (typeof width === "number") {
    return Array.from({ length: width }, (_, i) => String(i));
  }
  return width;
}

/**
 * Check if a pin is a bus (multi-signal) pin
 */
export function isPinBus(width: PinWidth | undefined): boolean {
  return width !== undefined && getPinWidth(width) > 1;
}

/**
 * Create an empty bus value with all signals set to null (unconnected)
 */
export function createEmptyBusValue(width: PinWidth): BusValue {
  const names = getPinSignalNames(width);
  const result: BusValue = {};
  for (const name of names) {
    result[name] = null;
  }
  return result;
}

/** A bus of this width with every line Invalid: what a broken driver, or one bare Invalid, is on a bus. */
export function createInvalidBusValue(width: PinWidth): BusValue {
  return Object.fromEntries(getPinSignalNames(width).map((name) => [name, undefined]));
}

/**
 * Pin definition with coordinates
 */
export type InputPinDef = {
  x: number;
  y: number;
  direction: "input";
  /** Bus width - undefined for single-bit, number for indexed bus, string[] for named bus */
  width?: PinWidth;
};

export type OutputPinDef = {
  x: number;
  y: number;
  direction: "output";
  initiator: boolean;
  /**
   * The pin is open collector by construction: it pulls low or lets go, and
   * never drives high. Several such outputs on one wire are a wired-AND, not
   * a clash of drivers. The device's compute models the behaviour.
   */
  openCollector?: boolean;
  /** Bus width - undefined for single-bit, number for indexed bus, string[] for named bus */
  width?: PinWidth;
};

export type BidirectionalPinDef = {
  x: number;
  y: number;
  direction: "bidirectional";
  /**
   * The pin is open collector by construction: it pulls low or lets go, and
   * never drives high. Several such outputs on one wire are a wired-AND, not
   * a clash of drivers. The device's compute models the behaviour.
   */
  openCollector?: boolean;
  /** Bus width - undefined for single-bit, number for indexed bus, string[] for named bus */
  width?: PinWidth;
};

/**
 * Fixed defined pin configuration for a device
 */
export type PinConfiguration = Record<PinName, InputPinDef | OutputPinDef | BidirectionalPinDef>;

/**
 * Pin configuration options for user-configurable pin behaviors
 *
 * Available options by direction:
 * | Direction      | inverted | openCollector | terminated |
 * |----------------|----------|---------------|------------|
 * | input          | YES      | -             | YES        |
 * | output         | YES      | YES           | YES        |
 * | bidirectional  | YES      | YES           | YES        |
 */
export type PinConfigOptions = {
  /** Invert the signal (shows bubble on input/output) */
  inverted?: boolean;
  /** Open-collector mode (output/bidirectional only, shows diamond) */
  openCollector?: boolean;
  /** Mark as intentionally unconnected (suppresses warning, shows X marker) */
  terminated?: boolean;
};

/**
 * Runtime context for a device during simulation
 * - input: Current input pin values (after inversion for compute)
 * - output: Current output pin values
 * - state: Internal state of the device
 * - config: Configuration parameters for the device
 * - pinConfig: Pin configuration options (inversion, open-collector, terminated)
 *
 * Note: Input and output maps use SignalValue to support both single-bit and bus values.
 * For single-bit pins, values are LogicValue. For bus pins, values are BusValue.
 */
export type DeviceContext = {
  input: Map<PinName, SignalValue>;
  output: Map<PinName, SignalValue>;
  state: Map<string, unknown>;
  config: Map<string, unknown>;
  pinConfig: Map<PinName, PinConfigOptions>;
};

/**
 * Mapping of device IDs to their runtime contexts
 */
export type LogicContext = Map<DeviceId, DeviceContext>;

/**
 * Validated device from the schematic, as handed to verifyJSONConfig.
 * x/y are present when the source carries the position on the device (the
 * showcase format); a saved document keeps positions beside the circuit.
 */
export interface ParsedJSONDevice {
  id: string;
  type: string;
  x?: number;
  y?: number;
  config: Record<string, unknown>;
  pinConfig: Record<string, PinConfigOptions | boolean>;
  state?: {
    input: Record<PinName, SignalValue>;
    output: Record<PinName, SignalValue>;
    state: Record<string, unknown>;
  };
}

/**
 * Validated connection from the schematic
 */
export interface DeviceConnection {
  from: CompositePin;
  to: CompositePin;
}

export type ComputeResult = {
  ticks: number;
  output?: Record<PinName, SignalValue>;
  state?: Record<string, unknown>;
};

export type ComputeResults = Array<ComputeResult> | null;

/**
 * Device position data including optional transform
 */
export interface DevicePosition {
  x: number;
  y: number;
  transform?: DeviceTransform;
}

/**
 * Parsed schematic data
 * - version: Schema version for backwards compatibility
 * - runtime: SerializedRuntime data for LogicRuntime.fromSerialized()
 * - positions: Device positions for rendering (not part of runtime)
 * - decorations: Optional array of serialized decorations
 * - nextDecorationId: Optional next decoration ID counter
 */
export type SchematicData = {
  version: number;
  runtime: SerializedRuntime;
  positions: Map<DeviceId, DevicePosition>;
  decorations?: SerializedDecoration[];
  nextDecorationId?: number;
};

/**
 * What a saved file carries besides the circuit. A "circuit" starts from
 * power-on values when opened; a "snapshot" also carries every device's pin
 * values, internal state and the tick count, and resumes where it was saved.
 */
export type SavedSchematicKind = "circuit" | "snapshot";

/**
 * The document written by Save and read by Open. The format's history and
 * the reader's rules are documented in core/saved-schematic.ts.
 */
export type SavedSchematic = {
  format: "webgal-schematic";
  version: 2;
  kind: SavedSchematicKind;
  runtime: SerializedRuntime;
  positions: Record<DeviceId, DevicePosition>;
  wires: SerializedWireSegment[];
  junctions: SerializedJunction[];
  decorations: SerializedDecoration[];
  groups: SelectionGroup[];
  nextWireId?: number;
  nextJunctionId?: number;
  nextDecorationId?: number;
  nextGroupId?: number;
};

/**
 * Outcome of opening a file through useSchematicState.loadSchematic. The UI
 * reports it to the user; a failure carries the reader's message and, when
 * the runtime refused the circuit, its own message as detail.
 */
export type LoadResult =
  | { ok: true; fileName: string; kind: SavedSchematicKind; migratedFrom?: number }
  | { ok: false; fileName: string; error: string; detail?: string };

/** A message for the user, shown in the editor's notice banner until dismissed. */
export interface EditorNotice {
  kind: "error" | "warning";
  title: string;
  detail?: string;
}

/**
 * Registered device entry in the runtime
 * - type: Device type key (e.g., "AND", "VCC")
 * - definition: The device definition from the registry
 * - context: Runtime context with current state
 */
export type RegisteredDevice = {
  type: string;
  definition: DeviceDefinition;
  context: DeviceContext;
};

/**
 * Options for serialization
 */
export type SerializeOptions = {
  includeState?: boolean;
};

/**
 * Serialized device state
 */
export type SerializedDeviceState = {
  input: Record<PinName, SignalValue>;
  output: Record<PinName, SignalValue>;
  state: Record<string, unknown>;
};

/**
 * Serialized device entry
 * Note: pinConfig supports both legacy boolean format and new PinConfigOptions format
 * for backward compatibility when loading old schematics
 */
export type SerializedDevice = {
  id: DeviceId;
  type: string;
  config: Record<string, unknown>;
  pinConfig: Record<string, PinConfigOptions | boolean>;
  state?: SerializedDeviceState;
};

/**
 * Serialized runtime state for persistence
 */
export type SerializedRuntime = {
  nextDeviceId: number;
  tickCount?: number; // Only present when includeState is true
  devices: SerializedDevice[];
  connections: Array<{ from: CompositePin; to: CompositePin }>;
};

/**
 * Available pin configuration option types
 */
export type PinConfigOptionType = "inverted" | "openCollector" | "terminated";

/**
 * Pin config info with semantic context for UI display
 * Includes all available options for the pin based on its direction
 */
export type PinConfigInfo = {
  pinName: PinName;
  direction: PinDirection;
  /** Current configuration values */
  options: PinConfigOptions;
  /** Which options are available for this pin direction */
  availableOptions: PinConfigOptionType[];
};

/**
 * Codes for validation errors.
 *
 * DEVICE_COMPUTE_ERROR is raised when a device's compute() throws; the device
 * is faulted and its outputs are driven invalid rather than left frozen.
 */
export type ValidationErrorCode =
  | "WRONG_DIRECTION"
  | "OUTPUT_COLLISION"
  | "BUS_WIDTH_MISMATCH"
  | "REFERENCE_POINT_WIDTH_MISMATCH"
  | "DEVICE_COMPUTE_ERROR";

/**
 * Codes for validation warnings.
 *
 * QUEUE_OVERFLOW is schematic-wide rather than tied to one pin, which is why
 * deviceId and pinName are optional below.
 */
export type ValidationWarningCode =
  | "UNCONNECTED_INPUT"
  | "UNCONNECTED_OUTPUT"
  | "ORPHAN_REFERENCE_POINT"
  | "FANOUT_EXCEEDED"
  | "MULTIPLE_DRIVERS"
  /** Two bus pins wired together name their lines differently: a line one side lacks is not connected. */
  | "BUS_SIGNAL_MISMATCH"
  | "QUEUE_OVERFLOW"
  /** Updates were lost at the queue's size limit; stays until a reset, since what was lost stays lost. */
  | "UPDATES_DROPPED"
  /** Trouble inside the circuit a device stands for: a faulted device or an unsettled tick in a sub-sheet. */
  | "SUB_SCHEMATIC_FAULT";

/**
 * Validation error types
 *
 * deviceId/pinName are optional so a diagnostic can describe the schematic as
 * a whole rather than always pointing at one pin.
 */
export type ValidationError = {
  type: "error";
  code: ValidationErrorCode;
  message: string;
  deviceId?: DeviceId;
  pinName?: PinName;
  details?: { from?: CompositePin; to?: CompositePin };
};

/**
 * Validation warning types
 */
export type ValidationWarning = {
  type: "warning";
  code: ValidationWarningCode;
  message: string;
  deviceId?: DeviceId;
  pinName?: PinName;
};

/**
 * Result of validating the runtime
 */
export type ValidationResult = {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
};

// ============================================================================
// Wire and Selection Types (for LogicSchematic view)
// ============================================================================

/** Wire ID format: "W0", "W1", "W2"... */
export type WireId = `W${number}`;

/** Junction ID format: "J0", "J1", "J2"... */
export type JunctionId = `J${number}`;

/** Point in 2D space */
export interface Point {
  x: number;
  y: number;
}

/**
 * Junction - a connection point where multiple wires meet
 * Junctions enable T-connections and fan-out (one output to multiple inputs)
 */
export interface Junction {
  id: JunctionId;
  position: Point;
  wireIds: WireId[]; // All wires connected at this junction
}

/**
 * Serialized junction for persistence
 */
export interface SerializedJunction {
  id: JunctionId;
  position: Point;
  wireIds: WireId[];
}

/**
 * Serialized wire segment for persistence
 */
export interface SerializedWireSegment {
  id: WireId;
  points: Point[];
  fromPin?: CompositePin;
  toPin?: CompositePin;
  fromJunction?: JunctionId;
  toJunction?: JunctionId;
  /** Whether this wire carries a bus signal (derived from connected pins) */
  isBus?: boolean;
  /** Width of the bus signal */
  busWidth?: number;
}

/**
 * Wire segment representation for visual rendering
 * A wire connects two pins/junctions and has a path of orthogonal segments
 *
 * Endpoints can be:
 * - Pin: connects to a device pin (fromPin/toPin)
 * - Junction: connects to a junction (fromJunction/toJunction)
 * - Floating: no connection (dangling wire endpoint)
 *
 * Note: fromPin and fromJunction are mutually exclusive (same for to*)
 */
export interface WireSegment {
  id: WireId;
  points: Point[]; // At least 2 points (H+V segments)
  fromPin?: CompositePin;
  toPin?: CompositePin;
  fromJunction?: JunctionId; // Mutually exclusive with fromPin
  toJunction?: JunctionId;   // Mutually exclusive with toPin
}

// ============================================================================
// Decoration Types (for visual annotations)
// ============================================================================

/** Decoration ID format: "R0", "R1", "R2"... */
export type DecorationId = `R${number}`;

/** Stroke style options for decorations */
export type StrokeStyle = "solid" | "dashed" | "dotted" | "dash-dot" | "dash-dot-dot";

/** Fill pattern options for decorations */
export type FillPattern = "solid" | "diagonal-lines" | "cross-hatch" | "horizontal-lines" | "vertical-lines" | "dots";

/** Common style properties for all decorations */
export interface DecorationStyle {
  strokeColor: string;
  strokeWidth: number;
  fillColor?: string;
  opacity: number;
  strokeDasharray?: string;
  /** Stroke style (solid, dashed, dotted, etc.) - overrides strokeDasharray */
  strokeStyle?: StrokeStyle;
  /** Fill pattern for shapes (solid, diagonal-lines, etc.) */
  fillPattern?: FillPattern;
}

/** Every decoration kind. The single source for the literal list. */
export type DecorationType = "line" | "rectangle" | "circle" | "ellipse" | "text" | "bezier" | "image";

/** Base decoration interface */
export interface DecorationBase {
  id: DecorationId;
  type: DecorationType;
  style: DecorationStyle;
  locked?: boolean;
  /** Z-index for ordering within decoration layer (higher = on top) */
  zIndex?: number;
  /** Rotation angle in degrees (0-360) */
  rotation?: RotationAngle;
  /** Flip horizontally (mirror on Y axis) */
  flipH?: boolean;
  /** Flip vertically (mirror on X axis) */
  flipV?: boolean;
}

/** Line decoration */
export interface LineDecoration extends DecorationBase {
  type: "line";
  start: Point;
  end: Point;
}

/** Rectangle decoration */
export interface RectangleDecoration extends DecorationBase {
  type: "rectangle";
  position: Point;
  width: number;
  height: number;
  cornerRadius?: number;
}

/** Circle decoration */
export interface CircleDecoration extends DecorationBase {
  type: "circle";
  center: Point;
  radius: number;
  /** Start angle in degrees (0-360), for arc rendering */
  startAngle?: number;
  /** End angle in degrees (0-360), for arc rendering */
  endAngle?: number;
}

/** Ellipse decoration */
export interface EllipseDecoration extends DecorationBase {
  type: "ellipse";
  center: Point;
  radiusX: number;
  radiusY: number;
  /** Start angle in degrees (0-360), for arc rendering */
  startAngle?: number;
  /** End angle in degrees (0-360), for arc rendering */
  endAngle?: number;
}

/** Control point pair for a bezier segment */
export interface BezierControlPointPair {
  /** Control point leaving the anchor (controls curve direction from anchor) */
  cp1: Point;
  /** Control point entering the next anchor (controls curve direction into next anchor) */
  cp2: Point;
}

/** Bezier curve decoration - supports multi-segment curves */
export interface BezierDecoration extends DecorationBase {
  type: "bezier";
  /**
   * Anchor points on the curve (at least 2).
   * For backwards compatibility, if not present, use start/end.
   */
  points?: Point[];
  /**
   * Control point pairs for each segment (one pair per segment).
   * Length should be points.length - 1.
   * For backwards compatibility, if not present, use controlPoint1/controlPoint2.
   */
  controlPoints?: BezierControlPointPair[];
  /** @deprecated Use points[0] instead. Kept for backwards compatibility. */
  start: Point;
  /** @deprecated Use points[points.length-1] instead. Kept for backwards compatibility. */
  end: Point;
  /** @deprecated Use controlPoints[0].cp1 instead. Kept for backwards compatibility. */
  controlPoint1: Point;
  /** @deprecated Use controlPoints[0].cp2 instead. Kept for backwards compatibility. */
  controlPoint2: Point;
}

/** Image decoration */
export interface ImageDecoration extends DecorationBase {
  type: "image";
  position: Point;
  width: number;
  height: number;
  /** Base64 encoded image data (data URL format) */
  imageData: string;
  /** Original filename for reference */
  filename?: string;
  /** Whether to preserve aspect ratio */
  preserveAspectRatio?: boolean;
  /** Border radius for rounded corners */
  borderRadius?: number;
}

/** Text decoration */
export interface TextDecoration extends DecorationBase {
  type: "text";
  position: Point;
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight?: "normal" | "bold";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline" | "line-through" | "underline line-through";
  textAnchor?: "start" | "middle" | "end";
  /** Text color (separate from strokeColor for text styling) */
  textColor?: string;
  /** Background color behind the text */
  backgroundColor?: string;
  /** Border color around the text box */
  borderColor?: string;
  /** Border width around the text box */
  borderWidth?: number;
  /** Border style around the text box */
  borderStyle?: StrokeStyle;
  /** Padding inside the text box border */
  padding?: number;
}

/** Union type for all decorations */
export type Decoration = LineDecoration | RectangleDecoration | CircleDecoration | EllipseDecoration | TextDecoration | BezierDecoration | ImageDecoration;

/** Active decoration drawing tool */
export type DecorationTool = DecorationType | null;

/** Decoration drawing state */
export interface DecorationDrawState {
  isDrawing: boolean;
  tool: DecorationTool;
  startPoint: Point | null;
  currentPoint: Point | null;
}

/** Resize handle identifiers */
export type ResizeHandle =
  | "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w"
  | "start" | "end"
  | "radius"
  | "radiusX" | "radiusY"
  | "cp1" | "cp2" // Bezier control points (legacy/first segment)
  | `point-${number}` // Multi-segment bezier anchor points
  | `cp1-${number}` | `cp2-${number}` // Multi-segment bezier control points
  | `remove-${number}`; // Bezier point removal

/** Decoration resize state */
export interface DecorationResizeState {
  isResizing: boolean;
  decorationId: DecorationId | null;
  handle: ResizeHandle | null;
  originalDecoration: Decoration | null;
  startPoint: Point | null;
}

/** Decoration drag state */
export interface DecorationDragState {
  isDragging: boolean;
  decorationId: DecorationId | null;
  startPoint: Point | null;
  originalDecoration: Decoration | null;
}

/** Serialized decoration for persistence */
export interface SerializedDecoration {
  id: DecorationId;
  type: DecorationType;
  style: DecorationStyle;
  locked?: boolean;
  zIndex?: number;
  rotation?: RotationAngle;
  flipH?: boolean;
  flipV?: boolean;
  // Bezier geometry. points/controlPoints carry multi-segment curves; the
  // start/end/controlPoint1/controlPoint2 fields below are the two-point form
  // and are kept so older files still load.
  points?: Point[];
  controlPoints?: BezierControlPointPair[];
  // Line-specific
  start?: Point;
  end?: Point;
  // Rectangle-specific
  position?: Point;
  width?: number;
  height?: number;
  cornerRadius?: number;
  // Circle-specific
  center?: Point;
  radius?: number;
  // Arc properties (for circle and ellipse)
  startAngle?: number;
  endAngle?: number;
  // Ellipse-specific
  radiusX?: number;
  radiusY?: number;
  // Text-specific
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: "normal" | "bold";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline" | "line-through" | "underline line-through";
  textAnchor?: "start" | "middle" | "end";
  textColor?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: StrokeStyle;
  padding?: number;
  // Bezier-specific
  controlPoint1?: Point;
  controlPoint2?: Point;
  // Image-specific
  imageData?: string;
  filename?: string;
  preserveAspectRatio?: boolean;
  borderRadius?: number;
}

/**
 * Selection target for the schematic editor
 * Supports single selection (device/wire/junction/decoration) or multi-selection
 */
export type SelectionTarget =
  | { type: "device"; deviceId: DeviceId }
  | { type: "wire"; wireId: WireId }
  | { type: "junction"; junctionId: JunctionId }
  | { type: "decoration"; decorationId: DecorationId }
  | { type: "multi"; deviceIds: DeviceId[]; wireIds: WireId[]; junctionIds?: JunctionId[]; decorationIds?: DecorationId[] }
  | null;

/**
 * Selection modifier for multi-select operations
 * - "replace": Replace current selection with new selection (default)
 * - "add": Add to current selection (Shift key)
 * - "remove": Remove from current selection (Ctrl key)
 * - "toggle": Toggle items in selection (touch select mode)
 */
export type SelectionModifier = "replace" | "add" | "remove" | "toggle";

/**
 * Rectangle selection state for drag-to-select
 */
export interface RectangleSelectState {
  isSelecting: boolean;
  startPoint: Point | null;
  currentPoint: Point | null;
  /** "left" = fully contained, "right" = partial overlap */
  mode: "left" | "right" | null;
  /** Modifier for how to combine with existing selection */
  modifier: SelectionModifier;
}

/**
 * Highlighted connection (shows two pins highlighted in orange)
 */
export interface HighlightedConnection {
  fromPin: CompositePin;
  toPin: CompositePin;
}

/**
 * Wire drawing state machine for creating new wires
 * Supports starting from pins or junctions
 */
export interface WireDrawState {
  isDrawing: boolean;
  startPin: CompositePin | null;
  startJunction: JunctionId | null; // Mutually exclusive with startPin
  startPoint: Point | null;
  previewPoints: Point[];
}

/**
 * Runtime control state for the simulation
 */
export interface RuntimeControlState {
  tickRate: number; // Milliseconds between ticks
  isStepMode: boolean;
  isPaused: boolean;
}

/**
 * Extended schematic data with visual wires, junctions, and decorations
 * Adds wire/junction/decoration rendering data on top of the base SchematicData
 * Note: decorations and nextDecorationId are overridden to use runtime types
 */
export interface ExtendedSchematicData extends Omit<SchematicData, "decorations" | "nextDecorationId"> {
  wires: Map<WireId, WireSegment>;
  junctions: Map<JunctionId, Junction>;
  decorations: Map<DecorationId, Decoration>;
  nextWireId: number;
  nextJunctionId: number;
  nextDecorationId: number;
}

/**
 * Device placement state for adding new devices
 */
export interface DevicePlacementState {
  isPlacing: boolean;
  deviceType: string | null;
  previewPosition: Point | null;
}

/**
 * Wire segment drag state for reshaping wire paths
 */
export interface WireSegmentDragState {
  isDragging: boolean;
  wireId: WireId | null;
  segmentIndex: number; // Which segment of the wire (0-indexed)
  axis: "horizontal" | "vertical" | null; // Constraint axis
  originalPoints: Point[]; // Original points before drag started
  dragStartPoint: Point | null; // Where the drag started
}

// ============================================================================
// Sniffer Types (for Digital Analyzer in debug mode)
// ============================================================================

/** Sniffer ID format: "S0", "S1", "S2"... */
export type SnifferId = `S${number}`;

/** Available sniffer colors */
export const SNIFFER_COLORS = [
  "#22c55e", // Green
  "#3b82f6", // Blue
  "#f59e0b", // Amber
  "#ef4444", // Red
  "#a855f7", // Purple
  "#ec4899", // Pink
  "#14b8a6", // Teal
  "#f97316", // Orange
] as const;

export type SnifferColor = (typeof SNIFFER_COLORS)[number];

/**
 * Sniffer configuration - a probe point for monitoring signals
 */
export interface Sniffer {
  id: SnifferId;
  /** Target pin to monitor */
  target: CompositePin;
  /** Display name (default: "DeviceId-PinName") */
  name: string;
  /** Color for visualization */
  color: SnifferColor;
}

/**
 * Recorded value for a sniffer at a specific tick
 * Supports both single-bit LogicValue and multi-signal BusValue
 */
export interface SnifferSample {
  tick: number;
  value: SignalValue;
}

/**
 * Sniffer data with recorded history
 */
export interface SnifferData {
  sniffer: Sniffer;
  samples: SnifferSample[];
}

/**
 * Selection target for sniffers
 */
export type SnifferSelectionTarget = {
  type: "sniffer";
  snifferId: SnifferId;
} | null;

// ============================================================================
// Tick Log Types (for debugging compute history)
// ============================================================================

/**
 * A single compute log entry recording inputs, outputs, and state changes
 */
export interface ComputeLogEntry {
  deviceId: DeviceId;
  deviceType: string;
  inputs: Record<PinName, SignalValue>;
  outputs: Record<PinName, SignalValue>;
  stateChanges: Record<string, { before: unknown; after: unknown }>;
  tickDelay: number;
  queuePosition: number;
  timestamp: number;
}

/**
 * Tick log data containing all compute entries for a single tick
 */
export interface TickLogData {
  tickNumber: number;
  entries: ComputeLogEntry[];
}

// ============================================================================
// Truth Table Types (for combinational circuit testing)
// ============================================================================

/** Labels for truth table inputs (A through H) */
export type TruthTableInputLabel = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

/** Truth table evaluation state machine */
export type TruthTableEvaluationState =
  | { status: 'idle' }
  | { status: 'running'; currentRow: number; totalRows: number }
  | { status: 'complete'; results: TruthTableResults }
  | { status: 'error'; message: string };

/** A single row in the truth table results */
export interface TruthTableRow {
  inputs: Record<TruthTableInputLabel, boolean>;
  outputs: Record<string, SignalValue>; // sniffer name -> final value
  status: 'stable' | 'oscillating' | 'timeout';
  settleTime: number;
}

/** Complete truth table results */
export interface TruthTableResults {
  inputs: TruthTableInputLabel[];
  outputs: string[];
  rows: TruthTableRow[];
}

// ============================================================================
// Grouping Types
// ============================================================================

/** Group ID format: "G0", "G1", "G2"... */
export type GroupId = `G${number}`;

/**
 * Selection group - a collection of devices and decorations that act as a unit
 */
export interface SelectionGroup {
  id: GroupId;
  deviceIds: DeviceId[];
  decorationIds: DecorationId[];
}

// ============================================================================
// Alignment & Distribution Types
// ============================================================================

/** Horizontal alignment options */
export type HorizontalAlignment = "left" | "center" | "right";

/** Vertical alignment options */
export type VerticalAlignment = "top" | "middle" | "bottom";

/** Distribution axis */
export type DistributionAxis = "horizontal" | "vertical";

// ============================================================================
// Rotation Types
// ============================================================================

/** Rotation angle in degrees (0-360) */
export type RotationAngle = number;

/** Rotation direction */
export type RotationDirection = "cw" | "ccw";

// ============================================================================
// Device Transform Types
// ============================================================================

/** Device rotation values (clockwise from default orientation) */
export type DeviceRotation = 0 | 90 | 180 | 270;

/** Device transform state */
export interface DeviceTransform {
  rotation: DeviceRotation;
  flipH: boolean; // Horizontal flip (mirror around Y-axis)
  flipV: boolean; // Vertical flip (mirror around X-axis)
}

/** Default transform (identity - no rotation or flip) */
export const DEFAULT_DEVICE_TRANSFORM: DeviceTransform = {
  rotation: 0,
  flipH: false,
  flipV: false,
};

// ============================================================================
// Device Test Types (for automated device testing)
// ============================================================================

/**
 * A single test case for device truth table testing
 * Used for testing combinational logic devices
 */
export interface DeviceTestCase {
  /** Optional description of what this test case validates */
  description?: string;
  /**
   * Device config overrides for this case.
   *
   * Applied when the device is constructed, before the layout is resolved,
   * because getLayout(config) decides which pins exist. Required for
   * variable-pin devices (busWidth, inputCount, bidirectional, ...).
   */
  config?: Record<string, unknown>;
  /** Input values to apply (pin name -> value) */
  inputs: Record<PinName, SignalValue>;
  /** Expected output values after settling (pin name -> value) */
  expectedOutputs: Record<PinName, SignalValue>;
  /** Number of ticks to wait for outputs to settle (default: 10) */
  ticksToSettle?: number;
}

/**
 * A single step in a sequential test sequence
 * Used for testing stateful/sequential devices like flip-flops
 */
export interface DeviceTestSequenceStep {
  /** Tick number when this step should be applied/checked */
  tick: number;
  /** Optional inputs to apply at this tick */
  inputs?: Record<PinName, SignalValue>;
  /** Optional expected outputs to verify at this tick */
  expectedOutputs?: Record<PinName, SignalValue>;
  /** Optional expected internal state to verify */
  expectedState?: Record<string, unknown>;
}

/**
 * One sequential test: a device config, an optional seeded starting state,
 * and an ordered list of steps to apply and verify.
 */
export interface DeviceTestSequence {
  /** Description of what this sequence tests */
  description: string;
  /**
   * Optional device config overrides for this sequence.
   * Applied at construction, before the layout is resolved.
   */
  config?: Record<string, unknown>;
  /**
   * Internal state seeded before step 0 runs.
   *
   * Keys must match those returned by the device's getInitialState().
   * Seeding merges into the initial state and does NOT compute - computing
   * here would run the device against its power-on inputs and, on an
   * edge-triggered part, fabricate a clock edge before the test starts.
   */
  initialState?: Record<string, unknown>;
  /** Steps in the test sequence */
  steps: DeviceTestSequenceStep[];
}

/**
 * Complete test definition for a device
 * Supports both truth table tests and sequential tests
 */
export interface DeviceTestDefinition {
  /** Truth table tests for combinational logic */
  truthTable?: DeviceTestCase[];
  /** Sequential tests for stateful logic with multiple steps */
  sequences?: DeviceTestSequence[];
}

// ============================================================================
// Export Types
// ============================================================================

/** Export format options */
export type ExportFormat = "png" | "svg" | "pdf";

/** Export options */
export interface ExportOptions {
  format: ExportFormat;
  padding?: number;
  scale?: number;
  pixelsPerMm?: number;
  pageSize?: "a4" | "letter" | "custom";
}
