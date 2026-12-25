/**
 * Character ROM Editor - Onboarding Steps
 *
 * Onboarding tour content for the Character ROM Editor.
 * These steps introduce new users to the pixel editor, the character grid and
 * the export formats.
 *
 * @module lib/character-editor/onboarding/steps
 */

import type { OnboardingStep } from "@/core/hooks/useOnboarding";

/**
 * Onboarding steps for the Character ROM Editor
 */
export const CHARACTER_EDITOR_ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "welcome",
    title: "Welcome to Character ROM Editor",
    description:
      "Design and edit character sets for retro computers like the C64, Apple II, Atari, and more. This tool supports binary ROMs, pixel editing, and multiple export formats. Let's take a quick tour!",
    position: "center",
  },
  {
    id: "library",
    title: "Character Set Library",
    description:
      "Browse built-in and custom character sets. Use filters to find sets by dimensions, manufacturer, system, or chip. Pin your favorites with the star icon and sort by name, date, or size.",
    position: "center",
  },
  {
    id: "import",
    title: "Import Your Data",
    description:
      "Click 'Import' to load from binary ROM files (.bin), PNG image grids, font files (TTF/OTF/WOFF/WOFF2), bitmap fonts (BDF/PSF), or paste code directly from C, JavaScript, or Assembly. The wizard guides you through each format.",
    position: "center",
  },
  {
    id: "editor",
    title: "Pixel Editor",
    description:
      "Click to toggle pixels, drag to paint multiple pixels, and right-click to erase. Use the zoom slider or scroll wheel to adjust the view. Pick a color preset to match your target system's CRT look.",
    position: "center",
  },
  {
    id: "navigation",
    title: "Character Navigation",
    description:
      "Use arrow keys to move between characters, Page Up/Down to jump 16 at a time, or Home/End to jump to the start or end. Press G to go to a specific character by index, hex, or ASCII code. Press M to open the ASCII Map for a visual overview.",
    position: "center",
  },
  {
    id: "transforms",
    title: "Transform Tools",
    description:
      "Rotate characters with R and Shift+R, flip with H (horizontal) or V (vertical), shift pixels with W, A, S and D, and invert colors with I. Use the Scale tool to resize characters with optional smoothing.",
    position: "center",
  },
  {
    id: "overlays",
    title: "Overlays & Comparison",
    description:
      "Load another character set as an overlay to compare designs. Choose from three modes: 1:1 Pixels, Stretch to fit, or Side by Side. Great for matching your design to a reference set.",
    position: "center",
  },
  {
    id: "multiselect",
    title: "Multi-Select & Batch Edit",
    description:
      "Hold Shift and click to select a range, or Ctrl/Cmd+click to select individual characters. Use Ctrl/Cmd+A to select all. In selection mode, apply transforms to multiple characters at once.",
    position: "center",
  },
  {
    id: "saving",
    title: "Saving & History",
    description:
      "Your work auto-saves to recover from unexpected closures. Use Ctrl+S to save explicitly. Create named snapshots to preserve versions. The history slider lets you undo/redo changes with full timestamps.",
    position: "center",
  },
  {
    id: "export",
    title: "Export Your Work",
    description:
      "Press E to export as binary ROM, C/C++ header, assembly code, or PNG image. Generate printable reference sheets in table or grid layout with customizable colors, available as PNG or PDF.",
    position: "center",
  },
  {
    id: "crt",
    title: "CRT Effects",
    description:
      "Enable authentic retro visuals with scanlines and bloom effects. Adjust intensity to taste. Set the pixel aspect ratio to None (square), PAL, or NTSC for accurate display simulation.",
    position: "center",
  },
  {
    id: "help",
    title: "Help & Tips",
    description:
      "Press ? anytime to see all keyboard shortcuts. Click the lightbulb icon for categorized Tips & Tricks covering every feature. Press N to add notes to any character set.",
    position: "center",
  },
  {
    id: "done",
    title: "You're Ready!",
    description:
      "Start by selecting a character set from the library, or click Add to create your own. Built-in sets are read-only—use Save Set As to create an editable copy. Happy designing!",
    position: "center",
  },
];
