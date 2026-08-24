/**
 * DIP Package View
 *
 * Draws a dual-inline IC package top view as SVG: notch up, pin 1 at the
 * top left, numbers counter-clockwise (down the left side, up the right).
 * Purely presentational - the types here describe what to draw, not how a
 * simulator behaves, so catalog pages can render any part without touching
 * the logic simulator's device model.
 *
 * @module core/components/dip/DipPackageView
 */

export interface DipPin {
  /** 1-based physical pin number */
  number: number;
  /** Signal name, e.g. "1A", "GND", "VCC"; empty renders an unlabeled pin */
  name: string;
}

export interface DipPinTable {
  /** Total pin count (even) */
  pinCount: number;
  /** Pins in any order; looked up by number. Missing numbers render unlabeled. */
  pins: DipPin[];
}

/**
 * Build a pin table from a datasheet-style pinout list (index 0 = pin 1).
 */
export function dipPinTableFromNames(pinCount: number, names: readonly string[]): DipPinTable {
  const pins: DipPin[] = [];
  for (let i = 0; i < Math.min(pinCount, names.length); i++) {
    pins.push({ number: i + 1, name: names[i] });
  }
  return { pinCount, pins };
}

const GROUND_NAMES = /^(GND|VSS|0V)$/i;
const POWER_NAMES = /^(VCC|VDD|VBB|VPP|VEE)\d*$/i;

function pinNameClass(name: string): string {
  if (GROUND_NAMES.test(name)) return "dip-pin-ground";
  if (POWER_NAMES.test(name)) return "dip-pin-power";
  return "dip-pin-signal";
}

/** Geometry in viewBox units. */
const PITCH = 22;
const BODY_WIDTH = 88;
const STUB = 14;
const PAD_Y = 14;
const NAME_GUTTER = 58;

export interface DipPackageViewProps {
  table: DipPinTable;
  /** Text centered on the body, e.g. the part number */
  label?: string;
  /** Whether to render signal names beside the pins (off for thumbnails) */
  showPinNames?: boolean;
  /** Whether to render pin numbers inside the body edge */
  showPinNumbers?: boolean;
  className?: string;
  /** Accessible title; defaults to the label */
  title?: string;
}

/**
 * Top view of a DIP package.
 */
export function DipPackageView({
  table,
  label,
  showPinNames = true,
  showPinNumbers = true,
  className,
  title,
}: DipPackageViewProps) {
  const rows = Math.ceil(table.pinCount / 2);
  const bodyHeight = rows * PITCH + PAD_Y;
  const gutter = showPinNames ? NAME_GUTTER : 6;
  const bodyX = gutter + STUB;
  const width = BODY_WIDTH + 2 * STUB + 2 * gutter;
  const height = bodyHeight + 10;
  const bodyY = 5;

  const byNumber = new Map(table.pins.map((p) => [p.number, p]));

  const pinY = (row: number) => bodyY + PAD_Y / 2 + row * PITCH + PITCH / 2;

  const renderPin = (number: number, row: number, side: "left" | "right") => {
    const y = pinY(row);
    const name = byNumber.get(number)?.name ?? "";
    const stubX = side === "left" ? bodyX - STUB : bodyX + BODY_WIDTH;
    const numberX = side === "left" ? bodyX + 5 : bodyX + BODY_WIDTH - 5;
    const nameX = side === "left" ? stubX - 4 : stubX + STUB + 4;

    return (
      <g key={number} className={pinNameClass(name)} data-pin={number}>
        <rect x={stubX} y={y - 3} width={STUB} height={6} fill="var(--retro-grid, #2a2a5e)" />
        {showPinNumbers && (
          <text
            x={numberX}
            y={y}
            fontSize={9}
            fill="var(--retro-cyan, #00f5ff)"
            textAnchor={side === "left" ? "start" : "end"}
            dominantBaseline="middle"
          >
            {number}
          </text>
        )}
        {showPinNames && name && (
          <text
            x={nameX}
            y={y}
            fontSize={10}
            fontFamily="var(--font-terminal, monospace)"
            fill={
              GROUND_NAMES.test(name)
                ? "var(--retro-amber, #ffb800)"
                : POWER_NAMES.test(name)
                  ? "var(--retro-pink, #ff2a6d)"
                  : "var(--retro-cyan, #00f5ff)"
            }
            textAnchor={side === "left" ? "end" : "start"}
            dominantBaseline="middle"
          >
            {name}
          </text>
        )}
      </g>
    );
  };

  const notchRadius = 9;
  const notchX = bodyX + BODY_WIDTH / 2;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      role="img"
      aria-label={title ?? label ?? `DIP-${table.pinCount} package`}
    >
      {/* Body */}
      <rect
        x={bodyX}
        y={bodyY}
        width={BODY_WIDTH}
        height={bodyHeight}
        rx={4}
        fill="var(--retro-navy, #1a1a3e)"
        stroke="var(--retro-grid, #2a2a5e)"
        strokeWidth={1.5}
      />

      {/* Pin-1 notch */}
      <path
        d={`M ${notchX - notchRadius} ${bodyY} A ${notchRadius} ${notchRadius} 0 0 0 ${notchX + notchRadius} ${bodyY}`}
        fill="var(--retro-dark, #0a0a1a)"
        stroke="var(--retro-grid, #2a2a5e)"
        strokeWidth={1.5}
      />

      {/* Pin-1 dot */}
      <circle cx={bodyX + 9} cy={bodyY + 10} r={2.5} fill="var(--retro-pink, #ff2a6d)" />

      {/* Left side: pins 1..rows, top to bottom */}
      {Array.from({ length: rows }, (_, row) => renderPin(row + 1, row, "left"))}

      {/* Right side: pins pinCount..rows+1, top to bottom */}
      {Array.from({ length: rows }, (_, row) => renderPin(table.pinCount - row, row, "right"))}

      {/* Part label, printed along the body like the real thing */}
      {label && (
        <text
          x={notchX}
          y={bodyY + bodyHeight / 2}
          fontSize={11}
          fontFamily="var(--font-terminal, monospace)"
          fill="var(--retro-cyan, #00f5ff)"
          textAnchor="middle"
          dominantBaseline="middle"
          transform={`rotate(90 ${notchX} ${bodyY + bodyHeight / 2})`}
        >
          {label}
        </text>
      )}
    </svg>
  );
}
