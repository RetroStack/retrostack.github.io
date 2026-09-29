"use client";

import { useMemo } from "react";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import type { BoardLayer } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { uiLayerOrder } from "@/tools/schematics/lib/kicad/board/boardLayers";
import { toCss } from "@/tools/schematics/lib/render/core/color";
import { boardLayerColor } from "@/tools/schematics/lib/render/theme/defaultTheme";
import { useViewer } from "@/tools/schematics/hooks/useViewer";

/** pcbnew's layer list: KiCad's colour swatch and a visibility switch per layer. */
export function LayerPanel({ layers }: { layers: BoardLayer[] }) {
  const hiddenLayers = useViewer((state) => state.hiddenLayers);
  const toggleLayer = useViewer((state) => state.toggleLayer);
  const ordered = useMemo(() => uiLayerOrder(layers), [layers]);
  return (
    <ul aria-label="Layers" className="h-full overflow-auto py-1 text-xs">
      {ordered.map((layer) => {
        const color = boardLayerColor(layer.name);
        return (
          <li key={layer.name}>
            <label className="flex cursor-pointer items-center gap-2 px-2 py-0.5 text-text-secondary hover:bg-retro-grid/30" title={layer.name}>
              <ToggleSwitch checked={!hiddenLayers.has(layer.name)} onChange={() => toggleLayer(layer.name)} aria-label={layer.userName ?? layer.name} />
              <span aria-hidden className="size-3 shrink-0 rounded-sm border border-retro-grid" style={{ background: color ? toCss(color) : "transparent" }} />
              <span className="truncate">{layer.userName ?? layer.name}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
