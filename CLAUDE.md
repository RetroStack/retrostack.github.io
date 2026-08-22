# RetroStack Web

Website for RetroStack - a collection of tools and resources for retro computing enthusiasts.

## Tech Stack

- **Framework**: Next.js 16 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4 (configured in globals.css, no tailwind.config.ts)
- **Testing**: Jest (unit) + Playwright (e2e & visual)
- **Deployment**: GitHub Pages (static export)

## Architecture Constraints

- **No Backend Services**: Static export hosted on GitHub Pages. All features must work entirely in the browser.
- **No Recurring Costs**: No hosted databases, no server-side APIs, no paid services.
- **Storage**: Use IndexedDB and localStorage. Use static JSON files for catalog data.
- **Community Features**: Implement via GitHub (PRs for submissions, Issues for feedback).
- **Sharing**: Use URL encoding, file exports, or user's GitHub Gists - no hosted share endpoints.

## Commands

```bash
npm run dev          # Development server
npm run build        # Production build
npm run typecheck    # TypeScript checking
npm run lint         # ESLint
npm run test         # Jest unit tests
npm run test:e2e     # Playwright e2e tests
npm run validate     # Full validation (lint + typecheck + tests)
```

## Project Structure

The codebase uses a **co-location pattern** where related code lives together.

```text
src/
├── app/                    # Next.js App Router (ROUTING ONLY)
│   ├── globals.css         # All styling (Tailwind v4 + CSS variables)
│   ├── layout.tsx          # Root layout
│   ├── page.tsx            # Home page (imports from src/home/)
│   └── tools/              # Tools route pages
│       └── character-rom-editor/
│           └── page.tsx    # Imports view from src/tools/
│
├── core/                   # SHARED code (reusable across entire app)
│   ├── components/         # Reusable UI primitives (Button, Modal, icons/, library/)
│   ├── editor/             # Editor system (co-located components, hooks, lib)
│   │   ├── components/     # Editor UI (EditorPageLayout, DirtyIndicator, etc.)
│   │   ├── hooks/          # Editor hooks (useEditorDocumentActions, usePinchZoom)
│   │   └── lib/            # Editor types and utilities
│   ├── hooks/              # Shared hooks (useDropdown, useModalManager, etc.)
│   └── lib/                # Shared utilities (constants, storage/, filters/)
│
├── layout/                 # Layout components
│   ├── PageLayout.tsx      # Standard page wrapper
│   ├── ToolLayout.tsx      # Full-page tool wrapper
│   ├── views/              # Header, Footer
│   └── menu/               # Navigation components
│
├── home/                   # Homepage-specific code
│   └── components/         # Hero, SystemsPreview, ToolsPreview, etc.
│
├── tools/                  # TOOL-SPECIFIC code (co-located)
│   ├── character-editor/
│   │   ├── components/     # Tool-specific reusable components
│   │   ├── hooks/          # Tool-specific hooks
│   │   ├── lib/            # Tool-specific utilities & types
│   │   └── views/          # View components (mirrors route structure)
│   │       ├── Page.tsx    # Main view (injected into route)
│   │       └── edit/
│   │           ├── Page.tsx
│   │           └── modals/ # Page-specific modals
│   └── binary-editor/
```

Playwright tests live in `e2e/` at the **repository root**, not under `src/`.

### Key Principles

1. **`src/app/` is for routing only**: Page files contain metadata, error boundaries, suspense fallbacks. No business logic.

2. **Co-location over separation**: Tool code lives together in `src/tools/<tool>/` rather than scattered across `components/`, `hooks/`, `lib/`.

3. **Reusability scope by location**:
   - `src/core/` → Reusable across entire app
   - `src/tools/<tool>/components/` → Reusable within the tool
   - `src/tools/<tool>/views/<view>/` → Specific to that view

4. **Views mirror routes**: The `views/` folder structure mirrors `app/` routes. Main views should be named `Page.tsx`.

5. **Page-specific code in views**: Modals, hooks, or components used only by one view live in that view's folder.

## Coding Conventions

### Imports

- Always use `@/` path alias
- Import directly from source files - no barrel files (`index.ts`)

```typescript
// Core shared code
import { Button } from "@/core/components/Button";
import { useDropdown } from "@/core/hooks/useDropdown";

// Layout
import { PageLayout } from "@/layout/PageLayout";

// Tool-specific
import { EditView } from "@/tools/character-editor/views/edit/EditView";
```

### File Naming

- Components: PascalCase (`Button.tsx`)
- Hooks: camelCase with `use` prefix (`useDropdown.ts`)
- Utilities: camelCase (`constants.ts`)

## Layouts

