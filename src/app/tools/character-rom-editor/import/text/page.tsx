import { Metadata } from "next";
import { Suspense } from "react";
import { Page as TextImportView } from "@/tools/character-editor/views/import/text/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Import from Code - Character ROM Editor",
  description: "Import character sets from pasted byte arrays in C, JavaScript, or Assembly format.",
};

export default function TextImportPage() {
  return (
    <CharacterEditorToolWrapper>
      <Suspense fallback={null}>
        <TextImportView />
      </Suspense>
    </CharacterEditorToolWrapper>
  );
}
