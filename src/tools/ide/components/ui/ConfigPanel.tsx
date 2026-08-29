"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import type { MachineConfig, ComponentConfig, RomSource, DisplayConfig } from "@/tools/ide/lib/types/machine-config";
import { ChipIcon } from "./icons/ChipIcon";
import { RamIcon } from "./icons/RamIcon";
import { ScreenIcon } from "./icons/ScreenIcon";
import { KeyboardIcon } from "./icons/KeyboardIcon";
import { WrenchIcon } from "./icons/WrenchIcon";
import { hexWord } from "@/tools/ide/lib/hex";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import {
  addPeripheral, removePeripheral, getEnabledPeripherals, saveEnabledPeripherals,
} from "@/tools/ide/lib/peripherals";


interface ConfigPanelProps {
  config: MachineConfig | null;
  onRomChange: (componentId: string, data: Uint8Array) => void;
  onCharRomChange: (data: Uint8Array | null) => void;
  lowercaseMod: boolean;
  onLowercaseModChange: (enabled: boolean) => void;
}

/** Decode base64 string to Uint8Array */
const EMPTY_BANK = new Uint8Array(0);

function base64ToUint8Array(base64: string): Uint8Array {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return new Uint8Array(0);
  }
}

/** Format a hex address string for display */
function formatAddress(hex: string): string {
  return hex.toUpperCase().replace(/^0X/, "0x");
}

/** Calculate size in human-readable form */
function formatSize(sizeHex: string): string {
  const size = parseInt(sizeHex, 16);
  if (size >= 1024) return `${size / 1024}KB`;
  return `${size}B`;
}

/** Get end address from start + size */
function endAddress(startHex: string, sizeHex: string): string {
  const start = parseInt(startHex, 16);
  const size = parseInt(sizeHex, 16);
  return `0x${hexWord(start + size - 1)}`;
}

/** Human-readable name for a component type */
function componentTypeName(type: string): string {
  switch (type) {
    case "generic-rom": return "ROM";
    case "generic-ram": return "RAM";
    case "video-ram": return "Video RAM";
    case "keyboard-matrix": return "Keyboard";
    case "pia": return "PIA";
    case "acia": return "ACIA";
    case "riot": return "RIOT";
    case "via": return "VIA";
    case "seven-segment": return "7-Segment Display";
    default: return type.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }
}

/** Icon for component type */
function ComponentIcon({ type }: { type: string }) {
  switch (type) {
    case "generic-rom": return <ChipIcon className="text-text-muted" />;
    case "generic-ram": return <RamIcon className="text-text-muted" />;
    case "video-ram": return <ScreenIcon className="text-text-muted" />;
    case "keyboard-matrix": return <KeyboardIcon className="text-text-muted" />;
    default: return <WrenchIcon className="text-text-muted" />;
  }
}

/** Extract a 1KB slot from a decoded ROM bank */
function extractSlot(bankData: Uint8Array, slot: number, slotSize: number): Uint8Array {
  const offset = slot * slotSize;
  return bankData.subarray(offset, offset + slotSize);
}

/** Character ROM bank selector — handles both toggle (combinations) and dropdown (sequential) modes */
const CHAR_ROM_MODE_OPTIONS = [
  { value: "combinations", label: "Combinations" },
  { value: "named", label: "Character Sets" },
];

