/**
 * Icon Showcase View
 *
 * Client component displaying all centralized icons organized by category.
 *
 * @module dev/icon-showcase/Page
 */
"use client";

import { useState } from "react";
import { NeonText } from "@/core/components/NeonText";

// UI Icons
import {
  SearchIcon,
  CloseIcon,
  FilterIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  GridViewIcon,
  ListViewIcon,
  FirstPageIcon,
  LastPageIcon,
  ZoomInIcon,
  ZoomOutIcon,
  ZoomToFitIcon,
  CheckboxIcon,
  PlusIcon,
  NoCharacterIcon,
  CharacterRomGridIcon,
  CharacterRomLinkIcon,
  LinkIcon,
  ClockIcon,
  SpinnerIcon,
  ArchiveIcon,
  StarIcon,
  ChipIcon,
  UndoIcon,
  RedoIcon,
  ScissorsIcon,
  ClipboardIcon,
  GoToIcon,
  BookmarkIcon,
  CompareIcon,
  GearIcon,
  CameraIcon,
  EditIcon,
  ShieldCheckIcon,
  HelpIcon,
  InfoIcon,
  ShareIcon,
  ExternalLinkIcon,
  ResetIcon,
  MetadataIcon,
  ResizeIcon,
  ReorderIcon,
  NotesIcon as UINotesIcon,
  OverlayIcon as UIOverlayIcon,
  SimilarIcon,
  TextPreviewIcon,
  SnapshotsIcon,
  TrashDetailedIcon,
  DuplicateDocIcon,
} from "@/core/components/icons/UIIcons";

// Status Icons
import {
  CheckmarkIcon,
  CheckmarkFilledIcon,
  CheckmarkStrokeIcon,
  ErrorIcon,
  PinIcon,
  PinOutlineIcon,
  NotesIcon,
  SadFaceIcon,
  SettingsIcon,
  WarningIcon,
  CircleFilledIcon,
} from "@/core/components/icons/StatusIcons";

// File Icons
import {
  UploadIcon,
  UploadFileIcon,
  DownloadIcon,
  FileIcon,
  FileWithLinesIcon,
  ExportIcon,
  ImportCharactersIcon,
  CopyFromSetIcon,
  TrashIcon,
  FolderOpenIcon,
  NewDocIcon,
  SaveAsIcon,
  SwapIcon,
  NewDocumentIcon,
  SaveIcon as FileSaveIcon,
  ImportSetIcon,
  ExportSetIcon,
  PasteHexIcon,
} from "@/core/components/icons/FileIcons";

// Onboarding Icons
import {
  MonitorIcon,
  LibraryIcon,
  NavigationIcon,
  LayersIcon,
  KeyboardIcon,
  OverlayIcon,
  MapIcon,
  EditIcon as OnboardingEditIcon,
  TransformIcon,
  GridSelectIcon,
  SaveIcon,
  ExportDocIcon,
  LightbulbIcon as OnboardingLightbulbIcon,
  PencilIcon as OnboardingPencilIcon,
} from "@/core/components/icons/OnboardingIcons";

// Action Icons
import {
  AddIcon,
  CopyIcon,
  DuplicateIcon,
  DeleteIcon,
  ClearIcon,
  FillIcon,
  InvertIcon,
  LightbulbIcon,
  DownloadIcon as ActionDownloadIcon,
  SaveIcon as ActionSaveIcon,
} from "@/core/components/icons/ActionIcons";

// Arrow Icons
import { ArrowUpIcon, ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon } from "@/core/components/icons/ArrowIcons";

// Drawing Icons
import {
  PencilIcon,
  BrushIcon,
  LineIcon,
  RectangleIcon,
  EllipseIcon,
  FillBucketIcon,
  EraserIcon,
  OutlineModeIcon,
  FilledModeIcon,
  SelectionIcon,
} from "@/core/components/icons/DrawingIcons";

// Transform Icons
import {
  RotateLeftIcon,
  RotateRightIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  ScaleIcon,
  CenterIcon,
} from "@/core/components/icons/TransformIcons";

