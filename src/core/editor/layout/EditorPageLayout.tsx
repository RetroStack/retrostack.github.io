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
import { ToolLayout, ToolContent, type SmallScreenPanelConfig } from "@/layout/ToolLayout";
import type { ToolbarItem } from "@/core/components/ResponsiveToolbar";
import { EditorDocumentHeader, type EditorDocumentHeaderProps } from "@/core/editor/sections/EditorDocumentHeader";
import { EditorHistorySlider, type EditorHistorySliderProps } from "@/core/editor/sections/EditorHistorySlider";
import { EditorStatusBar, type EditorStatusBarProps } from "@/core/editor/sections/EditorStatusBar";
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
  /** Additional small screen panels (legacy - use responsiveConfig.smallScreen.panels) */
  additionalSmallScreenPanels?: SmallScreenPanelConfig[];

  // History slider
  /** Props for the history slider (omit to hide) */
  historySliderProps?: Omit<EditorHistorySliderProps<unknown>, "className" | "compact">;
  /** Whether to show history slider (default: true if historySliderProps provided) */
  showHistorySlider?: boolean;

  // Status bar
  /** Props for the status bar */
  statusBarProps?: Omit<EditorStatusBarProps, "className">;
  /** Whether to show status bar (default: true) */
  showStatusBar?: boolean;

  // Responsive configuration
  /** Responsive configuration - defaults apply to large screens, smallScreen provides overrides */
  responsiveConfig?: EditorResponsiveConfig;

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
 *     touch: {
 *       enablePinchZoom: true,
 *     },
 *   }}
 * >
 *   <EditorCanvas />
 * </EditorPageLayout>
 * ```
 */
export function EditorPageLayout({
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
  additionalSmallScreenPanels,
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
  const effectiveShowHistorySlider = responsiveConfig?.showHistorySlider ?? showHistorySlider;
  const effectiveShowStatusBar = responsiveConfig?.showStatusBar ?? showStatusBar;

  // Merge legacy additionalSmallScreenPanels with responsiveConfig.smallScreen.panels
  const smallScreenPanels = responsiveConfig?.smallScreen?.panels || additionalSmallScreenPanels;

  // Small screen layout
  if (isSmallScreen && responsiveConfig) {
    return (
      <SmallScreenEditorLayout
        toolName={toolName}
        pageTitle={pageTitle}
        documentName={documentName}
        isDirty={isDirty}
        isReadOnly={isReadOnly}
        readOnlyLabel={readOnlyLabel}
        backPath={backPath}
        onBack={onBack}
        toolbarItems={toolbarItems}
        leftSidebar={leftSidebar}
        leftSidebarWidth={leftSidebarWidth}
        leftSidebarTitle={leftSidebarTitle}
        rightSidebar={rightSidebar}
        rightSidebarWidth={rightSidebarWidth}
        rightSidebarTitle={rightSidebarTitle}
        showHistorySlider={effectiveShowHistorySlider}
        historySliderProps={historySliderProps}
        smallScreenOverrides={{
          ...responsiveConfig.smallScreen,
          panels: smallScreenPanels,
        }}
        contentClassName={contentClassName}
      >
        {children}
      </SmallScreenEditorLayout>
    );
  }

  // Large screen layout (with responsiveConfig support)
  if (responsiveConfig) {
    return (
      <LargeScreenEditorLayout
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

  // Legacy layout (no responsiveConfig provided)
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

  // Render history slider for small screen footer
  const smallScreenHistorySlider = showHistorySlider && historySliderProps ? (
    <EditorHistorySlider {...historySliderProps} compact />
  ) : undefined;

  return (
    <ToolLayout
      title={pageTitle || `${toolName} - ${documentName}`}
      toolName={toolName}
      toolbar={toolbarItems}
      fullHeight
    >
      <div className="h-full flex flex-col">
        {/* Document header */}
        <EditorDocumentHeader {...documentHeaderProps} />

        {/* Main content area with sidebars */}
        <div className="flex-1 min-h-0 flex flex-col">
          <ToolContent
            leftSidebar={leftSidebar}
            leftSidebarWidth={leftSidebarWidth}
            leftSidebarTitle={leftSidebarTitle}
            leftSidebarCollapsible={leftSidebarCollapsible}
            rightSidebar={rightSidebar}
            rightSidebarWidth={rightSidebarWidth}
            rightSidebarTitle={rightSidebarTitle}
            rightSidebarCollapsible={rightSidebarCollapsible}
            additionalSmallScreenPanels={additionalSmallScreenPanels}
            smallScreenFooter={smallScreenHistorySlider}
            className={contentClassName}
          >
            {children}
          </ToolContent>
        </div>

        {/* History slider - large screens only (small screens show in tab bar footer) */}
        {showHistorySlider && historySliderProps && (
          <div className="hidden lg:block">
            <EditorHistorySlider {...historySliderProps} />
          </div>
        )}

        {/* Status bar - large screens only */}
        {showStatusBar && (
          <div className="hidden lg:block">
            <EditorStatusBar {...statusBarProps} />
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
