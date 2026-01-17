/**
 * UI Icons
 *
 * General user interface icons for navigation, search, and controls.
 * This file re-exports icons from category-specific modules for backwards compatibility.
 *
 * Categories:
 * - NavigationIcons: Chevrons, pagination, external links
 * - ViewIcons: Search, filter, grid/list, zoom controls
 * - ActionIcons: Close, edit, undo/redo, clipboard operations
 * - StatusIcons: Checkmarks, stars, spinners, info icons
 * - EditorIcons: Character editor specific icons
 * - TechIcons: Chips, terminals, code icons
 *
 * @module components/ui/icons/UIIcons
 */

// Navigation Icons
export {
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FirstPageIcon,
  LastPageIcon,
  GoToIcon,
  ExternalLinkIcon,
} from "./NavigationIcons";

// View Icons
export {
  SearchIcon,
  FilterIcon,
  GridViewIcon,
  ListViewIcon,
  ZoomInIcon,
  ZoomOutIcon,
  ZoomToFitIcon,
  CompareIcon,
} from "./ViewIcons";

// Action Icons
export {
  CloseIcon,
  PlusIcon,
  UndoIcon,
  RedoIcon,
  ScissorsIcon,
  ClipboardIcon,
  ResetIcon,
  EditIcon,
  ShareIcon,
  CameraIcon,
  TrashDetailedIcon,
  DuplicateDocIcon,
} from "./ActionIcons";

// Status Icons
export {
  StarIcon,
  BookmarkIcon,
  CircleCheckIcon,
  SpinnerIcon,
  ArchiveIcon,
  ClockIcon,
  ShieldCheckIcon,
  HelpIcon,
  InfoIcon,
} from "./StatusIcons";

// Editor Icons
export {
  NoCharacterIcon,
  CharacterRomGridIcon,
  CharacterRomLinkIcon,
  OverlayIcon,
  SimilarIcon,
  TextPreviewIcon,
  SnapshotsIcon,
  ResizeIcon,
  ReorderIcon,
  GearIcon,
  MetadataIcon,
  CheckboxIcon,
} from "./EditorIcons";

// Tech Icons
export {
  ChipIcon,
  LinkIcon,
  TerminalIcon,
  MicrochipIcon,
  CodeIcon,
} from "./TechIcons";

// Also export NotesIcon from StatusIcons to maintain backwards compatibility
export { NotesIcon } from "./StatusIcons";
