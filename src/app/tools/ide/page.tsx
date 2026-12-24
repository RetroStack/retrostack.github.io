import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as IdeView } from "@/tools/ide/views/Page";

export const metadata: Metadata = {
  title: "Assembly IDE - RetroStack",
  description: "Multi-CPU assembly IDE with built-in emulator and debugger for Z80, 8080, 8085, 6502 and 6800 machines.",
};

export default function IdePage() {
  return (
    <ErrorBoundary subject="the Assembly IDE">
      <IdeView />
    </ErrorBoundary>
  );
}
