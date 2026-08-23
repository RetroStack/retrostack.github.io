"use client";

import Modal from "./Modal";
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

export default function SettingsModal({ onClose }: SettingsModalProps) {
  const { crtEffects, setCrtEffects, screenScale, setScreenScale, phosphorType, setPhosphorType, fontSize, setFontSize, applyPreset } = useDisplayStore();
  const { cpu, syntaxVariant, setSyntaxVariant, autoAssemble, setAutoAssemble } = useEditorStore();
  const { trackPC, setTrackPC, executionLogEnabled, setExecutionLogEnabled } = useDebuggerStore();

  const sectionClass = "mb-5";
  const sectionTitleClass = "text-[11px] text-gray-500 uppercase tracking-wider mb-2 font-medium";
  const rowClass = "flex items-center justify-between py-1.5";
  const labelClass = "text-sm text-gray-300";
  const selectClass = "bg-[#2a2a4a] text-gray-200 border border-[#3a3a5a] rounded px-2 py-1 text-xs outline-none";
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
            <span className="text-xs text-gray-400 w-6">{fontSize}</span>
          </div>
        </div>
        <div className={rowClass}>
          <span className={labelClass}>Auto-Assemble</span>
          <input type="checkbox" checked={autoAssemble} onChange={(e) => setAutoAssemble(e.target.checked)} className={toggleClass} />
        </div>
        <div className={rowClass}>
          <span className={labelClass}>Syntax Variant</span>
          <select
            value={syntaxVariant}
            onChange={(e) => setSyntaxVariant(e.target.value as SyntaxVariant)}
            className={selectClass}
          >
            {(hasCpu(cpu) ? getCpu(cpu).syntaxProfiles : []).map((p) => (
              <option key={p.variant} value={p.variant}>{p.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Display */}
      <div className={sectionClass}>
        <div className={sectionTitleClass}>Display</div>
        <div className={rowClass}>
          <span className={labelClass}>Screen Scale</span>
          <select value={screenScale} onChange={(e) => setScreenScale(parseInt(e.target.value))} className={selectClass}>
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={3}>3x</option>
          </select>
        </div>
        <div className={rowClass}>
          <span className={labelClass}>Phosphor Color</span>
          <div className="flex gap-1">
            {(["green", "amber", "white"] as PhosphorType[]).map((t) => (
              <button
                key={t}
                onClick={() => setPhosphorType(t)}
                className={`px-2 py-0.5 rounded text-xs capitalize ${
                  phosphorType === t ? "bg-blue-600 text-white" : "bg-[#2a2a4a] text-gray-400 hover:bg-[#3a3a5a]"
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
          <span className={labelClass}>Display Preset</span>
          <select
            value=""
            onChange={(e) => {
              const preset = BUILT_IN_PRESETS.find((p) => p.name === e.target.value);
              if (preset) applyPreset(preset);
            }}
            className={selectClass}
          >
            <option value="" disabled>Apply preset...</option>
            {BUILT_IN_PRESETS.map((p) => (
              <option key={p.name} value={p.name}>{p.name}</option>
            ))}
          </select>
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
          className="px-4 py-1.5 bg-[#2a2a4a] border border-[#3a3a5a] rounded text-sm text-gray-300 hover:bg-[#3a3a5a]"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