// Modules shown whole: every icon they export, so a new one appears here unlisted.
import * as EditorIcons from "@/core/components/icons/EditorIcons";
import * as MusicIcons from "@/core/components/icons/MusicIcons";
import * as NavigationIcons from "@/core/components/icons/NavigationIcons";
import * as TechIcons from "@/core/components/icons/TechIcons";
import * as ViewIcons from "@/core/components/icons/ViewIcons";

function iconsOf(icons: Record<string, React.ComponentType<{ className?: string }>>) {
  return Object.entries(icons).map(([name, component]) => ({ name, component }));
}

// Define icon categories with their icons
const iconCategories = [
  {
    name: "UI Icons",
    description: "General user interface icons for navigation, search, and controls",
    importPath: "UIIcons",
    icons: [
      { name: "SearchIcon", component: SearchIcon },
      { name: "CloseIcon", component: CloseIcon },
      { name: "FilterIcon", component: FilterIcon },
      { name: "ChevronDownIcon", component: ChevronDownIcon },
      { name: "ChevronUpIcon", component: ChevronUpIcon },
      { name: "ChevronLeftIcon", component: ChevronLeftIcon },
      { name: "ChevronRightIcon", component: ChevronRightIcon },
      { name: "GridViewIcon", component: GridViewIcon },
      { name: "ListViewIcon", component: ListViewIcon },
      { name: "FirstPageIcon", component: FirstPageIcon },
      { name: "LastPageIcon", component: LastPageIcon },
      { name: "ZoomInIcon", component: ZoomInIcon },
      { name: "ZoomOutIcon", component: ZoomOutIcon },
      { name: "ZoomToFitIcon", component: ZoomToFitIcon },
      { name: "CheckboxIcon", component: CheckboxIcon },
      { name: "PlusIcon", component: PlusIcon },
      { name: "NoCharacterIcon", component: NoCharacterIcon },
      { name: "CharacterRomGridIcon", component: CharacterRomGridIcon },
      { name: "CharacterRomLinkIcon", component: CharacterRomLinkIcon },
      { name: "LinkIcon", component: LinkIcon },
      { name: "ClockIcon", component: ClockIcon },
      { name: "SpinnerIcon", component: SpinnerIcon },
      { name: "ArchiveIcon", component: ArchiveIcon },
      { name: "StarIcon", component: StarIcon },
      { name: "ChipIcon", component: ChipIcon },
      { name: "UndoIcon", component: UndoIcon },
      { name: "RedoIcon", component: RedoIcon },
      { name: "ScissorsIcon", component: ScissorsIcon },
      { name: "ClipboardIcon", component: ClipboardIcon },
      { name: "GoToIcon", component: GoToIcon },
      { name: "BookmarkIcon", component: BookmarkIcon },
      { name: "CompareIcon", component: CompareIcon },
      { name: "GearIcon", component: GearIcon },
      { name: "CameraIcon", component: CameraIcon },
      { name: "EditIcon", component: EditIcon },
      { name: "ShieldCheckIcon", component: ShieldCheckIcon },
      { name: "HelpIcon", component: HelpIcon },
      { name: "InfoIcon", component: InfoIcon },
      { name: "ShareIcon", component: ShareIcon },
      { name: "ExternalLinkIcon", component: ExternalLinkIcon },
      { name: "ResetIcon", component: ResetIcon },
      { name: "MetadataIcon", component: MetadataIcon },
      { name: "ResizeIcon", component: ResizeIcon },
      { name: "ReorderIcon", component: ReorderIcon },
      { name: "NotesIcon (UI)", component: UINotesIcon },
      { name: "OverlayIcon (UI)", component: UIOverlayIcon },
      { name: "SimilarIcon", component: SimilarIcon },
      { name: "TextPreviewIcon", component: TextPreviewIcon },
      { name: "SnapshotsIcon", component: SnapshotsIcon },
      { name: "TrashDetailedIcon", component: TrashDetailedIcon },
      { name: "DuplicateDocIcon", component: DuplicateDocIcon },
    ],
  },
  {
    name: "Status Icons",
    description: "Icons for indicating states, feedback, and metadata",
    importPath: "StatusIcons",
    icons: [
      { name: "CheckmarkIcon", component: CheckmarkIcon },
      { name: "CheckmarkFilledIcon", component: CheckmarkFilledIcon },
      { name: "CheckmarkStrokeIcon", component: CheckmarkStrokeIcon },
      { name: "ErrorIcon", component: ErrorIcon },
      { name: "PinIcon", component: PinIcon },
      { name: "PinOutlineIcon", component: PinOutlineIcon },
      { name: "NotesIcon", component: NotesIcon },
      { name: "SadFaceIcon", component: SadFaceIcon },
      { name: "SettingsIcon", component: SettingsIcon },
      { name: "WarningIcon", component: WarningIcon },
      { name: "CircleFilledIcon", component: CircleFilledIcon },
    ],
  },
  {
    name: "File Icons",
    description: "Icons for file operations like upload, download, and export",
    importPath: "FileIcons",
    icons: [
      { name: "UploadIcon", component: UploadIcon },
      { name: "UploadFileIcon", component: UploadFileIcon },
      { name: "DownloadIcon", component: DownloadIcon },
      { name: "FileIcon", component: FileIcon },
      { name: "FileWithLinesIcon", component: FileWithLinesIcon },
      { name: "ExportIcon", component: ExportIcon },
      { name: "ImportCharactersIcon", component: ImportCharactersIcon },
      { name: "CopyFromSetIcon", component: CopyFromSetIcon },
      { name: "TrashIcon", component: TrashIcon },
      { name: "FolderOpenIcon", component: FolderOpenIcon },
      { name: "NewDocIcon", component: NewDocIcon },
      { name: "SaveAsIcon", component: SaveAsIcon },
      { name: "SwapIcon", component: SwapIcon },
      { name: "NewDocumentIcon", component: NewDocumentIcon },
      { name: "SaveIcon (File)", component: FileSaveIcon },
      { name: "ImportSetIcon", component: ImportSetIcon },
      { name: "ExportSetIcon", component: ExportSetIcon },
      { name: "PasteHexIcon", component: PasteHexIcon },
    ],
  },
  {
    name: "Action Icons",
    description: "Icons for common actions like add, copy, delete, and fill",
    importPath: "ActionIcons",
    icons: [
      { name: "AddIcon", component: AddIcon },
      { name: "CopyIcon", component: CopyIcon },
      { name: "DuplicateIcon", component: DuplicateIcon },
      { name: "DeleteIcon", component: DeleteIcon },
      { name: "ClearIcon", component: ClearIcon },
      { name: "FillIcon", component: FillIcon },
      { name: "InvertIcon", component: InvertIcon },
      { name: "LightbulbIcon", component: LightbulbIcon },
      { name: "DownloadIcon", component: ActionDownloadIcon },
      { name: "SaveIcon", component: ActionSaveIcon },
    ],
  },
  {
    name: "Arrow Icons",
    description: "Directional arrow icons for navigation and movement",
    importPath: "ArrowIcons",
    icons: [
      { name: "ArrowUpIcon", component: ArrowUpIcon },
      { name: "ArrowDownIcon", component: ArrowDownIcon },
      { name: "ArrowLeftIcon", component: ArrowLeftIcon },
      { name: "ArrowRightIcon", component: ArrowRightIcon },
    ],
  },
  {
    name: "Drawing Icons",
    description: "Icons for drawing tools in pixel editors",
    importPath: "DrawingIcons",
    icons: [
      { name: "PencilIcon", component: PencilIcon },
      { name: "BrushIcon", component: BrushIcon },
      { name: "LineIcon", component: LineIcon },
      { name: "RectangleIcon", component: RectangleIcon },
      { name: "EllipseIcon", component: EllipseIcon },
      { name: "FillBucketIcon", component: FillBucketIcon },
      { name: "EraserIcon", component: EraserIcon },
      { name: "OutlineModeIcon", component: OutlineModeIcon },
      { name: "FilledModeIcon", component: FilledModeIcon },
      { name: "SelectionIcon", component: SelectionIcon },
    ],
  },
  {
    name: "Transform Icons",
    description: "Icons for transformation operations like rotate, flip, and scale",
    importPath: "TransformIcons",
    icons: [
      { name: "RotateLeftIcon", component: RotateLeftIcon },
      { name: "RotateRightIcon", component: RotateRightIcon },
      { name: "FlipHorizontalIcon", component: FlipHorizontalIcon },
      { name: "FlipVerticalIcon", component: FlipVerticalIcon },
      { name: "ScaleIcon", component: ScaleIcon },
      { name: "CenterIcon", component: CenterIcon },
    ],
  },
  {
    name: "Onboarding Icons",
    description: "Illustrative icons for onboarding tours and guides",
    importPath: "OnboardingIcons",
    icons: [
      { name: "MonitorIcon", component: MonitorIcon },
      { name: "LibraryIcon", component: LibraryIcon },
      { name: "NavigationIcon", component: NavigationIcon },
      { name: "LayersIcon", component: LayersIcon },
      { name: "KeyboardIcon", component: KeyboardIcon },
      { name: "OverlayIcon", component: OverlayIcon },
      { name: "MapIcon", component: MapIcon },
      { name: "EditIcon", component: OnboardingEditIcon },
      { name: "TransformIcon", component: TransformIcon },
      { name: "GridSelectIcon", component: GridSelectIcon },
      { name: "SaveIcon", component: SaveIcon },
      { name: "ExportDocIcon", component: ExportDocIcon },
      { name: "LightbulbIcon", component: OnboardingLightbulbIcon },
      { name: "PencilIcon", component: OnboardingPencilIcon },
    ],
  },
  {
    name: "Editor Icons",
    description: "Icons specific to editor functionality like character grids, overlays, and tools",
    importPath: "EditorIcons",
    icons: iconsOf(EditorIcons),
  },
  {
    name: "Music Icons",
    description: "Icons for music and audio contexts: notes, drums and transport",
    importPath: "MusicIcons",
    icons: iconsOf(MusicIcons),
  },
  {
    name: "Navigation Icons",
    description: "Icons for navigation controls like chevrons, pagination, and external links",
    importPath: "NavigationIcons",
    icons: iconsOf(NavigationIcons),
  },
  {
    name: "Tech Icons",
    description: "Icons for technical and programming contexts like chips, terminals, and code",
    importPath: "TechIcons",
    icons: iconsOf(TechIcons),
  },
  {
    name: "View Icons",
    description: "Icons for view controls, search, filter, zoom, and layout options",
    importPath: "ViewIcons",
    icons: iconsOf(ViewIcons),
  },
];

