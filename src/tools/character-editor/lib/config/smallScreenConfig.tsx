/**
 * Character Editor Small Screen Configuration
 *
 * Defines the small screen-specific overrides for the character editor.
 * This includes bottom sheet panels for sidebars/toolbars.
 *
 * Note: Touch configuration is at the top level of EditorResponsiveConfig,
 * not inside the small screen config, since touch applies to all touch-capable
 * devices regardless of screen size.
 *
 * @module tools/character-editor/lib/config/smallScreenConfig
 */

import type { ReactNode } from "react";
import type { EditorSmallScreenOverrides, SmallScreenPanelConfig } from "@/core/editor/lib/types";

/**
 * Panel icon components for small screen tab bar
 */
export const SmallScreenPanelIcons = {
  characters: (
    <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
    </svg>
  ),
  drawing: (
    <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
      />
    </svg>
  ),
  transform: (
    <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
      />
    </svg>
  ),
};

/**
 * Interface for creating small screen panels with content providers
 */
export interface SmallScreenPanelContentProviders {
  /** Character grid sidebar content */
  charactersSidebar: ReactNode;
  /** Drawing toolbar content */
  drawingToolbar: ReactNode;
  /** Transform toolbar content */
  transformToolbar: ReactNode;
}

/**
 * Create small screen panel configurations from content providers
 */
export function createSmallScreenPanels(providers: SmallScreenPanelContentProviders): SmallScreenPanelConfig[] {
  return [
    {
      id: "characters",
      title: "Characters",
      icon: SmallScreenPanelIcons.characters,
      content: providers.charactersSidebar,
      activeColor: "cyan",
    },
    {
      id: "drawing",
      title: "Draw",
      icon: SmallScreenPanelIcons.drawing,
      content: providers.drawingToolbar,
      activeColor: "amber",
    },
    {
      id: "transform",
      title: "Transform",
      icon: SmallScreenPanelIcons.transform,
      content: providers.transformToolbar,
      activeColor: "pink",
    },
  ];
}

/**
 * Create the small screen overrides for the character editor
 *
 * @example
 * ```tsx
 * const smallScreenOverrides = createCharacterEditorSmallScreenOverrides({
 *   charactersSidebar: <EditorSidebar {...sidebarProps} />,
 *   drawingToolbar: <DrawingToolbar {...toolbarProps} />,
 *   transformToolbar: <TransformToolbar {...transformProps} />,
 * });
 * ```
 */
export function createCharacterEditorSmallScreenOverrides(
  panels: SmallScreenPanelContentProviders
): EditorSmallScreenOverrides {
  return {
    panels: createSmallScreenPanels(panels),
  };
}

/**
 * Default small screen panel IDs for the character editor
 */
export const CHARACTER_EDITOR_PANEL_IDS = {
  characters: "characters",
  drawing: "drawing",
  transform: "transform",
} as const;

