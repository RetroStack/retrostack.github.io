import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as DiskConverterView } from "@/tools/ide/views/disk-converter/Page";

export const metadata: Metadata = {
  title: "Disk Converter - RetroStack",
  description: "Convert between retro floppy disk image formats.",
};

export default function DiskConverterPage() {
  return (
    <ErrorBoundary subject="the Disk Converter">
      <DiskConverterView />
    </ErrorBoundary>
  );
}
