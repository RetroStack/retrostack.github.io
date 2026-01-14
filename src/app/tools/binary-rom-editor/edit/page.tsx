import { Metadata } from "next";
import { Suspense } from "react";
import { EditView } from "./EditView";

export const metadata: Metadata = {
  title: "Edit - Binary ROM Editor - RetroStack",
  description: "Edit ROM files with hex editing, pattern search, and checksum verification.",
};

function EditViewLoader() {
  return (
    <div className="min-h-screen bg-retro-dark flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <svg
          className="animate-spin h-8 w-8 text-retro-cyan"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
        <p className="text-gray-400">Loading editor...</p>
      </div>
    </div>
  );
}

export default function BinaryEditorEditPage() {
  return (
    <Suspense fallback={<EditViewLoader />}>
      <EditView />
    </Suspense>
  );
}
