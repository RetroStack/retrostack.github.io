"use client";

import React, { useCallback, useState, useEffect } from "react";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { hasUserRom, saveUserRom, clearUserRom, romSizeNote } from "@/tools/ide/lib/rom-loader";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";

import { useToastStore } from "@/tools/ide/store/toast-store";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import { errorMessage } from "@/core/lib/errors";

interface RomUploadDialogProps {
  config: MachineConfig;
  missingRoms: string[];
  onRomLoaded: (componentId: string, data: Uint8Array) => void;
  /**
   * Leave without supplying the ROMs.
   *
   * Seven of the fifteen shipped machines have a required ROM that is in no
   * repository, so this dialog is the first thing most machine switches hit. It
   * used to have no way out at all when something was missing: its only Close
   * button was rendered inside `{!hasMissing && …}`, and the machine choice is
   * persisted, so a reload brought it straight back.
   */
  onCancel?: () => void;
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
  onCancel,
}: RomUploadDialogProps) {
  const [romSlots, setRomSlots] = useState<RomSlotInfo[]>([]);
  const [showAll, setShowAll] = useState(false);

  // Build ROM slot info
  useEffect(() => {
    // The slots are read from storage one after another; a dialog for another
    // machine may be up by the time the last answer is in.
    let cancelled = false;
    async function checkSlots() {
      const slots: RomSlotInfo[] = [];
      let unreadable: unknown = null;
      for (const rom of config.roms) {
        // Only the user namespace counts as "custom". Reading any key here labelled every
        // successfully-fetched default ROM as a user upload, forever.
        const hasCustom = await hasUserRom(config.id, rom.componentId).catch((e: unknown) => {
          unreadable = e;
          return false;
        });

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
      if (cancelled) return;
      setRomSlots(slots);
      // Said once: the slots are drawn as if no ROM of the user's own were stored, which may not be so.
      if (unreadable) {
        useToastStore.getState().addToast(`ROM storage unavailable: ${errorMessage(unreadable)}`, "error");
      }
    }
    void checkSlots();
    return () => {
      cancelled = true;
    };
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
                errorMessage(e)
              }`,
              "error",
            );
        }
        onRomLoaded(componentId, data);
        const note = romSizeNote(config, componentId, data.length);
        if (note) useToastStore.getState().addToast(note, "info");
        // Update slot status
        setRomSlots((prev) =>
          prev.map((s) =>
            s.componentId === componentId ? { ...s, status: "custom" as RomStatus } : s
          )
        );
      }, reportFileReadError);
    },
    [config, onRomLoaded],
  );

  const handleClearCustom = useCallback(
    async (componentId: string) => {
      // Actually restore the shipped ROM and hand it to the emulator. This used to delete
      // the override and optimistically relabel the slot without re-fetching or telling
      // anyone, so the machine kept running the override until a full page reload.
      let restored: Uint8Array | null = null;
      try {
        restored = await clearUserRom(config, componentId);
      } catch (e) {
        // The user's ROM could not be removed, so it is still the one in use:
        // the slot stays as it is. It was drawn as missing, with the ROM still stored.
        useToastStore.getState().addToast(`${componentId}: the custom ROM could not be removed: ${errorMessage(e)}`, "error");
        return;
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

  // `dismiss` is what every exit route funnels through: the button, Escape and a
  // backdrop click. When nothing is missing this is the old "Close" behaviour;
  // when something is, the owner reverts the machine choice so a reload does not
  // land straight back here.
  const dismiss = useCallback(() => {
    if (hasMissing) onCancel?.();
    else setShowAll(false);
  }, [hasMissing, onCancel]);

  // Declared before the early return so the hook order is stable.
  const dialogRef = useFocusTrap<HTMLDivElement>({ isActive: hasMissing || showAll });

  useEffect(() => {
    if (!hasMissing && !showAll) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        dismiss();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [hasMissing, showAll, dismiss]);

  if (!hasMissing && !showAll) return null;

  const statusLabel = (status: RomStatus) => {
    switch (status) {
      case "loaded": return { text: "Loaded", color: "var(--status-ok)" };
      case "custom": return { text: "Custom", color: "var(--status-info)" };
      case "missing": return { text: "Missing", color: "var(--status-error)" };
    }
  };

  return (
    <div
      // A click that starts and ends on the backdrop dismisses; one that merely
      // ends there (a drag out of a text field) does not.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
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
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rom-dialog-title"
        style={{
          background: "var(--surface-secondary)",
          border: "1px solid var(--border-default)",
          borderRadius: 8,
          padding: 24,
          maxWidth: 520,
          width: "90%",
          color: "var(--text-primary)",
        }}
      >
        <h2
          id="rom-dialog-title"
          style={{
            margin: "0 0 8px 0",
            fontSize: 18,
            fontWeight: 600,
            color: "var(--text-primary)",
          }}
        >
          {hasMissing ? "ROM Files Required" : "ROM Manager"}
        </h2>
        <p
          style={{
            margin: "0 0 16px 0",
            fontSize: 13,
            color: "var(--text-muted)",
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
              color: "var(--status-info)",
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
                  background: "var(--retro-dark)",
                  border: "1px solid var(--border-default)",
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
                  <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text-secondary)" }}>
                    {slot.description}
                  </span>
                  <span style={{ fontSize: 11, color: st.color, fontWeight: 500 }}>
                    {st.text}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {/* Any file: a ROM dump is named for its chip as often as not, and some have no extension. Its size is what is checked. */}
                  <input
                    type="file"
                    aria-label={`ROM file for ${slot.description}`}
                    onChange={handleFileSelect(slot.componentId)}
                    style={{ fontSize: 12, color: "var(--text-secondary)", flex: 1 }}
                  />
                  {slot.status === "custom" && (
                    <button
                      onClick={() => handleClearCustom(slot.componentId)}
                      style={{
                        fontSize: 11,
                        color: "var(--status-error)",
                        background: "none",
                        border: "1px solid color-mix(in srgb, var(--status-error) 20%, transparent)",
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

        <button
          onClick={dismiss}
          style={{
            marginTop: 16,
            padding: "6px 16px",
            background: "var(--border-default)",
            border: "1px solid var(--border-strong)",
            borderRadius: 6,
            color: "var(--text-secondary)",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          {hasMissing ? "Cancel" : "Close"}
        </button>
        {hasMissing && (
          <p style={{ margin: "8px 0 0 0", fontSize: 12, color: "var(--text-muted)" }}>
            Cancelling returns to the previous machine.
          </p>
        )}
      </div>
    </div>
  );
}
