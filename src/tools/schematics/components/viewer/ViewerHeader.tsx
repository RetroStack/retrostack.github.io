import Link from "next/link";
import type { ReactNode } from "react";
import { SCHEMATICS_PATH } from "@/tools/schematics/lib/library/projectItems";

/**
 * Top bar of the viewer: back to the project list, the project title, and view controls.
 * The title is not a heading, as ToolLayout gives the page its h1. Below lg the bar
 * wraps, so the controls take rows of their own.
 */
export function ViewerHeader({ title, revision, children }: { title: string; revision?: string; children?: ReactNode }) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-retro-grid/50 bg-retro-navy px-3 py-2 lg:h-11 lg:flex-nowrap lg:py-0">
      <Link href={SCHEMATICS_PATH} className="shrink-0 text-sm text-text-muted hover:text-text-primary">
        ← Projects
      </Link>
      <p className="min-w-0 truncate text-sm font-medium text-text-primary">
        {title}
        {revision && <span className="ml-2 text-text-muted">Rev {revision}</span>}
      </p>
      <div className="flex w-full flex-wrap items-center gap-2 lg:ml-auto lg:w-auto lg:flex-nowrap">{children}</div>
    </header>
  );
}
