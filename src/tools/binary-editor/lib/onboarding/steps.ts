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
    icon: "monitor",
    title: "Welcome to Binary ROM Editor",
    description:
      "View and edit ROM files with hex editing, pattern search, checksum verification and a side-by-side comparison of two files. Perfect for analyzing and modifying retro computer ROM images. Let's take a quick tour!",
  },
  {
    id: "library",
    icon: "library",
    title: "Document Library",
    description:
      "Your saved ROM documents appear here. Use filters to find files by size, origin, or tags. Pin a document from its menu to keep it at the top. Character ROMs from the Character ROM Editor are listed here too. Compare, in the header, shows where two files differ.",
  },
  {
    id: "open-import",
    icon: "upload",
    title: "Opening Files",
    description:
      "Drag and drop a file anywhere on the page, or click 'Open File' to browse. Intel HEX and S-record files open as the bytes they describe. Use 'Import' for C arrays or assembly code, or to choose the format yourself.",
  },
  {
    id: "hex-view",
    icon: "bytes",
    title: "Hex View",
    description:
      "The grid shows 16 bytes to a row, as hex, decimal, binary or octal. Double-click a byte, or press Enter, to edit it. The ASCII column on the right shows printable characters.",
  },
  {
    id: "navigation",
    icon: "navigate",
    title: "Navigation",
    description:
      "Use the arrow keys to move the cursor and Page Up/Down to move by pages. Home and End go to the ends of the row; Ctrl+Home and Ctrl+End to the ends of the file. Press Ctrl+G to go to an offset, in hex or decimal.",
  },
  {
    id: "selection",
    icon: "select",
    title: "Selecting Data",
    description:
      "Click and drag to select a range of bytes. Hold Shift and click to extend the selection. The selection can be copied (Ctrl+C), cut, or read in the Data Inspector.",
  },
  {
    id: "search",
    icon: "search",
    title: "Pattern Search",
    description:
      "Press Ctrl+F to search for hex patterns (e.g., 'FF 00'), text strings, or wildcards (?? matches any byte). Navigate through results with F3 (next) and Shift+F3 (previous).",
  },
  {
    id: "data-inspector",
    icon: "inspect",
    title: "Data Inspector",
    description:
      "The inspector panel shows the bytes at the cursor, or at the start of the selection, as different data types: integers of 8 to 64 bits, floats and text, little-endian (LE) or big-endian (BE). Great for analyzing ROM structures and locating values.",
  },
  {
    id: "checksums",
    icon: "verify",
    title: "Checksum Verification",
    description:
      "The File Info panel shows the file's CRC32, MD5, SHA-1 and SHA-256 checksums. Press Ctrl+K for the checksums of the selected bytes as well. Essential for verifying ROM integrity and comparing different versions.",
  },
  {
    id: "character-rom",
    icon: "characters",
    title: "Character ROM Detection",
    description:
      "Press Analyze in the Character ROM panel to look for character data in common layouts. Select a region it finds, or open it in the Character ROM Editor for pixel editing.",
  },
  {
    id: "history",
    icon: "history",
    title: "Undo/Redo & Snapshots",
    description:
      "Use Ctrl+Z to undo and Ctrl+Y to redo. The history slider steps through your changes. Create named snapshots to keep versions you can restore later.",
  },
  {
    id: "saving",
    icon: "save",
    title: "Saving & Exporting",
    description:
      "Save your work to the library with Ctrl+S. Export to various formats including raw binary, Intel HEX, Motorola S-Record, C arrays, or assembly code. Share documents via URL links.",
  },
  {
    id: "done",
    icon: "done",
    title: "You're Ready!",
    description:
      "Open a ROM file to start exploring, or browse the library to continue previous work. Press ? anytime to see all keyboard shortcuts. Happy hacking!",
  },
];
