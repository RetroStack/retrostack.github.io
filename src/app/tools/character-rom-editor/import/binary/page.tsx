import { Metadata } from "next";
import { Suspense } from "react";
import { Page as BinaryImportView } from "@/tools/character-editor/views/import/binary/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Import Binary ROM - Character ROM Editor",
  description: "Import binary character ROM files and configure dimensions and format settings.",
};

export default function BinaryImportPage() {
  return (
    <CharacterEditorToolWrapper>
      <Suspense fallback={null}>
        <BinaryImportView />
      </Suspense>
    </CharacterEditorToolWrapper>
  );
}
