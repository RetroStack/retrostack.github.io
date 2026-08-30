/**
 * The Disk Defragmenter window.
 *
 * Chrome only: the title bar, the caption, the button row and the status
 * line. The cluster map itself is a child, so this file has no idea a canvas
 * exists and can be rendered in a test without one.
 *
 * @module core/screensaver/components/DefragWindow
 */
"use client";

import type { ReactNode } from "react";
import { DefragProgress } from "@/core/screensaver/components/DefragProgress";
import { Win95Button } from "@/core/screensaver/components/Win95Button";
import { WINDOW_WIDTH_PX } from "@/core/screensaver/lib/constants";
import { WIN95 } from "@/core/screensaver/lib/palette";
import type { DefragPhase } from "@/core/screensaver/lib/types";

/** What the status line says while the head is doing each thing. */
const PHASE_CAPTIONS: Record<DefragPhase, string> = {
  scanning: "Reading drive",
  seeking: "Moving data",
  reading: "Reading drive",
  writing: "Writing drive",
  done: "Defragmentation of drive",
};

export interface DefragWindowProps {
  driveLetter: string;
  percent: number;
  phase: DefragPhase;
  paused: boolean;
  onPauseToggle: () => void;
  onLegend: () => void;
  onClose: () => void;
  /** The cluster map. */
  children: ReactNode;
}

export function DefragWindow({
  driveLetter,
  percent,
  phase,
  paused,
  onPauseToggle,
  onLegend,
  onClose,
  children,
}: DefragWindowProps) {
  const title = `Defragmenting Drive ${driveLetter}`;
  const status =
    phase === "done"
      ? `Defragmentation of drive ${driveLetter} is complete.`
      : `${PHASE_CAPTIONS[phase]} ${driveLetter} ...`;

  return (
    <div
      className="win95 win95-raised flex flex-col p-[3px]"
      style={{ backgroundColor: WIN95.face, width: WINDOW_WIDTH_PX }}
    >
      {/* Title bar */}
      <div className="win95-caption flex items-center justify-between px-1 py-[2px]">
        <span className="font-bold" style={{ color: WIN95.captionText }}>
          {title}
        </span>
        <div className="flex items-center gap-[2px]">
          {/* Minimise and maximise are inert: this is a screensaver, and a
              working minimise would just hide the thing the user is watching.
              They are present because their absence is the first thing that
              reads as wrong. */}
          <Win95Button
            className="!min-w-0 h-[14px] w-[16px] !px-0 !py-0 leading-none"
            aria-hidden="true"
            tabIndex={-1}
            disabled
          >
            _
          </Win95Button>
          <Win95Button
            className="!min-w-0 h-[14px] w-[16px] !px-0 !py-0 leading-none"
            aria-hidden="true"
            tabIndex={-1}
            disabled
          >
            □
          </Win95Button>
          <Win95Button
            className="!min-w-0 h-[14px] w-[16px] !px-0 !py-0 leading-none"
            onClick={onClose}
            aria-label="Close screensaver"
          >
            ✕
          </Win95Button>
        </div>
      </div>

      {/* Client area: the cluster map */}
      <div className="win95-sunken mt-[3px] flex-1 overflow-hidden bg-white">{children}</div>

      {/* Status and progress */}
      <div className="px-1 pt-2">
        <p className="win95 m-0 mb-1 truncate">{status}</p>
        <DefragProgress percent={percent} />
      </div>

      {/* Button row */}
      <div className="flex justify-center gap-2 px-1 py-3">
        <Win95Button onClick={onClose}>Stop</Win95Button>
        <Win95Button onClick={onPauseToggle}>{paused ? "Resume" : "Pause"}</Win95Button>
        <Win95Button onClick={onLegend}>Legend</Win95Button>
      </div>
    </div>
  );
}
