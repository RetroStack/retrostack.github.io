"use client";

/**
 * Body, notch, labels and pin lines of a DIP-packaged device, drawn from its
 * pin table. A 74xx component renders this and adds run-mode extras as
 * children; its layout comes from `dipLayout` of the same table, so the
 * drawing and the runtime can never disagree about where a pin is.
 */

import type { ReactNode } from "react";
import type {
  ComponentMode,
  DeviceContext,
  PinOrientation,
  SignalValue,
} from "@/tools/logic/lib/types";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { BidirectionalPinLine } from "@/tools/logic/lib/devices/shared/BidirectionalPinLine";
import { getRawInput } from "@/tools/logic/lib/utils";
import {
  DIP_PIN_LENGTH,
  dipBodyHeight,
  dipBodyWidth,
  dipPinY,
  type DipPin,
  type DipPinTable,
} from "@/tools/logic/lib/devices/shared/dip-package";

export interface DipPackageProps {
  x: number;
  y: number;
  mode: ComponentMode;
  context: DeviceContext;
  table: DipPinTable;
  /** Part number, drawn in the middle of the body. */
  label: string;
  /** Optional function label under the part number. */
  sublabel?: string;
  /**
   * Extra graphics inside the translated group, e.g. a run-mode value.
   * The origin is the body's left edge at its vertical centre.
   */
  children?: ReactNode;
}

type DipSide = Extract<PinOrientation, "left" | "right">;

/** Distance of a pin label from the body edge it sits against. */
const PIN_LABEL_INSET = 6;
const PIN_LABEL_FONT_SIZE = 5;

/** What a pin shows: the value it drives, otherwise the value reaching it. */
function pinValue(context: DeviceContext, pin: DipPin): SignalValue {
  const kind = pin.kind ?? "input";
  if (kind === "output") return context.output.get(pin.name);
  if (kind === "bidirectional") {
    const driven = context.output.get(pin.name);
    if (driven !== null && driven !== undefined) return driven;
  }
  return getRawInput(context.input, context.pinConfig, pin.name);
}

interface DipPinGraphicProps {
  pin: DipPin;
  side: DipSide;
  bodyWidth: number;
  context: DeviceContext;
  mode: ComponentMode;
}

function DipPinGraphic({ pin, side, bodyWidth, context, mode }: DipPinGraphicProps) {
  const kind = pin.kind ?? "input";
  const pinY = dipPinY(pin);
  const bodyX = side === "left" ? 0 : bodyWidth;
  const wireX = side === "left" ? -DIP_PIN_LENGTH : bodyWidth + DIP_PIN_LENGTH;
  const opts = context.pinConfig.get(pin.name) ?? {};
  const openCollector = (pin.openCollector ?? false) || (opts.openCollector ?? false);
  const value = pinValue(context, pin);

  return (
    <g>
      {kind === "output" ? (
        <OutputPinLine
          bodyX={bodyX}
          bodyY={pinY}
          orientation={side}
          length={DIP_PIN_LENGTH}
          inverted={opts.inverted ?? false}
          openCollector={openCollector}
          terminated={opts.terminated ?? false}
          value={value}
          mode={mode}
        />
      ) : kind === "bidirectional" ? (
        <BidirectionalPinLine
          x1={bodyX}
          y1={pinY}
          x2={wireX}
          y2={pinY}
          orientation={side}
          inverted={opts.inverted ?? false}
          openCollector={openCollector}
          terminated={opts.terminated ?? false}
          value={value}
          mode={mode}
        />
      ) : (
        <InputPinLine
          wireX={wireX}
          wireY={pinY}
          orientation={side}
          length={DIP_PIN_LENGTH}
          inverted={opts.inverted ?? false}
          terminated={opts.terminated ?? false}
          value={value}
          mode={mode}
        />
      )}
      <text
        x={side === "left" ? PIN_LABEL_INSET : bodyWidth - PIN_LABEL_INSET}
        y={pinY + 3}
        fill="white"
        fontSize={PIN_LABEL_FONT_SIZE}
        fontFamily="monospace"
        textAnchor={side === "left" ? "start" : "end"}
      >
        {pin.name}
      </text>
    </g>
  );
}

export function DipPackage({ x, y, mode, context, table, label, sublabel, children }: DipPackageProps) {
  const width = dipBodyWidth(table);
  const height = dipBodyHeight(table);
  // The part number sits alone in the middle, or moves up to make room for
  // a sublabel (y = 8) or for run-mode extras drawn by the device.
  const hasSublabel = sublabel !== undefined;
  const hasExtras = hasSublabel || children !== undefined;
  const labelY = hasSublabel ? -4 : hasExtras ? -8 : 0;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {table.left.map((pin) => (
        <DipPinGraphic key={pin.name} pin={pin} side="left" bodyWidth={width} context={context} mode={mode} />
      ))}
      {table.right.map((pin) => (
        <DipPinGraphic key={pin.name} pin={pin} side="right" bodyWidth={width} context={context} mode={mode} />
      ))}

      <rect x={0} y={-height / 2} width={width} height={height} fill="transparent" stroke="white" strokeWidth={2} />
      <path
        d={`M ${width / 2 - 6} ${-height / 2} A 6 6 0 0 0 ${width / 2 + 6} ${-height / 2}`}
        fill="none"
        stroke="white"
        strokeWidth={2}
      />

      <text x={width / 2} y={labelY} fill="white" fontSize={hasExtras ? 7 : 8} fontFamily="monospace" textAnchor="middle">
        {label}
      </text>
      {hasSublabel && (
        <text x={width / 2} y={8} fill="white" fontSize={5} fontFamily="monospace" textAnchor="middle" opacity={0.7}>
          {sublabel}
        </text>
      )}
      {children}
    </g>
  );
}
