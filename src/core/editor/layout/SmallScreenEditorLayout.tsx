/**
 * Small Screen Editor Layout Component
 *
 * A specialized layout composition for editor pages on small screens (< 1024px).
 * Renders compact header and bottom sheets for panels.
 *
 * This component is used internally by EditorPageLayout when screen is small.
 *
 * @module core/editor/layout/SmallScreenEditorLayout
 */
"use client";

import type { ReactNode } from "react";
import { ToolLayout, ToolContent, type SmallScreenPanelConfig as ToolSmallScreenPanelConfig } from "@/layout/ToolLayout";
import type { ToolbarItem } from "@/core/components/ResponsiveToolbar";
import { SmallScreenEditorHeader } from "@/core/editor/sections/SmallScreenEditorHeader";
import { EditorHistorySlider, type EditorHistorySliderProps } from "@/core/editor/sections/EditorHistorySlider";
import type { EditorSmallScreenOverrides, SmallScreenPanelConfig } from "@/core/editor/lib/types";

export interface SmallScreenEditorLayoutProps {
  /** Main editor content */
  children: ReactNode;

  /** Tool name displayed in header */
  toolName: string;

  /** Page title for accessibility */
  pageTitle?: string;

  // Document info
  /** Document name */
  documentName: string;
  /** Whether document has unsaved changes */
  isDirty: boolean;
  /** Whether document is read-only */
  isReadOnly?: boolean;
  /** Read-only badge label */
  readOnlyLabel?: string;
  /** Navigation path for back button */
  backPath?: string;
  /** Back button label */
  backLabel?: string;
  /** Callback when back is clicked */
  onBack?: () => void;

  // Toolbar
  /** Toolbar items */
  toolbarItems?: ToolbarItem[];

  // Sidebars (passed to ToolContent)
  /** Left sidebar content */
  leftSidebar?: ReactNode;
  /** Left sidebar width */
  leftSidebarWidth?: string;
  /** Left sidebar title */
  leftSidebarTitle?: string;
  /** Right sidebar content */
  rightSidebar?: ReactNode;
  /** Right sidebar width */
  rightSidebarWidth?: string;
  /** Right sidebar title */
  rightSidebarTitle?: string;

  // History slider
  /** Whether to show history slider */
  showHistorySlider?: boolean;
  /** Props for the history slider */
  historySliderProps?: Omit<EditorHistorySliderProps, "className" | "compact">;

  // Small screen configuration
  /** Small screen-specific overrides */
  smallScreenOverrides?: EditorSmallScreenOverrides;

  /** Additional CSS classes for the content area */
  contentClassName?: string;

  /**
   * Controls rendered at the trailing edge of the header.
   *
   * Small screens need these as much as large ones - the binary editor's
   * hex/dec/bin/oct selector is the only way to change how bytes render, and
   * dropping it on a phone removes the capability rather than deferring it.
   */
  headerControlsSlot?: ReactNode;
}

/**
 * Convert our SmallScreenPanelConfig to ToolLayout's SmallScreenPanelConfig
 */
function convertPanelConfig(panels: SmallScreenPanelConfig[] | undefined): ToolSmallScreenPanelConfig[] {
  if (!panels) return [];
  return panels.map((panel) => ({
    id: panel.id,
    title: panel.title,
    icon: panel.icon,
    content: panel.content,
    activeColor: panel.activeColor,
  }));
}

/**
 * Small screen-specific layout for editor pages
 *
 * @example
 * ```tsx
 * <SmallScreenEditorLayout
 *   toolName="Character Editor"
 *   documentName="My Document"
 *   isDirty={editor.isDirty}
 *   toolbarItems={toolbarItems}
 *   showHistorySlider={true}
 *   historySliderProps={historySliderProps}
 *   smallScreenOverrides={{
 *     panels: [...],
 *   }}
 * >
 *   <EditorCanvas />
 * </SmallScreenEditorLayout>
 * ```
 */
export function SmallScreenEditorLayout({
  headerControlsSlot,
  children,
  toolName,
  pageTitle,
  documentName,
  isDirty,
  isReadOnly = false,
  readOnlyLabel,
  backPath,
  onBack,
  toolbarItems,
  leftSidebar,
  leftSidebarWidth = "220px",
  leftSidebarTitle = "Panel",
  rightSidebar,
  rightSidebarWidth = "80px",
  rightSidebarTitle = "Tools",
  showHistorySlider = false,
  historySliderProps,
  smallScreenOverrides,
  contentClassName = "",
}: SmallScreenEditorLayoutProps) {
  // Check for small screen override of showHistorySlider
  const shouldShowHistorySlider = smallScreenOverrides?.showHistorySlider ?? showHistorySlider;

  // Footer with history slider (if enabled)
  const footerContent = shouldShowHistorySlider && historySliderProps ? (
    <EditorHistorySlider {...historySliderProps} compact />
  ) : undefined;

  // Convert panels to ToolContent format
  const smallScreenPanels = convertPanelConfig(smallScreenOverrides?.panels);

  return (
    <ToolLayout
      title={pageTitle || `${toolName} - ${documentName}`}
      toolName={toolName}
      toolbar={toolbarItems}
      fullHeight
    >
      <div className="h-full flex flex-col">
        {/* Header */}
        <SmallScreenEditorHeader
          controlsSlot={headerControlsSlot}
          documentName={documentName}
          isDirty={isDirty}
          isReadOnly={isReadOnly}
          readOnlyLabel={readOnlyLabel}
          backPath={backPath}
          onBack={onBack}
        />

        {/* Main content area with sidebars as bottom sheets */}
        <div className="flex-1 min-h-0 relative">
          <ToolContent
            leftSidebar={leftSidebar}
            leftSidebarWidth={leftSidebarWidth}
            leftSidebarTitle={leftSidebarTitle}
            rightSidebar={rightSidebar}
            rightSidebarWidth={rightSidebarWidth}
            rightSidebarTitle={rightSidebarTitle}
            additionalSmallScreenPanels={smallScreenPanels}
            smallScreenFooter={footerContent}
            className={contentClassName}
          >
            {children}
          </ToolContent>
        </div>
      </div>
    </ToolLayout>
  );
}
