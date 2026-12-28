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
npm run validate     # Full validation: what CI checks (typecheck, lint, coverage, corpus check, device report, build), then e2e + visual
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
│   ├── agent/              # Agent interface: registry, WebMCP bridge, useAgentTools, AgentHost (see its README)
│   ├── components/         # Reusable UI primitives (Button, Modal, icons/)
│   ├── editor/             # Editor system (co-located layout, sections, components, hooks, lib)
│   │   ├── layout/         # EditorPageLayout + large/small-screen compositions
│   │   ├── sections/       # EditorDocumentHeader, EditorHistorySlider, EditorStatusBar
│   │   ├── components/     # DirtyIndicator, ReadOnlyBadge, ToolbarButton, ToolbarSeparator
│   │   ├── hooks/          # useEditorDocumentActions, useHistoryBase
│   │   └── lib/            # Editor types, document-action catalogue
│   ├── hooks/              # Shared hooks (useDropdown, useModalManager, etc.)
│   ├── screensaver/        # Win95 defrag screensaver overlay (see its README)
│   ├── library/            # Shared library UI, hooks, layout and lib
│   └── lib/                # Shared utilities (constants, storage/, filters/)
│
├── layout/                 # Layout components: the site's frame, built from core/ (core/ may not import it, bar its two page-composing folders)
│   ├── PageLayout.tsx      # Standard page wrapper
│   ├── ToolLayout.tsx      # Full-page tool wrapper
│   ├── WizardLayout.tsx    # Multi-step wizard wrapper, with its StepIndicator.tsx
│   ├── PlaceholderPage.tsx # Hub pages and "coming soon" pages
│   ├── views/              # Header, Footer
│   └── menu/               # Navigation components
│
├── home/                   # Homepage-specific code
│   ├── components/         # Hero, SystemsPreview, ToolsPreview, etc.
│   ├── lib/                # featured.ts: the systems and tools the previews show
│   └── views/Page.tsx      # The page's composition, routed from src/app/page.tsx
│
├── dev/                    # Developer showcases (component & icon galleries)
│   └── <name>/Page.tsx     # Routed from src/app/dev/<name>/page.tsx
│
├── systems/                # System pages; lib/systemPages.ts lists them per category
│   └── trs80-model-i/      # lib/ (facts, maps, revisions, boards, links; every claim sourced), views/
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
│   │           ├── components/ # Page-specific components
│   │           └── modals/ # Page-specific modals
│   ├── binary-editor/
│   ├── chiptune/           # Chiptune Studio — 8-bit music (AY-3-8910 · MOS 6581 SID)
│   │   ├── lib/audio/      # The DSP: renderer.ts, chips/, instruments/, sequencer.ts — React-free (ESLint-enforced)
│   │   ├── lib/model/      # Types, validator, labelled reducers, arrangement, voices, chord track
│   │   ├── lib/export/     # WAV · MIDI · VGM · SID register dump · .rsong.json · share links
│   │   ├── lib/playback/   # AudioEngine: chunk queue, scheduling, audition
│   │   ├── lib/content/    # Authoring DSL, the three built-in songs, new-song templates
│   │   ├── worker/         # Render worker + message protocol
│   │   └── views/          # Page.tsx (library), edit/, export/, import/, new/, shared/
│   ├── ide/                # Assembly IDE suite (imported from the Z80 app)
│   │   ├── lib/core/       # Headless emulator core — ships in the Web Worker, React-free (ESLint-enforced)
│   │   ├── lib/cpu/        # Six CPU cores · lib/machines/ configs · lib/types/
│   │   ├── store/          # zustand stores
│   │   └── views/          # Page.tsx (IDE), assembly-converter/, disassembler/, tape-converter/, disk-converter/, icons/
│   ├── substitute-finder/  # What else fits this socket — runs the offset search in the browser
│   ├── gal/                # GAL assembler (imported from WebGAL): lib/compiler/, chip-internals under components/hooks/lib
│   ├── logic/              # Logic simulator (imported from WebGAL): lib/ runtime, lib/devices/ (registry index.ts files), components/, hooks/
│   └── schematics/         # KiCad Viewer (ported from the standalone app): lib/kicad/ file model, lib/render/, lib/viewer/, lib/import/, worker/
```

Playwright tests live in `e2e/` at the **repository root**, not under `src/`.

### Audio architecture (chiptune)

Two invariants govern the whole tool; changing either needs a reason.

1. **One renderer, two consumers.** Playback and export both drive `SongRenderer`. There
   is no second signal path, so an exported file cannot drift from the preview. Export
   forces the `maximum` quality tier and always renders from frame zero.
2. **Chunk invariance.** Fifty 200 ms chunks must be bit-identical to one 10 s pass — which
   is what forces every piece of state that survives a call boundary (phase accumulators,
   LFSRs, envelope counters, filter state, the decimator's FIR history) to be carried
   correctly.

Playback renders ahead in a Web Worker and queues `AudioBuffer`s against the
`AudioContext` clock, chained from `source.onended` rather than a timer. **Not an
AudioWorklet**: a blob-URL worklet is CSP-blocked in production, and a build-step worklet
would mean playback and export running different builds of one source. Quality tiers are
`fast` / `accurate` (playback default) / `maximum` (export); `?debug=audio` reports the
truth on the machine running it.

`src/tools/chiptune/README.md` covers the chips, the exports and the conventions.

### Screensaver

`src/core/screensaver/` overlays the whole app with a Windows 95 Disk
Defragmenter run after five minutes of inactivity, with procedurally
synthesised drive noise. Owner mode adds a "Run Screensaver" entry to the
footer's Dev links. Its window can mute the drive and stop it starting by
itself; the footer turns it on again. It is disabled automatically under
`navigator.webdriver`, so Playwright specs need no opt-out. A tool that keeps working without user
input should call `useScreensaverInhibit(key, active)` so it is not covered
mid-run — Chiptune playback and the IDE emulator already do.
`src/core/screensaver/README.md` covers the rest.

### The datasheet corpus

`src/resources/catalog/` is the chip database; `scripts/corpus/` is the
importer that feeds it from a corpus of 6,414 vintage datasheets living outside
this repository. `scripts/corpus/README.md` has the gate, the re-run contract
and what never crosses over.

Three things to know before touching any of it:

1. **The corpus is never a build dependency.** It is a 6.9 GB checkout; only the
   importer reads it, and only its output is committed — the same arrangement
   `research/` has with `scripts/catalog/generateCatalog.ts`. A re-run against an
   unchanged corpus is byte-identical, so the diff after it grows is the change.
2. **The corpus does not overrule the catalogue.** Provenance tier does not
   separate right from wrong in it. It replaces a value only where two
   independent vendors agree against the catalogue; everything else it
   contradicts goes to `docs/pinout-conflicts.md` untouched.
3. **Nothing from inside a book is published.** They are copyrighted vendor
   datasheets with no licence. The site publishes citations and extracted facts.

`public/data/corpus/` is the evidence layer: 2,533 parts fetched at runtime
rather than bundled or given static pages, because the deploy commits `out/` to
a `gh-pages` branch that keeps its history. `/resources/datasheets` browses it
and `/tools/substitute-finder` computes substitutions over it.

Pin names go through `src/resources/catalog/lib/signalNames.ts`, which folds
vendor spellings — and is deliberately context-dependent, because `D0` and `Q0`
are one bus on a memory and two different pins on a latch. Part numbers go
through `src/resources/catalog/lib/partKey.ts`, a mirror of the corpus's own
`norm_part()`; the two agree on all 23,639 names it stores.

### KiCad Viewer (schematics)

`src/tools/schematics/` is a port of the standalone KiCad viewer, and
`scripts/schematics/` is its importer. Four things to know before touching it:

1. **One file model, three runtimes.** `lib/kicad/**`, `lib/annotations/**`,
   `lib/scope/**` and `worker/**` must stay React-, window- and document-free
   (ESLint `error`), and so must `lib/render/**` apart from its canvas
   renderer. The Node importer, the import worker and
   the viewer all run them. `prepareBundleInput` plus `buildBundle` is the one
   path both importers take.
2. **Bundles are generated, committed and byte-stable.**
   `npm run schematics:import:all` rebuilds `public/data/schematics/` from
   `scripts/schematics/projects.json`. An unchanged manifest re-imports to a
   clean `git status`. Goldens from `kicad-cli`
   (`test-fixtures/schematics/kicad/goldens/`) pin the connectivity. Those suites
   skip loudly until `npm run schematics:fetch` has filled `.cache/schematics/`.
3. **Two kinds of `.kicad.json`** (VFS type `kicad-project`, in `/KiCad Projects`):
   - A hosted file is a read-only link, seeded for each hosted project. It opens
     at the static `/tools/schematics/<id>/`.
   - An embedded file carries an imported bundle. It opens at
     `/tools/schematics/view/?file=<id>`.

   The ids `view` and `import` are reserved.
4. **Literal colours and printing.** The canvases (KiCad Default), layer
   swatches, scope colours and the print report's paper stay literal; the chrome
   takes tokens. `ToolLayout printable` plus the print CSS in `globals.css`
   prints only the report.

The READMEs:
- `src/tools/schematics/README.md` covers the viewer.
- `scripts/schematics/README.md` covers the importer.
- `lib/kicad/bundle/README.md` covers the bundle format.

The TRS-80 Model I system page (`src/systems/trs80-model-i/`) shows the hosted
Model I boards. `src/systems/` may not import tools, so its route reads the
viewer's index at build time and passes plain props.

### Imported tools (ide, gal, logic)

These arrived as copies of standalone apps and keep their internal structure. Notes that differ from the rest of the repo:

- **Registry `index.ts` files are allowed** under `src/tools/ide/lib/cpu/*`, `lib/machines`, `lib/core/**` and `src/tools/logic/lib/devices/**`: they are object-literal registries (the one place a CPU, machine, format or device is registered), not re-export barrels. Do not add new barrels elsewhere.
- **Monaco is self-hosted**: `scripts/copy-monaco.mjs` stages `node_modules/monaco-editor/min/vs` into `public/monaco/vs` on `predev`/`prebuild` (gitignored). Both editors configure the loader with `/monaco/vs`.
- **Machine ROMs are user-supplied**: `public/roms/` is gitignored; the IDE prompts for missing ROMs and its ROM-gated tests skip loudly when files are absent.
- **Site layouts and tokens, like every other tool**: the imported views render `ToolLayout` or `PageLayout` and take their colours from the design tokens, so the site header, navigation and theme toggle work inside them. `force-dark` is gone. The logic simulator styles itself through inline `style` props rather than Tailwind, so there its colours are `var(--token)` references rather than utility classes.
- **Colours that are not chrome stay literal**: the emulator screens and seven-segment display reproduce hardware palettes, the printer panel draws paper, `SIGNAL_COLORS` and `lib/devices/**` are schematic semantics, and `<input type="color">` fallbacks are document data. None of those move onto tokens.
- **Worker bundle guard**: `src/tools/ide/lib/{core,cpu,types}`, and `lib/hex.ts` and `lib/parse-num.ts` which they import, must not import React, components, stores or `@/app`, nor touch `window`/`document`/`localStorage` (ESLint `error`).
- **Device allowlist**: `npm run test:devices:report` fails on drift between `src/tools/logic/lib/testing/known-failing-devices.ts` and the devices that actually fail; `npm run test:devices:allowlist` regenerates it.
- Each tool has a README: `src/tools/ide/README.md`, `src/tools/logic/README.md` (and `lib/devices/README.md` for device authoring). `src/tools/chiptune/README.md` covers Chiptune Studio, which is not an imported tool.

### Key Principles

1. **`src/app/` is for routing only**: Page files contain metadata, error boundaries, suspense fallbacks. No business logic.

2. **Co-location over separation**: Tool code lives together in `src/tools/<tool>/` rather than scattered across `components/`, `hooks/`, `lib/`.

3. **Reusability scope by location**:
   - `src/core/` → Reusable across entire app
   - `src/tools/<tool>/components/` → Reusable within the tool
   - `src/tools/<tool>/views/<view>/` → Specific to that view

4. **Views mirror routes**: The `views/` folder structure mirrors `app/` routes. Main views should be named `Page.tsx`.

5. **Page-specific code in views**: Modals and components used only by one view live in that view's folder (`views/<view>/modals/`, `views/<view>/components/`), as do hooks that only wire that view together (its agent tools, its shortcuts). Hooks that hold the tool's domain logic stay in `hooks/`, whichever view calls them.

## Agent interface (WebMCP, with WebLLM)

**Every tool serves every feature to AI agents.** A feature an agent cannot use is unfinished, like one with no UI. Two consumers call the same tools:

- **The browser's own agent, through WebMCP** (`document.modelContext`; Chrome 149 on). Where the browser has no WebMCP, nothing is registered with it.
- **The on-device assistant**: a WebLLM model in a worker, for browsers without an agent of their own.

The rules:

1. **Register with `useAgentTools`**, from the component that owns the state. Only `src/core/agent/lib/webmcp.ts` touches `modelContext` (`retrostack/no-model-context`).
2. **Call what the UI calls.** A binding runs the same reducer, hook or store action as the button. If that logic lives in a view, lift it into `lib/` or a hook first; never duplicate it.
3. **Read the latest state; await real completion.** Bindings run inside `flushSync`. An async binding changes state with `ctx.commit(fn)` and waits with `ctx.waitFor(predicate)` (a worker's reply, a loaded document). Zustand stores are read with `getState()`.
4. **Never navigate inside a call.** Return `{ navigatingTo }` and navigate on the next task. Only `site_navigate` (in `AgentHost`) navigates. A page holding unsaved work calls `useAgentLeaveGuard(isDirty, …)`, so a call that would leave it asks the user first.
5. **No user activation.**
   - Files come in through `fileArgument()`: base64, text or a Files path, up to 16 MB.
   - Files go out through `textOutput` or `fileOutput`: paged text, inline up to 64 KB, and a download only when the call passes `download: true`.
   - Copy returns the text; print returns the report text.
   - Audio that cannot start without a click returns `needs-user-gesture`.
6. **Specs** live in `src/tools/<tool>/lib/agent/specs.ts` as data, with `AGENT_SURFACES` mapping each route to its specs. A page with many tools of its own (an editor, a set of importers) has its folder, `lib/agent/<surface>/specs.ts`, with the `AGENT_SURFACES` for its routes; it may list specs from the root module, never the other way round:
   - **Names** are `<agentPrefix>_<verb>_<noun>`: snake_case, at most 40 characters, with the prefix from `NavChild.agentPrefix`.
   - **Descriptions** open with a first sentence of at most 100 characters that says what the tool is for on its own; it is all the assistant sees when choosing. A page's first sentences, with the site's, must fit the assistant's route budget.
   - **Shape:** one tool per verb on a noun, with operations as enums, and one `set_view` per surface.
   - **Effects** are `read`, `view`, `edit`, `destructive`, `navigate` or `export`. `destructive` means anything undo cannot restore; it carries a `confirm`, and the user answers in the agent dialog. Use `needsConfirm` when a call is only sometimes destructive. Replacing a whole document is `destructive` where the undo stack is the only way back to the old one. `AgentEffect` in `src/core/agent/lib/types.ts` says where each class ends.
   - **`untrustedOutput`** marks results that carry text the site did not write: a name, a source or a listing that came from the user, a file or a link.
   - **Errors** use the registry's codes for what they mean (`src/core/agent/lib/registry.ts`): `conflict` when the page is not in a state for the call (nothing open, nothing to recover), `not-found` only for something the input names, `failed` when a write did not land, and `unavailable` only when this browser cannot do it.
   - **Never tools:** tips, tours and shortcut sheets, and opening a modal. The modal's confirm action is the tool.
7. **Coverage.** The `coverage.ts` beside each `specs.ts` maps every entry of the tool's catalogues (modal unions, shortcut tables, reducer and command catalogues) to the tool that serves it, or to a reason it is not an agent feature. A new entry fails typecheck until it is mapped.
8. **Tests.**
   - `__tests__/agentContract.test.tsx` calls `runAgentContracts` for each surface, with cases that assert business results.
   - The runner adds the declined-confirmation case for every destructive tool.
   - `e2e/agent-<tool>.spec.ts` drives the tools through WebMCP (`e2e/support/webmcp.ts`).
9. **Same commit.** A new feature's agent tool lands in the commit that adds the feature.

`src/app/__tests__/agentSurfaces.test.ts` enforces the names, descriptions, schemas, confirmations, coverage and contract tests. It also checks that every tool route is served, and runs in CI and the commit gate. `src/core/agent/README.md` covers the design.

## Coding Conventions

### Imports

- Cross-directory imports use the `@/` path alias; same-directory imports may use `./name`
- A folder below is another directory: `./folder/name` takes the alias too (lint warns via `retrostack/no-nested-relative-imports`; the imported IDE and co-located `__tests__/` files are exempt)
- Never `../` - parent-relative paths break when folders move (lint warns via `retrostack/no-parent-imports`; co-located `__tests__/` files are exempt for their `../subject` import)
- Import directly from source files - no barrel files (`index.ts`)

```typescript
// Core shared code
import { Button } from "@/core/components/Button";
import { useDropdown } from "@/core/hooks/useDropdown";

// Layout
import { PageLayout } from "@/layout/PageLayout";

// Tool-specific
import { EditView } from "@/tools/character-editor/views/edit/EditView";

// Same directory only
import { AddressingMode } from "./spec";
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
| Import wizard  | `ImportWizardLayout` | The character editor's six import wizards (`src/tools/character-editor/components/import/`) |

### Mobile

- **lg (1024px)**: Primary mobile/desktop breakpoint
- `PullUpDrawer` - For WizardLayout sidebars on mobile
- `BottomSheet` - For ToolLayout sidebars on mobile

## Component Patterns

- Accept `ref` as a plain prop (React 19); `forwardRef` is only needed to stay compatible with code that still calls it
- Extend HTML attributes for flexibility
- Use `useOutsideClick` for dropdowns/menus
- Use `ToggleSwitch` instead of checkboxes
- Use `useDropdown` for dropdown state + outside click

## UX Patterns

### Copy Style

US spelling. **Title Case for the labels of buttons, dialog titles and menu items**: "Save As", "New Folder", "Clear All Filters", "Try Again". Short words inside a label stay lower case ("Download and Start"). Sentences stay sentences: messages, hints, tooltips that describe what a control does, field labels and toasts.

### Confirmation Dialogs and Toasts

Show toast notification when a confirmation dialog is confirmed (not cancelled). Do NOT show toasts for cancelled confirmations or navigation actions.

## Storage

- IndexedDB for large data (character sets, etc.)
- localStorage for settings
- Tool keys centralized in `/src/tools/<tool>/lib/storage/keys.ts`; shared keys (theme, owner mode, cross-tool hand-off) in `/src/core/lib/storage/keys.ts`
- The filesystem's own keys (its write journal, each tool's last-saved folder) in `/src/core/vfs/lib/keys.ts`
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
| Tool library pages | Cyan  | Character ROM Editor, Binary ROM Editor, Chiptune Studio |
| Imported tools     | —     | Assembly IDE, GAL Assembler, Logic Simulator keep their own dark chrome until restyled |
| Sub-pages          | Amber | Create, Import, Export, Shared views    |

## Form Components

**Do NOT use native `<select>` elements.** Use instead:
- `SingleSelectDropdown` from `@/core/components/SingleSelectDropdown`
- `MultiSelectDropdown` from `@/core/components/MultiSelectDropdown`

Use `ToggleSwitch` for boolean options, `ModalActions` for modal buttons.

**A `<label>` names a field**: it has `htmlFor`, or it holds the field. A heading over a row of buttons, a pair of fields or a dropdown that has an `ariaLabel` is a `<span>`; give the group `role="group"` and `aria-labelledby` where the heading is what tells its fields apart. A label tied to a field takes no `onClick` (the click presses the field already). `src/app/__tests__/fieldLabels.test.ts` fails on a label that names nothing.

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
| `ToolbarButton` | Shared toolbar button with tooltip, shortcut hint and active state |
| `ToolbarSeparator` | Orientation-aware separator, optionally labelled |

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

### Document Actions (`src/core/editor/lib/documentActions.tsx`)

Standard document action configurations with icons, organized by group:

```typescript
import { DOCUMENT_ACTIONS, ACTIONS_BY_GROUP, GROUP_ORDER } from "@/core/editor/lib/documentActions";
```

| Export | Purpose |
|--------|---------|
| `DOCUMENT_ACTIONS` | All action configs (id, label, tooltip, icon, shortcut, priority, group) |
| `ACTIONS_BY_GROUP` | Actions organized by group (document, edit, history, tools, import-export, help) |
| `GROUP_ORDER` | Standard group ordering for toolbar layout |

**One shortcut map.** The catalogue's chords are the site's, and an editor that binds one of these actions binds it to the catalogue's chord (`src/app/__tests__/editorShortcutMap.test.ts`):

| Action | Chord | | Action | Chord |
|--------|-------|-|--------|-------|
| Save | Ctrl+S | | Undo | Ctrl+Z |
| Save As | Ctrl+Shift+S | | Redo | Ctrl+Y |
| Snapshots | Ctrl+Alt+S | | Reset | Ctrl+Alt+R |
| Export | Ctrl+Shift+E | | Share | Ctrl+Alt+E |

Shift takes the letter's action out to a file; Alt is the other thing the letter stands for. An editor with no Save As keeps Ctrl+Shift+S for its save to a file (the IDE's source download, the Logic Simulator's snapshot download). A tool that binds none of an action's chords blanks its hint with `shortcutOverrides`.

### Editor Types (`src/core/editor/lib/types.ts`)

- `HistoryEntry<T>` - Type for undo/redo history entries
- `DocumentActionId` - Standard action identifiers (new, save, undo, etc.)
- `EditorResponsiveConfig` - Unified responsive configuration
- `EditorSmallScreenOverrides` - Small screen overrides and additions

### Responsive Configuration

Use `responsiveConfig` prop on `EditorPageLayout`. Default settings apply to large screens; `smallScreen` provides overrides:

| Config Path | Purpose |
|-------------|---------|
| `showHistorySlider` | Whether to show history slider (default: true) |
| `showStatusBar` | Whether to show status bar (default: true) |
| `smallScreen.showHistorySlider` | Override history slider for small screens |
| `smallScreen.showStatusBar` | Override status bar for small screens |
| `smallScreen.panels` | Bottom sheet panels (small screen only) |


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
3. Add to navigation in `/src/core/lib/constants.ts`, including a `group` (`ToolGroup`) — an untagged tool fails the completeness check in `src/core/lib/__tests__/navGroups.test.ts`
4. Create storage keys in `src/tools/my-tool/lib/storage/keys.ts`
5. Serve it to agents (see "Agent interface"):
   - set `agentPrefix` on its nav entry;
   - write `lib/agent/specs.ts` with `AGENT_SURFACES`, and `lib/agent/coverage.ts`;
   - bind the tools with `useAgentTools` in each view;
   - add `__tests__/agentContract.test.tsx` and `e2e/agent-my-tool.spec.ts`.

   `agentSurfaces.test.ts` fails until every route of the tool is served.

### New UI Component

1. Create in `/src/core/components/`
2. Accept `ref` as a plain prop (React 19 - no `forwardRef` needed)
3. Extend HTML attributes

## Key Files

| File                                       | Purpose                 |
| ------------------------------------------ | ----------------------- |
| `/src/app/globals.css`                     | All styling             |
| `/src/core/lib/constants.ts`               | Nav items, config       |
| `/src/resources/catalog/lib/data/index-entries.ts` | Generated list index - the catalogue list page imports this, never the entries |
| `/scripts/corpus/README.md`                | The datasheet importer  |
| `/src/layout/PageLayout.tsx`               | Standard page wrapper   |
| `/src/layout/ToolLayout.tsx`               | Full-page tool wrapper  |
| `/src/core/hooks/useDropdown.ts`           | Dropdown state          |
| `/src/core/hooks/useModalManager.ts`       | Modal management        |
| `/src/core/components/DropdownPrimitives.tsx` | Shared dropdown UI   |
| `/src/core/agent/README.md`                | The agent interface (WebMCP, WebLLM) |
| `/src/app/__tests__/agentSurfaces.test.ts` | Every tool route serves agents |

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
