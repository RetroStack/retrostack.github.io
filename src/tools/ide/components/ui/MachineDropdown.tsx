"use client";

import { useState, useRef, useEffect, useId, useMemo } from "react";
import type { MachineManifestEntry } from "@/tools/ide/lib/machine-manifest";
import { getMachineManifest } from "@/tools/ide/lib/machine-manifest";
import { useDropdown } from "@/core/hooks/useDropdown";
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
  const { isOpen: open, close, toggle, ref } = useDropdown<HTMLDivElement>();
  const [machines, setMachines] = useState<MachineManifestEntry[]>([]);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  /** The machine the keyboard is on. A search that takes it away leaves the first machine that is left. */
  const [activeMachineId, setActiveMachineId] = useState(value);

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
    if (open) {
      setSearch("");
      // The keyboard starts on the machine that is chosen.
      setActiveMachineId(value);
    }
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

  // The machines in the order they are drawn, family by family: the order the arrows go in.
  const ordered = useMemo(() => [...grouped.values()].flat(), [grouped]);
  const active = ordered.find((m) => m.id === activeMachineId) ?? ordered[0] ?? null;
  const optionId = (m: MachineManifestEntry) => `${listId}-${m.id}`;

  // What the keyboard is on is kept in sight.
  useEffect(() => {
    if (open && active) document.getElementById(`${listId}-${active.id}`)?.scrollIntoView?.({ block: "nearest" });
  }, [open, active, listId]);

  /** Choose a machine. The focus goes back to the button first: it is in a list that is about to be gone. */
  const choose = (machine: MachineManifestEntry) => {
    triggerRef.current?.focus();
    onChange(machine);
    close();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const at = active ? ordered.indexOf(active) : -1;
    const moveTo = (index: number) => {
      const next = ordered[Math.max(0, Math.min(ordered.length - 1, index))];
      if (next) setActiveMachineId(next.id);
    };
    if (e.key === "ArrowDown") moveTo(at + 1);
    else if (e.key === "ArrowUp") moveTo(at - 1);
    else if (e.key === "Enter") {
      if (active) choose(active);
    } else if (e.key === "Escape") {
      triggerRef.current?.focus();
      close();
    } else return;
    // The key was the list's: the toolbar's More Actions menu, where this picker goes when there is no room, has the same keys.
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div ref={ref} style={{ position: "relative", display: "inline-block" }}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => toggle()}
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
              aria-label="Search machines"
              aria-controls={listId}
              aria-activedescendant={active ? optionId(active) : undefined}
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
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          {/* Grouped machine list. The search box stands over it: a listbox holds options. */}
          <div id={listId} role="listbox" aria-label="Machines">
          {[...grouped.entries()].map(([family, items], groupIndex) => (
            <div key={family} role="group" aria-labelledby={`${listId}-g${groupIndex}`}>
              <div id={`${listId}-g${groupIndex}`} style={{ padding: "4px 12px", fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                {family}
              </div>
              {items.map((m) => (
                <div
                  key={m.id}
                  id={optionId(m)}
                  role="option"
                  aria-selected={m.id === value}
                  onClick={() => choose(m)}
                  style={{
                    // Where the keyboard is.
                    outline: m === active ? "1px solid var(--retro-cyan)" : "none",
                    outlineOffset: -1,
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
          </div>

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
