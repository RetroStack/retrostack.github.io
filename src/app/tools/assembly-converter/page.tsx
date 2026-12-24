import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as AssemblyConverterView } from "@/tools/ide/views/assembly-converter/Page";

export const metadata: Metadata = {
  title: "Assembly Converter - RetroStack",
  description: "Convert assembly source between CPU syntax conventions without changing the program logic.",
};

export default function AssemblyConverterPage() {
  return (
    <ErrorBoundary subject="the Assembly Converter">
      <AssemblyConverterView />
    </ErrorBoundary>
  );
}
