"use client";

import { useState } from "react";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import { toCss } from "@/tools/schematics/lib/render/core/color";
import { MARK_STYLES, marksByState, type MarkState } from "@/tools/schematics/lib/viewer/partMarks";

/** States whose parts are listed by name: the ones to act on. */
const LISTED: readonly MarkState[] = ["suspect", "undecided"];

const BUTTON =
  "touch-target-auto rounded px-1.5 text-text-muted hover:bg-retro-grid/30 hover:text-text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text-primary";

/**
 * The diagnosis a link carried, over the top left of a pane: each state present with its colour and
 * count, the suspect and undecided parts by name (a click selects one in both views), Hide and Clear.
 * The swatches are literal colours, as the marks on the canvas; the chrome takes tokens.
 */
export function MarkLegend() {
  const marks = useViewer((state) => state.marks);
  const setMarks = useViewer((state) => state.setMarks);
  const pickDevice = useViewer((state) => state.pickDevice);
  const [hidden, setHidden] = useState(false);
  if (marks.size === 0) return null;
  const byState = Object.entries(marksByState(marks)) as [MarkState, string[]][];
  if (hidden) {
    const first = byState[0]!;
    return (
      <button type="button" onClick={() => setHidden(false)} className={`absolute left-2 top-2 z-10 border border-retro-grid/50 bg-retro-navy text-xs ${BUTTON}`}>
        Diagnosis · {first[1].length} {MARK_STYLES[first[0]].label.toLowerCase()}
      </button>
    );
  }
  return (
    <section aria-label="Diagnosis" className="absolute left-2 top-2 z-10 max-w-64 rounded border border-retro-grid/50 bg-retro-navy p-2 text-xs text-text-primary">
      <ul className="space-y-1">
        {byState.map(([state, refs]) => {
          const { stroke, fill } = MARK_STYLES[state].board;
          return (
            <li key={state}>
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-sm border-2" style={{ borderColor: toCss(stroke), backgroundColor: toCss(fill) }} />
                <span className="flex-1">{MARK_STYLES[state].label}</span>
                <span className="tabular-nums text-text-muted">{refs.length}</span>
              </div>
              {LISTED.includes(state) && (
                <div className="ml-5 flex flex-wrap gap-x-1">
                  {refs.map((ref) => (
                    <button key={ref} type="button" onClick={() => pickDevice("schematic", ref, "replace", "external")} className={BUTTON}>
                      {ref}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex justify-end gap-1 border-t border-retro-grid/50 pt-1">
        <button type="button" onClick={() => setHidden(true)} className={BUTTON}>
          Hide
        </button>
        <button type="button" onClick={() => setMarks(new Map())} className={BUTTON}>
          Clear
        </button>
      </div>
    </section>
  );
}