| Type           | Component      | Use Case                           |
| -------------- | -------------- | ---------------------------------- |
| Standard Pages | `PageLayout`   | Library, hub, form pages           |
| Full-Page Tool | `ToolLayout`   | Editors with sidebars and toolbars |
| Multi-step     | `WizardLayout` | Import/export wizards              |

### Mobile

- **lg (1024px)**: Primary mobile/desktop breakpoint
- `PullUpDrawer` - For WizardLayout sidebars on mobile
- `BottomSheet` - For ToolLayout sidebars on mobile

## Component Patterns

- Use `forwardRef` for ref forwarding
- Extend HTML attributes for flexibility
- Use `useOutsideClick` for dropdowns/menus
- Use `ToggleSwitch` instead of checkboxes
- Use `useDropdown` for dropdown state + outside click

## UX Patterns

### Confirmation Dialogs and Toasts

Show toast notification when a confirmation dialog is confirmed (not cancelled). Do NOT show toasts for cancelled confirmations or navigation actions.

## Storage

- IndexedDB for large data (character sets, etc.)
- localStorage for settings
- Keys centralized in `/src/tools/<tool>/lib/storage/keys.ts`
- Naming: `retrostack-<tool>-<setting>`

## Color System

Colors defined in `/src/app/globals.css`:

| Variable        | Color   | Use                |
| --------------- | ------- | ------------------ |
| `--retro-dark`  | #0a0a1a | Main background    |
| `--retro-navy`  | #1a1a3e | Secondary bg       |
| `--retro-grid`  | #2a2a5e | Borders            |
| `--retro-pink`  | #ff2a6d | Primary accent     |
| `--retro-cyan`  | #00f5ff | Secondary accent   |
| `--retro-violet`| #9d4edd | Tertiary accent    |
| `--retro-amber` | #ffb800 | Warning/highlight  |

Use via Tailwind: `bg-retro-dark`, `text-retro-pink`, etc.

### Page Title Colors (NeonText)

| Level              | Color | Examples                                |
| ------------------ | ----- | --------------------------------------- |
| Root pages         | Pink  | Tools, Systems, Resources               |
| Tool library pages | Cyan  | Character ROM Editor, Binary ROM Editor |
| Sub-pages          | Amber | Create, Import, Export, Shared views    |

## Form Components

**Do NOT use native `<select>` elements.** Use instead:
- `SingleSelectDropdown` from `@/core/components/SingleSelectDropdown`
- `MultiSelectDropdown` from `@/core/components/MultiSelectDropdown`

Use `ToggleSwitch` for boolean options, `ModalActions` for modal buttons.

## Shared Base Patterns

The codebase uses a **base + wrapper** pattern for code reuse across tools.

### Base Hooks (`src/core/hooks/`)

| Base Hook                  | Purpose                           |
| -------------------------- | --------------------------------- |
| `useAutoSaveBase`          | Auto-save with recovery detection |
| `useSnapshotsBase`         | Version management (max 10)       |
| `useKeyboardShortcutsBase` | Keyboard event handling           |
| `useTipsOverlay`           | Tips overlay state                |
| `useDatabaseCorruption`    | DB corruption detection           |

Tool-specific hooks wrap these with tool-specific storage keys and serialization.

### Shared Interfaces (`src/core/lib/`)

- `storage/` - `IEntityStorageBase<T>`, `ISnapshotStorageBase<T>`, `IKeyValueStorage`
- `filters/` - `IS_PINNED_OPTIONS`, `COMMON_SORT_OPTIONS`, `BaseLibraryFilterState`

## Editor Layout System

For full-page editor tools, use the shared editor components organized in `src/core/editor/`:

### Layouts (`src/core/editor/layout/`)

| Component | Purpose |
|-----------|---------|
| `EditorPageLayout` | High-level wrapper composing all editor layout parts |
| `LargeScreenEditorLayout` | Large screen-specific layout composition |
| `SmallScreenEditorLayout` | Small screen-specific layout composition |

### Sections (`src/core/editor/sections/`)

| Component | Purpose |
|-----------|---------|
| `EditorDocumentHeader` | Header with back button, document name, dirty indicator, slots |
| `EditorHistorySlider` | Visual timeline slider for undo/redo navigation |
| `EditorStatusBar` | Footer with left/center/right slots for custom content |
| `SmallScreenEditorHeader` | Compact header for small screens |

### Components (`src/core/editor/components/`)

| Component | Purpose |
|-----------|---------|
| `DirtyIndicator` | Pulsing indicator for unsaved changes |
| `ReadOnlyBadge` | Badge for read-only documents |
| `ToolbarSection` | Collapsible section for organizing toolbar items |

