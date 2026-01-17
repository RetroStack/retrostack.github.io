import { Metadata } from "next";
import { Suspense } from "react";
import { ImageImportView } from "./ImageImportView";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";

export const metadata: Metadata = {
  title: "Import from Image - RetroStack",
  description: "Extract character sets from PNG images with character grids.",
};

export default function ImageImportPage() {
  return (
    <ErrorBoundary
      title="Import Error"
      message="The image import encountered an error. Please try again."
    >
      <Suspense fallback={null}>
        <ImageImportView />
      </Suspense>
    </ErrorBoundary>
  );
}
