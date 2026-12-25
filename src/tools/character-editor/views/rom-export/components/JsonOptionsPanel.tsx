"use client";

import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { isJsonFormat } from "@/tools/character-editor/lib/export/wizardTypes";

interface JsonOptionsPanelProps {
  wizard: UseExportWizardReturn;
}

/**
 * JSON format options panel
 */
export function JsonOptionsPanel({ wizard }: JsonOptionsPanelProps) {
  const { formatOptions, updateJsonOptions, roms } = wizard;

  // Type guard
  if (!isJsonFormat(formatOptions)) {
    return null;
  }

  // Estimate file size
  const estimateSize = () => {
    let size = 0;
    for (const rom of roms) {
      // Base metadata size
      size += 200;
      // Pixel data size (if included)
      if (formatOptions.includePixelData) {
        size += rom.characterCount * 100; // Rough estimate
      }
    }
    // Pretty print adds ~50% more size
    if (formatOptions.prettyPrint) {
      size *= 1.5;
    }
    return size;
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Output Options */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Output Options</h3>

        <div className="space-y-3">
          <label className="flex items-center justify-between text-xs text-gray-400 cursor-pointer">
            <div className="flex items-center gap-2">
              <ToggleSwitch
                checked={formatOptions.prettyPrint}
                onChange={(checked) => updateJsonOptions({ prettyPrint: checked })}
              />
              <span>Pretty print (formatted)</span>
            </div>
            <span className="text-gray-400">{formatOptions.prettyPrint ? "Human readable" : "Minified"}</span>
          </label>

          <label className="flex items-center justify-between text-xs text-gray-400 cursor-pointer">
            <div className="flex items-center gap-2">
              <ToggleSwitch
                checked={formatOptions.includePixelData}
                onChange={(checked) => updateJsonOptions({ includePixelData: checked })}
              />
              <span>Include pixel data</span>
            </div>
            <span className="text-gray-400">{formatOptions.includePixelData ? "Full data" : "Metadata only"}</span>
          </label>

          <label className="flex items-center justify-between text-xs text-gray-400 cursor-pointer">
            <div className="flex items-center gap-2">
              <ToggleSwitch
                checked={formatOptions.includeMetadata}
                onChange={(checked) => updateJsonOptions({ includeMetadata: checked })}
              />
              <span>Include metadata</span>
            </div>
            <span className="text-gray-400">Name, description, etc.</span>
          </label>

          <label className="flex items-center justify-between text-xs text-gray-400 cursor-pointer">
            <div className="flex items-center gap-2">
              <ToggleSwitch
                checked={formatOptions.includeConfig}
                onChange={(checked) => updateJsonOptions({ includeConfig: checked })}
              />
              <span>Include configuration</span>
            </div>
            <span className="text-gray-400">Dimensions, padding, etc.</span>
          </label>
        </div>
      </div>

      {/* Preview */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Preview</h3>

        <div className="bg-black/50 rounded-lg p-3 font-mono text-xs text-gray-400">
          <pre className="overflow-x-auto">
            {formatOptions.prettyPrint
              ? `{
  "characterSets": [
    {
${
  formatOptions.includeMetadata
    ? `      "metadata": {
        "name": "${roms[0]?.name || "Character Set"}",
        "characterCount": ${roms[0]?.characterCount || 256}
      },`
    : ""
}
${
  formatOptions.includeConfig
    ? `      "config": {
        "width": 8,
        "height": 8
      },`
    : ""
}
${
  formatOptions.includePixelData
    ? `      "characters": [
        { "pixels": [[0,0,1,1,...]] },
        ...
      ]`
    : `      "characters": []`
}
    }
  ]
}`
              : `{"characterSets":[{"metadata":{...},"characters":[...]}]}`}
          </pre>
        </div>

        <div className="mt-3 flex justify-between items-center text-xs">
          <span className="text-gray-400">Estimated size:</span>
          <span className="text-gray-400">{formatSize(estimateSize())}</span>
        </div>
      </div>

      {/* Info */}
      <div className="bg-retro-navy/30 rounded-lg p-4 border border-retro-grid/20">
        <h4 className="text-xs font-medium text-gray-400 mb-2">About JSON Export</h4>
        <ul className="text-xs text-gray-400 space-y-1">
          <li>• JSON format is ideal for web applications and data processing</li>
          <li>• Pixel data is stored as 2D arrays for each character</li>
          <li>• Multi-ROM exports include all character sets in a single array</li>
          <li>• Not yet importable: the editor has no reader for this format</li>
        </ul>
      </div>
    </div>
  );
}
