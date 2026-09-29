import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as ProjectLibrary } from "@/tools/schematics/views/Page";

export const metadata: Metadata = {
  title: "KiCad Viewer - RetroStack",
  description: "Read-only KiCad schematics and PCBs side by side, cross-probed: the TRS-80 Model I boards, and your own projects imported in the browser.",
};

export default function SchematicsPage() {
  return (
    <ErrorBoundary title="Library Error" message="The project library encountered an error. Please try again.">
      <ProjectLibrary />
    </ErrorBoundary>
  );
}
