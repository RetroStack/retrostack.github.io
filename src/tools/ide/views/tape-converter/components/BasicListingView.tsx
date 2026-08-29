"use client";

import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";

import { copyToClipboard } from "@/tools/ide/lib/clipboard";
export default function BasicListingView() {
  const listing = useTapeConverterStore((s) => s.basicListing);
  const variant = useTapeConverterStore((s) => s.basicVariant);

  if (!listing) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-text-muted">
          Detected: <span className="text-status-info">{variant}</span>
        </span>
        <button
          className="text-xs px-2 py-0.5 rounded border border-retro-grid/50 hover:bg-retro-purple/30"
          onClick={() => {
            void copyToClipboard(listing, "Listing copied");
          }}
        >
          Copy
        </button>
      </div>
      <pre
        className="font-mono text-xs leading-5 overflow-auto rounded p-3 max-h-[500px]"
        style={{ background: "var(--retro-dark)", color: "var(--status-ok)" }}
      >
        {listing}
      </pre>
    </div>
  );
}
