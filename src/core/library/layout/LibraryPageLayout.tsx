/**
 * Library Page Layout
 *
 * Standardized layout component for library pages (Character Editor, Binary Editor, etc.).
 * Provides consistent:
 * - PageLayout wrapper with standard props
 * - Header actions (Tour, Add, Import, Export)
 * - Optional drag & drop support
 * - Render props for filters, content, and modals
 *
 * @module core/library/layout/LibraryPageLayout
 */
"use client";

import { ReactNode } from "react";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { Tooltip } from "@/core/components/Tooltip";
import { PlusIcon } from "@/core/components/icons/ActionIcons";
import { HelpIcon } from "@/core/components/icons/StatusIcons";
import { UploadIcon, UploadFileIcon } from "@/core/components/icons/FileIcons";

export interface LibraryHeaderAction {
  /** URL for link-based navigation */
  href?: string;
  /** Click handler for button-based actions */
  onClick?: () => void;
}

export interface DragDropConfig {
  /** Called when files are dropped */
  onDrop: (e: React.DragEvent) => void;
  /** Called while dragging over the drop zone */
  onDragOver: (e: React.DragEvent) => void;
  /** Called when drag leaves the drop zone */
  onDragLeave: (e: React.DragEvent) => void;
  /** Whether a drag is currently in progress */
  isDragging: boolean;
  /** Custom overlay to show during drag */
  renderDragOverlay?: () => ReactNode;
}

export interface LibraryPageLayoutProps {
  // Page metadata
  /** Page title displayed in the header */
  title: string;
  /** Page description displayed below the title */
  description: string;

  // Header action slots
  /** Handler for starting the onboarding tour */
  onTourStart?: () => void;
  /** Whether to show the tour button (typically based on onboarding.hasCompleted) */
  showTourButton?: boolean;
  /** Add/Create button configuration */
  addButton?: LibraryHeaderAction;
  /** Import button configuration */
  importButton?: LibraryHeaderAction;
  /** Export button configuration (only shown in owner mode) */
  exportButton?: LibraryHeaderAction;
  /** Whether owner mode is active (shows export button) */
  isOwnerMode?: boolean;
  /** An action of the tool's own, shown after Import: the way into a page only this tool has. */
  headerExtra?: ReactNode;

  // Tooltip text overrides (optional)
  /** Tooltip for the tour button */
  tourTooltip?: string;
  /** Tooltip for the add button */
  addTooltip?: string;
  /** Tooltip for the import button */
  importTooltip?: string;
  /** Tooltip for the export button */
  exportTooltip?: string;

  // Content slots (render props)
  /** Renders the filters section */
  renderFilters: () => ReactNode;
  /** Renders the main content area (grid/list) */
  renderContent: () => ReactNode;
  /** Renders modals */
  renderModals?: () => ReactNode;

  // Optional drag & drop support
  /** Drag and drop configuration */
  dragDropConfig?: DragDropConfig;

  /** Additional content */
  children?: ReactNode;
}

/**
 * Library page layout component
 *
 * Provides consistent structure for library pages:
 * - Standard PageLayout with backUrl="/tools"
 * - Header actions with proper tooltips
 * - Optional drag & drop wrapper
 * - Slots for filters, content, and modals
 *
 * @example
 * ```tsx
 * <LibraryPageLayout
 *   title="Character ROM Editor"
 *   description="Design, edit, and export character sets..."
 *   onTourStart={onboarding.start}
 *   showTourButton={onboarding.hasCompleted}
 *   addButton={{ href: "/tools/character-rom-editor/add" }}
 *   importButton={{ href: "/tools/character-rom-editor/import" }}
 *   exportButton={{ href: "/tools/character-rom-editor/export-all" }}
 *   isOwnerMode={isOwnerMode}
 *   renderFilters={() => <LibraryFilters {...filterProps} />}
 *   renderContent={() => <LibraryGrid {...gridProps} />}
 *   renderModals={() => (
 *     <>
 *       <DeleteConfirmModal {...deleteProps} />
 *       <RenameModal {...renameProps} />
 *     </>
 *   )}
 * />
 * ```
 */
export function LibraryPageLayout({
  // Page metadata
  title,
  description,

  // Header actions
  onTourStart,
  showTourButton = false,
  addButton,
  importButton,
  exportButton,
  isOwnerMode = false,
  headerExtra,

  // Tooltip overrides
  tourTooltip = "Restart onboarding tour",
  addTooltip = "Create new",
  importTooltip = "Import",
  exportTooltip = "Export all",

  // Content slots
  renderFilters,
  renderContent,
  renderModals,

  // Drag & drop
  dragDropConfig,

  // Additional content
  children,
}: LibraryPageLayoutProps) {
  // Build header actions
  const headerActions = (
    <>
      {/* Tour button */}
      {showTourButton && onTourStart && (
        <Tooltip content={tourTooltip} position="bottom">
          <button
            onClick={onTourStart}
            className="text-xs text-gray-400 hover:text-retro-cyan transition-colors flex items-center mr-2"
          >
            <HelpIcon className="w-4 h-4 min-[1120px]:mr-1" />
            <span className="hidden min-[1120px]:inline">Tour</span>
          </button>
        </Tooltip>
      )}

      {/* Add button */}
      {addButton && (
        <Tooltip content={addTooltip} position="bottom">
          <Button
            href={addButton.href}
            onClick={addButton.onClick}
            variant="pink"
          >
            <PlusIcon className="w-4 h-4 min-[1120px]:mr-1.5" />
            <span className="hidden min-[1120px]:inline">Add</span>
          </Button>
        </Tooltip>
      )}

      {/* Import button */}
      {importButton && (
        <Tooltip content={importTooltip} position="bottom">
          <Button
            href={importButton.href}
            onClick={importButton.onClick}
            variant="cyan"
          >
            <UploadIcon className="w-4 h-4 min-[1120px]:mr-1.5" />
            <span className="hidden min-[1120px]:inline">Import</span>
          </Button>
        </Tooltip>
      )}

      {headerExtra}

      {/* Export button (owner mode only) */}
      {isOwnerMode && exportButton && (
        <Tooltip content={exportTooltip} position="bottom">
          <Button
            href={exportButton.href}
            onClick={exportButton.onClick}
            variant="amber"
          >
            <UploadFileIcon className="w-4 h-4 min-[1120px]:mr-1.5" />
            <span className="hidden min-[1120px]:inline">Export</span>
          </Button>
        </Tooltip>
      )}
    </>
  );

  // Content with optional drag & drop wrapper
  const content = (
    <>
      {/* Filters */}
      <div className="mb-6">{renderFilters()}</div>

      {/* Content */}
      {renderContent()}

      {/* Additional children */}
      {children}

      {/* Modals */}
      {renderModals?.()}
    </>
  );

  return (
    <PageLayout
      title={title}
      titleColor="cyan"
      description={description}
      backUrl="/tools"
      backText="Back to Tools"
      headerActions={headerActions}
    >
      {dragDropConfig ? (
        <div
          onDrop={dragDropConfig.onDrop}
          onDragOver={dragDropConfig.onDragOver}
          onDragLeave={dragDropConfig.onDragLeave}
        >
          {/* Drag overlay */}
          {dragDropConfig.isDragging && dragDropConfig.renderDragOverlay?.()}
          {content}
        </div>
      ) : (
        content
      )}
    </PageLayout>
  );
}
