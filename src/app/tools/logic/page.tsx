import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as LogicView } from "@/tools/logic/views/Page";

export const metadata: Metadata = {
  title: "Logic Simulator - RetroStack",
  description: "Draw and simulate digital logic schematics with gates, flip-flops, 74xx parts, displays and a digital analyzer.",
};

export default function LogicPage() {
  return (
    <ErrorBoundary subject="the Logic Simulator">
      <LogicView />
    </ErrorBoundary>
  );
}
