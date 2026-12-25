import { Metadata } from "next";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as NewSongView } from "@/tools/chiptune/views/new/Page";

export const metadata: Metadata = {
  title: "New Song - Chiptune Studio",
  description: "Start a new chiptune from a template — a simple loop, a beat and bass, or a full band.",
};

export default function NewChiptunePage() {
  return (
    <ErrorBoundary title="New Song Error" message="Could not start a new song. Please try again.">
      <ChiptuneToolWrapper>
        <NewSongView />
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
