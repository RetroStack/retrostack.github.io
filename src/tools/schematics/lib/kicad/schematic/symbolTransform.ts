import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import type { LibPin, LibSymbol, PinOrientation, PlacedSymbol } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";

/**
 * KiCad's symbol TRANSFORM `[x1, y1, x2, y2]`, applied to library coordinates
 * that are already flipped to Y down: p' = (x1·x + y1·y, x2·x + y2·y).
 */
export type SymbolMatrix = [number, number, number, number];

const ROTATIONS: Record<PlacedSymbol["rotation"], SymbolMatrix> = {
  0: [1, 0, 0, 1],
  90: [0, 1, -1, 0],
  180: [-1, 0, 0, -1],
  270: [0, -1, 1, 0],
};

/** Rotation first, then mirror in sheet space (`SCH_SYMBOL::SetOrientation`). */
export function symbolMatrix(rotation: PlacedSymbol["rotation"], mirror?: "x" | "y"): SymbolMatrix {
  const [x1, y1, x2, y2] = ROTATIONS[rotation];
  if (mirror === "x") return [x1, y1, -x2 + 0, -y2 + 0];
  if (mirror === "y") return [-x1 + 0, -y1 + 0, x2, y2];
  return [x1, y1, x2, y2];
}

export function applyMatrix(m: SymbolMatrix, p: Vec2): Vec2 {
  return [m[0] * p[0] + m[1] * p[1] + 0, m[2] * p[0] + m[3] * p[1] + 0];
}

/** The inverse of an orthogonal ±1 matrix is its transpose. */
export function invertMatrix(m: SymbolMatrix): SymbolMatrix {
  return [m[0], m[2], m[1], m[3]];
}

export function toSheet(symbol: PlacedSymbol, m: SymbolMatrix, p: Vec2): Vec2 {
  const [dx, dy] = applyMatrix(m, p);
  return [symbol.at[0] + dx, symbol.at[1] + dy];
}

const DIRECTIONS: Record<PinOrientation, Vec2> = { right: [1, 0], up: [0, -1], left: [-1, 0], down: [0, 1] };

export function orientationVector(orientation: PinOrientation): Vec2 {
  return DIRECTIONS[orientation];
}

export function transformOrientation(m: SymbolMatrix, orientation: PinOrientation): PinOrientation {
  const [dx, dy] = applyMatrix(m, DIRECTIONS[orientation]);
  if (dx > 0) return "right";
  if (dx < 0) return "left";
  return dy < 0 ? "up" : "down";
}

/** Pins that exist for a placed unit: units {0, unit} × body styles {0, bodyStyle}. */
export function pinsForUnit(lib: LibSymbol, unit: number, bodyStyle: number): LibPin[] {
  return lib.pins.filter(
    (pin) => (pin.unit === 0 || pin.unit === unit) && (pin.bodyStyle === 0 || bodyStyle === 0 || pin.bodyStyle === bodyStyle),
  );
}

export interface PlacedPin {
  pin: LibPin;
  /** Connection point on the sheet. */
  at: Vec2;
  /** Body-side end of the pin line on the sheet. */
  root: Vec2;
  orientation: PinOrientation;
}

export function placePins(symbol: PlacedSymbol, lib: LibSymbol, unit: number): PlacedPin[] {
  const m = symbolMatrix(symbol.rotation, symbol.mirror);
  return pinsForUnit(lib, unit, symbol.bodyStyle).map((pin) => {
    const orientation = transformOrientation(m, pin.orientation);
    const at = toSheet(symbol, m, pin.at);
    const [dx, dy] = DIRECTIONS[orientation];
    return { pin, at, root: [at[0] + dx * pin.length, at[1] + dy * pin.length], orientation };
  });
}
