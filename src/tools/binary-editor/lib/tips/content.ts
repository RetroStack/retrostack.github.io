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
          "Each byte is shown as two hex digits (nibbles). When editing, the second digit you type commits the byte and the cursor moves on to the next one. Press Enter after a single digit to store it as the low nibble: A becomes 0A.",
      },
      {
        id: "ascii-view",
        title: "ASCII View",
        description:
          "The ASCII column shows the printable representation of each byte. Non-printable characters are shown as dots. Click a character to select its byte; bytes are edited in the hex columns.",
      },
      {
        id: "display-modes",
        title: "Display Modes",
        description:
          "Switch between Hexadecimal, Decimal, Binary, and Octal display modes using the buttons in the header. Each mode shows byte values in the corresponding number base.",
      },
      {
        id: "bytes-per-row",
        title: "Reading the Grid",
        description:
          "The grid shows 16 bytes to a row, or 8 or 32: choose under View in the header, where the grouping, the offset and ASCII columns and the letters' case are set too. Each row starts with the offset of its first byte and ends with the same bytes as text.",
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
        title: "Jump to the Ends",
        description:
          "Press Home or End to jump to the first or last byte of the row. With Ctrl they jump to the first or last byte of the file.",
        shortcut: "Home/End, Ctrl+Home/End",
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
          "Hold Shift and click to select all bytes between the anchor and the clicked position. You can also use Shift+Arrow keys to extend the selection. On a touch screen, turn on Range in the header: each tap then extends the selection.",
        shortcut: "Shift+Click",
      },
      {
        id: "select-all",
        title: "Select All",
        description:
          "Press Ctrl+A to select the entire file. Useful when you want to copy or analyze all data.",
        shortcut: "Ctrl+A",
      },
      {
        id: "selection-info",
        title: "Selection Info",
        description:
          "The status bar shows the range and the size of your selection. The Data Inspector shows the bytes at its start as numbers and text, little-endian (LE) or big-endian (BE).",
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
        title: "Search Text and Wildcards",
        description:
          "Switch the search type to Text to find ASCII strings, or to Wildcard to leave bytes open: ?? matches any byte.",
      },
      {
        id: "find-next",
        title: "Find Next/Previous",
        description:
          "Press F3 to go to the next match and Shift+F3 to go to the previous one. The Search Results panel lists every match.",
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
          "Select bytes and press Ctrl+C to copy them as hex text. Ctrl+V pastes hex text: over the selection if there is one, otherwise over the bytes from the cursor on. Ctrl+X cuts, which removes the bytes.",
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
          "The File Info panel shows the file's CRC32, MD5, SHA-1 and SHA-256 checksums. They are calculated again when the data changes.",
      },
      {
        id: "compare-checksums",
        title: "Compare Checksums",
        description:
          "Compare the checksums in the File Info panel with known values to check that you have the right ROM version.",
      },
      {
        id: "copy-checksums",
        title: "Copy a Checksum",
        description:
          "Each checksum in the File Info panel has a copy button, so a value can go straight into a search or a note.",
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
          "Import Intel HEX files (.hex, .ihex). The editor parses the format and rebuilds the binary data from the addresses in it. Open File reads them too.",
      },
      {
        id: "srec-import",
        title: "Motorola S-Record",
        description:
          "Import Motorola S-Record files (.s19, .srec, .mot). S19 (16-bit), S28 (24-bit) and S37 (32-bit) addresses are supported. Open File reads them too.",
      },
      {
        id: "source-import",
        title: "C and Assembly Sources",
        description:
          "Import a C array (.c, .h) or the data directives of an assembly source (.asm, .s) as the bytes they define. Lines the importer could not read are listed as warnings before you confirm.",
      },
      {
        id: "character-rom-import",
        title: "From Character ROM Editor",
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
          "Export in Intel HEX format. Set the start address and the bytes per line. Compatible with most programming tools.",
      },
      {
        id: "srec-export",
        title: "Motorola S-Record Export",
        description:
          "Export as S19, S28 or S37. The format starts as the smallest whose addresses reach the end of the data, and one that cannot hold the data is refused.",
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
          "Export as assembly source with data directives. Choose the assembler syntax, the number format and the label to match your toolchain.",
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
          "Save named snapshots of your document at any point. Unlike the undo history, snapshots persist across sessions and can be given descriptive names. A document keeps up to 10.",
      },
      {
        id: "restore-snapshot",
        title: "Restore Snapshots",
        description:
          "Restore a snapshot to bring the document back to that state. The restore is one step in the history, so Undo takes it back.",
      },
      {
        id: "autosave",
        title: "Auto-Save",
        description:
          "Unsaved changes are written to the document about every 30 seconds, and again when you leave the editor, so they are there when you come back.",
      },
    ],
  },
];
