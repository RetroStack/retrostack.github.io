import { Metadata } from "next";
import { Suspense } from "react";
import { Page as PsfImportView } from "@/tools/character-editor/views/import/psf/Page";

export const metadata: Metadata = {
  title: "Import PSF Font - RetroStack",
  description: "Import character sets from Linux PC Screen Font (PSF) files.",
};

export default function PsfImportPage() {
  return (
    <Suspense fallback={null}>
      <PsfImportView />
    </Suspense>
  );
}
