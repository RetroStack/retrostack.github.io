import { Metadata } from "next";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as ImportView } from "@/tools/chiptune/views/import/Page";

export const metadata: Metadata = {
  title: "Import Song - RetroStack",
  description: "Open a Chiptune Studio song file, or a song someone shared with you as a link.",
};

export default function ChiptuneImportPage() {
  return (
    <ErrorBoundary title="Import Error" message="The import encountered an error. Please try again.">
      <ChiptuneToolWrapper>
        <ImportView />
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