/**
 * Individual icon card component
 */
function IconCard({
  name,
  Icon,
  size,
}: {
  name: string;
  Icon: React.ComponentType<{ className?: string }>;
  size: "sm" | "md" | "lg";
}) {
  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-6 h-6",
    lg: "w-8 h-8",
  };

  return (
    <div className="flex flex-col items-center gap-2 p-4 rounded-lg bg-retro-navy/50 border border-retro-grid/30 hover:border-retro-cyan/50 transition-colors">
      <div className="w-12 h-12 flex items-center justify-center rounded bg-retro-dark/50">
        <Icon className={`${sizeClasses[size]} text-retro-cyan`} />
      </div>
      <span className="text-xs text-gray-400 text-center font-mono truncate max-w-full">{name}</span>
    </div>
  );
}

/**
 * Icon category section component
 */
function CategorySection({
  name,
  description,
  importPath,
  icons,
  size,
}: {
  name: string;
  description: string;
  importPath: string;
  icons: Array<{ name: string; component: React.ComponentType<{ className?: string }> }>;
  size: "sm" | "md" | "lg";
}) {
  return (
    <section className="mb-12">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-retro-pink mb-1">{name}</h2>
        <p className="text-sm text-gray-400">{description}</p>
        <p className="text-xs text-gray-400 mt-1">
          Import from: <code className="text-retro-cyan">@/core/components/icons/{importPath}</code>
        </p>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
        {icons.map((icon) => (
          <IconCard key={icon.name} name={icon.name} Icon={icon.component} size={size} />
        ))}
      </div>
    </section>
  );
}

