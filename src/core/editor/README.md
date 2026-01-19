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
- **Support touch gestures** including pinch-to-zoom (on all touch devices)
- **Maintain accessibility** with proper ARIA attributes and keyboard navigation
- **Follow consistent styling** using the RetroStack design system

### Key Concepts

- **Small Screen** (< 1024px): Compact layouts with bottom sheets, floating action bars
- **Large Screen** (>= 1024px): Full layouts with sidebars, history slider, status bar
- **Touch Config**: Separate from screen size - applies to all touch-capable devices (phones, tablets, touch laptops)

### File Structure

```
src/core/editor/
├── lib/
│   ├── types.ts              # TypeScript interfaces
│   └── documentActions.tsx   # Standard action configurations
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
│   └── ToolbarSection.tsx
└── hooks/
    └── useEditorDocumentActions.ts
```

---

## Quick Start

### Basic Editor Setup

```tsx
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";

function MyEditor() {
  const [document, setDocument] = useState({ name: "Untitled", data: {} });
  const [isDirty, setIsDirty] = useState(false);

  // Generate toolbar items from standard actions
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

  return (
    <EditorPageLayout
      toolName="My Editor"
      documentName={document.name}
      isDirty={isDirty}
      isReadOnly={false}
      toolbarItems={toolbarItems}
      canUndo={history.canUndo}
      canRedo={history.canRedo}
      onUndo={history.undo}
      onRedo={history.redo}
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
  // Touch config applies to ALL touch-capable devices (tablets, touch laptops, etc.)
  touch: {
    enablePinchZoom: true,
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

  // Undo/Redo (required for small screen action bar)
  canUndo={canUndo}
  canRedo={canRedo}
  onUndo={handleUndo}
  onRedo={handleRedo}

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
    entries: history.entries,
    currentIndex: history.currentIndex,
    onNavigate: history.goTo,
    onClear: history.clear,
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
  onNavigate={(index) => history.goTo(index)}
  onClear={() => history.clear()}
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
  title="Drawing Tools"
  defaultExpanded={true}
  onToggle={(expanded) => console.log(expanded)}
>
  <ToolButton icon={<PencilIcon />} label="Pencil" />
  <ToolButton icon={<BrushIcon />} label="Brush" />
</ToolbarSection>
```

---

## Hooks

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
  // Touch config is SEPARATE from screen size
  // Applies to iPads, touch laptops, etc. regardless of screen size
  touch: {
    enablePinchZoom: true,
  },
};
```

### Document Actions

Standard action configurations are available via `DOCUMENT_ACTIONS`:

```tsx
import { DOCUMENT_ACTIONS, ACTIONS_BY_GROUP, GROUP_ORDER } from "@/core/editor/lib/documentActions";

// Access individual action config
const saveAction = DOCUMENT_ACTIONS.save;

// Get actions by group
const documentActions = ACTIONS_BY_GROUP.document;
// ["new", "save", "saveAs", "duplicate", "delete"]

// Standard group ordering
GROUP_ORDER;
// ["document", "edit", "history", "tools", "import-export", "help"]
```

---

## Examples

### Complete Editor Implementation

```tsx
import { useState, useCallback } from "react";
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";
import { usePinchZoom } from "@/core/hooks/usePinchZoom";
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";

function CharacterEditor() {
  const [document, setDocument] = useState({ name: "My Character Set", data: [] });
  const [isDirty, setIsDirty] = useState(false);
  const [zoom, setZoom] = useState(16);
  const [tool, setTool] = useState("pencil");

  const history = useHistory(document.data);

  const handleSave = useCallback(async () => {
    await saveDocument(document);
    setIsDirty(false);
  }, [document]);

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
    touch: {
      enablePinchZoom: true,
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
        entries: history.entries,
        currentIndex: history.currentIndex,
        onNavigate: history.goTo,
        onClear: history.clear,
      }}
      statusBarProps={{
        leftSlot: <span>Tool: {tool}</span>,
        centerSlot: <span>Grid: 8x8</span>,
        rightSlot: <span>Zoom: {zoom}x</span>,
      }}
      responsiveConfig={responsiveConfig}
    >
      <div ref={containerRef} {...pinchHandlers} className="w-full h-full">
        <EditorCanvas data={document.data} zoom={zoom} tool={tool} />
      </div>
    </EditorPageLayout>
  );
}
```

---

## Best Practices

### 1. Touch Configuration is Device-Based, Not Screen-Based

Touch config applies to all touch-capable devices regardless of screen size:

```tsx
const responsiveConfig: EditorResponsiveConfig = {
  // Default settings (large screens)
  showHistorySlider: true,
  showStatusBar: true,
  // Small screen overrides
  smallScreen: { /* overrides and panels */ },
  // Touch applies to iPads, Surface tablets, touch laptops, etc.
  touch: {
    enablePinchZoom: true,
  },
};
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

### 6. Consistent Styling

Use the RetroStack color system:

| Variable | Use |
|----------|-----|
| `text-retro-pink` | Primary actions, active states |
| `text-retro-cyan` | Info, secondary actions |
| `text-retro-amber` | Warnings, read-only states |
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

  // Touch config (device-based, not screen-based)
  EditorTouchConfig,

  // Unified config
  EditorResponsiveConfig,
} from "@/core/editor/lib/types";
```

See the source file for detailed interface definitions.
