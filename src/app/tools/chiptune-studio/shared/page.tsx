import { Metadata } from "next";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as SharedView } from "@/tools/chiptune/views/shared/Page";

export const metadata: Metadata = {
  title: "Shared Song - Chiptune Studio",
  description: "Open a Chiptune Studio song someone shared with you. The whole song travels in the link.",
};

export default function ChiptuneSharedPage() {
  return (
    <ErrorBoundary title="Shared Song Error" message="That shared song could not be opened.">
      <ChiptuneToolWrapper>
        <SharedView />
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
