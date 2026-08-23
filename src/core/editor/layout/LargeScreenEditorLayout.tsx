/**
 * Large Screen Editor Layout Component
 *
 * A specialized layout composition for editor pages on large screens (>= 1024px).
 * Renders the full experience with sidebars, history slider, and status bar.
 *
 * This component is used internally by EditorPageLayout when screen is large.
 *
 * @module core/editor/layout/LargeScreenEditorLayout
 */
"use client";

import type { ReactNode } from "react";
import { ToolLayout, ToolContent } from "@/layout/ToolLayout";
import type { ToolbarItem } from "@/core/components/ResponsiveToolbar";
import { EditorDocumentHeader, type EditorDocumentHeaderProps } from "@/core/editor/sections/EditorDocumentHeader";
import { EditorHistorySlider, type EditorHistorySliderProps } from "@/core/editor/sections/EditorHistorySlider";
import { EditorStatusBar, type EditorStatusBarProps } from "@/core/editor/sections/EditorStatusBar";

export interface LargeScreenEditorLayoutProps {
  /** Main editor content */
  children: ReactNode;

  /** Tool name displayed in header */
  toolName: string;

  /** Page title for accessibility */
  pageTitle?: string;

  // Document header props
  /** Document name */
  documentName: string;
  /** Whether document has unsaved changes */
  isDirty: boolean;
  /** Whether document is read-only */
  isReadOnly?: boolean;
  /** Read-only badge label */
  readOnlyLabel?: string;
  /** Read-only tooltip */
  readOnlyTooltip?: string;
  /** Navigation path for back button */
  backPath?: string;
  /** Back button label */
  backLabel?: string;
  /** Callback when back is clicked */
  onBack?: () => void;
  /** Whether to show unsaved warning on navigation */
  showUnsavedWarning?: boolean;
  /** Custom unsaved warning title */
  unsavedWarningTitle?: string;
  /** Custom unsaved warning message */
  unsavedWarningMessage?: string;
  /** Callback when unsaved warning is confirmed */
  onUnsavedConfirm?: () => void;
  /** Slot for editor-specific info in header */
  headerInfoSlot?: ReactNode;
  /** Slot for viewport controls in header */
  headerControlsSlot?: ReactNode;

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
  /** Whether left sidebar is collapsible */
  leftSidebarCollapsible?: boolean;
  /** Right sidebar content */
  rightSidebar?: ReactNode;
  /** Right sidebar width */
  rightSidebarWidth?: string;
  /** Right sidebar title */
  rightSidebarTitle?: string;
  /** Whether right sidebar is collapsible */
  rightSidebarCollapsible?: boolean;

  // History slider
  /** Whether to show history slider */
  showHistorySlider?: boolean;
  /** Props for the history slider (omit to hide) */
  historySliderProps?: Omit<EditorHistorySliderProps, "className" | "compact">;

  /**
   * Extra classes for the outermost content wrapper.
   *
   * Exists for `overflow-hidden`. An editor whose viewport is virtual-scrolled -
   * the binary editor's hex grid is - needs a clipping context here, and without
   * a way to add one the grid scrolls the page instead of itself.
   */
  contentWrapperClassName?: string;

  /** Extra classes for the main content area, between the header and the footer. */
  mainAreaClassName?: string;

  /** Viewport width at which the header reveals its label, name and info slot. */
  headerRevealBreakpoint?: "sm" | "md" | "lg";


  // Status bar
  /** Whether to show status bar */
  showStatusBar?: boolean;
  /** Props for the status bar */
  statusBarProps?: Omit<EditorStatusBarProps, "className">;

  /** Additional CSS classes for the content area */
  contentClassName?: string;
}

/**
 * Large screen-specific layout for editor pages
 */
export function LargeScreenEditorLayout({
  headerRevealBreakpoint,
  contentWrapperClassName = "",
  mainAreaClassName = "",
  children,
  toolName,
  pageTitle,
  // Document header props
  documentName,
  isDirty,
  isReadOnly = false,
  readOnlyLabel,
  readOnlyTooltip,
  backPath,
  backLabel,
  onBack,
  showUnsavedWarning = true,
  unsavedWarningTitle,
  unsavedWarningMessage,
  onUnsavedConfirm,
  headerInfoSlot,
  headerControlsSlot,
  // Toolbar
  toolbarItems,
  // Sidebars
  leftSidebar,
  leftSidebarWidth = "220px",
  leftSidebarTitle = "Panel",
  leftSidebarCollapsible = true,
  rightSidebar,
  rightSidebarWidth = "80px",
  rightSidebarTitle = "Tools",
  rightSidebarCollapsible = true,
  // History slider
  showHistorySlider = true,
  historySliderProps,
  // Status bar
  showStatusBar = true,
  statusBarProps,
  // Styling
  contentClassName = "",
}: LargeScreenEditorLayoutProps) {

  // Build document header props
  const documentHeaderProps: EditorDocumentHeaderProps = {
    documentName,
    isDirty,
    isReadOnly,
    readOnlyLabel,
    readOnlyTooltip,
    backPath,
    backLabel,
    onBack,
    showUnsavedWarning,
    unsavedWarningTitle,
    unsavedWarningMessage,
    onUnsavedConfirm,
    infoSlot: headerInfoSlot,
    viewportControlsSlot: headerControlsSlot,
  };

  return (
    <ToolLayout
      title={pageTitle || `${toolName} - ${documentName}`}
      toolName={toolName}
      toolbar={toolbarItems}
      fullHeight
    >
      <div className={`h-full flex flex-col ${contentWrapperClassName}`}>
        {/* Document header */}
        <EditorDocumentHeader {...documentHeaderProps} revealBreakpoint={headerRevealBreakpoint} />

        {/* Main content area with sidebars */}
        <div className={`flex-1 min-h-0 flex flex-col ${mainAreaClassName}`}>
          <ToolContent
            leftSidebar={leftSidebar}
            leftSidebarWidth={leftSidebarWidth}
            leftSidebarTitle={leftSidebarTitle}
            leftSidebarCollapsible={leftSidebarCollapsible}
            rightSidebar={rightSidebar}
            rightSidebarWidth={rightSidebarWidth}
            rightSidebarTitle={rightSidebarTitle}
            rightSidebarCollapsible={rightSidebarCollapsible}
            className={contentClassName}
          >
            {children}
          </ToolContent>
        </div>

        {/* History slider */}
        {showHistorySlider && historySliderProps && (
          <EditorHistorySlider {...historySliderProps} />
        )}

        {/* Status bar */}
        {showStatusBar && statusBarProps && (
          <EditorStatusBar {...statusBarProps} />
        )}
      </div>
    </ToolLayout>
  );
}
