"use client";

import { useState, useCallback, useMemo } from "react";
import type { MachineConfig, ComponentConfig, RomSource, DisplayConfig } from "@/tools/ide/lib/types/machine-config";
import { ChipIcon } from "./icons/ChipIcon";
import { RamIcon } from "./icons/RamIcon";
import { ScreenIcon } from "./icons/ScreenIcon";
import { KeyboardIcon } from "./icons/KeyboardIcon";
import { WrenchIcon } from "./icons/WrenchIcon";
import { hexWord } from "@/tools/ide/lib/hex";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { getEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import type { CharRomBank } from "@/tools/ide/lib/char-rom-bank";
import { romForChoice } from "@/tools/ide/lib/rom-choice";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { formatFileSize } from "@/core/lib/utils/formatting";


interface ConfigPanelProps {
  config: MachineConfig | null;
  onRomChange: (componentId: string, data: Uint8Array) => void;
  lowercaseMod: boolean;
  onLowercaseModChange: (enabled: boolean) => void;
}

/** Format a hex address string for display */
function formatAddress(hex: string): string {
  return hex.toUpperCase().replace(/^0X/, "0x");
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

/** Character ROM bank selector — handles both toggle (combinations) and dropdown (sequential) modes */
const CHAR_ROM_MODE_OPTIONS = [
  { value: "combinations", label: "Combinations" },
  { value: "named", label: "Character Sets" },
];

function CharRomBankSelector({ bank }: { bank: CharRomBank }) {
  const hasToggles = bank.toggles && bank.toggles.length > 0;
  const hasNamed = bank.named && bank.named.length > 0;

  const choice = useMachineOptionsStore((s) => s.charRom);
  const setCharRom = useMachineOptionsStore((s) => s.setCharRom);
  // "combinations" or "named"
  const mode = choice?.mode ?? "combinations";
  const toggleBits = choice?.bits ?? 0;
  // "-1" is the machine's own default set.
  const namedSlot = String(choice?.named ?? -1);

  const handleToggleBit = (bit: number, checked: boolean) => {
    const newBits = checked ? (toggleBits | (1 << bit)) : (toggleBits & ~(1 << bit));
    // Slot index in combinations mode = the toggle bits directly (bit 5 = 0)
    setCharRom({ mode: "combinations", bits: newBits, named: -1 });
  };

  const handleNamedSelect = (value: string) => {
    setCharRom({ mode: "named", bits: toggleBits, named: parseInt(value, 10) });
  };

  // Combinations goes back to the current toggles; named, to the default set.
  const handleModeChange = (newMode: "combinations" | "named") => {
    setCharRom({ mode: newMode, bits: toggleBits, named: -1 });
  };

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
        <span className="text-[10px] text-text-muted shrink-0">Character ROM:</span>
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
  lowercaseMod,
  onLowercaseModChange,
}: {
  component: ComponentConfig;
  romSource?: RomSource;
  isVideoRam: boolean;
  displayConfig?: DisplayConfig;
  onRomChange: (componentId: string, data: Uint8Array) => void;
  lowercaseMod?: boolean;
  onLowercaseModChange?: (enabled: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  // "-1" is the component's own ROM; the rest index into its alternatives.
  const romChoice = String(useMachineOptionsStore((s) => s.romChoices[component.id] ?? -1));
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
      const idx = parseInt(value, 10);
      useMachineOptionsStore.getState().setRomChoice(component.id, idx);
      const rom = romSource ? romForChoice(romSource, component.id, idx) : null;
      if (rom) onRomChange(rom.componentId, rom.data);
    },
    [component.id, romSource, onRomChange],
  );

  const addressRange = start && size ? `${formatAddress(start)}\u2013${endAddress(start, size)}` : "";
  const sizeLabel = size ? formatFileSize(parseInt(size, 16)) : "";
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
              <span className="text-[10px] text-text-muted shrink-0">ROM:</span>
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
            <CharRomBankSelector bank={displayConfig!.characterRomBank!} />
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
  const version = useMachineOptionsStore((s) => s.peripheralsVersion);
  const setPeripheral = useMachineOptionsStore((s) => s.setPeripheral);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version is the signal that storage changed
  const enabled = useMemo(() => getEnabledPeripherals(machineId), [machineId, version]);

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
                onChange={() => setPeripheral(machineId, p.id, !enabled.has(p.id))}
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

/** The kinds of region the memory map tells apart, in the order its legend names them, each with its color. */
const REGION_KINDS = [
  { type: "rom", name: "ROM", color: "bg-retro-cyan/30" },
  { type: "ram", name: "RAM", color: "bg-status-ok/50" },
  { type: "video", name: "Video", color: "bg-status-warn/50" },
  { type: "io", name: "I/O", color: "bg-status-error/50" },
  { type: "other", name: "Other", color: "bg-retro-grid/50" },
] as const;

/** A region's start or size, which a machine's file gives as a number or as text in hex or decimal. */
const regionNumber = (value: string | number): number =>
  typeof value === "number" ? value : parseInt(value, value.startsWith("0x") ? 16 : 10);

/**
 * The machine's memory as a strip, one colored block a region.
 *
 * Color is not all it says: the strip names its regions and where they are
 * to a screen reader, and a legend under it says in words what each color
 * stands for, since a block too narrow for its label is a tint and no more.
 */
function MemoryMap({ regions }: { regions: NonNullable<MachineConfig["memoryRegions"]> }) {
  if (regions.length === 0) return null;
  const blocks = regions.map((region) => {
    const start = regionNumber(region.start);
    const size = regionNumber(region.size);
    const kind = REGION_KINDS.find((entry) => entry.type === region.type) ?? REGION_KINDS[REGION_KINDS.length - 1];
    return { label: region.label, start, size, kind, range: `${hexWord(start)}-${hexWord(start + size - 1)}` };
  });
  const kinds = REGION_KINDS.filter((kind) => blocks.some((block) => block.kind === kind));

  return (
    <div className="border-t border-retro-grid/50 mt-2 pt-2 px-2">
      <div className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1.5">
        Memory Map
      </div>
      <div
        role="img"
        aria-label={`Memory map: ${blocks.map((block) => `${block.label} ${block.range}`).join(", ")}`}
        className="flex h-4 rounded overflow-hidden border border-retro-grid/50"
      >
        {blocks.map((block, i) => {
          const widthPct = (block.size / 0x10000) * 100;
          return (
            <div
              key={i}
              className={`${block.kind.color} flex items-center justify-center text-[8px] text-white/70 overflow-hidden border-r border-retro-grid/30`}
              style={{ width: `${Math.max(widthPct, 2)}%` }}
              title={`${block.label}: ${block.range} (${(block.size / 1024).toFixed(block.size >= 1024 ? 0 : 1)}KB)`}
            >
              {widthPct > 8 ? block.label : ""}
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[8px] text-text-muted mt-0.5 font-mono">
        <span>$0000</span>
        <span>$FFFF</span>
      </div>
      <ul aria-label="Memory map colors" className="flex flex-wrap gap-x-2 text-[8px] text-text-muted mt-0.5">
        {kinds.map((kind) => (
          <li key={kind.type} className="flex items-center gap-1">
            <span aria-hidden="true" className={`inline-block w-2 h-2 rounded-sm ${kind.color}`} />
            {kind.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ConfigPanel({ config, onRomChange, lowercaseMod, onLowercaseModChange }: ConfigPanelProps) {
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
            lowercaseMod={isVideoRam ? lowercaseMod : undefined}
            onLowercaseModChange={isVideoRam ? onLowercaseModChange : undefined}
          />
        );
      })}
      <MemoryMap regions={config.memoryRegions ?? []} />
      <PeripheralsSection machineId={config.id} />
    </div>
  );
}
