/**
 * CRT Effects Panel Component
 *
 * Collapsible settings panel for CRT simulation effects.
 * Features toggle switches for each effect with intensity sliders
 * and a dropdown for pixel aspect ratio selection. An export, which
 * is a still image with square pixels, leaves the dropdown out.
 *
 * @module tools/character-editor/components/editor/CRTEffectsPanel
 */
"use client";

import { useState, useCallback, useId } from "react";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import {
  CRTSettings,
  DEFAULT_CRT_SETTINGS,
  PixelAspectRatio,
  PIXEL_ASPECT_RATIO_LABELS,
} from "@/tools/character-editor/lib/data/crtSettings";

/** The effects themselves. A preview has a pixel aspect ratio as well; an export does not. */
export type CRTEffectSettings = Omit<CRTSettings, "pixelAspectRatio"> & { pixelAspectRatio?: PixelAspectRatio };

export interface CRTEffectsPanelProps<T extends CRTEffectSettings> {
  /** Current CRT settings */
  settings: T;
  /** Callback when settings change */
  onChange: (settings: T) => void;
  /** Whether to offer the pixel aspect ratio. It is offered unless told otherwise. */
  showAspectRatio?: boolean;
  /** Whether panel is collapsed by default */
  defaultCollapsed?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/** Pixel aspect ratio options for dropdown */
const ASPECT_RATIO_OPTIONS: { value: PixelAspectRatio; label: string }[] = [
  { value: "none", label: PIXEL_ASPECT_RATIO_LABELS.none },
  { value: "pal", label: PIXEL_ASPECT_RATIO_LABELS.pal },
  { value: "ntsc", label: PIXEL_ASPECT_RATIO_LABELS.ntsc },
];

/**
 * Collapsible panel for CRT simulation effect settings
 */
export function CRTEffectsPanel<T extends CRTEffectSettings>({
  settings,
  onChange,
  showAspectRatio = true,
  defaultCollapsed = true,
  className = "",
}: CRTEffectsPanelProps<T>) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => !prev);
  }, []);

  const updateSetting = useCallback(
    <K extends keyof CRTEffectSettings>(key: K, value: CRTEffectSettings[K]) => {
      onChange({ ...settings, [key]: value });
    },
    [settings, onChange],
  );

  return (
    <div className={`border border-retro-grid/30 rounded bg-retro-dark/50 ${className}`}>
      {/* Collapsible header */}
      <button
        onClick={toggleCollapsed}
        className="w-full flex items-center justify-between p-2 text-sm text-gray-300 hover:text-retro-cyan transition-colors"
        aria-expanded={!collapsed}
      >
        <span className="font-medium">CRT Effects</span>
        <ChevronDownIcon className={`w-4 h-4 transition-transform ${collapsed ? "" : "rotate-180"}`} />
      </button>

      {/* Collapsible content */}
      {!collapsed && (
        <div className="p-3 pt-1 space-y-4 border-t border-retro-grid/30">
          {/* Scanlines */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor={`${fieldId}-scanlines`} className="text-xs text-gray-400">Scanlines</label>
              <ToggleSwitch id={`${fieldId}-scanlines`} checked={settings.scanlines} onChange={(checked) => updateSetting("scanlines", checked)} />
            </div>
            {settings.scanlines && (
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label htmlFor={`${fieldId}-intensity`} className="text-[10px] text-gray-400">Intensity</label>
                  {settings.scanlinesIntensity !== DEFAULT_CRT_SETTINGS.scanlinesIntensity && (
                    <button
                      onClick={() => updateSetting("scanlinesIntensity", DEFAULT_CRT_SETTINGS.scanlinesIntensity)}
                      className="text-[10px] text-retro-cyan hover:text-retro-pink"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <input
                  id={`${fieldId}-intensity`}
                  aria-label="Scanlines intensity"
                  type="range"
                  min="0"
                  max="100"
                  value={settings.scanlinesIntensity}
                  onChange={(e) => updateSetting("scanlinesIntensity", Number(e.target.value))}
                  className="w-full h-1.5 accent-retro-cyan"
                />
              </div>
            )}
          </div>

          {/* Bloom */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor={`${fieldId}-bloom-glow`} className="text-xs text-gray-400">Bloom / Glow</label>
              <ToggleSwitch id={`${fieldId}-bloom-glow`} checked={settings.bloom} onChange={(checked) => updateSetting("bloom", checked)} />
            </div>
            {settings.bloom && (
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label htmlFor={`${fieldId}-intensity-2`} className="text-[10px] text-gray-400">Intensity</label>
                  {settings.bloomIntensity !== DEFAULT_CRT_SETTINGS.bloomIntensity && (
                    <button
                      onClick={() => updateSetting("bloomIntensity", DEFAULT_CRT_SETTINGS.bloomIntensity)}
                      className="text-[10px] text-retro-cyan hover:text-retro-pink"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <input
                  id={`${fieldId}-intensity-2`}
                  aria-label="Bloom intensity"
                  type="range"
                  min="0"
                  max="100"
                  value={settings.bloomIntensity}
                  onChange={(e) => updateSetting("bloomIntensity", Number(e.target.value))}
                  className="w-full h-1.5 accent-retro-cyan"
                />
              </div>
            )}
          </div>

          {/* Pixel Aspect Ratio */}
          {showAspectRatio && (
            <div className="space-y-1">
              <span className="text-xs text-gray-400">Pixel Aspect Ratio</span>
              <SingleSelectDropdown
                options={ASPECT_RATIO_OPTIONS}
                value={settings.pixelAspectRatio ?? DEFAULT_CRT_SETTINGS.pixelAspectRatio}
                onChange={(value) => updateSetting("pixelAspectRatio", value)}
                ariaLabel="Select pixel aspect ratio"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

CRTEffectsPanel.displayName = "CRTEffectsPanel";
