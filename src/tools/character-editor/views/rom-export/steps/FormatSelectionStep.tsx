"use client";

import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import {
  WizardExportFormat,
  WIZARD_FORMAT_INFO,
  ExportFormatMeta,
} from "@/tools/character-editor/lib/export/wizardTypes";
import { FileWithLinesIcon } from "@/core/components/icons/FileIcons";
import { CheckmarkIcon } from "@/core/components/icons/StatusIcons";
import { TextPreviewIcon } from "@/core/components/icons/EditorIcons";
import { CodeIcon, MicrochipIcon } from "@/core/components/icons/TechIcons";

interface FormatSelectionStepProps {
  wizard: UseExportWizardReturn;
}

/**
 * Format card icons
 */
function FormatIcon({ format, className = "" }: { format: WizardExportFormat; className?: string }) {
  const iconClass = `w-8 h-8 ${className}`;

  switch (format) {
    case "binary":
      return (
        <MicrochipIcon className={iconClass} />
      );
    case "json":
      return (
        <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
        </svg>
      );
    case "source-code":
      return (
        <CodeIcon className={iconClass} />
      );
    case "png":
      return (
        <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      );
    case "reference-sheet":
      return (
        <FileWithLinesIcon className={iconClass} />
      );
    case "psf":
    case "bdf":
      return <TextPreviewIcon className={iconClass} />;
    default:
      return null;
  }
}

/**
 * Format card component
 */
interface FormatCardProps {
  format: ExportFormatMeta;
  isSelected: boolean;
  isMultiRom: boolean;
  isDisabled?: boolean;
  disabledReason?: string;
  onSelect: () => void;
}

function FormatCard({ format, isSelected, isMultiRom, isDisabled, disabledReason, onSelect }: FormatCardProps) {
  const colorClasses = {
    cyan: {
      icon: "text-retro-cyan",
      border: "border-retro-cyan",
      bg: "bg-retro-cyan/10",
      iconBg: "bg-retro-cyan/20",
    },
    pink: {
      icon: "text-retro-pink",
      border: "border-retro-pink",
      bg: "bg-retro-pink/10",
      iconBg: "bg-retro-pink/20",
    },
    amber: {
      icon: "text-retro-amber",
      border: "border-retro-amber",
      bg: "bg-retro-amber/10",
      iconBg: "bg-retro-amber/20",
    },
    violet: {
      icon: "text-retro-violet",
      border: "border-retro-violet",
      bg: "bg-retro-violet/10",
      iconBg: "bg-retro-violet/20",
    },
  };

  const colors = colorClasses[format.iconColor];

  const handleClick = () => {
    if (isDisabled) return;
    onSelect();
  };

  return (
    <button
      onClick={handleClick}
      disabled={isDisabled}
      className={`
        w-full text-left p-4 rounded-lg border-2 transition-all relative
        ${
          isDisabled
            ? "border-retro-grid/20 opacity-50 cursor-not-allowed"
            : isSelected
              ? `${colors.border} ${colors.bg}`
              : "border-retro-grid/30 hover:border-retro-grid/50 hover:bg-retro-navy/30"
        }
      `}
    >
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div
          className={`w-12 h-12 rounded-lg ${isDisabled ? "bg-gray-700/20" : colors.iconBg} flex items-center justify-center shrink-0`}
        >
          <FormatIcon format={format.id} className={isDisabled ? "text-gray-600" : colors.icon} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3
              className={`text-base font-medium ${isDisabled ? "text-gray-500" : isSelected ? "text-white" : "text-gray-200"}`}
            >
              {format.name}
            </h3>
            {isSelected && !isDisabled && (
              <CheckmarkIcon className={`w-5 h-5 ${colors.icon}`} />
            )}
          </div>
          <p className={`text-sm mt-1 ${isDisabled ? "text-gray-600" : "text-gray-400"}`}>
            {isDisabled && disabledReason ? disabledReason : format.description}
          </p>

          {/* Extensions and multi-ROM support */}
          <div className="flex items-center gap-3 mt-2 text-xs">
            <span className={isDisabled ? "text-gray-600" : "text-gray-400"}>{format.extensions.join(", ")}</span>
            {!isDisabled && isMultiRom && format.supportsMultiRom && (
              <span className="px-1.5 py-0.5 rounded bg-retro-cyan/20 text-retro-cyan">Multi-ROM</span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

/**
 * Step 2: Format Selection
 */
export function FormatSelectionStep({ wizard }: FormatSelectionStepProps) {
  const { exportFormat, setExportFormat, isMultiRom, roms } = wizard;

  // Check if all ROMs are character sets (required for some formats)
  const allAreCharacterSets = roms.every((rom) => rom.type === "character-set");

  // Group formats by category
  const dataFormats = WIZARD_FORMAT_INFO.filter((f) => f.category === "data");
  const codeFormats = WIZARD_FORMAT_INFO.filter((f) => f.category === "code");
  const visualFormats = WIZARD_FORMAT_INFO.filter((f) => f.category === "visual");
  const fontFormats = WIZARD_FORMAT_INFO.filter((f) => f.category === "font");

  return (
    <div className="space-y-8">
      {/* Data formats */}
      <div>
        <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">Data Formats</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {dataFormats.map((format) => {
            const isDisabled = format.requiresCharacterSet && !allAreCharacterSets;
            return (
              <FormatCard
                key={format.id}
                format={format}
                isSelected={exportFormat === format.id}
                isMultiRom={isMultiRom}
                isDisabled={isDisabled}
                disabledReason={format.disabledReason}
                onSelect={() => setExportFormat(format.id)}
              />
            );
          })}
        </div>
      </div>

      {/* Code formats */}
      <div>
        <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">Code Formats</h3>
        <div className="grid gap-3">
          {codeFormats.map((format) => {
            const isDisabled = format.requiresCharacterSet && !allAreCharacterSets;
            return (
              <FormatCard
                key={format.id}
                format={format}
                isSelected={exportFormat === format.id}
                isMultiRom={isMultiRom}
                isDisabled={isDisabled}
                disabledReason={format.disabledReason}
                onSelect={() => setExportFormat(format.id)}
              />
            );
          })}
        </div>
      </div>

      {/* Visual formats */}
      <div>
        <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">Visual Formats</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {visualFormats.map((format) => {
            const isDisabled = format.requiresCharacterSet && !allAreCharacterSets;
            return (
              <FormatCard
                key={format.id}
                format={format}
                isSelected={exportFormat === format.id}
                isMultiRom={isMultiRom}
                isDisabled={isDisabled}
                disabledReason={format.disabledReason}
                onSelect={() => setExportFormat(format.id)}
              />
            );
          })}
        </div>
      </div>

      {/* Font formats */}
      <div>
        <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">Font Formats</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {fontFormats.map((format) => {
            const isDisabled = format.requiresCharacterSet && !allAreCharacterSets;
            return (
              <FormatCard
                key={format.id}
                format={format}
                isSelected={exportFormat === format.id}
                isMultiRom={isMultiRom}
                isDisabled={isDisabled}
                disabledReason={format.disabledReason}
                onSelect={() => setExportFormat(format.id)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
