import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as TapeConverterView } from "@/tools/ide/views/tape-converter/Page";

export const metadata: Metadata = {
  title: "Tape Converter - RetroStack",
  description: "Convert between retro computer cassette tape formats and encodings.",
};

export default function TapeConverterPage() {
  return (
    <ErrorBoundary subject="the Tape Converter">
      <TapeConverterView />
    </ErrorBoundary>
  );
}
