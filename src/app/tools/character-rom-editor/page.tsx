import { Metadata } from "next";
import { CharacterEditorLibrary } from "./CharacterEditorLibrary";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";

export const metadata: Metadata = {
  title: "Character ROM Editor - RetroStack",
  description:
    "Design and edit character sets for vintage computer systems. Import, edit, and export character ROMs for C64, Apple II, ZX Spectrum, and more.",
};

export default function CharacterROMEditorPage() {
  return (
    <ErrorBoundary
      title="Library Error"
      message="The character library encountered an error. Please try again."
    >
      <CharacterEditorLibrary />
    </ErrorBoundary>
  );
}
