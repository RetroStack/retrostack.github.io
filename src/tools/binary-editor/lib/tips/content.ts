/**
 * Binary Editor Tips & Tricks Content
 *
 * Comprehensive tips and guidance for the Binary ROM Editor.
 * Organized into categories covering all major features.
 *
 * @module lib/binary-editor/tips/content
 */

import { TipCategory } from "./types";

/**
 * All tip categories with their tips
 */
export const TIPS_CATEGORIES: TipCategory[] = [
  // ==========================================================================
  // Category 1: Hex Editing Basics
  // ==========================================================================
  {
    id: "hex-basics",
    title: "Hex Editing Basics",
    icon: "hex",
    description: "Master the fundamentals of hex editing",
    defaultExpanded: true,
    tips: [
      {
        id: "click-edit",
        title: "Editing a Byte",
        description:
          "Click a byte in the hex view to select it — the cursor highlights it. Double-click, or press Enter or F2, to start editing. Type hexadecimal digits (0-9, A-F) to set the value, then press Enter to confirm or Escape to cancel.",
      },
      {
        id: "nibble-editing",
        title: "Nibble-by-Nibble Editing",
        description:
          "Each byte is displayed as two hex digits (nibbles). When editing, the first digit you type sets the high nibble, and the second sets the low nibble. The cursor automatically advances to the next byte.",
      },
      {
        id: "ascii-view",
        title: "ASCII View",
        description:
          "The ASCII panel shows the printable representation of bytes. Non-printable characters are shown as dots. You can toggle between editing in hex or ASCII mode using the display settings.",
      },
      {
        id: "display-modes",
        title: "Display Modes",
        description:
          "Switch between Hexadecimal, Decimal, Binary, and Octal display modes using the buttons in the header. Each mode shows byte values in the corresponding number base.",
      },
      {
        id: "bytes-per-row",
        title: "Customize Layout",
        description:
          "Adjust the number of bytes per row to match your preference. Common settings are 8 bytes (standard), 16 bytes (wide view), or 32 bytes (very wide). The layout adapts to your screen size.",
      },
    ],
  },

  // ==========================================================================
  // Category 2: Navigation
  // ==========================================================================
  {
    id: "navigation",
    title: "Navigation",
    icon: "navigation",
    description: "Move efficiently through your data",
    tips: [
      {
        id: "arrow-keys",
        title: "Arrow Key Navigation",
        description:
          "Use arrow keys to move the cursor through the data. Up and Down move by one row (based on bytes-per-row setting). Left and Right move by one byte.",
        shortcut: "Arrow Keys",
      },
      {
        id: "page-navigation",
        title: "Page Navigation",
        description:
          "Press Page Up or Page Down to jump by a full page of data. This is the fastest way to scroll through large files.",
        shortcut: "PageUp/PageDown",
      },
      {
        id: "home-end",
        title: "Jump to Start or End",
        description:
          "Press Home to jump to the first byte (offset 0x0000), or End to jump to the last byte in the file.",
        shortcut: "Home/End",
      },
      {
        id: "go-to-offset",
        title: "Go To Offset",
        description:
          "Press Ctrl+G to open the Go To dialog. Enter a hex offset (like 0x1000) or decimal offset to jump directly to that location in the file.",
        shortcut: "Ctrl+G",
      },
      {
        id: "scroll-to-selection",
        title: "Scroll to Selection",
        description:
          "If you lose track of your selection, the view will automatically scroll to keep the cursor visible when you start typing or navigating.",
      },
    ],
  },

  // ==========================================================================
  // Category 3: Selection
  // ==========================================================================
  {
    id: "selection",
    title: "Selection",
    icon: "selection",
    description: "Select and work with byte ranges",
    tips: [
      {
        id: "click-select",
        title: "Click to Select",
        description:
          "Click any byte to place the cursor there. This also sets the selection anchor for shift-selection.",
      },
      {
        id: "shift-select",
        title: "Range Selection with Shift",
        description:
          "Hold Shift and click to select all bytes between the anchor and the clicked position. You can also use Shift+Arrow keys to extend the selection.",
        shortcut: "Shift+Click",
      },
      {
        id: "select-all",
        title: "Select All",
        description:
          "Press Ctrl+A (or Cmd+A on Mac) to select the entire file. Useful when you want to copy or analyze all data.",
        shortcut: "Ctrl+A",
      },
      {
        id: "selection-info",
        title: "Selection Info",
        description:
          "The Data Inspector panel updates to show information about your selection, including the selected byte range, length, and various value interpretations.",
      },
    ],
  },

  // ==========================================================================
  // Category 4: Search & Find
  // ==========================================================================
  {
    id: "search",
    title: "Search & Find",
    icon: "search",
    description: "Find patterns and values in your data",
    tips: [
      {
        id: "hex-search",
        title: "Search Hex Patterns",
        description:
          "Press Ctrl+F to open search. Enter hex bytes like 'FF 00 AB' to find that byte sequence in your file. Spaces between bytes are optional.",
        shortcut: "Ctrl+F",
      },
      {
        id: "text-search",
        title: "Search ASCII Text",
        description:
          "Switch to text search mode to find ASCII strings. Type regular text and the search will find matching byte sequences.",
      },
      {
        id: "find-next",
        title: "Find Next/Previous",
        description:
          "After finding a match, press F3 or Enter to find the next occurrence. Press Shift+F3 to find the previous match.",
        shortcut: "F3 / Shift+F3",
      },
      {
        id: "search-results",
        title: "Navigate Results",
        description:
          "When multiple matches are found, use the navigation buttons or keyboard shortcuts to jump between results. The current match is highlighted in the hex view.",
      },
    ],
  },

  // ==========================================================================
  // Category 5: Keyboard Shortcuts
  // ==========================================================================
  {
    id: "shortcuts",
    title: "Keyboard Shortcuts",
    icon: "keyboard",
    description: "Speed up your workflow",
    tips: [
      {
        id: "help-dialog",
        title: "View All Shortcuts",
        description:
          "Press ? (question mark) to open the complete keyboard shortcuts reference. This shows all available shortcuts organized by context.",
        shortcut: "?",
      },
      {
        id: "undo-redo",
        title: "Undo and Redo",
        description:
          "Press Ctrl+Z to undo your last change, or Ctrl+Y (or Ctrl+Shift+Z) to redo. The editor maintains a full history of your edits.",
        shortcut: "Ctrl+Z / Ctrl+Y",
      },
      {
        id: "save-shortcuts",
        title: "Save Shortcuts",
        description:
          "Press Ctrl+S to save your document. Your work is also auto-saved periodically to prevent data loss.",
        shortcut: "Ctrl+S",
      },
      {
        id: "copy-paste",
        title: "Copy and Paste",
        description:
          "Select a range of bytes and press Ctrl+C to copy. Press Ctrl+V to paste at the cursor position. You can also copy as formatted hex text.",
        shortcut: "Ctrl+C / Ctrl+V",
      },
    ],
  },

  // ==========================================================================
  // Category 6: Checksums & Verification
  // ==========================================================================
  {
    id: "checksums",
    title: "Checksums & Verification",
    icon: "checksum",
    description: "Verify data integrity",
    tips: [
      {
        id: "auto-checksums",
        title: "Automatic Checksums",
        description:
          "The editor automatically calculates CRC32, MD5, SHA-1, and SHA-256 checksums. These update when you modify the data, helping you verify file integrity.",
      },
      {
        id: "compare-checksums",
        title: "Compare Checksums",
        description:
          "Use the Data Inspector to see the checksums for your current file. Compare these with known values to verify you have the correct ROM version.",
      },
      {
        id: "region-checksums",
        title: "Region Checksums",
        description:
          "Select a specific region to calculate checksums for just that portion of the file. Useful for verifying specific ROM sections.",
      },
    ],
  },

  // ==========================================================================
  // Category 7: Import
  // ==========================================================================
  {
    id: "import",
    title: "Import",
    icon: "import",
    description: "Import data from various sources",
    tips: [
      {
        id: "binary-import",
        title: "Binary Files",
        description:
          "Import raw binary files directly. Common formats include .bin, .rom, .raw files. The entire file contents are loaded as-is.",
      },
      {
        id: "intel-hex-import",
        title: "Intel HEX Format",
        description:
          "Import Intel HEX files (.hex, .ihx). The editor parses the format and reconstructs the binary data with proper address handling.",
      },
      {
        id: "srec-import",
        title: "Motorola S-Record",
        description:
          "Import Motorola S-Record files (.s19, .srec, .mot). Both S19 (16-bit) and S28/S37 (24/32-bit) formats are supported.",
      },
      {
        id: "character-rom-import",
        title: "From Character Editor",
        description:
          "Binary documents created from the Character ROM Editor appear in your library. Edit the raw binary data while preserving the link to the character set.",
      },
    ],
  },

  // ==========================================================================
  // Category 8: Export
  // ==========================================================================
  {
    id: "export",
    title: "Export",
    icon: "export",
    description: "Export data to various formats",
    tips: [
      {
        id: "binary-export",
        title: "Binary Export",
        description:
          "Export as a raw binary file. This creates an exact copy of the data that can be used with EPROM programmers or emulators.",
      },
      {
        id: "intel-hex-export",
        title: "Intel HEX Export",
        description:
          "Export in Intel HEX format. Configure the bytes per line, start address, and whether to include an EOF record. Compatible with most programming tools.",
      },
      {
        id: "code-export",
        title: "C Array Export",
        description:
          "Export as a C header file with the data as a const array. Perfect for embedding ROM data directly in firmware or emulator source code.",
      },
      {
        id: "assembly-export",
        title: "Assembly Export",
        description:
          "Export as assembly source with .db (define byte) directives. Choose the assembler syntax and label format to match your toolchain.",
      },
    ],
  },

  // ==========================================================================
  // Category 9: History & Snapshots
  // ==========================================================================
  {
    id: "history",
    title: "History & Snapshots",
    icon: "history",
    description: "Track changes and save versions",
    tips: [
      {
        id: "edit-history",
        title: "Edit History",
        description:
          "Every change you make is recorded in the history. Use the history slider to visualize and navigate through your changes over time.",
      },
      {
        id: "snapshots",
        title: "Named Snapshots",
        description:
          "Save named snapshots of your document at any point. Unlike undo history, snapshots persist across sessions and can be given descriptive names.",
      },
      {
        id: "restore-snapshot",
        title: "Restore Snapshots",
        description:
          "Restore any snapshot to return your document to that exact state. You can also compare the current state with a snapshot to see what changed.",
      },
      {
        id: "autosave",
        title: "Auto-Save",
        description:
          "Your work is automatically saved periodically. If your browser closes unexpectedly, you can recover from the last auto-save point.",
      },
    ],
  },
];
