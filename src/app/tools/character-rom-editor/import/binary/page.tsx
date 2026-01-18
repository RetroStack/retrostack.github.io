import { Metadata } from "next";
import { Suspense } from "react";
import { Page as BinaryImportView } from "@/tools/character-editor/views/import/binary/Page";

export const metadata: Metadata = {
  title: "Import Binary ROM - RetroStack",
  description: "Import binary character ROM files and configure dimensions and format settings.",
};

export default function BinaryImportPage() {
  return (
    <Suspense fallback={null}>
      <BinaryImportView />
    </Suspense>
  );
}