/**
 * Icon Showcase View Component
 */
export function Page() {
  const [iconSize, setIconSize] = useState<"sm" | "md" | "lg">("md");
  const [searchQuery, setSearchQuery] = useState("");

  // Filter icons based on search query
  const filteredCategories = iconCategories
    .map((category) => ({
      ...category,
      icons: category.icons.filter((icon) => icon.name.toLowerCase().includes(searchQuery.toLowerCase())),
    }))
    .filter((category) => category.icons.length > 0);

  // Count total icons
  const totalIcons = iconCategories.reduce((sum, cat) => sum + cat.icons.length, 0);
  const filteredCount = filteredCategories.reduce((sum, cat) => sum + cat.icons.length, 0);

  return (
    <div className="min-h-screen bg-retro-dark">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <NeonText as="h1" color="cyan" className="text-3xl font-bold mb-2">
            Icon Showcase
          </NeonText>
          <p className="text-gray-400">
            Browse all {totalIcons} centralized icons available in the RetroStack design system.
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8 p-4 rounded-lg bg-retro-navy/30 border border-retro-grid/30">
          {/* Search */}
          <div className="flex-1 relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search icons..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 pl-9 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-300"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Size toggle */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-400">Size:</span>
            <div className="flex rounded overflow-hidden border border-retro-grid/50">
              {(["sm", "md", "lg"] as const).map((size) => (
                <button
                  key={size}
                  onClick={() => setIconSize(size)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    iconSize === size ? "bg-retro-cyan text-retro-dark" : "bg-retro-dark text-gray-400 hover:text-white"
                  }`}
                >
                  {size.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results count */}
        {searchQuery && (
          <p className="text-sm text-gray-400 mb-6">
            Showing {filteredCount} of {totalIcons} icons
          </p>
        )}

        {/* Icon categories */}
        {filteredCategories.length > 0 ? (
          filteredCategories.map((category) => (
            <CategorySection
              key={category.name}
              name={category.name}
              description={category.description}
              importPath={category.importPath}
              icons={category.icons}
              size={iconSize}
            />
          ))
        ) : (
          <div className="text-center py-12">
            <SadFaceIcon className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400">No icons found matching &quot;{searchQuery}&quot;</p>
            <button
              onClick={() => setSearchQuery("")}
              className="mt-2 text-sm text-retro-cyan hover:text-retro-cyan/80"
            >
              Clear search
            </button>
          </div>
        )}

        {/* Usage guide */}
        <div className="mt-12 p-6 rounded-lg bg-retro-navy/30 border border-retro-grid/30">
          <h2 className="text-lg font-semibold text-retro-pink mb-4">Usage</h2>
          <div className="space-y-4 text-sm text-gray-300">
            <div>
              <p className="text-gray-400 mb-2">Import icons from their respective category files:</p>
              <pre className="bg-retro-dark p-3 rounded text-retro-cyan overflow-x-auto">
                {`import { SearchIcon, CloseIcon } from "@/core/components/icons/UIIcons";
import { CheckmarkIcon, ErrorIcon } from "@/core/components/icons/StatusIcons";
import { UploadIcon, TrashIcon } from "@/core/components/icons/FileIcons";
import { PencilIcon, BrushIcon } from "@/core/components/icons/DrawingIcons";
import { RotateLeftIcon } from "@/core/components/icons/TransformIcons";
import { MonitorIcon } from "@/core/components/icons/OnboardingIcons";`}
              </pre>
            </div>
            <div>
              <p className="text-gray-400 mb-2">Use icons in your components:</p>
              <pre className="bg-retro-dark p-3 rounded text-retro-cyan overflow-x-auto">
                {`<SearchIcon className="w-4 h-4 text-gray-400" />
<CheckmarkIcon className="w-6 h-6 text-green-500" />
<SpinnerIcon className="w-8 h-8 text-retro-cyan animate-spin" />`}
              </pre>
            </div>
            <div>
              <p className="text-gray-400 mb-2">All icons support the following props:</p>
              <ul className="list-disc list-inside text-gray-400 space-y-1">
                <li>
                  <code className="text-retro-amber">className</code> - Custom CSS classes
                </li>
                <li>
                  <code className="text-retro-amber">size</code> - Preset size (&quot;sm&quot;, &quot;md&quot;,
                  &quot;lg&quot;)
                </li>
                <li>All standard SVG attributes</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
