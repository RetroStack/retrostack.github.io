/**
 * Editor Toolbar Component
 *
 * A configuration-driven toolbar component for editor tools.
 * Supports both vertical and horizontal layouts with sections,
 * collapsible groups, and custom content.
 *
 * Features:
 * - Configuration-driven via ToolbarConfig
 * - Vertical and horizontal orientations
 * - Collapsible sections with headers
 * - Custom section content for special layouts
 * - Automatic separator insertion between sections
 *
 * @module core/editor/components/EditorToolbar
 */
"use client";

import { useState, useCallback, Fragment } from "react";
import { ToolbarButton } from "@/core/editor/components/ToolbarButton";
import { ToolbarSeparator } from "@/core/editor/components/ToolbarSeparator";
import type {
  ToolbarConfig,
  ToolbarSectionConfig,
  ToolbarItemConfig,
  ToolbarOrientation,
} from "@/core/editor/lib/toolbarTypes";
import { ChevronDownIcon } from "@/core/components/icons/UIIcons";

/**
 * Props for EditorToolbar
 */
export type EditorToolbarProps = ToolbarConfig;

/**
 * Collapsible section header for vertical toolbars
 */
interface CollapsibleSectionProps {
  id: string;
  label: string;
  isExpanded: boolean;
  onToggle: (id: string) => void;
  children: React.ReactNode;
}

function CollapsibleSection({
  id,
  label,
  isExpanded,
  onToggle,
  children,
}: CollapsibleSectionProps) {
  return (
    <div className="w-full">
      <button
        onClick={() => onToggle(id)}
        className="w-full flex items-center justify-between px-1 py-0.5 text-[10px] font-medium text-gray-500 hover:text-gray-300 transition-colors"
        aria-expanded={isExpanded}
        aria-controls={`toolbar-section-${id}`}
      >
        <span>{label}</span>
        <ChevronDownIcon
          className={`w-3 h-3 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={`toolbar-section-${id}`}
        className={`overflow-hidden transition-all duration-200 ease-in-out ${
          isExpanded ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="py-1">{children}</div>
      </div>
    </div>
  );
}

/**
 * Render toolbar items
 */
function ToolbarItems({
  items,
  orientation,
  disabled,
}: {
  items: ToolbarItemConfig[];
  orientation: ToolbarOrientation;
  disabled?: boolean;
}) {
  const tooltipPosition = orientation === "horizontal" ? "top" : "left";

  return (
    <>
      {items.map((item) => (
        <ToolbarButton
          key={item.id}
          onClick={item.onClick}
          disabled={disabled || item.disabled}
          tooltip={item.tooltip}
          shortcut={item.shortcut}
          previewContent={item.previewContent}
          active={item.active}
          activeColor={item.activeColor}
          tooltipPosition={tooltipPosition}
          className={item.className}
          ariaLabel={item.label}
        >
          {item.icon}
        </ToolbarButton>
      ))}
    </>
  );
}

/**
 * Render a single section
 */
function ToolbarSectionContent({
  section,
  orientation,
  showSectionTitles,
  disabled,
  isExpanded,
  onToggle,
}: {
  section: ToolbarSectionConfig;
  orientation: ToolbarOrientation;
  showSectionTitles: boolean;
  disabled?: boolean;
  isExpanded: boolean;
  onToggle: (id: string) => void;
}) {
  const isHorizontal = orientation === "horizontal";
  const flexDirection = isHorizontal ? "flex-row" : "flex-col";

  // Custom content takes precedence
  if (section.customContent) {
    if (section.collapsible && showSectionTitles && section.title) {
      return (
        <CollapsibleSection
          id={section.id}
          label={section.title}
          isExpanded={isExpanded}
          onToggle={onToggle}
        >
          {section.customContent}
        </CollapsibleSection>
      );
    }

    return (
      <div className={`flex ${flexDirection} items-center gap-1`}>
        {showSectionTitles && section.title && !isHorizontal && (
          <div className="text-[10px] font-medium text-gray-500 mb-0.5">
            {section.title}
          </div>
        )}
        {section.customContent}
      </div>
    );
  }

  // Standard items rendering
  if (section.collapsible && showSectionTitles && section.title) {
    return (
      <CollapsibleSection
        id={section.id}
        label={section.title}
        isExpanded={isExpanded}
        onToggle={onToggle}
      >
        <div className={`flex ${flexDirection} items-center gap-1`}>
          <ToolbarItems
            items={section.items}
            orientation={orientation}
            disabled={disabled}
          />
        </div>
      </CollapsibleSection>
    );
  }

  return (
    <div className={`flex ${flexDirection} items-center gap-1`}>
      {showSectionTitles && section.title && (
        <div
          className={`text-[10px] font-medium text-gray-500 ${isHorizontal ? "mr-1" : "mb-0.5"}`}
        >
          {section.title}
        </div>
      )}
      <ToolbarItems
        items={section.items}
        orientation={orientation}
        disabled={disabled}
      />
    </div>
  );
}

/**
 * Configuration-driven editor toolbar
 */
export function EditorToolbar({
  sections,
  orientation = "vertical",
  showSectionTitles = true,
  disabled = false,
  className = "",
  ariaLabel = "Editor toolbar",
}: EditorToolbarProps) {
  // Track expanded state for collapsible sections
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => {
    const initialExpanded = new Set<string>();
    sections.forEach((section) => {
      if (section.collapsible && section.defaultExpanded !== false) {
        initialExpanded.add(section.id);
      } else if (!section.collapsible) {
        initialExpanded.add(section.id);
      }
    });
    return initialExpanded;
  });

  const toggleSection = useCallback((id: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const isHorizontal = orientation === "horizontal";

  const containerClasses = `
    flex items-center gap-1 bg-retro-navy/50
    ${
      isHorizontal
        ? "flex-row flex-wrap justify-center py-2 px-4 border-b border-retro-grid/30"
        : "flex-col py-1 px-2 border-l border-retro-grid/30 overflow-y-auto"
    }
    ${className}
  `;

  return (
    <div
      className={containerClasses}
      role="toolbar"
      aria-label={ariaLabel}
      data-testid="editor-toolbar"
    >
      {sections.map((section, index) => (
        <Fragment key={section.id}>
          <ToolbarSectionContent
            section={section}
            orientation={orientation}
            showSectionTitles={showSectionTitles}
            disabled={disabled}
            isExpanded={expandedSections.has(section.id)}
            onToggle={toggleSection}
          />
          {/* Add separator between sections (not after the last one) */}
          {index < sections.length - 1 && (
            <ToolbarSeparator orientation={orientation} />
          )}
        </Fragment>
      ))}
    </div>
  );
}
