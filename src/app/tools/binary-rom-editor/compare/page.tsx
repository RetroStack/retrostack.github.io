/**
 * Binary ROM Editor - Compare Page
 *
 * Server component for comparison metadata.
 *
 * @module app/tools/binary-rom-editor/compare/page
 */

import type { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as CompareView } from "@/tools/binary-editor/views/compare/Page";
import { BinaryEditorToolWrapper } from "@/tools/binary-editor/components/BinaryEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Compare ROMs - Binary ROM Editor",
  description:
    "Compare two binary ROM files side-by-side to find differences. View byte-level changes with highlighting.",
};

export default function ComparePage() {
  return (
    <ErrorBoundary subject="the compare view">
      <BinaryEditorToolWrapper>
        {/* The view reads the document to compare from the address. */}
        <Suspense fallback={<RouteFallback />}>
          <CompareView />
        </Suspense>
      </BinaryEditorToolWrapper>
    </ErrorBoundary>
  );
}
