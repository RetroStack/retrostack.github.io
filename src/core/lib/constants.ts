/**
 * Site Configuration and Navigation Constants
 *
 * Central configuration file for the RetroStack website. Contains:
 * - Navigation menu structure with nested dropdowns
 * - Site metadata (title, description, tagline)
 * - Social media links
 *
 * @module lib/constants
 *
 * Usage:
 * - Import NAV_ITEMS for header/footer navigation
 * - Import SITE_CONFIG for SEO and metadata
 * - Import SOCIAL_LINKS for social media buttons
 *
 * To add a new page:
 * 1. Add the route to the appropriate section in NAV_ITEMS
 * 2. Create the corresponding page in /src/app/
 * 3. For a tool, give it a `group` - an untagged tool falls into a catch-all
 *    bucket and fails the completeness check in navGroups.test.ts
 */

/**
 * The domain a tool belongs to.
 *
 * Twelve tools rendered flat - one grid on /tools, a twelve-row dropdown, a
 * twelve-item footer column - told a reader nothing about which of them belong
 * together. Ids rather than labels so a heading can be reworded in one place,
 * and a union rather than a string so a typo fails typecheck instead of quietly
 * creating a sixth group.
 */
export type ToolGroup = "rom" | "assembly" | "logic" | "storage" | "audio";

/** The order groups are displayed in, on every surface that groups. */
export const TOOL_GROUP_ORDER: readonly ToolGroup[] = ["rom", "assembly", "logic", "storage", "audio"] as const;

export const TOOL_GROUP_LABELS: Record<ToolGroup, string> = {
  rom: "ROM Tools",
  assembly: "Assembly & Debugging",
  logic: "Logic & Hardware",
  storage: "Storage Formats",
  audio: "Audio",
};

export interface NavChild {
  label: string;
  href: string;
  description: string;
  enabled: boolean;
  /** Tools only - the domain group this entry is listed under. */
  group?: ToolGroup;
  /**
   * Tools only - the prefix of every agent tool the tool registers
   * (`<prefix>_<verb>_<noun>`): lowercase letters and digits, unique, and short
   * because it is repeated in every tool name an agent reads.
   */
  agentPrefix?: string;
}

export interface NavItem {
  label: string;
  href: string;
  enabled: boolean;
  children?: NavChild[];
}

export const title: string = "RetroStack - Vintage Computing Hardware & Software";
export const description: string =
  "Explore vintage computing with open-source hardware replicas, documentation, and modern development tools for classic systems.";
export const NAV_ITEMS: NavItem[] = [
  {
    label: "Home",
    href: "/",
    enabled: true,
  },
  {
    label: "Systems",
    href: "/systems",
    enabled: true,
    children: [
      {
        label: "Computers",
        href: "/systems/computers",
        description: "TRS-80, Sorcerer, Apple I, and more",
        enabled: true,
      },
      { label: "Game Consoles", href: "/systems/game-consoles", description: "Classic gaming systems", enabled: false },
      { label: "SDKs", href: "/systems/sdks", description: "System Development Kits", enabled: false },
      {
        label: "Trainer Boards",
        href: "/systems/trainer-boards",
        description: "KIM-1, AIM-65, MicroProfessor, and more",
        enabled: false,
      },
      { label: "Others", href: "/systems/others", description: "Mechanical calculators and more", enabled: false },
    ],
  },
  {
    label: "Tools",
    href: "/tools",
    enabled: true,
    children: [
      {
        label: "Files",
        href: "/tools/files",
        description: "Browse, search and organise everything the tools have saved",
        enabled: true,
        group: "storage",
        agentPrefix: "files",
      },
      {
        label: "Character ROM Editor",
        href: "/tools/character-rom-editor",
        description: "Edit character ROM data",
        enabled: true,
        group: "rom",
        agentPrefix: "charrom",
      },
      {
        label: "Binary ROM Editor",
        href: "/tools/binary-rom-editor",
        description: "Hex editor for viewing and editing ROM files",
        enabled: true,
        group: "rom",
        agentPrefix: "binrom",
      },
      {
        label: "Substitution Finder",
        href: "/tools/substitute-finder",
        description: "What else fits this socket, and what has to change to make it work",
        enabled: true,
        group: "rom",
        agentPrefix: "finder",
      },
      {
        label: "ROM Export",
        href: "/tools/rom-export",
        description: "Export ROMs in various formats",
        enabled: true,
        group: "rom",
        agentPrefix: "romexport",
      },
      {
        label: "Assembly IDE",
        href: "/tools/ide",
        description: "Assembly IDE with emulator and debugger for Z80, 8080, 8085, 6502 and 6800 machines",
        enabled: true,
        group: "assembly",
        agentPrefix: "ide",
      },
      {
        label: "Assembly Converter",
        href: "/tools/assembly-converter",
        description: "Convert assembly source between CPU syntax conventions",
        enabled: true,
        group: "assembly",
        agentPrefix: "asmconv",
      },
      {
        label: "Disassembler",
        href: "/tools/disassembler",
        description: "Disassemble binaries for retro CPUs with syntax-aware export",
        enabled: true,
        group: "assembly",
        agentPrefix: "disasm",
      },
      {
        label: "Tape Converter",
        href: "/tools/tape-converter",
        description: "Convert between cassette tape formats and encodings",
        enabled: true,
        group: "storage",
        agentPrefix: "tape",
      },
      {
        label: "Disk Converter",
        href: "/tools/disk-converter",
        description: "Convert between floppy disk image formats",
        enabled: true,
        group: "storage",
        agentPrefix: "disk",
      },
      {
        label: "GAL Assembler",
        href: "/tools/gal",
        description: "Compile GAL logic equations to JEDEC fuse maps",
        enabled: true,
        group: "logic",
        agentPrefix: "gal",
      },
      {
        label: "Logic Simulator",
        href: "/tools/logic",
        description: "Draw and simulate digital logic schematics",
        enabled: true,
        group: "logic",
        agentPrefix: "logic",
      },
      {
        label: "Chiptune Studio",
        href: "/tools/chiptune-studio",
        description: "Compose 8-bit music for AY and SID chips",
        enabled: true,
        group: "audio",
        agentPrefix: "chiptune",
      },
      {
        label: "Device Showcase",
        href: "/tools/logic/devices",
        description: "Every Logic Simulator device with a runnable showcase schematic",
        enabled: true,
        group: "logic",
        agentPrefix: "devices",
      },
      {
        label: "KiCad Viewer",
        href: "/tools/schematics",
        description: "KiCad schematics and PCBs, cross-probed",
        enabled: true,
        group: "logic",
        agentPrefix: "kicad",
      },
    ],
  },
  {
    label: "Resources",
    href: "/resources",
    enabled: true,
    children: [
      {
        label: "Component Catalog",
        href: "/resources/components",
        description: "Vintage ICs with pinouts, datasheets and replacements",
        enabled: true,
      },
      {
        label: "Datasheets",
        href: "/resources/datasheets",
        description: "Pinouts and part numbers read out of 72 scanned semiconductor databooks",
        enabled: true,
      },
      { label: "Documentation", href: "/resources/documentation", description: "Guides and manuals", enabled: false },
    ],
  },
];

