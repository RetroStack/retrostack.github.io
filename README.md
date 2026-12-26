# RetroStack Web

A collection of tools and resources for retro computing enthusiasts — browser-based editors, converters, assemblers and simulators for working with vintage computer hardware, plus reference material for the chips those machines were built from. Everything runs entirely in the browser: the site is a static export with no backend and no accounts — your data stays on your machine.

Live at [retrostack.github.io](https://retrostack.github.io).

## 🖥️ Features

### Tools

- **Character ROM Editor** - Create, edit, and export character ROM data for vintage computers. Features include:
  - Visual pixel editor for character glyphs
  - Built-in library of classic character sets (Apple I, TRS-80, Commodore, etc.)
  - Import from binary ROMs, PNG images, font files (TTF/OTF/WOFF), BDF and PSF fonts, and pasted C/assembly/hex
  - Export as binary, C/assembly source, PNG, PDF reference sheets, or PSF and BDF fonts
  - Share character sets via URL

- **Binary ROM Editor** - Open, edit and analyze ROM dumps. Features include:
  - Hex editor with search, bookmarks and a data inspector
  - Side-by-side ROM comparison with difference navigation
  - Import/export Intel HEX, Motorola S-record, C arrays and assembly
  - Snapshots, undo/redo history and character-ROM region detection

- **Chiptune Studio** - Compose 8-bit music in the browser. Features include:
  - Tracks as lanes, reusable clips along each lane, a piano roll or a 16-step drum grid inside each clip
  - Faithful AY-3-8910 / YM2149 and MOS 6581 / 8580 (SID) emulation, driven by register writes at a 50 Hz tick
  - A chord track that makes "in key" mean "correct right here", plus scale-aware note snapping
  - Mixer with level meters, a CRT oscilloscope and spectrum view, and an Issues panel that says why something is silent
  - Export to WAV, per-track stems, MIDI, VGM and SID register dumps; save, import or share a whole song in a link
  - Three example songs, seeded on the first visit

- **ROM Export** - Guided wizard that turns character sets from the library into ROM binaries, source code, images or PDF sheets — single-ROM and multi-ROM layouts, padding and interleave options included

- **Assembly IDE** - Write, assemble and debug assembly for Z80, 8080, 8085, 6502/6510 and 6800 machines. Features include:
  - Monaco editor with per-CPU syntax highlighting, completion and hover docs
  - Built-in emulators for 15 machines (TRS-80 Model I, Altair 8800, Apple I, KIM-1, Commodore 64, …) running in a Web Worker
  - Dockable debugger panels: registers, disassembly, memory, breakpoints, watches, profiler, bus tracer, BASIC debugger
  - Cassette and floppy peripherals, printer output, Votrax speech, project export and URL sharing
  - Machine ROMs are user-supplied (`public/roms/`, gitignored); the IDE prompts for what a machine needs

- **Assembly Converter** - Translate assembly source between CPU syntax conventions (Zilog, Intel, Motorola, EDTASM, TDL, …)

- **Disassembler** - Disassemble raw binaries, Intel HEX, S-records, `.prg`, `.com` and TRS-80 `.cmd` files for retro CPUs, each at the address it loads at, with syntax-aware export

- **Tape Converter** - Convert between ten cassette file formats and fourteen encodings, with BASIC detokenizing, waveform preview and the decoded bytes as a file

- **Disk Converter** - Convert between floppy disk image formats (DMK, JV1, JV3, DSK)

- **GAL Assembler** - Compile GAL16V8/20V8/22V10/20RA10 logic equations to JEDEC fuse maps, with fuse table, pin table, chip diagram and die-internals views

- **Logic Simulator** - Draw and simulate digital logic schematics with gates, flip-flops, memory, displays and the 74xx series

- **Device Showcase** - Interactive gallery that runs every simulator device live, with links into the component catalog

- **KiCad Viewer** - Read KiCad schematics and PCBs side by side, cross-probed. Features include:
  - Eight hosted TRS-80 Model I boards (Rev A, D, E and G, both Japanese boards, the ALPS keyboard and the XRX-III mod), each at its own address
  - Click any pin, wire, pad or track to follow its net across both views; search nets, parts and `REF:PIN`
  - An inspector with net tables (copy as TSV, print a report), board layers, a front/back view, and deep links to any view
  - Probe notes and oscilloscope captures on the boards that have them
  - Import your own project from a `.zip`, a folder or a `.kicad.json`, built in the browser by the same importer that produces the hosted boards, and saved as a `.kicad.json` in Files

### Resources

- **Component Catalog** (`/resources/components`) - A reference for 423 chips of the retro era across six categories: 74LS logic, ROM/EPROM, static RAM, dynamic RAM, CPUs and support chips. Each part page carries:
  - A rendered DIP package diagram and pin table (power/ground pins highlighted)
  - A hand-written "how it works" section deep enough that the datasheet becomes optional
  - Function tables for the logic parts, key specs, and part-number cross references
  - Replacement guidance — drop-in, functional and modern substitutes, linked when the catalog has them
  - Datasheet links, and a deep link into the logic simulator for parts it can run
  - **Provenance on every section**: content is either manually confirmed (dated) or explicitly marked unconfirmed with a confidence level and source, and the UI shows which is which — you always know how much to trust a page

### Systems

- **TRS-80 Model I** (`/systems/computers/trs80-model-i`) - The machine at a glance, its memory and I/O map, how its video, keyboard, cassette, Expansion Interface and RS-232 work, how its board revisions differ, a card for each hosted board, and every related link. Facts are summarised from RetroStack's [TRS-80 Model I hardware reference](https://github.com/RetroStack/TRS-80-Model-I-Info), each with its source.

### Coming Soon

- **Datasheets** and **Documentation** resource sections
- More **Systems** pages (game consoles, SDKs, trainer boards, and more computers)

## 🏛️ Architecture

The site is a **static export** (`output: "export"` with `trailingSlash: true`) hosted on GitHub Pages. That single constraint shapes everything:

- **No backend, no recurring costs.** There are no server APIs, no hosted databases and no paid services. Every feature works entirely in the browser.
- **Storage is local.** Documents live in IndexedDB, settings in localStorage, under `retrostack-<tool>-<setting>` keys. Catalog and library data ship as static JSON/TS.
- **Sharing is serverless.** Character sets, ROMs and IDE projects share via URL encoding or file export — no hosted share endpoints.
- **Offline via service worker.** `public/sw.js` caches hashed `/_next/static/` assets across deploys, keeping this build's and the previous build's, and everything else per-build; `scripts/stamp-sw.mjs` stamps the build ID and the build's list of hashed files into the worker after every build (npm `postbuild`). Registration is production-only — under `next dev` the component unregisters any leftover worker. The Monaco editors are the exception: their assets are left to the browser's HTTP cache, so the IDE and disassembler need a connection at least once per session.
- **Strict CSP, no `unsafe-eval`.** Production pages emit a meta Content-Security-Policy; Monaco and the emulator worker run within it. After the build, `scripts/stamp-csp.mjs` adds the hash of each page's inline scripts in a second policy tag, so the scripts the build wrote run and no other inline script does.
- **Monaco is self-hosted.** `scripts/copy-monaco.mjs` stages `node_modules/monaco-editor/min/vs` into `public/monaco/vs` (gitignored) on `predev`/`prebuild` — no CDN.
- **Machine ROMs are user-supplied.** Copyrighted ROMs are not in the repo; `public/roms/` is gitignored, the IDE prompts for missing files, and ROM-gated tests skip loudly when they are absent.
- **KiCad bundles are generated, then committed.** `npm run schematics:import:all` rebuilds the hosted boards under `public/data/schematics/` from the repositories pinned in `scripts/schematics/projects.json`. An unchanged manifest re-imports byte for byte, so the build never needs KiCad or the network.
- **Research corpus.** `research/` (gitignored) holds the imported apps' reference material, including the seed list the component catalog is generated from. The generated catalog data is committed, so a fresh clone builds without it; only regeneration needs the corpus.
- **Community features ride GitHub.** Submissions arrive as pull requests, feedback as issues.

## 🤖 AI agents

Every tool serves every one of its features to AI agents, as tools an agent calls rather than a UI it clicks through. There are two consumers, both calling the same tools:

- **The browser's own agent, through [WebMCP](https://webmachinelearning.github.io/webmcp/).** Each page registers its tools on `document.modelContext`. Chrome 149 and later have it behind an origin trial, or `chrome://flags/#enable-webmcp-testing`. A browser without WebMCP registers nothing and pays nothing.
- **The on-device assistant.** A [WebLLM](https://github.com/mlc-ai/web-llm) model runs in a worker, for browsers with WebGPU but no agent of their own. Nothing downloads until the user picks a model. It is open to the site's owner only, until the evaluation (`npm run assistant:eval`) shows a model that completes the task set reliably.

Tools are named `<prefix>_<verb>_<noun>`, such as `logic_place_device`, `ide_build` or `charrom_transform`. `site_list_tools` and `site_navigate` lead between pages. Anything undo cannot bring back asks the user first, in a dialog on the page.

The rule holds for every new tool and feature. A feature an agent cannot use is unfinished. `src/app/__tests__/agentSurfaces.test.ts` fails, in CI and the commit gate, when a tool route serves no agent tools, or when a catalogued feature maps to no tool. CLAUDE.md's "Agent interface" section has the rules, and `src/core/agent/README.md` the design.

## 🚀 Getting Started

### Prerequisites

- Node.js 24+ (see `.nvmrc`)
- npm

### Installation

```bash
# Clone the repository
git clone https://github.com/RetroStack/retrostack.github.io.git
cd retrostack-web

# Install dependencies
npm install
```

### Development

```bash
# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the site. (`predev` stages Monaco into `public/monaco/vs` automatically — run `npm run dev`, not `next dev` directly, on a fresh clone.)

## 📜 Available Scripts

| Command                          | Description                                                             |
| -------------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`                    | Start development server (stages Monaco first via `predev`)             |
| `npm run build`                  | Create the static export in `out/` (stamps the service worker after)    |
| `npm run start`                  | Serve the static export in `out/` at 127.0.0.1:3000 (build first)       |
| `npm run clean`                  | Remove build and test output directories                                |
| `npm run lint`                   | Run ESLint                                                              |
| `npm run typecheck`              | Run TypeScript type checking                                            |
| `npm run test`                   | Run Jest unit tests                                                     |
| `npm run test:coverage`          | Run tests with coverage report                                          |
| `npm run test:e2e`               | Run Playwright end-to-end tests (the visual specs are left out)         |
| `npm run test:visual`            | Run visual regression tests (macOS only)                                |
| `npm run test:visual:update`     | Regenerate visual baselines                                             |
| `npm run test:devices`           | Run every logic-simulator suite, the device suites among them           |
| `npm run test:devices:report`    | Device test report; fails on drift against the known-failing allowlist  |
| `npm run test:devices:allowlist` | Regenerate the known-failing device allowlist                           |
| `npm run generate:catalog`       | Regenerate component-catalog data from the research corpus              |
| `npm run confirm:component`      | Mark a catalog section manually confirmed (freezes it for regeneration) |
| `npm run check:datasheets`       | Probe every catalog datasheet link and report dead ones                 |
| `npm run schematics:import:all`  | Fetch the pinned KiCad projects and rebuild every hosted bundle         |
| `npm run schematics:fetch`       | Download the pinned KiCad folders into `.cache/schematics/projects/`    |
| `npm run schematics:import`      | Import one KiCad project, pinned or from a folder                       |
| `npm run schematics:golden`      | Write a golden netlist with `kicad-cli`, for the connectivity tests     |
| `npm run schematics:capture`     | Add an oscilloscope capture to a hosted project                         |
| `npm run schematics:note`        | Add a probe note to a hosted project                                    |
| `npm run schematics:examples`    | Regenerate the simulated example captures                               |
| `npm run schematics:font`        | Rebuild the Newstroke stroke font the renderer draws text with          |
| `npm run schematics:compare-svg` | Compare the renderer against `kicad-cli` SVG exports                    |
| `npm run validate`               | Everything CI checks, then the e2e and visual suites (see Contributing) |
| `npm run test:all`               | typecheck + lint + unit + e2e + visual tests                            |
| `npm run deploy`                 | Build and deploy to GitHub Pages                                        |

## 🛠️ Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) with App Router
- **Language**: TypeScript
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Testing**: Jest (unit) + Playwright (e2e & visual regression)
- **Deployment**: GitHub Pages (static export)

### Key Dependencies

- **monaco-editor / @monaco-editor/react** - The IDE's code editor (self-hosted)
- **flexlayout-react** - Dockable panel layout for the IDE
- **zustand** - IDE state stores
- **@dnd-kit** - Drag and drop functionality
- **fflate** - Compression for exports and disk/tape containers, and reading KiCad zips
- **flatbush** - The KiCad Viewer's spatial index for hit testing
- **react-resizable-panels** - The KiCad Viewer's resizable panes
- **jspdf** - PDF generation
- **opentype.js** - Font file parsing
- **qrcode.react** - QR code generation for sharing

## 📁 Project Structure

Related code lives together (co-location): each tool owns its `components/`, `hooks/`, `lib/` and `views/`; `src/app/` holds routing only; anything reusable across the app sits in `src/core/`.

```
src/
├── app/                  # Next.js App Router (routing only)
│   ├── tools/            # Tool route pages
│   │   ├── character-rom-editor/, binary-rom-editor/, rom-export/
│   │   ├── ide/, assembly-converter/, disassembler/, tape-converter/, disk-converter/
│   │   ├── gal/, logic/
│   │   └── schematics/   # KiCad Viewer: library, [projectId], view (files), import
│   ├── resources/        # Resource pages, including components/[slug]
│   ├── systems/          # System pages: the categories and computers/trs80-model-i
│   └── dev/              # Component & icon showcases
├── core/                 # Shared code (reusable across the app)
│   ├── components/       # Reusable UI primitives (incl. dip/ package renderer)
│   ├── editor/           # Shared full-page editor system
│   ├── hooks/            # Shared hooks
│   ├── library/          # Shared library UI, hooks and lib
│   └── lib/              # Shared utilities (storage, filters, constants, reference data)
├── layout/               # PageLayout, ToolLayout, Header, Footer, menu
├── home/                 # Homepage-specific components
├── resources/            # Resource-specific code
│   └── catalog/          # Component catalog: lib (types, data, search), views
├── systems/              # System pages: content data under lib/, views
└── tools/                # Tool-specific code (co-located)
    ├── character-editor/ # components, hooks, lib, views
    ├── binary-editor/    # components, hooks, lib, views
    ├── ide/              # Assembly IDE suite: lib/{core,cpu,machines,types}, store, views per tool
    ├── gal/              # GAL assembler: lib/compiler, chip-internals
    ├── logic/            # Logic simulator: lib/{devices,testing}, components, hooks
    └── schematics/       # KiCad Viewer: lib/{kicad,render,viewer,scope,annotations}, import worker

e2e/                      # Playwright tests (repository root, not under src/)
scripts/                  # Build & maintenance scripts (Monaco staging, SW stamping, catalog, KiCad importer)
public/data/schematics/   # The hosted KiCad bundles, generated by the importer and committed
docs/                     # Follow-ups ledger and engineering notes
```

Two layering rules are lint-enforced: tools never import from other tools, and page code outside `src/tools/` (`src/resources/`, `src/systems/`, the home page) never imports from tools. The IDE's `lib/{core,cpu,types}` ship inside the Web Worker and must stay React- and DOM-free (also lint-enforced), as must the KiCad Viewer's file model, which the Node importer and the import worker share.

## 🧪 Testing

| Layer                    | Command                       | What it covers                                                                                     |
| ------------------------ | ----------------------------- | -------------------------------------------------------------------------------------------------- |
| Unit (Jest)              | `npm run test`                | Pure logic, hooks and components, co-located in `__tests__/` folders                               |
| End-to-end (Playwright)  | `npm run test:e2e`            | User flows against `next dev` across desktop and mobile profiles                                   |
| Visual regression        | `npm run test:visual`         | Screenshot baselines under `e2e/*-snapshots/` (currently macOS-only, `-darwin` suffixed)           |
| Agent contracts          | part of `npm run test`        | Every tool's agent tools against the real page, with business results; `agentSurfaces` checks names, schemas, coverage |
| Agent e2e (Playwright)   | `npx playwright test e2e/agent-*.spec.ts --project=chromium` | The same tools called through WebMCP in Chromium; in CI against the static export (`E2E_STATIC_EXPORT=1` after a build) |
| Device suites            | `npm run test:devices:report` | Every logic-simulator device against its stimulus tests; drift against the allowlist fails the run |
| Catalog validation       | part of `npm run test`        | Slug shape, pinout completeness, provenance presence, resolvable replacements, https-only links    |
| ROM-gated suites         | part of `npm run test`        | Skip loudly when user-supplied ROMs are absent                                                     |

Catalog content has its own workflow: `npm run generate:catalog` rebuilds the data from the research corpus while preserving manually confirmed sections and hand-authored content; `npm run confirm:component` marks a section confirmed (with date) after a human has checked it against the datasheet.

## 🔁 CI & Deployment

- **CI** (`.github/workflows/ci.yml`) runs on every pull request and working-branch push: typecheck, lint, unit tests with coverage (the virtual file system's threshold applies), the corpus artifact check, the device-allowlist drift check and a full build. A second job runs the agent e2e specs (`e2e/agent-*.spec.ts`) in Chromium against the static export. The rest of the Playwright e2e and the visual suites are deliberately not in CI — they need browsers plus a dev server, and the visual baselines are macOS-only; run them locally via `npm run validate`.
- **Deploy** (`.github/workflows/deploy.yml`) runs on `main`: it calls the CI workflow, builds the static export and publishes `out/` to the `gh-pages` branch. `npm run deploy` builds and publishes from a local machine, without the CI checks.
- Both run `scripts/prune-deploy-output.mjs` between the build and the publish. The export copies `public/` whole, so a local `out/` holds whatever is in `public/roms/`; the script removes `out/roms/` and any `.DS_Store` before anything is pushed. Never publish `out/` by another route: the `gh-pages` history cannot be withdrawn.

## 🔧 Troubleshooting

- **Monaco fails to load (404s under `/monaco/vs`)** — the editor assets are staged, not committed. `npm run dev` / `npm run build` stage them automatically; a bare `next dev` does not.
- **The IDE asks for ROM files** — machine ROMs are user-supplied. Drop them into `public/roms/` under the names the prompt lists; ROM-gated Jest suites stop skipping once the files exist. They are copyrighted and stay on your machine: the folder is gitignored and stripped from every deploy.
- **Visual tests fail on Linux/Windows** — all committed baselines carry a `-darwin` suffix; the visual suite currently only matches on macOS. `npm run test:e2e` does not run them, so it is the script to use there.
- **`npm run generate:catalog` can't find its input** — regeneration reads the gitignored `research/` corpus. The generated data is committed, so this only matters when changing the generator or seed.
- **A deploy shows stale content** — the service worker serves pages network-first and drops the previous build's page cache on activate; a hard reload after a deploy settles it.

## 🤝 Contributing

Contributions are welcome — this includes catalog corrections: every part page states its provenance, and unconfirmed sections are exactly where datasheet-checked fixes help most.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Run validation (`npm run validate`)
4. Commit your changes (`git commit -m 'Add amazing feature'`)
5. Push to the branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

For catalog content, edit via the scripts rather than the generated files directly: correct the entry, run `npm run confirm:component` for sections you verified against a datasheet, and `npm run test` to re-validate.

## 📄 License

This project is part of the [RetroStack](https://github.com/RetroStack) organization. [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) lists the third-party material the KiCad Viewer carries (the Newstroke font, KiCad's default drawing sheet, a sample capture), the hosted designs' licence, the hardware reference the TRS-80 Model I page summarises, and the trademarks.

## 🔗 Links

- [RetroStack GitHub](https://github.com/RetroStack)
- [Report Issues](https://github.com/RetroStack/retrostack.github.io/issues)
