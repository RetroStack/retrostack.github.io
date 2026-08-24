"use client";

import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import WaveformPreview from "./WaveformPreview";
import HexDumpView from "./HexDumpView";
import BasicListingView from "./BasicListingView";

type TabId = "waveform" | "hex" | "basic";

export default function ContentTabs() {
  const activeTab = useTapeConverterStore((s) => s.activeTab);
  const setActiveTab = useTapeConverterStore((s) => s.setActiveTab);
  const decodedBytes = useTapeConverterStore((s) => s.decodedBytes);
  const basicListing = useTapeConverterStore((s) => s.basicListing);

  const tabs: { id: TabId; label: string; available: boolean }[] = [
    { id: "waveform", label: "Waveform", available: true },
    { id: "hex", label: "Hex Dump", available: !!decodedBytes },
    { id: "basic", label: "BASIC", available: !!basicListing },
  ];

  return (
    <div>
      {/* Tab bar */}
      <div className="flex gap-0 border-b" style={{ borderColor: "#2a2a4a" }}>
        {tabs.filter((t) => t.available).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-mono transition-colors border-b-2 ${
              activeTab === tab.id
                ? "text-blue-400 border-blue-400"
                : "text-gray-500 border-transparent hover:text-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="mt-3">
        {activeTab === "waveform" && <WaveformPreview />}
        {activeTab === "hex" && decodedBytes && <HexDumpView data={decodedBytes} />}
        {activeTab === "basic" && basicListing && <BasicListingView />}
      </div>
    </div>
  );
}
