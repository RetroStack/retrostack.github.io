import { Metadata } from "next";
import { Suspense } from "react";
import { Page as PsfImportView } from "@/tools/character-editor/views/import/psf/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Import PSF Font - Character ROM Editor",
  description: "Import character sets from Linux PC Screen Font (PSF) files.",
};

export default function PsfImportPage() {
  return (
    <CharacterEditorToolWrapper>
      <Suspense fallback={null}>
        <PsfImportView />
      </Suspense>
    </CharacterEditorToolWrapper>
  );
}
