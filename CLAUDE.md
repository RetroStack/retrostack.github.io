# RetroStack Web

Website for RetroStack - a collection of tools and resources for retro computing enthusiasts.

## Tech Stack

- **Framework**: Next.js 16 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4 (configured in globals.css, no tailwind.config.ts)
- **Testing**: Jest (unit) + Playwright (e2e & visual)
- **Deployment**: GitHub Pages (static export)

## Architecture Constraints

- **No Backend Services**: This site is hosted on GitHub Pages as a static export. All features must work entirely in the browser using client-side technologies only.
- **No Recurring Costs**: No hosted databases, no server-side APIs, no paid services.
- **Storage**: Use IndexedDB and localStorage for persistence. Use static JSON files for catalog data.
- **Community Features**: Implement via GitHub (PRs for submissions, Issues for feedback, Discussions for community).
- **Sharing**: Use URL encoding, file exports, or user's own GitHub Gists - no hosted share endpoints.

## Commands

```bash
npm run dev          # Development server
npm run build        # Production build
npm run typecheck    # TypeScript checking
npm run lint         # ESLint
npm run test         # Jest unit tests
npm run test:e2e     # Playwright e2e tests
npm run test:visual  # Visual regression tests
npm run validate     # Full validation (lint + typecheck + tests)
```

## Project Structure

```text
src/
├── app/                 # Next.js App Router pages
│   ├── globals.css      # All styling (Tailwind v4 + CSS variables)
│   ├── systems/         # Systems pages
│   ├── tools/           # Tools pages (character-rom-editor, etc.)
│   └── resources/       # Resources pages
├── components/
│   ├── layout/          # Header, Footer, Navigation, PageLayout, ToolLayout
│   ├── sections/        # Page sections
│   ├── ui/              # Reusable primitives (Button, Card, ToggleSwitch, etc.)
│   │   └── icons/       # Centralized icon components
│   ├── effects/         # Visual effects (GridBackground, NeonText)
│   └── character-editor/# Tool-specific components by feature
├── hooks/               # Custom React hooks
│   └── character-editor/# Tool-specific hooks
├── lib/                 # Shared utilities
│   ├── constants.ts     # Site config, nav items
│   └── character-editor/# Tool-specific utilities & types
└── e2e/                 # Playwright tests
```

## Coding Conventions

### No Barrel Files

Import directly from source files - no `index.ts` re-exports.

```typescript
// Good
import { Button } from "@/components/ui/Button";

// Avoid
import { Button } from "@/components/ui";
```

### Path Aliases

Always use `@/` for imports:

```typescript
import { Component } from "@/components/ui/Button";
import { hook } from "@/hooks/useDropdown";
```

### File Naming

- Components: PascalCase (`Button.tsx`)
- Hooks: camelCase with `use` prefix (`useDropdown.ts`)
- Utilities: camelCase (`constants.ts`)

### Directory Organization

Organize by feature, not by type. Co-locate related components.

## Page Patterns

### Tool Page Structure

```text
src/app/tools/my-tool/
├── page.tsx          # Server component with metadata
└── MyToolView.tsx    # "use client" with all logic
```

### Two Layout Types

| Type | Component | Use Case |
|------|-----------|----------|
| Standard Pages | `PageLayout` | Library, hub, form pages |
| Full-Page Tool | `ToolLayout` + `ToolContent` | Editors with sidebars and toolbars |

Note: Homepage uses custom section composition. WizardLayout extends PageLayout pattern for multi-step flows.

### PageLayout

Use for standard scrollable pages with consistent header:
- Library/listing pages
- Hub pages (e.g., import method selection)
- Form pages (e.g., add new item)

```tsx
import { PageLayout } from "@/components/layout/PageLayout";

<PageLayout
  title="Character ROM Editor"
  titleColor="cyan"
  description="Design and edit character sets"
  backUrl="/tools"
  backText="Back to Tools"
  headerActions={<Button>Add</Button>}
  containerSize="default"
>
  {/* Page content */}
</PageLayout>
```

Props:
- `title`: Page title (required)
- `titleColor`: NeonText color - "pink" | "cyan" | "amber" | "violet" (default: "cyan")
- `description`: Optional description below title
- `backUrl`: Back link URL (required)
- `backText`: Back link text (default: "Back")
- `headerActions`: Action buttons in header (right side on desktop, below title on mobile)
- `containerSize`: "narrow" | "default" | "wide" | "full" (default: "default")
- `showFooter`: Show footer (default: true)
- `className`: Additional className for main element

