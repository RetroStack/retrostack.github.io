"use client";

/**
 * Client-side ToolPageWrapper binding for the binary editor.
 *
 * ToolPageWrapper is a client component and binaryEditorConfig carries function
 * properties (databaseHandlers). A server route page therefore cannot pass the
 * config to it - React has to serialize props across that boundary and
 * functions are not serializable, which fails the static export at prerender.
 *
 * Importing the config from inside a client module keeps it entirely in the
 * client bundle, so nothing crosses the boundary and route pages stay server
 * components able to export `metadata`.
 */

import { ReactNode } from "react";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";

export function BinaryEditorToolWrapper({ children }: { children: ReactNode }) {
  return <ToolPageWrapper config={binaryEditorConfig}>{children}</ToolPageWrapper>;
}
