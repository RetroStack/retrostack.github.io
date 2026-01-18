import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ImportHubView } from "@/tools/character-editor/views/import/Page";

export const metadata: Metadata = {
  title: "Import Character Set - RetroStack",
  description: "Import character sets from binary ROM files, images, fonts, or code.",
};

export default function ImportPage() {
  return (
    <Suspense fallback={null}>
      <ImportHubView />
    </Suspense>
  );
}
