"use client";

import type { ReactNode } from "react";

import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { chiptuneToolConfig } from "@/tools/chiptune/lib/toolConfig";

/**
 * Client binder between the route pages and `ToolPageWrapper`.
 *
 * `ToolPageWrapper` is a client component and `chiptuneToolConfig` carries
 * function properties (`databaseHandlers`). A server route page therefore cannot
 * pass the config to it — React has to serialize props across that boundary and
 * functions are not serializable, which fails the static export at prerender.
 * Importing the config from inside a client module keeps it entirely in the
 * client bundle, so route pages stay server components able to export
 * `metadata`.
 */
export function ChiptuneToolWrapper({ children }: { children: ReactNode }) {
  return <ToolPageWrapper config={chiptuneToolConfig}>{children}</ToolPageWrapper>;
}