### WizardLayout

Use for multi-step wizard flows (extends PageLayout pattern with steps + sidebar):

```tsx
import { WizardLayout } from "@/components/ui/wizard/WizardLayout";

<WizardLayout
  title="Export Wizard"
  currentStep={step}
  stepLabels={["Select", "Configure", "Export"]}
  backUrl="/tools/editor"
  sidebar={<Preview />}
  showSidebar={step >= 2}
>
  {/* Step content */}
</WizardLayout>
```

### ToolLayout (Full-Page Editors)

Use for viewport-locked editing tools:
- Character editor canvas
- Binary ROM editor

```tsx
import { ToolLayout, ToolContent, ToolSidebar } from "@/components/layout/ToolLayout";

<ToolLayout title="Editor" toolbar={toolbarItems}>
  <ToolContent
    leftSidebar={<CharacterList />}
    rightSidebar={<Tools />}
  >
    {/* Canvas content */}
  </ToolContent>
</ToolLayout>
```

### Navigation

Add new pages in `/src/lib/constants.ts`.

## Mobile Design Patterns

### Breakpoint

- **lg (1024px)**: Primary mobile/desktop breakpoint
- Below lg: Mobile layout with panels/drawers
- Above lg: Desktop layout with sidebars

### Mobile Adaptations by Layout

| Layout | Desktop | Mobile |
|--------|---------|--------|
| PageLayout | Standard responsive | Header stacks vertically |
| WizardLayout | Sidebar visible | PullUpDrawer from bottom |
| ToolLayout | Left/right sidebars | BottomSheet + Tab bar |

### Responsive Classes

```typescript
// Desktop only
"hidden lg:block"

// Mobile only
"lg:hidden"

// Hide text, show on desktop (for buttons)
"hidden lg:inline"
```

### Mobile Components

- `PullUpDrawer` - Simple toggle drawer for WizardLayout sidebars
- `BottomSheet` - Multi-snap drawer for ToolLayout sidebars (complex editors)
- `useIsDesktop()` - Hook to detect lg+ breakpoint

## Component Patterns

- Use `forwardRef` for ref forwarding
- Extend HTML attributes for flexibility
- Use `useOutsideClick` for dropdowns/menus
- Use `ToggleSwitch` instead of checkboxes
- Use `useDropdown` for dropdown state + outside click

## UX Patterns

### Confirmation Dialogs and Toasts

When a confirmation dialog is confirmed (not cancelled), show a toast notification to provide feedback. This applies to:

- Modal confirmation dialogs (using `ConfirmDialog` component)
- Inline confirmation UI (e.g., Confirm/Cancel buttons)

Do NOT show toasts for:

- Actions without confirmation dialogs
- Cancelled/dismissed confirmations
- Navigation actions (e.g., "Leave without saving")

## State Management

- Use custom hooks over React Context for complex state
- Use `useUndoRedo` for undo/redo functionality
- Use `useAutoSave` for auto-save patterns

## Storage

- IndexedDB for large data (character sets, etc.)
- localStorage for settings
- Keys centralized in `/src/lib/[tool]/storage/keys.ts`
- Naming: `retrostack-<tool>-<setting>`

## Color System

Colors defined in `/src/app/globals.css`:

