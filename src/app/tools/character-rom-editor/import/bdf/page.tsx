import { Metadata } from "next";
import { Suspense } from "react";
import { BdfImportView } from "./BdfImportView";

export const metadata: Metadata = {
  title: "Import BDF Font - RetroStack",
  description: "Import character sets from X11 Bitmap Distribution Format (BDF) font files.",
};

export default function BdfImportPage() {
  return (
    <Suspense fallback={null}>
      <BdfImportView />
    </Suspense>
  );
}
