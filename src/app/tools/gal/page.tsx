import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as GalView } from "@/tools/gal/views/Page";

export const metadata: Metadata = {
  title: "GAL Assembler - RetroStack",
  description: "Compile GAL16V8/20V8/22V10/20RA10 logic equations to JEDEC fuse maps, with fuse table, pin table, chip diagram and die-internals views.",
};

export default function GalPage() {
  return (
    <ErrorBoundary subject="the GAL Assembler">
      <GalView />
    </ErrorBoundary>
  );
}