### useEditorDocumentActions Hook

Generate standard toolbar items for document operations. Icons are included in `DOCUMENT_ACTIONS` - only handlers are required:

```typescript
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";

const { toolbarItems } = useEditorDocumentActions({
  documentName: doc.name,
  isDirty: editor.isDirty,
  isReadOnly: doc.isBuiltIn,
  canUndo: editor.canUndo,
  canRedo: editor.canRedo,
  handlers: {
    save: handleSave,
    undo: editor.undo,
    redo: editor.redo,
  },
  // Add custom actions to specific groups
  additionalActions: {
    tools: [
      { id: "pencil", label: "Pencil", icon: <PencilIcon />, onClick: selectPencil },
    ],
  },
});
```

### Document Actions (`src/core/editor/lib/documentActions.ts`)

Standard document action configurations with icons, organized by group:

```typescript
import { DOCUMENT_ACTIONS, ACTIONS_BY_GROUP, GROUP_ORDER } from "@/core/editor/lib/documentActions";
```

| Export | Purpose |
|--------|---------|
| `DOCUMENT_ACTIONS` | All action configs (id, label, tooltip, icon, shortcut, priority, group) |
| `ACTIONS_BY_GROUP` | Actions organized by group (document, edit, history, tools, import-export, help) |
| `GROUP_ORDER` | Standard group ordering for toolbar layout |

### Editor Types (`src/core/editor/lib/types.ts`)

- `HistoryEntry<T>` - Type for undo/redo history entries
- `DocumentActionId` - Standard action identifiers (new, save, undo, etc.)
- `EditorResponsiveConfig` - Unified responsive configuration
- `EditorSmallScreenOverrides` - Small screen overrides and additions
- `EditorTouchConfig` - Touch configuration (device-based, not screen-based)

### Responsive Configuration

Use `responsiveConfig` prop on `EditorPageLayout`. Default settings apply to large screens; `smallScreen` provides overrides:

| Config Path | Purpose |
|-------------|---------|
| `showHistorySlider` | Whether to show history slider (default: true) |
| `showStatusBar` | Whether to show status bar (default: true) |
| `smallScreen.showHistorySlider` | Override history slider for small screens |
| `smallScreen.showStatusBar` | Override status bar for small screens |
| `smallScreen.panels` | Bottom sheet panels (small screen only) |
| `touch.enablePinchZoom` | Enable pinch-to-zoom (all touch devices) |

**Important:** Touch configuration is separate from screen size. It applies to all touch-capable devices including iPads and touch laptops with large screens.

### Touch Hooks

| Hook | Location | Purpose |
|------|----------|---------|
| `usePinchZoom` | `@/core/hooks/` | Two-finger pinch zoom gesture |
| `useLongPress` | `@/core/hooks/` | Long press detection |
| `useDragSelect` | `@/core/hooks/` | Drag-to-select |

### Example: Responsive Editor Configuration

```typescript
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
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

## Testing

### Structure

- Unit tests: `__tests__/<module>.test.ts` (co-located)
- E2E tests: `e2e/<feature>.spec.ts`
- Visual tests: `e2e/visual-<feature>.spec.ts`

### Patterns

- Extract business logic to pure functions in `lib/`
- Use dependency injection for storage in hooks (accept optional `storage` parameter)
- All hooks with external dependencies MUST support injection for testing

### Coverage Targets

- Pure functions: >90%
- Hooks: >80%
- Components: >70%

## Adding New Features

### New Tool

1. Create tool folder: `src/tools/my-tool/` with `components/`, `hooks/`, `lib/`, `views/`
2. Create route pages in `src/app/tools/my-tool/` that import from `src/tools/my-tool/views/`
3. Add to navigation in `/src/core/lib/constants.ts`
4. Create storage keys in `src/tools/my-tool/lib/storage/keys.ts`

### New UI Component

1. Create in `/src/core/components/`
2. Use `forwardRef` for ref forwarding
3. Extend HTML attributes

## Key Files

| File                                       | Purpose                 |
| ------------------------------------------ | ----------------------- |
| `/src/app/globals.css`                     | All styling             |
| `/src/core/lib/constants.ts`               | Nav items, config       |
| `/src/layout/PageLayout.tsx`               | Standard page wrapper   |
| `/src/layout/ToolLayout.tsx`               | Full-page tool wrapper  |
| `/src/core/hooks/useDropdown.ts`           | Dropdown state          |
| `/src/core/hooks/useModalManager.ts`       | Modal management        |
| `/src/core/components/DropdownPrimitives.tsx` | Shared dropdown UI   |

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
