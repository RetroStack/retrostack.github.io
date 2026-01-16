import { Suspense } from "react";
import { ExportView } from "./ExportView";

export const metadata = {
  title: "Export Binary ROM | RetroStack",
  description: "Export binary ROM data in various formats including Intel HEX, S-Record, C array, and assembly.",
};

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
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
        <p className="text-gray-400">Loading export options...</p>
      </div>
    </div>
  );
}

export default function ExportPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <ExportView />
    </Suspense>
  );
}