export const SOCIAL_LINKS = {
  github: "https://github.com/retrostack",
  patreon: "https://patreon.com/retrostack",
} as const;

export const SITE_CONFIG = {
  name: "RetroStack",
  tagline: "Vintage Computing, Modern Tools",
  description: description,
  /** The site's source repository, where its issues are filed. */
  repository: "https://github.com/RetroStack/retrostack.github.io",
} as const;

/**
 * Featured Systems for homepage preview
 */
export interface FeaturedSystem {
  name: string;
  category: string;
  description: string;
  href: string;
  icon: string;
  enabled: boolean;
}

export const FEATURED_SYSTEMS: FeaturedSystem[] = [
  {
    name: "TRS-80",
    category: "Computers",
    description: "The legendary Tandy/RadioShack computer that launched the home computing revolution.",
    href: "/systems/computers/trs80-model-i",
    icon: "80",
    enabled: true,
  },
  {
    name: "Apple I",
    category: "Computers",
    description: "Steve Wozniak's hand-built masterpiece that started it all for Apple.",
    href: "/systems/computers",
    icon: "I",
    enabled: false,
  },
  {
    name: "Sorcerer",
    category: "Computers",
    description: "Exidy's powerful CP/M-compatible machine with built-in Microsoft BASIC.",
    href: "/systems/computers",
    icon: "S",
    enabled: false,
  },
];

/**
 * Featured Tools for homepage preview
 * Note: Icons are defined in the component as they are JSX elements
 */
export interface FeaturedTool {
  name: string;
  description: string;
  href: string;
  enabled: boolean;
}

export const FEATURED_TOOLS: FeaturedTool[] = [
  {
    name: "Character ROM Editor",
    description: "Design and edit character sets for vintage display systems. Export directly to ROM format.",
    href: "/tools/character-rom-editor",
    enabled: true,
  },
  {
    name: "Binary ROM Editor",
    description: "View and edit ROM files with hex editing, checksums, pattern search, and diff comparison.",
    href: "/tools/binary-rom-editor",
    enabled: true,
  },
  {
    name: "Assembly IDE",
    description: "Multi-CPU assembly IDE with built-in emulator, debugger and Monaco editor.",
    href: "/tools/ide",
    enabled: false,
  },
  {
    name: "Logic Simulator",
    description: "Draw digital logic schematics and simulate them with gates, flip-flops and 74xx parts.",
    href: "/tools/logic",
    enabled: false,
  },
  {
    name: "Chiptune Studio",
    description: "Compose 8-bit music with faithful AY-3-8910 and SID emulation. Export WAV, MIDI and VGM.",
    href: "/tools/chiptune-studio",
    enabled: true,
  },
];
