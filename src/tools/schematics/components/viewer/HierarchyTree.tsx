"use client";

import { useMemo } from "react";
import type { SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import { selectedSheets, sheetTree } from "@/tools/schematics/lib/viewer/sheetNavigation";

/** KiCad's hierarchy navigator: every sheet instance, those with a selected net or device marked. */
export function HierarchyTree({ instances, netlist }: { instances: SheetInstance[]; netlist: SchNetlist }) {
  const sheetPath = useViewer((state) => state.sheetPath);
  const showSheet = useViewer((state) => state.showSheet);
  const selection = useViewer((state) => state.selection);
  const devices = useViewer((state) => state.devices);
  const tree = useMemo(() => sheetTree(instances), [instances]);
  const marked = useMemo(() => selectedSheets(netlist, devices, selection), [netlist, devices, selection]);
  return (
    <nav aria-label="Sheets" className="h-full overflow-auto py-1 text-xs">
      <ul>
        {tree.map((instance) => (
          <li key={instance.path}>
            <button
              type="button"
              onClick={() => showSheet(instance.path)}
              aria-current={instance.path === sheetPath ? "page" : undefined}
              title={`${instance.humanPath} · page ${instance.page} · ${instance.file}`}
              style={{ paddingLeft: `${0.5 + instance.depth * 0.75}rem` }}
              className="flex w-full items-center gap-1.5 py-0.5 pr-2 text-left text-text-secondary hover:bg-retro-grid/30 aria-[current=page]:bg-retro-cyan/20 aria-[current=page]:text-text-primary"
            >
              <span className="min-w-0 flex-1 truncate">{instance.depth === 0 ? "Root" : instance.name}</span>
              {/* Words for the dot, read as part of the sheet's name. A label on a plain span is not something every screen reader reads. */}
              {marked.has(instance.path) && (
                <>
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-retro-pink" />
                  <span className="sr-only">, has the selected net</span>
                </>
              )}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
