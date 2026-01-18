/**
 * Binary ROM Editor - Onboarding Steps
 *
 * Onboarding tour content for the Binary ROM Editor.
 * These steps introduce new users to the key features of the hex editor.
 *
 * @module lib/binary-editor/onboarding/steps
 */

import type { OnboardingStep } from "@/core/hooks/useOnboarding";

/**
 * Onboarding steps for the Binary ROM Editor
 */
export const BINARY_EDITOR_ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "welcome",
    title: "Welcome to Binary ROM Editor",
    description:
      "View and edit ROM files with hex editing, pattern search, checksum verification, and side-by-side diff comparison. Perfect for analyzing and modifying retro computer ROM images. Let's take a quick tour!",
    position: "center",
  },
  {
    id: "library",
    title: "Document Library",
    description:
      "Your saved ROM documents appear here. Use filters to find files by size, origin, or tags. Pin important documents with the star icon for quick access. Character ROMs from the Character Editor are also visible here.",
    position: "center",
  },
  {
    id: "open-import",
    title: "Opening Files",
    description:
      "Drag and drop files anywhere on the page, or click 'Open File' to browse. Use 'Import' for Intel HEX (.hex), Motorola S-Record (.srec), C arrays, or assembly code. The editor auto-detects most formats.",
    position: "center",
  },
  {
    id: "hex-view",
    title: "Hex View",
    description:
      "The main hex grid shows your data in customizable columns. View as hex, decimal, binary, or octal. Click any byte to edit it directly. The ASCII preview on the right shows printable characters.",
    position: "center",
  },
  {
    id: "navigation",
    title: "Navigation",
    description:
      "Use arrow keys to move the cursor, Page Up/Down to scroll pages, or Home/End to jump to the start or end. Press Ctrl+G to go to a specific offset by hex or decimal address.",
    position: "center",
  },
  {
    id: "selection",
    title: "Selecting Data",
    description:
      "Click and drag to select a range of bytes. Hold Shift and click to extend the selection. Selected regions can be copied (Ctrl+C), cut, or analyzed with the data inspector.",
    position: "center",
  },
  {
    id: "search",
    title: "Pattern Search",
    description:
      "Press Ctrl+F to search for hex patterns (e.g., 'FF 00'), text strings, or wildcards (?? matches any byte). Navigate through results with F3 (next) and Shift+F3 (previous).",
    position: "center",
  },
  {
    id: "data-inspector",
    title: "Data Inspector",
    description:
      "The inspector panel shows the selected bytes interpreted as different data types: integers (8/16/32-bit), floats, and text strings. Great for analyzing ROM structures and locating values.",
    position: "center",
  },
  {
    id: "checksums",
    title: "Checksum Verification",
    description:
      "Calculate CRC32, MD5, SHA-1, and SHA-256 checksums for the entire file or a selected region. Essential for verifying ROM integrity and comparing different versions.",
    position: "center",
  },
  {
    id: "character-rom",
    title: "Character ROM Detection",
    description:
      "The editor automatically detects character ROM data in common formats (C64, Apple II, etc.). Click a detected region to edit it in the Character ROM Editor with full pixel editing support.",
    position: "center",
  },
  {
    id: "history",
    title: "Undo/Redo & Snapshots",
    description:
      "Use Ctrl+Z to undo and Ctrl+Y to redo. The history slider shows all changes with timestamps. Create named snapshots to preserve specific versions you can restore later.",
    position: "center",
  },
  {
    id: "saving",
    title: "Saving & Exporting",
    description:
      "Save your work to the library with Ctrl+S. Export to various formats including raw binary, Intel HEX, Motorola S-Record, C arrays, or assembly code. Share documents via URL links.",
    position: "center",
  },
  {
    id: "done",
    title: "You're Ready!",
    description:
      "Open a ROM file to start exploring, or browse the library to continue previous work. Press ? anytime to see all keyboard shortcuts. Happy hacking!",
    position: "center",
  },
];
