import { Metadata } from "next";
import { Suspense } from "react";
import { PsfImportView } from "./PsfImportView";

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
