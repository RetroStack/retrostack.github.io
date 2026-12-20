/**
 * Editor Page Layout Component
 *
 * High-level composition component for full-page editor tools.
 * Provides responsive layout support, automatically switching between
 * small and large screen layouts based on screen size.
 *
 * Features:
 * - Responsive small/large screen layouts
 * - Document header with navigation and status
 * - History slider for undo/redo navigation
 * - Status bar with keyboard shortcuts
 * - Bottom sheets for small screens
 *
 * @module core/editor/layout/EditorPageLayout
 */
"use client";

import type { ReactNode } from "react";
import type { ToolbarItem } from "@/core/components/ResponsiveToolbar";
import type { EditorHistorySliderProps } from "@/core/editor/sections/EditorHistorySlider";
import type { EditorStatusBarProps } from "@/core/editor/sections/EditorStatusBar";
import { SmallScreenEditorLayout } from "@/core/editor/layout/SmallScreenEditorLayout";
import { LargeScreenEditorLayout } from "@/core/editor/layout/LargeScreenEditorLayout";
import { useIsSmallScreen } from "@/core/hooks/useMediaQuery";
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";

export interface EditorPageLayoutProps {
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

  /** Whether to show history slider (default: true if historySliderProps provided) */
  showHistorySlider?: boolean;

  // Status bar
  /** Props for the status bar */
  statusBarProps?: Omit<EditorStatusBarProps, "className">;
  /** Whether to show status bar (default: true) */
  showStatusBar?: boolean;

  // Responsive configuration
  /**
   * Responsive configuration. Defaults apply to large screens; `smallScreen`
   * provides overrides and the bottom-sheet panels. Required: it selects the
   * small- or large-screen layout engine.
   */
  responsiveConfig: EditorResponsiveConfig;

  /** Additional CSS classes for the content area */
  contentClassName?: string;
}

/**
 * High-level layout for editor pages
 *
 * Automatically switches between small and large screen layouts based on screen size.
 * Default settings apply to large screens; small screen can override via responsiveConfig.
 *
 * Layout structure:
 * - Header (via ToolLayout)
 * - Toolbar (via ToolLayout) - uses responsive priorities
 * - EditorDocumentHeader (back, name, dirty, info, controls) - large screens
 * - SmallScreenEditorHeader (compact header) - small screens
 * - ToolContent (left sidebar, main content, right sidebar)
 * - EditorHistorySlider (optional)
 * - EditorStatusBar (optional)
 *
 * @example
 * ```tsx
 * <EditorPageLayout
 *   toolName="Character Editor"
 *   documentName="My Document"
 *   isDirty={editor.isDirty}
 *   responsiveConfig={{
 *     showHistorySlider: true,
 *     showStatusBar: true,
 *     smallScreen: {
 *       panels: [...],
 *     },
 *   }}
 * >
 *   <EditorCanvas />
 * </EditorPageLayout>
 * ```
 */
export function EditorPageLayout({
  headerRevealBreakpoint,
  contentWrapperClassName,
  mainAreaClassName,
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
  historySliderProps,
  showHistorySlider = !!historySliderProps,
  // Status bar
  statusBarProps,
  showStatusBar = true,
  // Responsive config
  responsiveConfig,
  // Styling
  contentClassName = "",
}: EditorPageLayoutProps) {
  const isSmallScreen = useIsSmallScreen();

  // Resolve settings: responsiveConfig overrides prop defaults
  const effectiveShowHistorySlider = responsiveConfig.showHistorySlider ?? showHistorySlider;
  const effectiveShowStatusBar = responsiveConfig.showStatusBar ?? showStatusBar;

  // Small screen layout
  if (isSmallScreen) {
    return (
      <SmallScreenEditorLayout
        headerControlsSlot={headerControlsSlot}
        toolName={toolName}
        pageTitle={pageTitle}
        documentName={documentName}
        isDirty={isDirty}
        isReadOnly={isReadOnly}
        readOnlyLabel={readOnlyLabel}
        backPath={backPath}
        onBack={onBack}
        showUnsavedWarning={showUnsavedWarning}
        unsavedWarningTitle={unsavedWarningTitle}
        unsavedWarningMessage={unsavedWarningMessage}
        onUnsavedConfirm={onUnsavedConfirm}
        toolbarItems={toolbarItems}
        leftSidebar={leftSidebar}
        leftSidebarWidth={leftSidebarWidth}
        leftSidebarTitle={leftSidebarTitle}
        rightSidebar={rightSidebar}
        rightSidebarWidth={rightSidebarWidth}
        rightSidebarTitle={rightSidebarTitle}
        showHistorySlider={effectiveShowHistorySlider}
        historySliderProps={historySliderProps}
        showStatusBar={effectiveShowStatusBar}
        statusBarProps={statusBarProps}
        smallScreenOverrides={responsiveConfig.smallScreen}
        contentClassName={contentClassName}
      >
        {children}
      </SmallScreenEditorLayout>
    );
  }

  // Large screen layout
  return (
    <LargeScreenEditorLayout
      headerRevealBreakpoint={headerRevealBreakpoint}
      contentWrapperClassName={contentWrapperClassName}
      mainAreaClassName={mainAreaClassName}
      toolName={toolName}
      pageTitle={pageTitle}
      documentName={documentName}
      isDirty={isDirty}
      isReadOnly={isReadOnly}
      readOnlyLabel={readOnlyLabel}
      readOnlyTooltip={readOnlyTooltip}
      backPath={backPath}
      backLabel={backLabel}
      onBack={onBack}
      showUnsavedWarning={showUnsavedWarning}
      unsavedWarningTitle={unsavedWarningTitle}
      unsavedWarningMessage={unsavedWarningMessage}
      onUnsavedConfirm={onUnsavedConfirm}
      headerInfoSlot={headerInfoSlot}
      headerControlsSlot={headerControlsSlot}
      toolbarItems={toolbarItems}
      leftSidebar={leftSidebar}
      leftSidebarWidth={leftSidebarWidth}
      leftSidebarTitle={leftSidebarTitle}
      leftSidebarCollapsible={leftSidebarCollapsible}
      rightSidebar={rightSidebar}
      rightSidebarWidth={rightSidebarWidth}
      rightSidebarTitle={rightSidebarTitle}
      rightSidebarCollapsible={rightSidebarCollapsible}
      historySliderProps={historySliderProps}
      statusBarProps={statusBarProps}
      showHistorySlider={effectiveShowHistorySlider}
      showStatusBar={effectiveShowStatusBar}
      contentClassName={contentClassName}
    >
      {children}
    </LargeScreenEditorLayout>
  );
}
