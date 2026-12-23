/**
 * Tool Page Layout Components
 *
 * Layout wrapper for tool pages (character-rom-editor, etc.).
 * Provides consistent structure with header, optional toolbar,
 * main content area, and optional footer.
 *
 * Components:
 * - ToolLayout: Full page wrapper with viewport locking
 * - ToolContent: Content area with optional sidebars (left, right, or both)
 *
 * Designed for full-height tool interfaces that shouldn't scroll
 * the page, only their internal content areas.
 *
 * Small screen behavior:
 * - Sidebars display as bottom sheets on small screens (below lg breakpoint)
 * - Floating tab bar at bottom allows toggling sheets
 * - Content area takes full height when sheets are closed
 *
 * @module components/layout/ToolLayout
 */
"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Header } from "./views/Header";
import { Footer } from "./views/Footer";
import { ResponsiveToolbar, ToolbarItem } from "@/core/components/ResponsiveToolbar";
import { BottomSheet } from "@/core/components/BottomSheet";
import { useIsSmallScreen } from "@/core/hooks/useMediaQuery";

interface ToolLayoutProps {
  title: string;
  children: React.ReactNode;
  toolbar?: ToolbarItem[];
  showFooter?: boolean;
  fullHeight?: boolean;
  className?: string;
  /** Tool name to display in the header next to the logo */
  toolName?: string;
  /** Shorter tool name for small screens (falls back to toolName if not provided) */
  toolNameShort?: string;
  /**
   * The tool prints a report of its own. When printing, the site header is left off
   * and the viewport lock is released (see `.tool-printable` in globals.css), so the
   * report runs over as many pages as it needs instead of being clipped to one.
   */
  printable?: boolean;
}

export function ToolLayout({
  title,
  children,
  toolbar,
  showFooter = false,
  fullHeight = true,
  className = "",
  toolName,
  toolNameShort,
  printable = false,
}: ToolLayoutProps) {
  const header = <Header toolName={toolName} toolNameShort={toolNameShort} />;
  return (
    <div className={`flex flex-col safe-top ${fullHeight ? "viewport-locked" : "min-h-screen"} ${printable ? "tool-printable" : ""}`}>
      {printable ? <div className="print:hidden">{header}</div> : header}

      {/* Toolbar */}
      {toolbar && toolbar.length > 0 && (
        <ResponsiveToolbar actions={toolbar} sticky className="mt-[var(--header-height)]" />
      )}

      {/* Main Content */}
      <main
        id="main-content"
        className={`
          flex-1 bg-retro-dark
          ${!toolbar?.length ? "mt-[var(--header-height)]" : ""}
          ${fullHeight ? "tool-canvas overflow-hidden" : ""}
          ${className}
        `}
      >
        {/* Screen reader only title */}
        <h1 className="sr-only">{title}</h1>

        {children}
      </main>

      {/* Footer - optional for tool pages */}
      {showFooter && <Footer />}
    </div>
  );
}

/**
 * Small screen panel configuration for bottom sheets
 */
export interface SmallScreenPanelConfig {
  /** Unique identifier for the panel */
  id: string;
  /** Title shown in bottom sheet header */
  title: string;
  /** Icon component for the tab button */
  icon: React.ReactNode;
  /** Panel content */
  content: React.ReactNode;
  /** Active color variant */
  activeColor?: "cyan" | "pink" | "amber";
}

/**
 * A simpler content wrapper for tool pages that don't need the full layout.
 * Use this inside ToolLayout for the main content area.
 * Supports single sidebar (left or right) or dual sidebars (left and right).
 *
 * On small screens (below lg breakpoint), sidebars are rendered as bottom sheets
 * with a floating tab bar for access.
 */
interface ToolContentProps {
  children: React.ReactNode;
  /** Legacy single sidebar prop */
  sidebar?: React.ReactNode;
  /** Legacy sidebar position prop */
  sidebarPosition?: "left" | "right";
  /** Legacy sidebar width prop */
  sidebarWidth?: string;
  /** Left sidebar content */
  leftSidebar?: React.ReactNode;
  /** Left sidebar width */
  leftSidebarWidth?: string;
  /** Left sidebar title (shown in bottom sheet header on small screens) */
  leftSidebarTitle?: string;
  /** Right sidebar content */
  rightSidebar?: React.ReactNode;
  /** Right sidebar width */
  rightSidebarWidth?: string;
  /** Right sidebar title (shown in bottom sheet header on small screens) */
  rightSidebarTitle?: string;
  /** Whether left sidebar should be collapsible on small screens */
  leftSidebarCollapsible?: boolean;
  /** Whether right sidebar should be collapsible on small screens */
  rightSidebarCollapsible?: boolean;
  /** Whether to use bottom sheets on small screens (default: true) */
  useBottomSheets?: boolean;
  /** Additional small screen panels shown in bottom tab bar */
  additionalSmallScreenPanels?: SmallScreenPanelConfig[];
  /** Footer content to show below the tab bar on small screens (e.g., history slider) */
  smallScreenFooter?: React.ReactNode;
  className?: string;
}

