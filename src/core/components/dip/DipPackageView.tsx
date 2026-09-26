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
const NOTE_GUTTER = 52;

/**
 * What has to happen to a pin before the part will work in the socket.
 *
 * Deliberately not the GND/VCC vocabulary the pin *names* use: violet means
 * tie off and pink means get the iron out, matching the outcome badges a
 * reader has already been taught elsewhere on the page.
 */
export type DipPinMark = "tie-gnd" | "tie-vcc" | "cut" | "outside";

export interface DipPinAnnotation {
  mark: DipPinMark;
  /** Printed outside the name column, e.g. what the board carries on this pin */
  note?: string;
}

export interface DipPackageViewProps {
  table: DipPinTable;
  /** Text centered on the body, e.g. the part number */
  label?: string;
  /** Whether to render signal names beside the pins (off for thumbnails) */
  showPinNames?: boolean;
  /** Whether to render pin numbers inside the body edge */
  showPinNumbers?: boolean;
  /** Per-pin marks, keyed by pin number. Widens the drawing only if a note is set. */
  annotations?: ReadonlyMap<number, DipPinAnnotation>;
  className?: string;
  /** Accessible title; defaults to the label */
  title?: string;
}

const MARK_COLOR: Record<DipPinMark, string> = {
  "tie-gnd": "var(--retro-violet-text, #c79bf2)",
  "tie-vcc": "var(--retro-violet-text, #c79bf2)",
  cut: "var(--retro-pink, #ff2a6d)",
  outside: "var(--retro-pink, #ff2a6d)",
};

/**
 * Top view of a DIP package.
 */
export function DipPackageView({
  table,
  label,
  showPinNames = true,
  showPinNumbers = true,
  annotations,
  className,
  title,
}: DipPackageViewProps) {
  const rows = Math.ceil(table.pinCount / 2);
  const bodyHeight = rows * PITCH + PAD_Y;
  // The note column costs width, so it only exists when something needs saying.
  const hasNotes = annotations ? Array.from(annotations.values()).some((a) => a.note) : false;
  const gutter = (showPinNames ? NAME_GUTTER : 6) + (hasNotes ? NOTE_GUTTER : 0);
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
    const annotation = annotations?.get(number);
    const outward = side === "left" ? -1 : 1;
    // The far end of the leg, where a lead or a ring attaches.
    const tipX = side === "left" ? stubX : stubX + STUB;
    const noteX = side === "left" ? bodyX - STUB - NAME_GUTTER - 4 : bodyX + BODY_WIDTH + STUB + NAME_GUTTER + 4;

    return (
      <g
        key={number}
        className={pinNameClass(name)}
        data-pin={number}
        {...(annotation ? { "data-mark": annotation.mark } : {})}
      >
        <rect x={stubX} y={y - 3} width={STUB} height={6} fill="var(--retro-grid, #2a2a5e)" />
        {annotation && annotation.mark === "cut" && (
          // Two strokes across the leg - a break in it, not a decoration.
          <g stroke={MARK_COLOR.cut} strokeWidth={1.75} strokeLinecap="round">
            <line x1={stubX + STUB / 2 - 3} y1={y - 5} x2={stubX + STUB / 2 + 3} y2={y + 5} />
            <line x1={stubX + STUB / 2 - 1} y1={y - 5} x2={stubX + STUB / 2 + 5} y2={y + 5} />
          </g>
        )}
        {annotation && (annotation.mark === "tie-gnd" || annotation.mark === "tie-vcc") && (
          // A junction dot on the leg tip, and nothing beyond it: the signal
          // name starts 4 units out, so a lead long enough to see would be
          // drawn straight through it.
          <circle cx={tipX} cy={y} r={2.5} fill={MARK_COLOR[annotation.mark]} />
        )}
        {annotation && annotation.mark === "outside" && (
          <circle cx={tipX + outward * 5} cy={y} r={3.5} fill="none" stroke={MARK_COLOR.outside} strokeWidth={1.25} />
        )}
        {annotation?.note && (
          <text
            x={noteX}
            y={y}
            fontSize={9}
            fontFamily="var(--font-terminal, monospace)"
            fill={MARK_COLOR[annotation.mark]}
            textAnchor={side === "left" ? "end" : "start"}
            dominantBaseline="middle"
          >
            {annotation.note}
          </text>
        )}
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
              annotation
                ? MARK_COLOR[annotation.mark]
                : GROUND_NAMES.test(name)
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
