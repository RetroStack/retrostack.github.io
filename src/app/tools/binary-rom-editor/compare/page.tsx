/**
 * Binary ROM Editor - Compare Page
 *
 * Server component for comparison metadata.
 *
 * @module app/tools/binary-rom-editor/compare/page
 */

import type { Metadata } from "next";
import { Page as CompareView } from "@/tools/binary-editor/views/compare/Page";
import { BinaryEditorToolWrapper } from "@/tools/binary-editor/components/BinaryEditorToolWrapper";

export const metadata: Metadata = {
  title: "Compare ROMs - Binary ROM Editor - RetroStack",
  description:
    "Compare two binary ROM files side-by-side to find differences. View byte-level changes with highlighting.",
};

export default function ComparePage() {
  return (
    <BinaryEditorToolWrapper>
      <CompareView />
    </BinaryEditorToolWrapper>
  );
}
