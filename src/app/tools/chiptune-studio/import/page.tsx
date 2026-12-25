import { Metadata } from "next";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as ImportView } from "@/tools/chiptune/views/import/Page";

export const metadata: Metadata = {
  title: "Import Song - Chiptune Studio",
  description: "Open a Chiptune Studio song file, or a song someone shared with you as a link.",
};

export default function ChiptuneImportPage() {
  return (
    <ErrorBoundary subject="the import">
      <ChiptuneToolWrapper>
        <ImportView />
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
