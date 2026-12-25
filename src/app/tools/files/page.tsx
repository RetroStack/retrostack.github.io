import { Metadata } from "next";
import { Page as FilesView } from "@/tools/files/views/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";

export const metadata: Metadata = {
  title: "Files",
  description:
    "Browse, search, download and organize every document the RetroStack tools have saved.",
};

export default function FilesPage() {
  return (
    <ErrorBoundary subject="the file browser">
      <FilesView />
    </ErrorBoundary>
  );
}
