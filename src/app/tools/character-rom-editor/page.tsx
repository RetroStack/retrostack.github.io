import { Metadata } from "next";
import { Page as CharacterEditorLibrary } from "@/tools/character-editor/views/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Character ROM Editor - RetroStack",
  description:
    "Design and edit character sets for vintage computer systems. Import, edit, and export character ROMs for C64, Apple II, ZX Spectrum, and more.",
};

export default function CharacterROMEditorPage() {
  return (
    <ErrorBoundary title="Library Error" message="The character library encountered an error. Please try again.">
      <ToolPageWrapper config={characterEditorConfig}>
        <CharacterEditorLibrary />
      </ToolPageWrapper>
    </ErrorBoundary>
  );
}
