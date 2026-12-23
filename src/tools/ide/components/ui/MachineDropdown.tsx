"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import type { MachineManifestEntry } from "@/tools/ide/lib/machine-manifest";
import { getMachineManifest } from "@/tools/ide/lib/machine-manifest";
import { useDropdown } from "@/tools/ide/hooks/useDropdown";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { errorMessage } from "@/core/lib/errors";

export type MachineOption = MachineManifestEntry;

interface MachineDropdownProps {
  value: string;
  onChange: (machine: MachineOption) => void;
}

/** Assign machines to families for grouping */
function getFamily(id: string, label: string): string {
  if (id.startsWith("trs80") || label.includes("TRS-80")) return "TRS-80";
  if (id.startsWith("apple") || label.includes("Apple")) return "Apple";
  if (id.startsWith("c64") || label.includes("Commodore") || label.includes("C64")) return "Commodore";
  if (id.includes("altair") || id.includes("imsai")) return "S-100 Bus";
  if (id.includes("sdk") || id.includes("mpf") || id.includes("kim") || id.includes("et3400") || id.includes("swtpc")) return "Trainers";
  return "Other";
}

export default function MachineDropdown({ value, onChange }: MachineDropdownProps) {
  const { open, setOpen, toggle, ref } = useDropdown();
  const [machines, setMachines] = useState<MachineManifestEntry[]>([]);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    getMachineManifest()
      .then((list) => {
        if (!cancelled) setMachines(list);
      })
      .catch((e) => {
        if (!cancelled) useToastStore.getState().addToast(`Could not load the list of machines: ${errorMessage(e)}`, "error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = machines.find((m) => m.id === value);

  // Start each opening with an empty search (previous-value pattern, during render)...
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSearch("");
  }

  // ...and focus the field once it is in the DOM.
  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [open]);

  // Filter and group machines
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return machines.filter(
      (m) => !q || m.label.toLowerCase().includes(q) || m.id.includes(q) || m.cpuLabel.toLowerCase().includes(q)
    );
  }, [machines, search]);

  const grouped = useMemo(() => {
    const groups = new Map<string, MachineManifestEntry[]>();
    for (const m of filtered) {
      const family = getFamily(m.id, m.label);
      if (!groups.has(family)) groups.set(family, []);
      groups.get(family)!.push(m);
    }
    return groups;
  }, [filtered]);

  return (
    <div ref={ref} style={{ position: "relative", display: "inline-block" }}>
      <button
        onClick={() => setOpen(!open)}
        className="bg-retro-grid/30 text-text-primary border border-retro-grid/50 rounded px-2 py-0.5 text-sm hover:bg-retro-grid/50 cursor-pointer"
        style={{ minWidth: 140, textAlign: "left", display: "flex", alignItems: "center", gap: 6 }}
      >
        <span style={{ flex: 1 }}>{selected?.label ?? value}</span>
        <span style={{ color: "var(--text-muted)", fontSize: 11 }}>{selected?.cpuLabel}</span>
        <span style={{ fontSize: 10, color: "var(--text-muted)", marginLeft: 2 }}>&#9662;</span>
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            marginTop: 2,
            background: "var(--surface-secondary)",
            border: "1px solid var(--border-strong)",
            borderRadius: 6,
            zIndex: 100,
            minWidth: 280,
            maxHeight: 360,
            overflowY: "auto",
            boxShadow: "0 4px 16px rgba(0,0,0,0.5)",
          }}
        >
          {/* Search input */}
          <div style={{ padding: "6px 8px", borderBottom: "1px solid var(--border-default)" }}>
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search machines..."
              style={{
                width: "100%",
                background: "var(--retro-dark)",
                border: "1px solid var(--border-strong)",
                borderRadius: 4,
                padding: "4px 8px",
                fontSize: 12,
                color: "var(--text-primary)",
                outline: "none",
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
                if (e.key === "Enter" && filtered.length === 1) {
                  onChange(filtered[0]);
                  setOpen(false);
                }
              }}
            />
          </div>

          {/* Grouped machine list */}
          {[...grouped.entries()].map(([family, items]) => (
            <div key={family}>
              <div style={{ padding: "4px 12px", fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                {family}
              </div>
              {items.map((m) => (
                <div
                  key={m.id}
                  onClick={() => { onChange(m); setOpen(false); }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "5px 12px 5px 20px",
                    cursor: "pointer",
                    fontSize: 13,
                    background: m.id === value ? "var(--border-default)" : "transparent",
                    color: m.id === value ? "var(--text-primary)" : "var(--text-secondary)",
                  }}
                  onMouseEnter={(e) => {
                    if (m.id !== value) (e.currentTarget as HTMLDivElement).style.background = "var(--surface-secondary)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLDivElement).style.background = m.id === value ? "var(--border-default)" : "transparent";
                  }}
                >
                  <span>{m.label}</span>
                  <span style={{ color: "var(--text-muted)", fontSize: 11, marginLeft: 16 }}>{m.cpuLabel}</span>
                </div>
              ))}
            </div>
          ))}

          {filtered.length === 0 && (
            <div style={{ padding: "12px", fontSize: 12, color: "var(--text-muted)", textAlign: "center" }}>
              No matches
            </div>
          )}
        </div>
      )}
    </div>
  );
}
