import { Metadata } from "next";
import { BinaryEditorLibraryPage } from "./BinaryEditorLibraryPage";

export const metadata: Metadata = {
  title: "Binary ROM Editor - RetroStack",
  description:
    "View and edit ROM files with hex editing, pattern search, checksum verification, and diff comparison. Integrates with Character ROM Editor for character data.",
};

export default function BinaryROMEditorPage() {
  return <BinaryEditorLibraryPage />;
}
