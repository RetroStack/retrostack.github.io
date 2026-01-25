/**
 * Binary ROM Editor - Compare Page
 *
 * Server component for comparison metadata.
 *
 * @module app/tools/binary-rom-editor/compare/page
 */

import type { Metadata } from "next";
import { Page as CompareView } from "@/tools/binary-editor/views/compare/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Compare ROMs - Binary ROM Editor | RetroStack",
  description:
    "Compare two binary ROM files side-by-side to find differences. View byte-level changes with highlighting.",
};

export default function ComparePage() {
  return (
    <ToolPageWrapper config={binaryEditorConfig}>
      <CompareView />
    </ToolPageWrapper>
  );
}
