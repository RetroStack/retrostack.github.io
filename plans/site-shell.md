# Site shell — test plan

Read [README.md](README.md) first for the shared conventions and blockers.

## 1. What this covers

Everything outside a tool: `src/layout/` (page and tool wrappers, header,
footer, navigation, theme, PWA install), `src/home/`, `src/app/` (52 route
files), `src/dev/` (the two showcase pages), and `src/resources/` (the
component catalog).

**`src/app/` is at 1.8 % and `src/dev/` at 0.0 %** — the two lowest figures in
the repo.

## 2. How to work on this

```bash
npx jest src/layout src/home src/dev src/resources src/app
npx playwright test e2e/home.spec.ts e2e/pages.spec.ts \
  e2e/accessibility.spec.ts e2e/tool-bottom-bar.spec.ts --project=chromium
npx playwright test e2e/visual.spec.ts --project=chromium
```

Existing specs to **extend, not duplicate**:

| File | Covers |
|---|---|
| `e2e/pages.spec.ts` | **34 tests** — home, navigation + dropdowns, Systems, Tools, Character ROM Editor, Resources, 404, responsive, cross-page flow, Component Catalog |
| `e2e/home.spec.ts` | 5: load, nav present, responsive header, touch targets, mobile menu |
| `e2e/accessibility.spec.ts` | 4.5:1 small-text contrast in both themes |
| `e2e/tool-bottom-bar.spec.ts` | small-screen bottom bar reserves exactly its own height |
| `e2e/visual.spec.ts` | 5 full-page baselines: home, home mobile, systems, tools, resources |

## 3. Coverage baseline

Measured 2026-08-30.

| Path | Files | 0 % files | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|---|---|
| `src/resources` | 16 | 0 | **94.5** | 86.5 | 96.4 | 96.8 |
| `src/layout` | 14 | 2 | 62.7 | 48.9 | 41.7 | 64.8 |
| `src/home` | 5 | 0 | 34.9 | 33.3 | 30.0 | 35.0 |
| `src/app` | 55 | — | **1.8** | 4.2 | 3.7 | 1.8 |
| `src/dev` | 2 | **2** | **0.0** | 0.0 | 0.0 | 0.0 |

Within `src/layout`: `PageLayout.tsx` 100 %, `views/` (Header, Footer) 86.3 %,
`menu/` 61.4 %, `ToolLayout.tsx` 56.3 %, and `SkipLink.tsx` and
`HydrationMarker.tsx` both at 0 %.

`src/resources` is one of the best-covered areas in the repo — the component
catalog's data, search, validation and both views are all tested.

## 4. Feature inventory

### Layout

| Feature | Where | Covered? |
|---|---|---|
| `PageLayout` — standard page wrapper | `src/layout/PageLayout.tsx` | 100 % statements, 72.7 % branches |
| `ToolLayout` — full-page tool wrapper, `showFooter` defaults **false** | `ToolLayout.tsx` | 56.3 %, functions 23.1 % |
| Header, navigation dropdowns | `views/Header.tsx`, `menu/` | 86.3 % / 61.4 % |
| Footer: nav from `NAV_ITEMS`, tool groups, social links | `views/Footer.tsx` | covered |
| Owner-mode toggle on the `©` glyph, toast, amber state | same | covered (via `useOwnerMode` 32) |
| Owner-mode Dev links incl. Run Screensaver | same | e2e — `screensaver.spec.ts` |
| Mobile menu open/close | `menu/MobileMenu.tsx` | e2e only |
| Theme button, resolved theme | `menu/ThemeButton.tsx` | via `useTheme` 36 |
| PWA install prompt, iOS install modal | `menu/InstallAppButton.tsx`, `IOSInstallModal.tsx`, `useInstallPrompt.ts` | **none** |
| Issue button | `menu/IssueButton.tsx` | **none** |
| `SkipLink` | `SkipLink.tsx` | **0 %** |
| `HydrationMarker` — the `html[data-hydrated]` every e2e settle waits on | `HydrationMarker.tsx` | **0 %** |
| `Navigation` | `menu/Navigation.tsx` | covered — 7 |

### Home

`Hero` has **1 test**. `CallToAction`, `GridBackground`, `SystemsPreview`,
`ToolsPreview` are untested. `FEATURED_TOOLS` and `FEATURED_SYSTEMS` drive
these, and every `FEATURED_SYSTEMS` entry is `enabled: false`.

### Routes — `src/app/`

52 route files, **2 tests** (`src/app/__tests__/error.test.tsx`). Route files
are meant to be thin — metadata, error boundaries, suspense fallbacks — and the
repo convention is that business logic lives in views. So low coverage here is
partly by design. What is *not* by design:

