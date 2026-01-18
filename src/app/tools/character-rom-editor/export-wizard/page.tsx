import { Metadata } from "next";
import { Suspense } from "react";
import { ExportWizardView } from "./ExportWizardView";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";

export const metadata: Metadata = {
  title: "Export Wizard - RetroStack",
  description: "Export character sets in various formats including binary ROM, source code, PNG, and more.",
};

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-gray-400">Loading export wizard...</span>
      </div>
    </div>
  );
}

export default function ExportWizardPage() {
  return (
    <ErrorBoundary
      title="Export Error"
      message="The export wizard encountered an error. Please try again."
    >
      <Suspense fallback={<LoadingFallback />}>
        <ExportWizardView />
      </Suspense>
    </ErrorBoundary>
  );
}
