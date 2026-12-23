"use client";

import { useTabList } from "@/core/hooks/useTabList";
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

  const available = tabs.filter((t) => t.available);
  const { tabListProps, getTabProps, getPanelProps } = useTabList({
    tabs: available,
    activeTab,
    onSelect: (id) => setActiveTab(id as TabId),
  });

  return (
    <div>
      {/* Tab bar */}
      <div {...tabListProps} aria-label="Tape content" className="flex gap-0 border-b border-retro-grid/50">
        {available.map((tab) => (
          <button
            key={tab.id}
            {...getTabProps(tab.id)}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-mono transition-colors border-b-2 ${
              activeTab === tab.id
                ? "text-status-info border-blue-400"
                : "text-text-muted border-transparent hover:text-text-secondary"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div {...getPanelProps(activeTab)} className="mt-3">
        {activeTab === "waveform" && <WaveformPreview />}
        {activeTab === "hex" && decodedBytes && <HexDumpView data={decodedBytes} />}
        {activeTab === "basic" && basicListing && <BasicListingView />}
      </div>
    </div>
  );
}
