"use client";

import { Fragment } from "react";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import { sheetTrail } from "@/tools/schematics/lib/viewer/sheetNavigation";

/** The path from the root to the sheet on screen; each ancestor is a link up. */
export function SheetBreadcrumb({ instances }: { instances: SheetInstance[] }) {
  const sheetPath = useViewer((state) => state.sheetPath);
  const showSheet = useViewer((state) => state.showSheet);
  const trail = sheetTrail(instances, sheetPath);
  return (
    <nav aria-label="Sheet path" className="flex min-w-0 items-center gap-1 truncate">
      {trail.map((instance, i) => (
        <Fragment key={instance.path}>
          {i > 0 && <span className="text-text-muted">›</span>}
          {i === trail.length - 1 ? (
            <span aria-current="page" title={instance.file} className="truncate text-text-primary">
              {i === 0 ? "Root" : instance.name}
            </span>
          ) : (
            <button type="button" onClick={() => showSheet(instance.path)} className="shrink-0 text-text-muted hover:text-text-primary">
              {i === 0 ? "Root" : instance.name}
            </button>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