- Route metadata (titles, descriptions, `robots` on dev routes) is unasserted.
- `generateStaticParams` for `/resources/components/[slug]` and
  `dynamicParams = false` — the catalog is fully static and an unknown slug
  404s at build time.
- Error and not-found boundaries beyond the one tested.
- **The `shared` pages are stateful views living in the routing layer**, which
  `docs/follow-ups.md` §2 flags as architectural coupling. They are real logic
  in `src/app/` and should be tested wherever they end up.

### Dev showcases — `src/dev/`

`component-showcase/Page.tsx` and `icon-showcase/Page.tsx`, both at 0 %, plus
`/dev/ide-icons` which is not linked from the footer at all. Gating is
discovery-only: each sets `robots: { index: false }`, and the footer links are
owner-mode gated — but **there is no access control**, so anyone typing the URL
reaches them.

### Component catalog — `src/resources/`

| Feature | Covered? |
|---|---|
| List view, grouped by category | covered — 4 |
| Search across ids, descriptions, manufacturer part numbers | covered |
| Filters: category, technology, kind, unverified-only | covered |
| Detail view, static per slug | covered — 4 |
| DIP pinout graphic + pin table | covered (`dip` 100 %) |
| Specs, function table, part numbers, datasheets | covered |
| Replacements resolved and badged drop-in / functional / modern | covered |
| Provenance badges per section | `ProvenanceBadge.tsx` **untested** |
| "Open in Logic Simulator →" deep link | partial |
| Integrity rules incl. **R5: no partial pinouts** | covered — `validate` |

## 5. Gaps by layer

### Unit

**`src/layout/menu/` at 41.7 % functions.** The PWA install flow
(`useInstallPrompt`, `InstallAppButton`, `IOSInstallModal`) is entirely
untested and is genuinely fiddly — `beforeinstallprompt` is captured by an
inline script in the root layout and stashed on `window.__pwaInstallPrompt`.

**`ToolLayout` at 23.1 % functions.** It wraps every tool page and its
`showFooter` default of false is why the owner-mode launcher is unreachable on
tool pages — a behaviour worth pinning.

**`HydrationMarker`.** Every e2e settle waits on the attribute it sets. If it
broke, the entire e2e suite would hang rather than fail clearly. One test.

**`SkipLink`.** An accessibility affordance at 0 %.

**Home components.** Four untested files driven by tested constants.

**`ProvenanceBadge`** — the one untested file in an otherwise excellent area.

**Route metadata.** A single table-driven test reading every `page.tsx`'s
exported `metadata` and asserting title, description and `robots` where
expected would lift `src/app/` off 1.8 % meaningfully and catch a missing SEO
title, which nothing currently would.

**`src/dev/` showcases.** Both at zero. See the note in
[core-editor-library.md](core-editor-library.md) — pointing a visual spec at
the component showcase would give broad shared-component coverage cheaply.

### End-to-end

`e2e/pages.spec.ts` is thorough at 34 tests. Genuine gaps:

- **Theme switching** persisting across a reload and across routes.
- **The PWA install prompt** — hard, but at least that the button appears only
  when a prompt was captured.
- **The dev routes** rendering at all, since nothing covers them.
- **Owner mode** revealing the Dev column, beyond the screensaver's own spec.

### Visual

Five full-page baselines. The obvious addition is light theme for each — only
`visual-character-editor.spec.ts` currently covers both themes.

## 6. Blockers

None specific. Repo-wide blockers in [README.md](README.md) apply.

One structural note that belongs here: **e2e never exercises the static
export.** `trailingSlash: true`, the service worker and the CSP meta tag are
site-shell concerns and none of them is covered by anything. Testing them needs
a `next build` plus a static file server, which no current config provides.

## 7. Known defects worth a regression test

From `docs/follow-ups.md`:

- **A stateful view lives in the routing layer** (§2) — the `shared` pages.
- The Systems section is entirely disabled: the parent, all five children and
  all three `FEATURED_SYSTEMS` are `enabled: false`. A test asserting the nav
  renders only enabled entries would stop a half-built section leaking out.
- `dompurify` carries a moderate advisory reaching production via `jspdf` and
  `monaco-editor`.

## 8. Done when

- [ ] `HydrationMarker` and `SkipLink` are no longer at 0 %.
- [ ] The PWA install flow is covered; `src/layout/menu/` functions above 70 %.
- [ ] `ToolLayout` functions above 60 %, including the `showFooter` default.
- [ ] All four home components render in tests; `src/home` above 70 %.
- [ ] A table-driven route-metadata test lifts `src/app/` above 20 %.
- [ ] `src/dev/` is no longer at 0 %.
- [ ] `ProvenanceBadge` is covered; `src/resources` stays above 94 %.
- [ ] The nav is asserted to render only `enabled` entries.
- [ ] `npm run typecheck && npm run lint` clean.
