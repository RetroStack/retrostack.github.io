/**
 * The glyph for a file type
 *
 * `VfsFileType.icon` is a string because the registry is static data that core
 * loads on every route, including ones that draw no filesystem UI. Resolving
 * that string to a component belongs here, in the one place that actually
 * renders it.
 *
 * @module core/vfs/components/FileTypeIcon
 */

"use client";

import { FileIcon, FolderOpenIcon } from "@/core/components/icons/FileIcons";
import { ChipIcon, CircuitBoardIcon, CodeIcon, MicrochipIcon } from "@/core/components/icons/TechIcons";
import { MusicNoteIcon } from "@/core/components/icons/MusicIcons";
import { CharacterRomGridIcon } from "@/core/components/icons/EditorIcons";
import type { IconProps } from "@/core/components/icons/types";
import { getFileType, type VfsFileTypeIcon } from "@/core/vfs/lib/fileTypes";

type IconComponent = (props: IconProps) => React.ReactElement;

const ICONS: Record<VfsFileTypeIcon, IconComponent> = {
  "character-rom": CharacterRomGridIcon,
  "binary-rom": MicrochipIcon,
  "machine-rom": ChipIcon,
  song: MusicNoteIcon,
  assembly: CodeIcon,
  gal: ChipIcon,
  schematic: MicrochipIcon,
  pcb: CircuitBoardIcon,
  unknown: FileIcon,
};

/** The accent each type is drawn in, so a mixed listing reads at a glance. */
const COLORS: Record<VfsFileTypeIcon, string> = {
  "character-rom": "text-retro-cyan",
  "binary-rom": "text-retro-violet",
  "machine-rom": "text-retro-amber",
  song: "text-retro-pink",
  assembly: "text-retro-cyan",
  gal: "text-retro-violet",
  schematic: "text-retro-amber",
  pcb: "text-retro-cyan",
  unknown: "text-gray-500",
};

export interface FileTypeIconProps {
  /** A node's stored type. An unknown id falls back to the generic file glyph. */
  typeId: string;
  /** Folders ignore `typeId` entirely and draw a folder. */
  kind?: "file" | "folder";
  size?: IconProps["size"];
  /** Overrides the type's accent colour. */
  className?: string;
}

export function FileTypeIcon({ typeId, kind = "file", size = "md", className }: FileTypeIconProps) {
  if (kind === "folder") {
    return <FolderOpenIcon size={size} className={className ?? "text-retro-amber"} />;
  }

  const iconId = getFileType(typeId)?.icon ?? "unknown";
  const Icon = ICONS[iconId];
  return <Icon size={size} className={className ?? COLORS[iconId]} />;
}
