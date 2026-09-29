import { useId, type ReactNode } from "react";
import type { Provenance } from "@/tools/schematics/lib/annotations/annotationTypes";
import { toCss } from "@/tools/schematics/lib/render/core/color";
import type { CaptureFile } from "@/tools/schematics/lib/scope/captureTypes";
import { channelColor } from "@/tools/schematics/lib/scope/channelColors";
import { DIVISIONS_X, DIVISIONS_Y, layoutScreen } from "@/tools/schematics/lib/scope/screenLayout";
import { formatSi } from "@/tools/schematics/lib/scope/units";

const channelCss = (name: string) => toCss(channelColor(name));

/** Screen pixels per division in the drawing's own coordinates. */
const DIV = 50;
const W = DIVISIONS_X * DIV;
const H = DIVISIONS_Y * DIV;

function Graticule() {
  const lines: ReactNode[] = [];
  for (let i = 1; i < DIVISIONS_X; i++) lines.push(<line key={`x${i}`} x1={i * DIV} y1={0} x2={i * DIV} y2={H} />);
  for (let i = 1; i < DIVISIONS_Y; i++) lines.push(<line key={`y${i}`} x1={0} y1={i * DIV} x2={W} y2={i * DIV} />);
  const ticks: ReactNode[] = [];
  for (let i = 1; i < DIVISIONS_X * 5; i++) ticks.push(<line key={`tx${i}`} x1={i * (DIV / 5)} y1={H / 2 - 3} x2={i * (DIV / 5)} y2={H / 2 + 3} />);
  for (let i = 1; i < DIVISIONS_Y * 5; i++) ticks.push(<line key={`ty${i}`} x1={W / 2 - 3} y1={i * (DIV / 5)} x2={W / 2 + 3} y2={i * (DIV / 5)} />);
  return (
    <g stroke="#6b6b6b" strokeWidth={1}>
      <g strokeDasharray="1 4">{lines}</g>
      {ticks}
      <rect x={0.5} y={0.5} width={W - 1} height={H - 1} fill="none" />
    </g>
  );
}

/**
 * A capture drawn like the SDS1104X-E's screen: black, a dotted 14 × 8 graticule,
 * channel colours, ground markers, the trigger point, and readouts from the file.
 * Synthetic data carries a badge on the screen itself.
 */
export function ScopeScreen({ capture, provenance, title, labels = {} }: { capture: CaptureFile; provenance: Provenance; title: string; labels?: Record<string, ReactNode> }) {
  const clipId = useId();
  const layout = layoutScreen(capture);
  const model = capture.instrument ? [capture.instrument.vendor, capture.instrument.model].filter(Boolean).join(" ") : undefined;
  return (
    <figure className="overflow-hidden rounded border border-neutral-700 bg-black font-mono text-[10px] leading-4 text-neutral-300">
      <div className="flex gap-3 px-2 py-0.5">
        {model && <span className="text-neutral-400">{model}</span>}
        <span>{formatSi(layout.secondsPerDiv, "s")}/div</span>
        <span>{formatSi(1 / capture.sampleInterval, "Sa/s")}</span>
        <span>{formatSi(capture.recordLength, "pts")}</span>
      </div>
      <svg viewBox={`-12 -10 ${W + 14} ${H + 12}`} role="img" aria-label={`Oscilloscope capture: ${title}`} className="block w-full">
        <clipPath id={clipId}>
          <rect x={0} y={0} width={W} height={H} />
        </clipPath>
        <Graticule />
        <g clipPath={`url(#${clipId})`}>
          <g transform={`scale(${DIV})`}>
            {layout.channels.map(({ channel, path, filled }) => (
              <path
                key={channel.name}
                d={path}
                fill={filled ? channelCss(channel.name) : "none"}
                fillOpacity={filled ? 0.85 : undefined}
                stroke={channelCss(channel.name)}
                strokeWidth={1.2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        </g>
        {layout.channels.map(({ channel, groundY }) => {
          const y = Math.min(H - 5, Math.max(5, groundY * DIV));
          return (
            <g key={channel.name} fill={channelCss(channel.name)}>
              <path d={`M-12 ${y - 5}h8l4 5l-4 5h-8z`} />
              <text x={-8} y={y + 3.5} fontSize={9} fill="#000">
                {channel.name.slice(1)}
              </text>
            </g>
          );
        })}
        {layout.triggerX !== undefined && (
          <g fill="#ff9f1a">
            <path d={`M${layout.triggerX * DIV - 5} -10h10v5l-5 5l-5 -5z`} />
            <text x={layout.triggerX * DIV - 2.5} y={-3} fontSize={7} fill="#000">
              T
            </text>
          </g>
        )}
        {provenance === "synthetic" && (
          <g>
            <rect x={W / 2 - 150} y={8} width={300} height={20} rx={3} fill="#78350f" fillOpacity={0.9} />
            <text x={W / 2} y={22} fontSize={12} fill="#fde68a" textAnchor="middle">
              Simulated example — not a measurement
            </text>
          </g>
        )}
      </svg>
      <div className="flex flex-col gap-0.5 px-2 py-1">
        {layout.channels.map(({ channel, voltsPerDiv, offset, autoScaled }) => (
          <div key={channel.name} className="flex flex-wrap items-baseline gap-x-2">
            <span className="rounded-sm px-1 font-semibold text-black" style={{ background: channelCss(channel.name) }}>
              {channel.name}
            </span>
            <span>
              {formatSi(voltsPerDiv, channel.unit)}/div{autoScaled && " (fitted)"}
            </span>
            {offset !== 0 && !autoScaled && <span className="text-neutral-500">offset {formatSi(offset, channel.unit)}</span>}
            {labels[channel.name] && <span className="text-neutral-200">→ {labels[channel.name]}</span>}
          </div>
        ))}
        {provenance === "measured" && <span className="text-emerald-400">Measured{model && ` on ${model}`}</span>}
      </div>
    </figure>
  );
}
