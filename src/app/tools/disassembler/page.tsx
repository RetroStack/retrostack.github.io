import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as DisassemblerView } from "@/tools/ide/views/disassembler/Page";

export const metadata: Metadata = {
  title: "Disassembler - RetroStack",
  description: "Disassemble binary files for retro CPUs with syntax-aware export.",
};

export default function DisassemblerPage() {
  return (
    <ErrorBoundary subject="the Disassembler">
      <DisassemblerView />
    </ErrorBoundary>
  );
}
