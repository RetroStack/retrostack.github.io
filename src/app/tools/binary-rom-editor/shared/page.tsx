import { Metadata } from "next";
import { Suspense } from "react";
import { SharedBinaryView } from "./SharedBinaryView";

export const metadata: Metadata = {
  title: "Shared Binary - RetroStack",
  description: "View shared binary data from a RetroStack share link.",
};

export default function SharedBinaryPage() {
  return (
    <Suspense fallback={null}>
      <SharedBinaryView />
    </Suspense>
  );
}
