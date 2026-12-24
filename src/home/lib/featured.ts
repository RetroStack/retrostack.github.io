/**
 * What the home page features: the systems and tools its two preview sections
 * show cards for. Only the home page reads these.
 */
import { TRS80_MODEL_I_PAGE } from "@/systems/lib/systemPages";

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
    href: TRS80_MODEL_I_PAGE.href,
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