export function ToolContent({
  children,
  sidebar,
  sidebarPosition = "left",
  sidebarWidth = "280px",
  leftSidebar,
  leftSidebarWidth = "220px",
  leftSidebarTitle = "Panel",
  rightSidebar,
  rightSidebarWidth = "80px",
  rightSidebarTitle = "Tools",
  leftSidebarCollapsible = true,
  rightSidebarCollapsible = true,
  useBottomSheets = true,
  additionalSmallScreenPanels = [],
  smallScreenFooter,
  className = "",
}: ToolContentProps) {
  const isSmallScreen = useIsSmallScreen();
  const [activeSheet, setActiveSheet] = useState<string | null>(null);

  /**
   * How much room the fixed bottom bar actually takes.
   *
   * The content used to reserve a hard `pb-14` — 56px — while the bar holds the
   * tab row *and* `smallScreenFooter`, which is the history slider all three
   * editors enable. Measured on a phone that came to 114px, so 58px of the
   * content was permanently underneath it: a third of Chiptune's piano roll
   * viewport, with `elementFromPoint` returning the tab bar and taps there
   * doing nothing. Even with no footer the tab row alone is 72px, so the
   * padding under-reserved on every small-screen tool.
   *
   * Measured rather than derived: the bar's height depends on what a tool puts
   * in the footer, and on the safe-area inset, which varies by device.
   */
  const bottomBarRef = useRef<HTMLDivElement>(null);
  const [bottomBarHeight, setBottomBarHeight] = useState(56);

  useEffect(() => {
    const element = bottomBarRef.current;
    if (!element) return;

    // `offsetHeight`, not `contentRect`: the bar has a top border and safe-area
    // padding, and both occupy space the content must clear.
    const measure = () => setBottomBarHeight(element.offsetHeight);
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isSmallScreen, smallScreenFooter]);

  // Legacy single sidebar support
  const effectiveLeftSidebar = leftSidebar ?? (sidebarPosition === "left" ? sidebar : undefined);
  const effectiveRightSidebar = rightSidebar ?? (sidebarPosition === "right" ? sidebar : undefined);
  const effectiveLeftWidth = leftSidebar ? leftSidebarWidth : sidebarWidth;
  const effectiveRightWidth = rightSidebar ? rightSidebarWidth : sidebarWidth;

  const openSheet = useCallback((id: string) => setActiveSheet(id), []);
  const closeSheet = useCallback(() => setActiveSheet(null), []);

  // No sidebars
  if (!effectiveLeftSidebar && !effectiveRightSidebar) {
    return <div className={`h-full overflow-auto ${className}`}>{children}</div>;
  }

  // Small screen bottom sheet layout
  const hasAnySmallScreenPanel = leftSidebarCollapsible || rightSidebarCollapsible || additionalSmallScreenPanels.length > 0;
  if (isSmallScreen && useBottomSheets && hasAnySmallScreenPanel) {
    // Helper to get active color classes
    const getActiveColorClasses = (color: "cyan" | "pink" | "amber" = "cyan") => {
      switch (color) {
        case "pink":
          return "bg-retro-pink/20 text-retro-pink";
        case "amber":
          return "bg-retro-amber/20 text-retro-amber-text";
        default:
          return "bg-retro-cyan/20 text-retro-cyan";
      }
    };

    return (
      <div className="h-full flex flex-col relative">
        {/* Main Content - full height */}
        <div
          className={`
            flex-1 overflow-auto
            flex items-center justify-center
            ${className}
          `}
          style={{ paddingBottom: bottomBarHeight }}
        >
          {children}
        </div>

        {/* Bottom Tab Bar */}
        <div
          ref={bottomBarRef}
          className="fixed bottom-0 left-0 right-0 z-30 bg-retro-navy border-t border-retro-grid/50 safe-bottom"
        >
          <div className="flex justify-around py-2 px-4">
            {effectiveLeftSidebar && leftSidebarCollapsible && (
              <button
                onClick={() => openSheet("left")}
                className={`
                  flex flex-col items-center gap-1 px-3 py-2 rounded-lg
                  transition-colors min-w-[60px]
                  ${activeSheet === "left" ? "bg-retro-cyan/20 text-retro-cyan" : "text-gray-400 hover:text-gray-200"}
                `}
                aria-label={`Open ${leftSidebarTitle}`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
                </svg>
                <span className="text-xs">{leftSidebarTitle}</span>
              </button>
            )}
            {additionalSmallScreenPanels.map((panel) => (
              <button
                key={panel.id}
                onClick={() => openSheet(panel.id)}
                className={`
                  flex flex-col items-center gap-1 px-3 py-2 rounded-lg
                  transition-colors min-w-[60px]
                  ${
                    activeSheet === panel.id
                      ? getActiveColorClasses(panel.activeColor)
                      : "text-gray-400 hover:text-gray-200"
                  }
                `}
                aria-label={`Open ${panel.title}`}
              >
                <span className="w-5 h-5">{panel.icon}</span>
                <span className="text-xs">{panel.title}</span>
              </button>
            ))}
            {effectiveRightSidebar && rightSidebarCollapsible && (
              <button
                onClick={() => openSheet("right")}
                className={`
                  flex flex-col items-center gap-1 px-3 py-2 rounded-lg
                  transition-colors min-w-[60px]
                  ${activeSheet === "right" ? "bg-retro-pink/20 text-retro-pink" : "text-gray-400 hover:text-gray-200"}
                `}
                aria-label={`Open ${rightSidebarTitle}`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
                  />
                </svg>
                <span className="text-xs">{rightSidebarTitle}</span>
              </button>
            )}
          </div>

          {/* Small screen footer (e.g., history slider) - below tab buttons */}
          {smallScreenFooter && <div className="border-t border-retro-grid/30">{smallScreenFooter}</div>}
        </div>

        {/* Bottom Sheets */}
        {effectiveLeftSidebar && leftSidebarCollapsible && (
          <BottomSheet
            isOpen={activeSheet === "left"}
            onClose={closeSheet}
            title={leftSidebarTitle}
            expandedHeight="60vh"
            collapsedHeight="40vh"
          >
            {effectiveLeftSidebar}
          </BottomSheet>
        )}
        {additionalSmallScreenPanels.map((panel) => (
          <BottomSheet
            key={panel.id}
            isOpen={activeSheet === panel.id}
            onClose={closeSheet}
            title={panel.title}
            expandedHeight="25vh"
            collapsedHeight="30vh"
          >
            {panel.content}
          </BottomSheet>
        ))}
        {effectiveRightSidebar && rightSidebarCollapsible && (
          <BottomSheet
            isOpen={activeSheet === "right"}
            onClose={closeSheet}
            title={rightSidebarTitle}
            expandedHeight="35vh"
            collapsedHeight="35vh"
          >
            {effectiveRightSidebar}
          </BottomSheet>
        )}
      </div>
    );
  }

  // Desktop sidebar layout
  return (
    <div className="h-full flex flex-col lg:flex-row">
      {/* Left Sidebar */}
      {effectiveLeftSidebar && (
        <aside
          className={`
            w-full lg:w-auto lg:flex-shrink-0
            ${leftSidebarCollapsible ? "border-b lg:border-b-0" : ""}
            lg:border-r border-retro-grid/50
            bg-retro-navy/50
            overflow-y-auto
            ${leftSidebarCollapsible ? "max-h-[30vh] lg:max-h-none" : ""}
          `}
          style={{ ["--sidebar-width" as string]: effectiveLeftWidth }}
        >
          <div className="lg:w-[var(--sidebar-width)] h-full">{effectiveLeftSidebar}</div>
        </aside>
      )}

      {/* Main Content - centered */}
      <div
        className={`
          flex-1 overflow-auto
          flex items-center justify-center
          ${className}
        `}
      >
        {children}
      </div>

      {/* Right Sidebar */}
      {effectiveRightSidebar && (
        <aside
          className={`
            w-full lg:w-auto lg:flex-shrink-0
            ${rightSidebarCollapsible ? "border-t lg:border-t-0" : ""}
            lg:border-l border-retro-grid/50
            bg-retro-navy/50
            overflow-y-auto
            ${rightSidebarCollapsible ? "max-h-[30vh] lg:max-h-none" : ""}
          `}
          style={{ ["--sidebar-width" as string]: effectiveRightWidth }}
        >
          <div className="lg:w-[var(--sidebar-width)] h-full">{effectiveRightSidebar}</div>
        </aside>
      )}
    </div>
  );
}
