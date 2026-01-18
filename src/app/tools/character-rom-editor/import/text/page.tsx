import { Metadata } from "next";
import { Suspense } from "react";
import { Page as TextImportView } from "@/tools/character-editor/views/import/text/Page";

export const metadata: Metadata = {
  title: "Import from Code - RetroStack",
  description: "Import character sets from pasted byte arrays in C, JavaScript, or Assembly format.",
};

export default function TextImportPage() {
  return (
    <Suspense fallback={null}>
      <TextImportView />
    </Suspense>
  );
}
