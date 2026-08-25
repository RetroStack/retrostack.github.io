import { Metadata } from "next";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as ChiptuneLibrary } from "@/tools/chiptune/views/Page";

export const metadata: Metadata = {
  title: "Chiptune Studio - RetroStack",
  description:
    "Compose 8-bit music in your browser with accurate AY-3-8910 and MOS 6581 SID emulation. Arrange tracks, draw notes, and export to WAV, MIDI or VGM.",
};

export default function ChiptuneStudioPage() {
  return (
    <ErrorBoundary title="Library Error" message="The song library encountered an error. Please try again.">
      <ChiptuneToolWrapper>
        <ChiptuneLibrary />
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
