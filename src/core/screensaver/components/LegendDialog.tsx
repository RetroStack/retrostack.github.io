/**
 * The Legend dialog.
 *
 * A small Win95 dialog listing what each block colour means, opened from the
 * Legend button. Renders inside the screensaver overlay rather than through a
 * portal - it belongs to the fake desktop, not to the page.
 *
 * @module core/screensaver/components/LegendDialog
 */
"use client";

import { Win95Button } from "@/core/screensaver/components/Win95Button";
import { BAD_CLUSTER_CROSS, CLUSTER_STYLES, LEGEND_ENTRIES, WIN95 } from "@/core/screensaver/lib/palette";
import { CLUSTER_BAD } from "@/core/screensaver/lib/types";

export interface LegendDialogProps {
  onClose: () => void;
}

export function LegendDialog({ onClose }: LegendDialogProps) {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{ backgroundColor: "rgba(0,0,0,0.25)" }}
    >
      <div
        className="win95 win95-raised w-[260px] p-[3px]"
        style={{ backgroundColor: WIN95.face }}
        role="dialog"
        aria-modal="true"
        aria-label="Legend"
      >
        <div className="win95-caption flex items-center px-1 py-[2px]">
          <span className="font-bold" style={{ color: WIN95.captionText }}>
            Legend
          </span>
        </div>

        <ul className="m-0 list-none space-y-[6px] p-3">
          {LEGEND_ENTRIES.map((entry) => {
            const style = CLUSTER_STYLES[entry.state];
            return (
              <li key={entry.state} className="flex items-center gap-2">
                <span
                  className="win95-sunken inline-block h-[12px] w-[12px] shrink-0"
                  style={{
                    backgroundColor: style.fill,
                    // The damaged swatch keeps its cross so the legend shows
                    // the same mark the map draws.
                    backgroundImage:
                      entry.state === CLUSTER_BAD
                        ? `linear-gradient(45deg, transparent 45%, ${BAD_CLUSTER_CROSS} 45% 55%, transparent 55%)`
                        : undefined,
                  }}
                  aria-hidden="true"
                />
                <span>{entry.label}</span>
              </li>
            );
          })}
        </ul>

        <div className="flex justify-center pb-3">
          <Win95Button onClick={onClose} autoFocus>
            OK
          </Win95Button>
        </div>
      </div>
    </div>
  );
}
