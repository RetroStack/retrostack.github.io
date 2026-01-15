import { Metadata } from "next";
import { Suspense } from "react";
import { ImportHubView } from "./ImportHubView";

export const metadata: Metadata = {
  title: "Import Binary - RetroStack",
  description: "Import binary data from various formats including Intel HEX, S-Record, C arrays, and assembly.",
};

export default function ImportPage() {
  return (
    <Suspense fallback={null}>
      <ImportHubView />
    </Suspense>
  );
}
