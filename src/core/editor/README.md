# Editor Layout System

A comprehensive, responsive editor layout system for building full-page editor tools. Provides reusable components, hooks, and utilities with automatic small/large screen adaptation.

## Table of Contents

- [Overview](#overview)
- [Quick Start](#quick-start)
- [Architecture](#architecture)
- [Layouts](#layouts)
- [Sections](#sections)
- [Components](#components)
- [Hooks](#hooks)
- [Configuration](#configuration)
- [Examples](#examples)
- [Best Practices](#best-practices)

---

## Overview

The editor system provides a complete solution for building editor interfaces that:

- **Automatically adapt** between small and large screen layouts
- **Handle common patterns** like undo/redo, dirty state, document management
- **Support toolbars** with configuration-driven, orientation-aware components
- **Maintain accessibility** with proper ARIA attributes and keyboard navigation
- **Follow consistent styling** using the RetroStack design system

### Key Concepts

- **Small Screen** (< 1024px): Compact layouts with bottom sheets, floating action bars
- **Large Screen** (>= 1024px): Full layouts with sidebars, history slider, status bar
- **History Management**: Built-in undo/redo with timeline navigation

### File Structure

```
src/core/editor/
├── lib/
│   ├── types.ts              # TypeScript interfaces
│   ├── documentActions.tsx   # Standard action configurations (internal)
│   └── toolbarTypes.ts       # Toolbar configuration types
├── layout/
│   ├── EditorPageLayout.tsx       # Main entry point (responsive)
│   ├── SmallScreenEditorLayout.tsx
│   └── LargeScreenEditorLayout.tsx
├── sections/
│   ├── EditorDocumentHeader.tsx
│   ├── SmallScreenEditorHeader.tsx
│   ├── EditorHistorySlider.tsx
│   └── EditorStatusBar.tsx
├── components/
│   ├── DirtyIndicator.tsx
│   ├── ReadOnlyBadge.tsx
│   ├── ToolbarSection.tsx
│   ├── ToolbarButton.tsx      # Shared toolbar button
│   ├── ToolbarSeparator.tsx   # Orientation-aware separator
│   └── EditorToolbar.tsx      # Configuration-driven toolbar
└── hooks/
    ├── useEditorDocumentActions.ts
    └── useHistoryBase.ts      # Core undo/redo hook
```

---

## Quick Start

### Basic Editor Setup

```tsx
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";
import { useHistoryBase } from "@/core/editor/hooks/useHistoryBase";

function MyEditor() {
  const [document, setDocument] = useState({ name: "Untitled", data: {} });

  // Use the history hook for undo/redo
  const history = useHistoryBase(document.data);

  // Generate toolbar items from standard actions
  const { toolbarItems } = useEditorDocumentActions({
    documentName: document.name,
    isDirty: history.historyLength > 0,
    isReadOnly: false,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    handlers: {
      save: handleSave,
      undo: history.undo,
      redo: history.redo,
    },
  });

  return (
    <EditorPageLayout
      toolName="My Editor"
      documentName={document.name}
      isDirty={history.historyLength > 0}
      isReadOnly={false}
      toolbarItems={toolbarItems}
      historySliderProps={{
        entries: history.history,
        currentIndex: history.historyIndex,
        onNavigate: history.jumpToHistory,
        onClear: history.clearHistory,
      }}
    >
      <MyEditorCanvas />
    </EditorPageLayout>
  );
}
```

### With Responsive Configuration

```tsx
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";

const responsiveConfig: EditorResponsiveConfig = {
  // Default settings (apply to large screens)
  showHistorySlider: true,
  showStatusBar: true,
  // Small screen overrides and additions
  smallScreen: {
    panels: [
      { id: "tools", title: "Tools", icon: <ToolsIcon />, content: <ToolsPanel /> },
    ],
  },
};

<EditorPageLayout
  responsiveConfig={responsiveConfig}
  // ... other props
>
  <EditorCanvas />
</EditorPageLayout>
```

---

## Architecture

### Component Hierarchy

```
EditorPageLayout (responsive router)
├── Large Screen (>= 1024px)
│   └── LargeScreenEditorLayout
│       ├── EditorDocumentHeader
│       ├── ToolContent (sidebars + main area)
│       ├── EditorHistorySlider
│       └── EditorStatusBar
└── Small Screen (< 1024px)
    └── SmallScreenEditorLayout
        ├── SmallScreenEditorHeader
        ├── ToolContent (bottom sheets for panels)
        └── EditorHistorySlider (compact)
```

### Data Flow

```
Parent Component (document state, history)
       ↓
EditorPageLayout (layout composition)
       ↓
useEditorDocumentActions (toolbar generation)
       ↓
ResponsiveToolbar (action UI with priority-based collapsing)
       ↓
Action Handlers (save, undo, redo, etc.)
```

### Breakpoint

The system uses the `lg` breakpoint (1024px) as the primary small/large screen threshold via the `useIsSmallScreen()` hook.

---

## Layouts

### EditorPageLayout

**The main entry point.** Automatically renders small or large screen layout based on screen size.

```tsx
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";

<EditorPageLayout
  // Required
  toolName="Character Editor"
  documentName={doc.name}
  isDirty={isDirty}
  isReadOnly={doc.isBuiltIn}

  // Navigation
  backPath="/tools/character-editor"
  backLabel="Back to Library"
  showUnsavedWarning={true}

  // Toolbar
  toolbarItems={toolbarItems}

  // Optional slots for custom content
  headerInfoSlot={<span>Char 64/256</span>}
  headerControlsSlot={<MyZoomControls {...zoomProps} />}

  // Sidebars (large screen)
  leftSidebar={<ToolsPalette />}
  leftSidebarWidth="w-64"
  rightSidebar={<PropertiesPanel />}
  rightSidebarWidth="w-72"
  rightSidebarCollapsible={true}

  // History slider
  historySliderProps={{
    entries: history.history,
    currentIndex: history.historyIndex,
    onNavigate: history.jumpToHistory,
    onClear: history.clearHistory,
  }}

  // Status bar
  statusBarProps={{
    leftSlot: <span>Pencil Tool</span>,
    centerSlot: <span>Grid: 8x8</span>,
    rightSlot: <span>Zoom: 16x</span>,
  }}

  // Responsive configuration
  responsiveConfig={responsiveConfig}
>
  <EditorCanvas />
</EditorPageLayout>
```

### LargeScreenEditorLayout

Used internally by `EditorPageLayout`. Can be used directly if you need large screen-only behavior.

### SmallScreenEditorLayout

Used internally by `EditorPageLayout`. Can be used directly for small screen-only implementations.

---

## Sections

### EditorDocumentHeader

Large screen header with document info and navigation.

```tsx
import { EditorDocumentHeader } from "@/core/editor/sections/EditorDocumentHeader";

<EditorDocumentHeader
  toolName="My Editor"
  documentName="My Document"
  isDirty={true}
  isReadOnly={false}
  backPath="/library"
  backLabel="Back to Library"
  showUnsavedWarning={true}
  infoSlot={<span>Custom info</span>}
  viewportControlsSlot={<ZoomControls />}
/>
```

**Visual Layout:**

```
[Back] | [Document Name] [Read-Only] [Dirty] | [Info Slot] | <spacer> | [Controls]
```

### SmallScreenEditorHeader

Compact header for small screens with touch-friendly targets (44px).

```tsx
import { SmallScreenEditorHeader } from "@/core/editor/sections/SmallScreenEditorHeader";

<SmallScreenEditorHeader
  documentName="My Document"
  isDirty={true}
  isReadOnly={false}
  backPath="/library"
/>
```

Note: Actions are handled by the responsive toolbar, not the header. This keeps the header focused on navigation and document status.

### EditorHistorySlider

Visual timeline for navigating undo/redo history.

```tsx
import { EditorHistorySlider } from "@/core/editor/sections/EditorHistorySlider";

<EditorHistorySlider
  entries={[
    { state: data1, label: "Initial", timestamp: Date.now() },
    { state: data2, label: "Draw pixel", timestamp: Date.now() },
    { state: data3, label: "Fill region", timestamp: Date.now() },
  ]}
  currentIndex={2}
  onNavigate={(index) => history.jumpToHistory(index)}
  onClear={() => history.clearHistory()}
  compact={false}  // true for small screens
/>
```

**Features:**

- Drag slider to navigate history
- Hover for action tooltips
- Keyboard: Arrow keys, Home, End
- Shows position counter (e.g., "3/10")

### EditorStatusBar

Simple 3-slot footer for large screen editors.

```tsx
import { EditorStatusBar } from "@/core/editor/sections/EditorStatusBar";

<EditorStatusBar
  leftSlot={<span>Tool: Pencil</span>}
  centerSlot={<span>Position: 12, 24</span>}
  rightSlot={<span>Zoom: 16x</span>}
/>
```

---

## Components

### ToolbarButton

Shared button component for editor toolbars with tooltip, shortcut, and active state support.

```tsx
import { ToolbarButton } from "@/core/editor/components/ToolbarButton";

<ToolbarButton
  onClick={handleClick}
  disabled={false}
  tooltip="Draw pixels"
  shortcut="P"
  active={selectedTool === "pencil"}
  activeColor="amber"  // "cyan" | "amber" | "pink"
  tooltipPosition="right"  // "top" | "right" | "bottom" | "left"
  previewContent={<PreviewComponent />}  // Optional rich tooltip
>
  <PencilIcon className="w-5 h-5" />
</ToolbarButton>
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `onClick` | `() => void` | required | Click handler |
| `disabled` | `boolean` | `false` | Disable the button |
| `tooltip` | `string` | required | Tooltip text |
| `shortcut` | `string` | - | Keyboard shortcut hint |
| `active` | `boolean` | `false` | Active/selected state |
| `activeColor` | `"cyan" \| "amber" \| "pink"` | `"amber"` | Color when active |
| `tooltipPosition` | `string` | `"left"` | Tooltip position |
| `previewContent` | `ReactNode` | - | Rich tooltip content |

### ToolbarSeparator

Orientation-aware separator for dividing toolbar sections.

```tsx
import { ToolbarSeparator, ToolbarLabel } from "@/core/editor/components/ToolbarSeparator";

// In a vertical toolbar (renders as horizontal line)
<ToolbarSeparator orientation="vertical" />

// In a horizontal toolbar (renders as vertical line)
<ToolbarSeparator orientation="horizontal" />

// Section label
<ToolbarLabel>Drawing</ToolbarLabel>
```

### EditorToolbar

Configuration-driven toolbar component supporting sections, collapsible groups, and custom layouts.

```tsx
import { EditorToolbar } from "@/core/editor/components/EditorToolbar";
import type { ToolbarConfig } from "@/core/editor/lib/toolbarTypes";

const toolbarConfig: ToolbarConfig = {
  sections: [
    {
      id: "drawing",
      title: "Drawing",
      collapsible: true,
      defaultExpanded: true,
      items: [
        {
          id: "pencil",
          label: "Pencil",
          tooltip: "Draw pixels",
          shortcut: "P",
          icon: <PencilIcon />,
          onClick: () => setTool("pencil"),
          active: tool === "pencil",
          activeColor: "amber",
        },
        {
          id: "brush",
          label: "Brush",
          tooltip: "Paint with brush",
          shortcut: "B",
          icon: <BrushIcon />,
          onClick: () => setTool("brush"),
          active: tool === "brush",
        },
      ],
    },
    {
      id: "shapes",
      title: "Shapes",
      items: [...],
    },
  ],
  orientation: "vertical",  // or "horizontal"
  showSectionTitles: true,
  ariaLabel: "Drawing tools",
};

<EditorToolbar {...toolbarConfig} />
```

### DirtyIndicator

Pulsing indicator for unsaved changes.

```tsx
import { DirtyIndicator } from "@/core/editor/components/DirtyIndicator";

<DirtyIndicator isDirty={true} showLabel={true} />
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `isDirty` | `boolean` | required | Whether to show the indicator |
| `showLabel` | `boolean` | `true` | Show "Unsaved" text |

### ReadOnlyBadge

Badge indicating read-only status.

```tsx
import { ReadOnlyBadge } from "@/core/editor/components/ReadOnlyBadge";

<ReadOnlyBadge label="Built-in" />
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `label` | `string` | `"Read-only"` | Badge text |

### ToolbarSection

Collapsible section for organizing toolbar items.

```tsx
import { ToolbarSection } from "@/core/editor/components/ToolbarSection";

<ToolbarSection
  id="drawing-tools"
  title="Drawing Tools"
  defaultExpanded={true}
  collapsible={true}
>
  <ToolbarButton ... />
  <ToolbarButton ... />
</ToolbarSection>
```

---

## Hooks

### useHistoryBase

Core undo/redo hook with timeline navigation and batching support.

```tsx
import { useHistoryBase } from "@/core/editor/hooks/useHistoryBase";

const {
  state,              // Current state
  setState,           // Update state (adds to history)
  resetState,         // Reset without history
  undo,               // Undo last change
  redo,               // Redo last undone change
  canUndo,            // Whether undo is available
  canRedo,            // Whether redo is available
  history,            // Full history array for timeline display
  historyIndex,       // Current position in history
  jumpToHistory,      // Jump to specific history index
  totalHistoryEntries,// Total entries count
  historyLength,      // Past + future count (excludes present)
  clearHistory,       // Clear history, keep current state
  startBatch,         // Start batching (for drag operations)
  endBatch,           // End batch, commit as single entry
} = useHistoryBase<MyStateType>(initialState, maxHistory);
```

**Batching for Drag Operations:**

```tsx
// Start batch on drag start
const handleDragStart = () => {
  history.startBatch();
};

// Update state during drag (no history entries created)
const handleDrag = (newState) => {
  history.setState(newState);
};

// End batch on drag end (creates single history entry)
const handleDragEnd = () => {
  history.endBatch("Drag operation");
};
```

### useEditorDocumentActions

Generates toolbar items from standard document actions with smart state management.

```tsx
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";

const { toolbarItems } = useEditorDocumentActions({
  // Document state
  documentName: "My Document",
  isDirty: true,
  isReadOnly: false,
  isSaving: false,

  // History state
  canUndo: true,
  canRedo: false,
  snapshotCount: 3,

  // Required handlers
  handlers: {
    save: handleSave,
    undo: handleUndo,
    redo: handleRedo,
    // Add only the handlers you need
  },

  // Customization
  labelOverrides: { save: "Save Set" },
  hidden: ["delete", "share"],

  // Add custom actions to groups
  additionalActions: {
    tools: [
      { id: "pencil", label: "Pencil", icon: <PencilIcon />, onClick: selectPencil },
    ],
  },

  includeSeparators: true,
});
```

### usePinchZoom

Two-finger pinch-to-zoom gesture handling. Works on all touch devices.

**Note:** This hook is located in `@/core/hooks/` as it's a general touch hook, not editor-specific.

```tsx
import { usePinchZoom } from "@/core/hooks/usePinchZoom";

const { handlers, isPinching, containerRef } = usePinchZoom({
  zoom: currentZoom,
  onZoomChange: setZoom,
  minZoom: 8,
  maxZoom: 40,
  sensitivity: 20,
  snapToInteger: true,
});

return (
  <div ref={containerRef} {...handlers}>
    <Canvas zoom={currentZoom} />
  </div>
);
```

---

## Configuration

### EditorResponsiveConfig

Unified configuration object for responsive layouts. Default settings apply to large screens; `smallScreen` provides overrides.

```tsx
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";

const config: EditorResponsiveConfig = {
  // Default settings (apply to large screens)
  showHistorySlider: true,
  showStatusBar: true,
  // Small screen overrides and additions
  smallScreen: {
    // Override defaults if needed
    showHistorySlider: false, // Don't show on small screens
    // Small screen-specific panels
    panels: [
      { id: "tools", title: "Tools", icon: <ToolsIcon />, content: <ToolsPanel /> },
    ],
  },
};
```

### Toolbar Types

Configuration types for building toolbars:

```tsx
import type {
  ToolbarItemConfig,
  ToolbarSectionConfig,
  ToolbarConfig,
  ToolbarOrientation,
  ToolbarActiveColor,
} from "@/core/editor/lib/toolbarTypes";
```

### Document Actions (Internal)

Standard action configurations are available but marked as internal. **Use `useEditorDocumentActions` hook instead** of accessing these directly:

```tsx
// Preferred: Use the hook
const { toolbarItems } = useEditorDocumentActions({ ... });

// Internal (avoid direct use):
import { DOCUMENT_ACTIONS } from "@/core/editor/lib/documentActions";
```

---

## Examples

### Complete Editor Implementation

```tsx
import { useState, useCallback } from "react";
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";
import { useHistoryBase } from "@/core/editor/hooks/useHistoryBase";
import { usePinchZoom } from "@/core/hooks/usePinchZoom";
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";

function CharacterEditor() {
  const [document, setDocument] = useState({ name: "My Character Set", data: [] });
  const [zoom, setZoom] = useState(16);
  const [tool, setTool] = useState("pencil");

  // History management
  const history = useHistoryBase(document.data);
  const isDirty = history.historyLength > 0;

  const handleSave = useCallback(async () => {
    await saveDocument({ ...document, data: history.state });
    history.clearHistory();
  }, [document, history]);

  const { toolbarItems } = useEditorDocumentActions({
    documentName: document.name,
    isDirty,
    isReadOnly: false,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    handlers: {
      save: handleSave,
      undo: history.undo,
      redo: history.redo,
    },
  });

  // Touch zoom - works on all touch devices
  const { handlers: pinchHandlers, containerRef } = usePinchZoom({
    zoom,
    onZoomChange: setZoom,
    minZoom: 8,
    maxZoom: 40,
  });

  const responsiveConfig: EditorResponsiveConfig = {
    showHistorySlider: true,
    showStatusBar: true,
    smallScreen: {
      panels: [
        { id: "tools", title: "Tools", icon: <ToolsIcon />, content: <ToolsPalette /> },
      ],
    },
  };

  return (
    <EditorPageLayout
      toolName="Character Editor"
      documentName={document.name}
      isDirty={isDirty}
      isReadOnly={false}
      backPath="/tools/character-editor"
      toolbarItems={toolbarItems}
      headerInfoSlot={<span className="text-retro-cyan">Char 64/256</span>}
      headerControlsSlot={<ZoomControls zoom={zoom} onZoomChange={setZoom} />}
      leftSidebar={<ToolsPalette />}
      rightSidebar={<CharacterPreview />}
      historySliderProps={{
        entries: history.history,
        currentIndex: history.historyIndex,
        onNavigate: history.jumpToHistory,
        onClear: history.clearHistory,
      }}
      statusBarProps={{
        leftSlot: <span>Tool: {tool}</span>,
        centerSlot: <span>Grid: 8x8</span>,
        rightSlot: <span>Zoom: {zoom}x</span>,
      }}
      responsiveConfig={responsiveConfig}
    >
      <div ref={containerRef} {...pinchHandlers} className="w-full h-full">
        <EditorCanvas data={history.state} zoom={zoom} tool={tool} />
      </div>
    </EditorPageLayout>
  );
}
```

---

## Best Practices

### 1. Use the History Hook for Undo/Redo

The `useHistoryBase` hook provides a complete solution for state history:

```tsx
const history = useHistoryBase(initialState);

// For drag operations, use batching to avoid flooding history
history.startBatch();
// ... multiple updates during drag ...
history.endBatch("Drag completed");
```

### 2. State Management

Keep document state in the parent component. The editor layout is purely presentational.

### 3. Touch-Friendly Design

- Use 44px minimum touch targets
- Combine gesture hooks for multi-gesture support
- Test on actual touch devices

### 4. Accessibility

- Always provide labels for icon-only buttons
- Use ARIA attributes (the components include them)
- Support keyboard navigation

### 5. Performance

- Memoize handlers passed to the layout
- Use `useCallback` for action handlers
- Use batching for rapid state updates (drag operations)

### 6. Consistent Styling

Use the RetroStack color system:

| Variable | Use |
|----------|-----|
| `text-retro-pink` | Primary actions, active states |
| `text-retro-cyan` | Info, secondary actions |
| `text-retro-amber` | Warnings, selected tools |
| `bg-retro-navy` | Panel backgrounds |
| `border-retro-grid` | Borders, separators |

---

## Type Reference

All types are exported from `@/core/editor/lib/types`:

```tsx
import type {
  // Core types
  HistoryEntry,
  DocumentActionId,
  DocumentActionGroup,

  // Small screen config
  SmallScreenPanelConfig,
  EditorSmallScreenOverrides,

  // Unified config
  EditorResponsiveConfig,
} from "@/core/editor/lib/types";
```

Toolbar types are exported from `@/core/editor/lib/toolbarTypes`:

```tsx
import type {
  ToolbarItemConfig,
  ToolbarSectionConfig,
  ToolbarConfig,
  ToolbarOrientation,
  ToolbarActiveColor,
  ToolbarButtonProps,
  ToolbarSeparatorProps,
} from "@/core/editor/lib/toolbarTypes";
```

Utility functions are exported from `@/core/lib/deepClone`:

```tsx
import { deepClone } from "@/core/lib/deepClone";
```

See the source files for detailed interface definitions.
