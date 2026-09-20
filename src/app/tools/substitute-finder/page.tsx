import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as SubstituteFinderView } from "@/tools/substitute-finder/views/Page";

export const metadata: Metadata = {
  title: "Substitution Finder - RetroStack",
  description:
    "Find what else fits a vintage IC socket: drop-in replacements, bigger ROMs with their extra address lines tied off, and what has to be cut and rewired.",
};

export default function SubstituteFinderPage() {
  return (
    <ErrorBoundary>
      <SubstituteFinderView />
    </ErrorBoundary>
  );
}
