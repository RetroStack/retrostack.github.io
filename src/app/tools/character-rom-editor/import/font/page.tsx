import { Metadata } from "next";
import { Suspense } from "react";
import { Page as FontImportView } from "@/tools/character-editor/views/import/font/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Import from Font - Character ROM Editor",
  description: "Rasterize character sets from TTF, OTF, or WOFF font files.",
};

export default function FontImportPage() {
  return (
    <CharacterEditorToolWrapper>
      <Suspense fallback={null}>
        <FontImportView />
      </Suspense>
    </CharacterEditorToolWrapper>
  );
}