- `--retro-dark` (#0a0a1a): Main background
- `--retro-navy` (#1a1a3e): Secondary background
- `--retro-grid` (#2a2a5e): Borders
- `--retro-pink` (#ff2a6d): Primary accent
- `--retro-cyan` (#00f5ff): Secondary accent
- `--retro-violet` (#9d4edd): Tertiary accent
- `--retro-amber` (#ffb800): Warning/highlight

Use via Tailwind: `bg-retro-dark`, `text-retro-pink`, etc.

### Page Title Colors

Page titles use `NeonText` with colors based on hierarchy level:

| Level              | Color | Examples                                |
| ------------------ | ----- | --------------------------------------- |
| Root pages         | Pink  | Tools, Systems, Resources               |
| Tool library pages | Cyan  | Character ROM Editor, Binary ROM Editor |
| Sub-pages          | Amber | Create, Import, Export, Shared views    |

```typescript
// Root-level page
<NeonText color="pink">Tools</NeonText>

// Tool library page
<NeonText color="cyan">Character ROM Editor</NeonText>

// Sub-page within a tool
<NeonText color="amber">Import Character Set</NeonText>
```

## Form Styling

### Text Inputs

```css
bg-retro-dark border border-retro-grid/50 rounded text-sm text-white
placeholder-gray-500 focus:outline-none focus:border-retro-cyan
```

### Dropdowns/Selects

**Do NOT use native `<select>` elements.** Use these components instead:

- `SingleSelectDropdown` - For selecting one option from a list
- `MultiSelectDropdown` - For selecting multiple options from a list

```typescript
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import { MultiSelectDropdown } from "@/components/ui/MultiSelectDropdown";
```

These components provide consistent styling and behavior across the app.

### Selected Chips

```css
border-retro-pink bg-retro-pink/10 text-retro-pink
```

### Range Sliders

```css
accent-retro-cyan
```

### Toggle Switches

Use `ToggleSwitch` component - pink when on, purple when off.

### 3D Raised Buttons (action triggers)

```css
bg-gradient-to-b from-gray-600/50 to-gray-700/50
border border-retro-cyan/50 shadow-md text-retro-cyan
```

### Modal Action Buttons

For modal dialogs with Cancel/Confirm actions:

- **Cancel**: Plain text button (no border, no background)
- **Confirm/Affirmative**: Glow button (neon style with `btn-neon-cyan` or `btn-neon-pink`)

Use `ModalActions` component which implements this pattern automatically.

## Responsive Design

- Standard Tailwind breakpoints (sm: 640px, md: 768px, lg: 1024px, xl: 1280px)
- Use `clamp()` for fluid sizing (defined in globals.css)
- Touch targets: 44px minimum
- Use `(pointer: coarse)` for touch device detection

## Common Hooks Reference

### useDropdown

Combines dropdown state with outside click handling:

```typescript
const dropdown = useDropdown<HTMLDivElement>();
// dropdown.ref, dropdown.isOpen, dropdown.toggle(), dropdown.open(), dropdown.close()
```

### useTimer

Timer with automatic cleanup:

```typescript
const timer = useTimer();
timer.set(() => console.log("Done!"), 1000);
timer.clear();
// timer.isActive
```

### useModalManager

Manage multiple modals (only one open at a time):

```typescript
const modals = useModalManager<"edit" | "delete">();
modals.open("edit");
modals.isOpen("edit");
modals.close("edit");
// modals.closeAll(), modals.activeModal
```

### useOutsideClick

Close on click outside or Escape key:

```typescript
const ref = useOutsideClick<HTMLDivElement>(handleClose, isOpen);
```

### useToast

Toast notifications:

```typescript
const { showToast } = useToast();
showToast("Message", "success"); // success, error, warning, info
```

### Responsive Hooks

```typescript
import { useIsMobile, useIsTablet, useIsDesktop, usePrefersTouch } from "@/hooks/useMediaQuery";
```

## Selection Mode

For multi-selection in grids:

- Long-press (500ms) or "Select" button enters selection mode
- Use `useLongPress`, `useSelectionMode`, `useDragSelect` hooks
- Use `SelectionModeBar` component for floating actions

## Shared Base Patterns

The codebase uses a **base + wrapper** pattern for code reuse across tools.

### Base Hooks (`src/hooks/`)

Shared hooks provide common functionality that tool-specific hooks wrap:

| Base Hook | Purpose | Tool Wrappers |
|-----------|---------|---------------|
| `useAutoSaveBase` | Auto-save with recovery detection | `useAutoSave` in each tool |
| `useSnapshotsBase` | Version management (max 10) | `useSnapshots` in each tool |
| `useKeyboardShortcutsBase` | Keyboard event handling | `useKeyboardShortcuts` in each tool |
| `useTipsOverlay` | Tips overlay state | Thin wrappers in each tool |
| `useDatabaseCorruption` | DB corruption detection | Thin wrappers in each tool |

**Usage Pattern:**

```typescript
// Base hook defines generic behavior
export function useAutoSaveBase<TData extends AutoSaveDataBase>(options) { ... }

// Tool-specific wrapper provides storage keys and serialization
export function useAutoSave(options: UseAutoSaveOptions) {
  return useAutoSaveBase({
    storageKey: CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
    createSaveData: () => ({ /* tool-specific data */ }),
    ...options,
  });
}
```

### Shared Storage Interfaces (`src/lib/storage/`)

| Interface | Purpose |
|-----------|---------|
| `IEntityStorageBase<T>` | Base CRUD for entity storage |
| `IEntityStorageExtended<T>` | Extended with pinned, nameExists, count |
| `ISnapshotStorageBase<T>` | Snapshot management |
| `IKeyValueStorage` | localStorage abstraction |

### Shared Filter Options (`src/lib/filters/`)

| Export | Purpose |
|--------|---------|
| `IS_PINNED_OPTIONS` | Pinned filter dropdown options |
| `COMMON_SORT_OPTIONS` | Common sort fields (updatedAt, createdAt, name) |
| `BaseLibraryFilterState` | Base filter state for library views |

### Shared Constants

| Constant | Location | Value |
|----------|----------|-------|
| `DEFAULT_MAX_SNAPSHOTS` | `snapshotUtils.ts` | 10 |
| `DEFAULT_AUTO_SAVE_INTERVAL` | `useAutoSaveBase.ts` | 30000ms |

### Adding a New Tool

1. Create storage interfaces extending `IEntityStorageBase` or `IEntityStorageExtended`
2. Wrap `useAutoSaveBase` with tool-specific storage keys
3. Wrap `useSnapshotsBase` with tool-specific snapshot type
4. Use `IS_PINNED_OPTIONS` and extend `BaseLibraryFilterState` for library views
5. Use `DEFAULT_MAX_SNAPSHOTS` for snapshot limits

### Adapter Pattern for Library Cards

When creating library card components that use `LibraryCardBase`, implement a `toLibraryItem()` adapter function to convert tool-specific types to `LibraryItemBase`:

```typescript
// In LibraryCard.tsx
import type { LibraryItemBase } from "@/components/ui/library/types";
import type { SerializedCharacterSet } from "@/lib/character-editor/types";

/**
 * Convert CharacterSet to LibraryItemBase for the base component
 */
function toLibraryItem(characterSet: SerializedCharacterSet): LibraryItemBase {
  const { metadata } = characterSet;
  return {
    id: metadata.id,
    name: metadata.name,
    isPinned: metadata.isPinned,
    isBuiltIn: metadata.isBuiltIn,
    createdAt: metadata.createdAt,
    updatedAt: metadata.updatedAt,
    description: metadata.description,
    tags: metadata.tags,
  };
}

// Usage in component
<LibraryCardBase
  item={toLibraryItem(characterSet)}
  menuItems={menuItems}
  renderPreview={(item) => <CharacterPreview {...} />}
  // ...
/>
```

This pattern:
- Keeps tool-specific types separate from shared base types
- Provides type-safe conversion at component boundaries
- Makes the mapping explicit and easy to maintain

## Testing

### Structure

- Unit tests: `__tests__/<module>.test.ts`
- E2E tests: `e2e/<feature>.spec.ts`
- Visual tests: `e2e/visual-<feature>.spec.ts`
- Test fixtures: `test-fixtures/`

### Testing Agents

Use specialized agents proactively when implementing features:

- **test-generator**: Generate comprehensive Jest tests for components and hooks
- **e2e-generator**: Create Playwright E2E tests for user flows
- **coverage-analyzer**: Identify test coverage gaps and prioritize testing
- **code-reviewer**: Review code for quality, patterns, and CLAUDE.md compliance
- **refactor**: Clean up code during/after refactors - includes removing unused exports, components, functions, and types from the codebase

### Patterns

Extract business logic to pure functions in `/lib/`:

```typescript
// Good - testable pure function
export function processData(data: DataType[]): ResultType[] {
  return data.filter((x) => x.valid).map((x) => transform(x));
}
```

Use dependency injection for storage in hooks:

```typescript
export interface UseMyDataOptions {
  storage?: IMyStorage; // Optional - defaults to real implementation
}

export function useMyData(options?: UseMyDataOptions) {
  const storage = options?.storage ?? realStorage;
}
```

### Dependency Injection Requirements

All hooks that use external dependencies MUST support injection:

- **Storage**: Accept optional `storage?: IKeyValueStorage` parameter
- **APIs**: Accept optional service interfaces for external data
- **Timers**: Use testable timer patterns (e.g., `useTimer` hook)

Example:

```typescript
export function useMyFeature(options?: { storage?: IKeyValueStorage; apiClient?: IApiClient }) {
  const storage = options?.storage ?? defaultStorage;
  const api = options?.apiClient ?? defaultApiClient;
}
```

### UI Verification with Playwright MCP

After implementing UI features, verify they work correctly:

1. Use the Playwright MCP server to interact with the running app
2. Navigate to the feature and test user interactions
3. Verify visual appearance matches expectations
4. Check responsive behavior on different viewports

### Coverage Targets

- Pure functions: >90%
- Hooks: >80%
- Components: >70%

## Adding New Features

### New Tool Page

1. Create `src/app/tools/my-tool/page.tsx` and `MyToolView.tsx`
2. Add to navigation in `/src/lib/constants.ts`
3. Use `ToolLayout` wrapper
4. Create storage keys in `src/lib/my-tool/storage/keys.ts` if needed

### New UI Component

1. Create in `/src/components/ui/`
2. Use `forwardRef` for ref forwarding
3. Extend HTML attributes
4. Export `displayName`

### Testing Checklist (REQUIRED for All Features)

**IMPORTANT:** All new features MUST include both unit tests AND E2E tests. Features without tests are incomplete.

**Unit Tests (Required):**

- [ ] Extract business logic to `/lib/` as pure functions
- [ ] Add unit tests for pure functions (>90% coverage)
- [ ] Add hook tests with mock dependencies (use dependency injection)
- [ ] Use `test-generator` agent for comprehensive test coverage

**E2E Tests (Required):**

- [ ] Add E2E tests for all user workflows (`e2e/<feature>.spec.ts`)
- [ ] Test the complete user flow from start to finish
- [ ] Test on multiple device profiles (desktop, tablet, mobile)
- [ ] Include error states, edge cases, and persistence (localStorage)
- [ ] Use `e2e-generator` agent to create Playwright tests

**Visual Tests (Recommended):**

- [ ] Add visual regression tests (`e2e/visual-<feature>.spec.ts`)
- [ ] Update existing visual tests if UI changes affect them
- [ ] Capture screenshots for key states (default, hover, active, error)

**UI Verification:**

- [ ] Use Playwright MCP server to manually verify the feature works
- [ ] Test user interactions (clicks, inputs, navigation)
- [ ] Verify responsive behavior on different screen sizes
- [ ] Check accessibility (keyboard navigation, focus states)

**Final Validation:**

- [ ] Run `npm run validate` (lint + typecheck + all tests)
- [ ] Use `code-reviewer` agent to check for issues

## Documentation

### Keep Documentation Updated

When modifying files, always update related documentation:

- **Code Comments**: Update JSDoc comments when changing function signatures or behavior
- **README files**: Update if adding new features or changing setup
- **CLAUDE.md**: Update if adding new patterns, conventions, or key files
- **Type definitions**: Keep interfaces and types accurate and documented

### Comment Guidelines

````typescript
/**
 * Brief description of what this does
 *
 * @param paramName - Description of the parameter
 * @returns Description of return value
 *
 * @example
 * ```typescript
 * const result = myFunction(input);
 * ```
 */
export function myFunction(paramName: Type): ReturnType {
  // Implementation
}
````

### When to Update CLAUDE.md

- Adding new reusable patterns or conventions
- Creating new shared hooks or utilities
- Adding new key files that others should know about
- Changing project structure or workflows

## Key Files

| File                                              | Purpose                       |
| ------------------------------------------------- | ----------------------------- |
| `/src/app/globals.css`                            | All styling                   |
| `/src/lib/constants.ts`                           | Nav items, config             |
| `/src/components/layout/PageLayout.tsx`           | Standard page wrapper         |
| `/src/components/layout/ToolLayout.tsx`           | Full-page tool wrapper        |
| `/src/hooks/useDropdown.ts`                       | Dropdown state                |
| `/src/hooks/useModalManager.ts`                   | Modal management              |
| `/src/hooks/useResizeObserver.ts`                 | Element size observation      |
| `/src/hooks/useOnboarding.ts`                     | Onboarding tour management    |
| `/src/hooks/useTheme.ts`                          | Theme (dark/light) management |
| `/src/contexts/CharacterEditorContext.tsx`        | Editor display settings       |
| `/src/components/ui/DropdownPrimitives.tsx`       | Shared dropdown UI components |
| `/src/lib/character-editor/types.ts`              | Character editor types        |
| `/src/lib/character-editor/storage/keys.ts`       | Storage keys                  |
| `/src/lib/character-editor/storage/interfaces.ts` | Storage interfaces (DI)       |
| `/src/lib/character-editor/storage/autosave.ts`   | Auto-save utilities           |