function CharRomBankSelector({
  bank,
  onCharRomChange,
}: {
  bank: NonNullable<DisplayConfig["characterRomBank"]>;
  onCharRomChange: (data: Uint8Array | null) => void;
}) {
  const slotSize = bank.slotSize ?? 1024;
  const hasToggles = bank.toggles && bank.toggles.length > 0;
  const hasNamed = bank.named && bank.named.length > 0;

  // An inline bank is decoded during render; one served from /roms/ arrives async.
  const inlineBankData = useMemo(
    () => (bank.base64 ? base64ToUint8Array(bank.base64) : null),
    [bank.base64],
  );
  const [fetchedBankData, setFetchedBankData] = useState<Uint8Array | null>(null);
  const bankData = inlineBankData ?? fetchedBankData ?? EMPTY_BANK;

  useEffect(() => {
    if (bank.base64 || !bank.file) return;
    let cancelled = false;
    fetch(`/roms/${bank.file}`)
      .then((r) => r.ok ? r.arrayBuffer() : null)
      .then((buf) => { if (buf && !cancelled) setFetchedBankData(new Uint8Array(buf)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [bank.base64, bank.file]);

  // "combinations" or "named"
  const [mode, setMode] = useState<"combinations" | "named">("combinations");
  const [toggleBits, setToggleBits] = useState(0);
  // "-1" is the machine's own default set. Held in state rather than read off
  // the element, so switching mode can put it back.
  const [namedSlot, setNamedSlot] = useState("-1");

  const handleToggleBit = useCallback(
    (bit: number, checked: boolean) => {
      const newBits = checked ? (toggleBits | (1 << bit)) : (toggleBits & ~(1 << bit));
      setToggleBits(newBits);
      // Slot index in combinations mode = the toggle bits directly (bit 5 = 0)
      const slot = newBits;
      onCharRomChange(extractSlot(bankData, slot, slotSize));
    },
    [toggleBits, bankData, slotSize, onCharRomChange],
  );

  const handleNamedSelect = useCallback(
    (value: string) => {
      setNamedSlot(value);
      const slot = parseInt(value, 10);
      if (slot === -1) {
        onCharRomChange(null);
      } else {
        onCharRomChange(extractSlot(bankData, slot, slotSize));
      }
    },
    [bankData, slotSize, onCharRomChange],
  );

  const handleModeChange = useCallback(
    (newMode: "combinations" | "named") => {
      setMode(newMode);
      if (newMode === "combinations") {
        // Reset to current toggle state
        onCharRomChange(extractSlot(bankData, toggleBits, slotSize));
      } else {
        // Reset to default
        onCharRomChange(null);
        setNamedSlot("-1");
      }
    },
    [bankData, toggleBits, slotSize, onCharRomChange],
  );

  if (!hasToggles && !hasNamed) return null;

  const namedOptions = [
    { value: "-1", label: "Default" },
    ...(bank.named ?? []).map((entry) => ({
      value: String(entry.slot),
      label: entry.description,
    })),
  ];

  return (
    <div className="mt-1 space-y-1.5">
      <div className="flex items-center gap-2">
        <label className="text-[10px] text-text-muted shrink-0">Character ROM:</label>
        {hasToggles && hasNamed ? (
          <SingleSelectDropdown
            value={mode}
            onChange={(newMode) => handleModeChange(newMode as "combinations" | "named")}
            options={CHAR_ROM_MODE_OPTIONS}
            preserveOrder
            ariaLabel="Character ROM selection mode"
            className="flex-1 min-w-0"
          />
        ) : hasNamed ? (
          <span className="text-[10px] text-text-muted">Character Sets</span>
        ) : (
          <span className="text-[10px] text-text-muted">Combinations</span>
        )}
      </div>

      {mode === "combinations" && hasToggles && (
        <div className="space-y-0.5 ml-1">
          {bank.toggles!.map((toggle) => (
            <label
              key={toggle.bit}
              className="flex items-center gap-2 text-[11px] text-text-secondary cursor-pointer"
            >
              <input
                type="checkbox"
                checked={(toggleBits & (1 << toggle.bit)) !== 0}
                onChange={(e) => handleToggleBit(toggle.bit, e.target.checked)}
                className="accent-retro-cyan"
              />
              {toggle.label}
            </label>
          ))}
        </div>
      )}

      {mode === "named" && hasNamed && (
        <SingleSelectDropdown
          value={namedSlot}
          onChange={handleNamedSelect}
          options={namedOptions}
          preserveOrder
          ariaLabel="Character set"
          className="w-full"
        />
      )}
    </div>
  );
}

function ComponentSection({
  component,
  romSource,
  isVideoRam,
  displayConfig,
  onRomChange,
  onCharRomChange,
  lowercaseMod,
  onLowercaseModChange,
}: {
  component: ComponentConfig;
  romSource?: RomSource;
  isVideoRam: boolean;
  displayConfig?: DisplayConfig;
  onRomChange: (componentId: string, data: Uint8Array) => void;
  onCharRomChange: (data: Uint8Array | null) => void;
  lowercaseMod?: boolean;
  onLowercaseModChange?: (enabled: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  // "-1" is the component's own ROM; the rest index into its alternatives.
  const [romChoice, setRomChoice] = useState("-1");
  const config = component.config as Record<string, string>;
  const start = config.start ?? "";
  const size = config.size ?? "";
  const cols = config.cols as unknown as number | undefined;
  const rows = config.rows as unknown as number | undefined;

  const hasAlternatives = romSource?.alternatives && romSource.alternatives.length > 0;
  const hasCharRomBank = isVideoRam && displayConfig?.characterRomBank;
  const hasContent = hasAlternatives || hasCharRomBank || isVideoRam;

  const handleRomSelect = useCallback(
    (value: string) => {
      setRomChoice(value);
      const idx = parseInt(value, 10);
      if (idx === -1 && romSource?.base64) {
        onRomChange(component.id, base64ToUint8Array(romSource.base64));
      } else if (romSource?.alternatives && idx >= 0) {
        const alt = romSource.alternatives[idx];
        if (alt.base64) {
          onRomChange(alt.componentId, base64ToUint8Array(alt.base64));
        }
      }
    },
    [component.id, romSource, onRomChange],
  );

  const addressRange = start && size ? `${formatAddress(start)}\u2013${endAddress(start, size)}` : "";
  const sizeLabel = size ? formatSize(size) : "";
  const dimensions = cols && rows ? ` ${cols}\u00D7${rows}` : "";

  return (
    <div className="border-b border-retro-grid/50 last:border-b-0">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-retro-navy/50 transition-colors"
      >
        <span className="text-[10px] text-text-muted w-3 shrink-0">
          {expanded ? "\u25BC" : "\u25B6"}
        </span>
        <span className="shrink-0"><ComponentIcon type={component.type} /></span>
        <span className="font-medium text-text-secondary">
          {componentTypeName(component.type)}
          {component.type === "generic-rom" || component.type === "generic-ram"
            ? ` (${component.id})`
            : ""}
        </span>
        {addressRange && (
          <span className="text-text-muted font-mono text-[10px]">
            {addressRange} ({sizeLabel}{dimensions})
          </span>
        )}
        {hasContent && (
          <span className="ml-auto text-retro-cyan"><WrenchIcon /></span>
        )}
      </button>
      {expanded && (
        <div className="px-3 pb-2 pl-8">
          {hasAlternatives && (
            <div className="flex items-center gap-2 mt-1">
              <label className="text-[10px] text-text-muted shrink-0">ROM:</label>
              <SingleSelectDropdown
                value={romChoice}
                onChange={handleRomSelect}
                options={[
                  { value: "-1", label: romSource!.description },
                  ...romSource!.alternatives!.map((alt, i) => ({
                    value: String(i),
                    label: alt.description,
                  })),
                ]}
                preserveOrder
                ariaLabel="ROM image"
                className="flex-1 min-w-0"
              />
            </div>
          )}
          {hasCharRomBank && (
            <CharRomBankSelector
              bank={displayConfig!.characterRomBank!}
              onCharRomChange={onCharRomChange}
            />
          )}
          {isVideoRam && onLowercaseModChange && (
            <label className="flex items-center gap-2 mt-1 text-[11px] text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={lowercaseMod ?? false}
                onChange={(e) => onLowercaseModChange(e.target.checked)}
                className="accent-retro-cyan"
              />
              Lowercase mod
            </label>
          )}
          {!hasContent && (
            <div className="text-[10px] text-text-muted italic mt-1">No configurable options</div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Peripherals section — dynamically load/unload optional hardware
// ---------------------------------------------------------------------------

function PeripheralsSection({ machineId }: { machineId: string }) {
  const peripherals = useMemo(
    () => peripheralRegistry.getForMachine(machineId),
    [machineId],
  );
  const [enabled, setEnabled] = useState(() => getEnabledPeripherals(machineId));

  // Reset enabled set when machine changes
  useEffect(() => {
    setEnabled(getEnabledPeripherals(machineId));
  }, [machineId]);

  const toggle = useCallback(
    (peripheralId: string) => {
      if (!peripheralRegistry.has(peripheralId)) return;

      setEnabled((prev) => {
        const next = new Set(prev);
        const send = useActionsStore.getState().send;
        if (next.has(peripheralId)) {
          next.delete(peripheralId);
          if (send) removePeripheral(send, peripheralId);
        } else {
          next.add(peripheralId);
          if (send) addPeripheral(send, peripheralId, { openPanel: true });
        }
        saveEnabledPeripherals(machineId, next);
        return next;
      });
    },
    [machineId],
  );

  if (peripherals.length === 0) return null;

  // Group by category
  const byCategory = new Map<string, typeof peripherals>();
  for (const p of peripherals) {
    const list = byCategory.get(p.category) ?? [];
    list.push(p);
    byCategory.set(p.category, list);
  }

  const categoryLabels: Record<string, string> = {
    printer: "Printers",
    sound: "Sound",
    storage: "Storage",
    input: "Input",
    speech: "Speech",
    other: "Other",
  };

  return (
    <div className="border-t border-retro-grid/50 mt-2 pt-2">
      <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-text-muted uppercase tracking-wider">
        <WrenchIcon className="w-3 h-3" />
        Peripherals
      </div>
      {[...byCategory.entries()].map(([cat, plugins]) => (
        <div key={cat} className="px-2 py-1">
          <div className="text-[10px] font-medium text-text-muted uppercase mb-1">
            {categoryLabels[cat] ?? cat}
          </div>
          {plugins.map((p) => (
            <label
              key={p.id}
              className="flex items-center gap-2 py-0.5 cursor-pointer hover:bg-retro-purple/20 rounded px-1"
            >
              <input
                type="checkbox"
                checked={enabled.has(p.id)}
                onChange={() => toggle(p.id)}
                className="accent-blue-500"
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs text-text-secondary truncate">{p.name}</div>
                <div className="text-[10px] text-text-muted truncate">{p.description}</div>
              </div>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function ConfigPanel({ config, onRomChange, onCharRomChange, lowercaseMod, onLowercaseModChange }: ConfigPanelProps) {
  if (!config) return null;

  return (
    <div>
      {config.components.map((comp) => {
        const romSource = config.roms.find((r) => r.componentId === comp.id);
        const isVideoRam = config.display?.componentId === comp.id && config.display?.type === "video-ram";
        return (
          <ComponentSection
            key={comp.id}
            component={comp}
            romSource={romSource}
            isVideoRam={isVideoRam}
            displayConfig={config.display}
            onRomChange={onRomChange}
            onCharRomChange={onCharRomChange}
            lowercaseMod={isVideoRam ? lowercaseMod : undefined}
            onLowercaseModChange={isVideoRam ? onLowercaseModChange : undefined}
          />
        );
      })}
      {/* Memory Map Visualization */}
      {config.memoryRegions && config.memoryRegions.length > 0 && (
        <div className="border-t border-retro-grid/50 mt-2 pt-2 px-2">
          <div className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1.5">
            Memory Map
          </div>
          <div className="flex h-4 rounded overflow-hidden border border-retro-grid/50">
            {config.memoryRegions.map((region, i) => {
              const start = typeof region.start === "number" ? region.start : parseInt(String(region.start), region.start?.toString().startsWith("0x") ? 16 : 10);
              const size = typeof region.size === "number" ? region.size : parseInt(String(region.size), region.size?.toString().startsWith("0x") ? 16 : 10);
              const widthPct = (size / 0x10000) * 100;
              const label = region.label;
              const typeColors: Record<string, string> = {
                rom: "bg-retro-cyan/30/60",
                ram: "bg-status-ok/50",
                video: "bg-status-warn/50",
                io: "bg-status-error/50",
              };
              const bgClass = typeColors[region.type ?? ""] ?? "bg-retro-grid/50";
              return (
                <div
                  key={i}
                  className={`${bgClass} flex items-center justify-center text-[8px] text-white/70 overflow-hidden border-r border-retro-grid/30`}
                  style={{ width: `${Math.max(widthPct, 2)}%` }}
                  title={`${label}: ${hexWord(start)}-${hexWord(start + size - 1)} (${(size / 1024).toFixed(size >= 1024 ? 0 : 1)}KB)`}
                >
                  {widthPct > 8 ? label : ""}
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[8px] text-text-muted mt-0.5 font-mono">
            <span>$0000</span>
            <span>$FFFF</span>
          </div>
        </div>
      )}
      <PeripheralsSection machineId={config.id} />
    </div>
  );
}
