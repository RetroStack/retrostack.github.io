"use client";

import React, { useCallback, useState, useEffect } from "react";
import type { MachineConfig, RomSource } from "@/tools/ide/lib/types/machine-config";
import { hasUserRom, saveUserRom, clearUserRom } from "@/tools/ide/lib/rom-loader";

import { useToastStore } from "@/tools/ide/store/toast-store";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";

interface RomUploadDialogProps {
  config: MachineConfig;
  missingRoms: string[];
  onRomLoaded: (componentId: string, data: Uint8Array) => void;
}

type RomStatus = "loaded" | "missing" | "custom";

interface RomSlotInfo {
  componentId: string;
  description: string;
  optional: boolean;
  status: RomStatus;
  hasFile: boolean;
}

export default function RomUploadDialog({
  config,
  missingRoms,
  onRomLoaded,
}: RomUploadDialogProps) {
  const [romSlots, setRomSlots] = useState<RomSlotInfo[]>([]);
  const [showAll, setShowAll] = useState(false);

  // Build ROM slot info
  useEffect(() => {
    async function checkSlots() {
      const slots: RomSlotInfo[] = [];
      for (const rom of config.roms) {
        // Only the user namespace counts as "custom". Reading any key here labelled every
        // successfully-fetched default ROM as a user upload, forever.
        const hasCustom = await hasUserRom(config.id, rom.componentId);

        const isMissing = missingRoms.includes(rom.componentId);
        const status: RomStatus = isMissing ? "missing" : hasCustom ? "custom" : "loaded";

        slots.push({
          componentId: rom.componentId,
          description: rom.description ?? rom.componentId,
          optional: rom.optional ?? false,
          status,
          hasFile: !!rom.file,
        });
      }
      setRomSlots(slots);
    }
    checkSlots();
  }, [config, missingRoms]);

  const handleFileSelect = useCallback(
    (componentId: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      readFileBytes(file).then(async (data) => {
        try {
          await saveUserRom(config.id, componentId, data);
        } catch (e) {
          // The ROM is still handed to the emulator, but it will not survive a reload.
          useToastStore
            .getState()
            .addToast(
              `${componentId} loaded, but could not be saved for next time: ${
                e instanceof Error ? e.message : String(e)
              }`,
              "error",
            );
        }
        onRomLoaded(componentId, data);
        // Update slot status
        setRomSlots((prev) =>
          prev.map((s) =>
            s.componentId === componentId ? { ...s, status: "custom" as RomStatus } : s
          )
        );
      }, reportFileReadError);
    },
    [config.id, onRomLoaded],
  );

  const handleClearCustom = useCallback(
    async (componentId: string) => {
      // Actually restore the shipped ROM and hand it to the emulator. This used to delete
      // the override and optimistically relabel the slot without re-fetching or telling
      // anyone, so the machine kept running the override until a full page reload.
      let restored: Uint8Array | null = null;
      try {
        restored = await clearUserRom(config, componentId);
      } catch {
        /* reported via slot status below */
      }
      if (restored) onRomLoaded(componentId, restored);
      setRomSlots((prev) =>
        prev.map((s) =>
          s.componentId === componentId
            ? { ...s, status: (restored ? "loaded" : "missing") as RomStatus }
            : s,
        ),
      );
    },
    [config, onRomLoaded],
  );

  const hasMissing = missingRoms.length > 0;
  const slotsToShow = showAll ? romSlots : romSlots.filter((s) => s.status === "missing");

  if (!hasMissing && !showAll) return null;

  const statusLabel = (status: RomStatus) => {
    switch (status) {
      case "loaded": return { text: "Loaded", color: "#4ade80" };
      case "custom": return { text: "Custom", color: "#60a5fa" };
      case "missing": return { text: "Missing", color: "#f87171" };
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
    >
      <div
        style={{
          background: "#1a1a2e",
          border: "1px solid #2a2a4a",
          borderRadius: 8,
          padding: 24,
          maxWidth: 520,
          width: "90%",
          color: "#e0e0e0",
        }}
      >
        <h2
          style={{
            margin: "0 0 8px 0",
            fontSize: 18,
            fontWeight: 600,
            color: "#fff",
          }}
        >
          {hasMissing ? "ROM Files Required" : "ROM Manager"}
        </h2>
        <p
          style={{
            margin: "0 0 16px 0",
            fontSize: 13,
            color: "#999",
          }}
        >
          {hasMissing
            ? "This machine requires ROM files to run. Please provide the following ROM images. They will be saved in your browser for future use."
            : "Manage ROM files for this machine. Upload custom ROMs to replace the defaults."}
        </p>

        {hasMissing && romSlots.some((s) => s.status !== "missing") && (
          <button
            onClick={() => setShowAll(!showAll)}
            style={{
              marginBottom: 12,
              fontSize: 12,
              color: "#60a5fa",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
            }}
          >
            {showAll ? "Show missing only" : "Show all ROM slots"}
          </button>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {slotsToShow.map((slot) => {
            const st = statusLabel(slot.status);
            return (
              <div
                key={slot.componentId}
                style={{
                  background: "#0a0a1a",
                  border: "1px solid #2a2a4a",
                  borderRadius: 6,
                  padding: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 6,
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 500, color: "#ccc" }}>
                    {slot.description}
                  </span>
                  <span style={{ fontSize: 11, color: st.color, fontWeight: 500 }}>
                    {st.text}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="file"
                    accept=".bin,.rom"
                    onChange={handleFileSelect(slot.componentId)}
                    style={{ fontSize: 12, color: "#aaa", flex: 1 }}
                  />
                  {slot.status === "custom" && (
                    <button
                      onClick={() => handleClearCustom(slot.componentId)}
                      style={{
                        fontSize: 11,
                        color: "#f87171",
                        background: "none",
                        border: "1px solid #f8717133",
                        borderRadius: 4,
                        padding: "2px 8px",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {!hasMissing && (
          <button
            onClick={() => setShowAll(false)}
            style={{
              marginTop: 16,
              padding: "6px 16px",
              background: "#2a2a4a",
              border: "1px solid #3a3a5a",
              borderRadius: 6,
              color: "#ccc",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Close
          </button>
        )}
      </div>
    </div>
  );
}
