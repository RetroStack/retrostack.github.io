import { Metadata } from "next";
import { Page as FilesView } from "@/tools/files/views/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";

export const metadata: Metadata = {
  title: "Files - RetroStack",
  description:
    "Browse, search, download and organise every document the RetroStack tools have saved.",
};

export default function FilesPage() {
  return (
    <ErrorBoundary
      title="Files Error"
      message="The file browser encountered an error. Please try again."
    >
      <FilesView />
    </ErrorBoundary>
  );
}
