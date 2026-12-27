"use client";

import type { ViewMode } from "@/core/lib/filters/types";
import { LibraryGridBase } from "@/core/library/components/LibraryGridBase";
import { ProjectCard, ProjectCardCompact, ProjectCardEmpty } from "@/tools/schematics/components/library/ProjectCard";
import type { ProjectListItem } from "@/tools/schematics/lib/library/projectItems";

export interface ProjectGridProps {
  projects: ProjectListItem[];
  viewMode?: ViewMode;
  loading?: boolean;
  selectionMode?: boolean;
  selectedIds?: ReadonlySet<string>;
  onSelect?: (id: string, selected: boolean) => void;
  onOpen?: (id: string) => void;
  onRename?: (id: string) => void;
  onDelete?: (id: string) => void;
  onTogglePinned?: (id: string) => void;
  onDownload?: (id: string) => void;
  onImport?: () => void;
  className?: string;
}

/** The project library grid; loading, empty and list presentation come from the shared grid. */
export function ProjectGrid({
  projects,
  viewMode = "grid",
  loading = false,
  selectionMode = false,
  selectedIds = new Set(),
  onSelect,
  onOpen,
  onRename,
  onDelete,
  onTogglePinned,
  onDownload,
  onImport,
  className = "",
}: ProjectGridProps) {
  // Only imports can be deleted, and deleting is all a selection is for, so a
  // built-in takes no part in one: a tap on it used to select it, and the bulk
  // delete then failed part-way, at the built-in.
  const selectable = (project: ProjectListItem) => selectionMode && !project.isBuiltIn;

  return (
    <LibraryGridBase<ProjectListItem>
      items={projects}
      viewMode={viewMode}
      loading={loading}
      className={className}
      getItemId={(project) => project.id}
      renderCard={(project) => (
        <ProjectCard
          item={project}
          isSelected={selectedIds.has(project.id)}
          selectionMode={selectable(project)}
          onSelect={onSelect && selectable(project) ? (selected) => onSelect(project.id, selected) : undefined}
          onOpen={onOpen ? () => onOpen(project.id) : undefined}
          onRename={onRename ? () => onRename(project.id) : undefined}
          onDelete={onDelete ? () => onDelete(project.id) : undefined}
          onTogglePinned={onTogglePinned ? () => onTogglePinned(project.id) : undefined}
          onDownload={onDownload ? () => onDownload(project.id) : undefined}
        />
      )}
      renderCompactCard={(project) => (
        <ProjectCardCompact
          item={project}
          isSelected={selectedIds.has(project.id)}
          selectionMode={selectable(project)}
          onSelect={onSelect && selectable(project) ? (selected) => onSelect(project.id, selected) : undefined}
          // While imports are being selected, a tap on a built-in's row does nothing: it would open the project mid-selection.
          onOpen={onOpen && !(selectionMode && project.isBuiltIn) ? () => onOpen(project.id) : undefined}
          onDelete={onDelete ? () => onDelete(project.id) : undefined}
          onTogglePinned={onTogglePinned ? () => onTogglePinned(project.id) : undefined}
        />
      )}
      renderEmptyState={() => <ProjectCardEmpty onImport={onImport} />}
    />
  );
}
