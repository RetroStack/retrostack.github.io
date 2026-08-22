"use client";

/**
 * Client-side ToolPageWrapper binding for the character editor.
 *
 * ToolPageWrapper is a client component and characterEditorConfig carries
 * function properties (databaseHandlers). A server route page therefore cannot
 * pass the config to it - React has to serialize props across that boundary and
 * functions are not serializable, which fails the static export at prerender.
 *
 * Importing the config from inside a client module keeps it entirely in the
 * client bundle, so nothing crosses the boundary and route pages stay server
 * components able to export `metadata`.
 */

import { ReactNode } from "react";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export function CharacterEditorToolWrapper({ children }: { children: ReactNode }) {
  return <ToolPageWrapper config={characterEditorConfig}>{children}</ToolPageWrapper>;
}
