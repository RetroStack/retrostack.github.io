"use client";

import { useMemo } from "react";
import { UploadIcon } from "@/core/components/icons/FileIcons";
import { CircuitBoardIcon } from "@/core/components/icons/TechIcons";
import { LOCKED_ITEM_HINT } from "@/core/library/lib/lockedItems";
import { LibraryCardBase } from "@/core/library/components/LibraryCardBase";
import { LibraryCardCompactBase } from "@/core/library/components/LibraryCardCompactBase";
import { LibraryCardEmptyBase } from "@/core/library/components/LibraryCardEmptyBase";
import type { LibraryCardMenuItem } from "@/core/library/lib/types";
import { IMPORT_HINT, projectStatsLine, type ProjectListItem } from "@/tools/schematics/lib/library/projectItems";
import { sourceLink } from "@/tools/schematics/lib/sourceLink";
import { NewTabLink } from "@/core/components/NewTabLink";

/** The title block's title, when the file has been named something else, and the revision. */
function identityLine(item: ProjectListItem): string {
  return [item.title && item.title !== item.name ? item.title : undefined, item.revision && `Rev ${item.revision}`].filter(Boolean).join(" · ");
}

/**
 * Where the project came from: the repository at its pinned commit, with the
 * licence it gives the design under, or the folder or zip it was imported from.
 */
function ProjectSource({ item }: { item: ProjectListItem }) {
  if (!item.source) return null;
  const { label, href, license } = sourceLink(item.source);
  const className = "block max-w-full truncate font-mono text-[11px] text-text-muted";
  return (
    <>
      {href ? (
        <NewTabLink
          href={href}
          title={`The design on GitHub: ${label}`}
          // A click on the link must not open or select the card.
          onClick={(event) => event.stopPropagation()}
          className={`${className} hover:text-retro-cyan hover:underline`}
        >
          {label}
        </NewTabLink>
      ) : (
        <span className={className}>{label}</span>
      )}
      {license && <span className={className}>{license} license</span>}
    </>
  );
}

function ProjectSummary({ item }: { item: ProjectListItem }) {
  const stats = projectStatsLine(item);
  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-1 px-2 text-center text-xs">
      <CircuitBoardIcon className="h-8 w-8 text-retro-cyan" aria-hidden="true" />
      <p className={stats ? "text-text-secondary" : "text-text-muted"}>{stats ?? "Details appear once the list of hosted projects loads"}</p>
      <ProjectSource item={item} />
    </div>
  );
}

function ProjectBadges({ item }: { item: ProjectListItem }) {
  return (
    <>
      <span className="rounded bg-retro-purple/30 px-1.5 py-0.5 text-retro-pink">{item.hasBoard ? "Schematic + PCB" : "Schematic"}</span>
      <span className="rounded bg-retro-navy px-1.5 py-0.5 text-text-muted">{item.isBuiltIn ? "Built-in" : "Imported"}</span>
    </>
  );
}

export interface ProjectCardProps {
  item: ProjectListItem;
  isSelected?: boolean;
  selectionMode?: boolean;
  onSelect?: (selected: boolean) => void;
  onOpen?: () => void;
  onRename?: () => void;
  onDelete?: () => void;
  onTogglePinned?: () => void;
  /** Saves the project's file; offered for an import, whose file holds the whole project. */
  onDownload?: () => void;
}

/**
 * A project in the library grid: its file name, title and revision, its size, and where it came
 * from, linked to the pinned commit. A built-in shows no dates, which would only say when this
 * browser seeded it, and cannot be renamed or deleted.
 */
export function ProjectCard({ item, isSelected = false, selectionMode = false, onSelect, onOpen, onRename, onDelete, onTogglePinned, onDownload }: ProjectCardProps) {
  const menuItems = useMemo(() => {
    const items: LibraryCardMenuItem[] = [];
    if (onTogglePinned) items.push({ id: "pin", label: item.isPinned ? "Unpin" : "Pin to top", onClick: onTogglePinned });
    if (onOpen) items.push({ id: "open", label: "Open", onClick: onOpen });
    // A built-in's file is a link to the board the site hosts; a lock keeps a file from changing, not from being read.
    if (onDownload && !item.isBuiltIn) items.push({ id: "download", label: "Download Project File", onClick: onDownload });
    // A project locked in Files keeps both, disabled, with where to unlock it
    const locked = item.isLocked ? { disabled: true, title: LOCKED_ITEM_HINT } : {};
    if (onRename && !item.isBuiltIn) items.push({ id: "rename", label: "Rename", onClick: onRename, ...locked });
    if (onDelete && !item.isBuiltIn) items.push({ id: "delete", label: "Delete", onClick: onDelete, variant: "danger" as const, ...locked });
    return items;
  }, [item.isPinned, item.isBuiltIn, item.isLocked, onTogglePinned, onOpen, onRename, onDelete, onDownload]);

  return (
    <LibraryCardBase
      item={item}
      isSelected={isSelected}
      selectionMode={selectionMode}
      onSelect={onSelect}
      menuItems={menuItems}
      menuLabel="Project actions"
      onEdit={onOpen}
      actionLabel="Open"
      showDates={!item.isBuiltIn}
      // Board names are long and differ at the end ("... Rev D", "... Rev E"): one line cut two of them to the same text.
      nameLines={2}
      // The summary is text, which the default near-black panel leaves hard to read in the light theme.
      previewClassName="bg-retro-navy"
      renderMetadataLine={(project) => identityLine(project) || null}
      renderPreview={(project) => <ProjectSummary item={project} />}
      renderFooterBadges={(project) => <ProjectBadges item={project} />}
    />
  );
}

export interface ProjectCardCompactProps {
  item: ProjectListItem;
  isSelected?: boolean;
  selectionMode?: boolean;
  onSelect?: (selected: boolean) => void;
  onOpen?: () => void;
  onDelete?: () => void;
  onTogglePinned?: () => void;
}

/** A project in the library's list view. */
export function ProjectCardCompact({ item, isSelected = false, selectionMode = false, onSelect, onOpen, onDelete, onTogglePinned }: ProjectCardCompactProps) {
  return (
    <LibraryCardCompactBase
      item={item}
      isSelected={isSelected}
      selectionMode={selectionMode}
      onSelect={onSelect}
      onClick={onOpen}
      onDelete={onDelete}
      onTogglePinned={onTogglePinned}
      // Only the site can remove a built-in, and a locked file is unlocked in Files first.
      disableDelete={item.isBuiltIn || item.isLocked}
      renderIcon={() => (
        <div className="flex-shrink-0 rounded bg-black/30 p-1.5">
          <CircuitBoardIcon className="h-5 w-5 text-retro-cyan" aria-hidden="true" />
        </div>
      )}
      renderMetadataLine={(project) => [identityLine(project), projectStatsLine(project), project.isBuiltIn ? "Built-in" : "Imported"].filter(Boolean).join(" · ")}
    />
  );
}

/** Shown when the library holds no project at all. */
export function ProjectCardEmpty({ onImport }: { onImport?: () => void }) {
  return (
    <LibraryCardEmptyBase
      icon={<CircuitBoardIcon className="h-6 w-6 text-retro-cyan" aria-hidden="true" />}
      title="No KiCad projects yet"
      subtitle={`${IMPORT_HINT}; the hosted boards appear once their list loads`}
      primaryAction={onImport ? { label: "Import", icon: <UploadIcon className="h-3 w-3" />, onClick: onImport } : undefined}
    />
  );
}
