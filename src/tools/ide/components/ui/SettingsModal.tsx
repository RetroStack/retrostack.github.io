"use client";

import { useId, useMemo } from "react";
import Modal from "./Modal";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { useDisplayStore, BUILT_IN_PRESETS } from "@/tools/ide/store/display-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { getCpu, hasCpu } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import type { PhosphorType } from "@/tools/ide/store/display-store";

registerAllCpus();

interface SettingsModalProps {
  onClose: () => void;
}

const SCREEN_SCALE_OPTIONS = [
  { value: 1, label: "1x" },
  { value: 2, label: "2x" },
  { value: 3, label: "3x" },
];

export default function SettingsModal({ onClose }: SettingsModalProps) {
  // The phosphor colors are named as a group by the label beside them.
  const fieldId = useId();
  const { crtEffects, setCrtEffects, screenScale, setScreenScale, phosphorType, setPhosphorType, fontSize, setFontSize, screenReaderText, setScreenReaderText, applyPreset } = useDisplayStore();
  const { cpu, syntaxVariant, setSyntaxVariant, autoAssemble, setAutoAssemble } = useEditorStore();
  const { trackPC, setTrackPC, executionLogEnabled, setExecutionLogEnabled } = useDebuggerStore();

  // A CPU declares its syntax profiles in a deliberate order, the first being
  // its native one, so they are shown as declared.
  const syntaxOptions = useMemo(
    () =>
      (hasCpu(cpu) ? getCpu(cpu).syntaxProfiles : []).map((profile) => ({
        value: profile.variant as string,
        label: profile.label,
      })),
    [cpu],
  );

  const presetOptions = useMemo(
    () => BUILT_IN_PRESETS.map((preset) => ({ value: preset.name, label: preset.name })),
    [],
  );

  const sectionClass = "mb-5";
  const sectionTitleClass = "text-[11px] text-text-muted uppercase tracking-wider mb-2 font-medium";
  const rowClass = "flex items-center justify-between py-1.5";
  const labelClass = "text-sm text-text-secondary";
  const dropdownClass = "w-40";
  const toggleClass = "accent-blue-500 w-4 h-4";

  return (
    <Modal onClose={onClose} title="Settings">
      {/* Editor */}
      <div className={sectionClass}>
        <div className={sectionTitleClass}>Editor</div>
        <div className={rowClass}>
          <span className={labelClass}>Font Size</span>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={10}
              max={20}
              value={fontSize}
              onChange={(e) => setFontSize(parseInt(e.target.value))}
              className="w-20 accent-blue-500"
            />
            <span className="text-xs text-text-muted w-6">{fontSize}</span>
          </div>
        </div>
        <div className={rowClass}>
          <span className={labelClass}>Auto-Assemble</span>
          <input type="checkbox" checked={autoAssemble} onChange={(e) => setAutoAssemble(e.target.checked)} className={toggleClass} />
        </div>
        <div className={rowClass}>
          <span className={labelClass}>Syntax Variant</span>
          <SingleSelectDropdown
            value={syntaxVariant}
            onChange={(variant) => setSyntaxVariant(variant as SyntaxVariant)}
            options={syntaxOptions}
            preserveOrder
            ariaLabel="Syntax variant"
            className={dropdownClass}
          />
        </div>
      </div>

      {/* Display */}
      <div className={sectionClass}>
        <div className={sectionTitleClass}>Display</div>
        <div className={rowClass}>
          <span className={labelClass}>Screen Scale</span>
          <SingleSelectDropdown
            value={screenScale}
            onChange={setScreenScale}
            options={SCREEN_SCALE_OPTIONS}
            numericSort
            ariaLabel="Screen scale"
            className={dropdownClass}
          />
        </div>
        <div className={rowClass}>
          <span id={`${fieldId}-phosphor`} className={labelClass}>Phosphor Color</span>
          <div role="group" aria-labelledby={`${fieldId}-phosphor`} className="flex gap-1">
            {(["green", "amber", "white"] as PhosphorType[]).map((t) => (
              <button
                key={t}
                onClick={() => setPhosphorType(t)}
                aria-pressed={phosphorType === t}
                className={`px-2 py-0.5 rounded text-xs capitalize ${
                  phosphorType === t ? "bg-retro-cyan/20 text-white" : "bg-retro-grid/30 text-text-muted hover:bg-retro-grid/50"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className={rowClass}>
          <span className={labelClass}>CRT Effects</span>
          <input type="checkbox" checked={crtEffects} onChange={(e) => setCrtEffects(e.target.checked)} className={toggleClass} />
        </div>
        <div className={rowClass}>
          <span className={labelClass} title="Reads the emulated screen's text to a screen reader, about once a second">
            Screen Reader Text
          </span>
          <ToggleSwitch checked={screenReaderText} onChange={setScreenReaderText} aria-label="Screen Reader Text" />
        </div>
        <div className={rowClass}>
          <span className={labelClass}>Display Preset</span>
          <SingleSelectDropdown
            value=""
            onChange={(name) => {
              const preset = BUILT_IN_PRESETS.find((p) => p.name === name);
              if (preset) applyPreset(preset);
            }}
            options={presetOptions}
            preserveOrder
            placeholder="Apply preset..."
            ariaLabel="Display preset"
            className={dropdownClass}
          />
        </div>
      </div>

      {/* Debugging */}
      <div className={sectionClass}>
        <div className={sectionTitleClass}>Debugging</div>
        <div className={rowClass}>
          <span className={labelClass}>Track PC in Disassembly</span>
          <input type="checkbox" checked={trackPC} onChange={(e) => setTrackPC(e.target.checked)} className={toggleClass} />
        </div>
        <div className={rowClass}>
          <span className={labelClass}>Execution Logging</span>
          <input type="checkbox" checked={executionLogEnabled} onChange={(e) => setExecutionLogEnabled(e.target.checked)} className={toggleClass} />
        </div>
      </div>

      {/* Close */}
      <div className="text-right mt-4">
        <button
          onClick={onClose}
          className="px-4 py-1.5 bg-retro-grid/30 border border-retro-grid/50 rounded text-sm text-text-secondary hover:bg-retro-grid/50"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
