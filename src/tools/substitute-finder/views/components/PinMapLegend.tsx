/**
 * What the marks on a pin map mean.
 *
 * Only the rows a given drawing actually uses, because a third of results
 * need no work at all and a legend for marks that are not there is noise.
 * HTML rather than SVG: it has to wrap at a phone width and be selectable.
 *
 * @module tools/substitute-finder/views/components/PinMapLegend
 */
import type { DipPinAnnotation, DipPinMark } from "@/core/components/dip/DipPackageView";

const ROW: Record<DipPinMark, { swatch: string; color: string; text: string }> = {
  "tie-gnd": { swatch: "▼", color: "text-retro-violet-text", text: "tie this pin to ground" },
  "tie-vcc": { swatch: "▲", color: "text-retro-violet-text", text: "tie this pin high" },
  cut: { swatch: "✂", color: "text-retro-pink", text: "cut this pin - the name beside it is what the board carries" },
  outside: { swatch: "◯", color: "text-retro-pink", text: "hangs past the socket, wire it by hand" },
};

const ORDER: DipPinMark[] = ["cut", "tie-gnd", "tie-vcc", "outside"];

export function PinMapLegend({ annotations }: { annotations: ReadonlyMap<number, DipPinAnnotation> }) {
  const used = new Set(Array.from(annotations.values(), (a) => a.mark));
  if (used.size === 0) return null;

  return (
    <ul className="mt-2 flex flex-col gap-0.5 text-[11px] text-gray-400">
      {ORDER.filter((mark) => used.has(mark)).map((mark) => (
        <li key={mark} className="flex items-baseline gap-1.5">
          <span className={`${ROW[mark].color} font-mono`} aria-hidden="true">
            {ROW[mark].swatch}
          </span>
          <span>{ROW[mark].text}</span>
        </li>
      ))}
    </ul>
  );
}
