import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ImportHubView } from "@/tools/character-editor/views/import/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Import Character Set - Character ROM Editor",
  description: "Import character sets from binary ROM files, images, fonts, or code.",
};

export default function ImportPage() {
  return (
    <CharacterEditorToolWrapper>
      <Suspense fallback={null}>
        <ImportHubView />
      </Suspense>
    </CharacterEditorToolWrapper>
  );
}
