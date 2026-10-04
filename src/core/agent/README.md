# Agent interface

Every tool on the site serves every one of its features to AI agents. Two
consumers call the same tools:

- **The browser's own agent, through WebMCP.** The page registers tools on
  `document.modelContext` and the browser's agent calls them.
- **The on-device assistant.** A WebLLM model runs in a worker, for browsers
  that have no agent of their own.

CLAUDE.md's "Agent interface" section has the rules every tool follows. This
file covers how the pieces fit.

## The call path

```text
browser agent ──WebMCP──┐
                        ├─▶ AgentRegistry.call ─▶ validate ─▶ queue ─▶ confirm? ─▶ binding ─▶ JSON result
assistant (WebLLM) ─────┘                                               │
                                                                AgentConfirmDialog
```

1. **Validate.** The input is checked against the tool's schema before the
   call waits for anything.
2. **Queue.** Calls run one at a time, first in first out, whoever made
   them. Each call sees the state the previous one left.
3. **Confirm.** A `destructive` call asks the user at its turn. The binding's
   `needsConfirm` can say nothing would be lost. An unanswered question
   expires after 55 s and counts as no.
4. **Execute.** The binding runs inside `flushSync`, so its changes are
   rendered before the next call. A call times out after 2 minutes.
   Cancelling it, or its page unmounting, aborts it.
5. **Normalise.** The result becomes `{ ok: true, result }` or
   `{ ok: false, error: { code, message } }`.

## Files

| File | What it is |
| --- | --- |
| `lib/schema.ts` | The JSON Schema subset, typed builders (`s.object`, `s.enumOf`, …), the validator and `checkSchema`. Hand-written, because ajv compiles with `new Function`, which the CSP forbids. |
| `lib/types.ts` | `AgentToolSpec`, `defineAgentTool`, effects, name and description rules, WebMCP hints. |
| `lib/registry.ts` | The queue, confirmation, timeouts, results, error codes and surface readiness. |
| `lib/files.ts` | `fileArgument`, `readFileArgument`, `pageText`, `textOutput`, `fileOutput`. |
| `lib/webmcp.ts` | The only module that touches `modelContext`. It mirrors the registry into WebMCP and absorbs Chrome 149's `navigator.modelContext` and the early previews' unregister forms. |
| `lib/siteTools.ts` | `site_list_tools` and `site_navigate`. |
| `lib/coverage.ts` | Types for a tool's coverage maps, and `checkCoverage`. |
| `hooks/useAgentTools.ts` | Binds a page's specs to its state. |
| `hooks/agentContext.ts` | How pages reach the registry. |
| `components/AgentHost.tsx` | Mounted once in the root layout. It owns the registry, the WebMCP bridge, the confirmation queue, the screensaver hold and the site tools. |
| `components/AgentConfirmDialog.tsx` | The question for a destructive call. Cancel takes focus, and Confirm arms after 600 ms. |
| `testing/runAgentContracts.tsx` | The contract runner every tool's `agentContract.test.tsx` calls. |

## Writing a tool's agent interface

```ts
// src/tools/gal/lib/agent/specs.ts: pure data
export const galAssemble = defineAgentTool({
  name: "gal_assemble",
  title: "Assemble",
  description: "Assemble the open source into a JEDEC fuse map. Returns errors with their lines.",
  inputSchema: s.object({ chip: s.enumOf(CHIPS) }),
  effect: "edit",
});
export const GAL_SPECS = [galAssemble /* , … */] as const;
export const AGENT_SURFACES = { "/tools/gal": GAL_SPECS } satisfies AgentSurfaces;
```

```tsx
// in the view that owns the state
useAgentTools(GAL_SPECS, {
  gal_assemble: ({ chip }) => assemble(chip ?? currentChip), // the same function the button calls
});
```

- **Async work.** Change state with `ctx.commit(() => setX(…))` after an
  `await`, and wait for the effect with `ctx.waitFor(() => latest.loaded)`.
- **Leaving the page.** A tool that leads elsewhere returns
  `{ navigatingTo }` and navigates on the next task.
- **Unsaved work.** `useAgentLeaveGuard(isDirty, confirmation)` makes every
  `navigate` call ask the user first, in the agent dialog, while the page
  holds work that leaving would lose.
- **Loading.** Pass `{ ready: !isLoading }` while the page loads what it
  needs. `site_navigate` waits for the full set of tools, and a call that
  arrives before then waits too: it is confirmed and run against what the
  page loaded, never against the empty state before it.
- **Conditional tools.** Pass `{ enabled }` for tools that only make sense
  in some states.

## Browsers

| Browser | WebMCP |
| --- | --- |
| Chrome 149 | Origin trial or `chrome://flags/#enable-webmcp-testing`; `navigator.modelContext` |
| Chrome 150 on, Edge 150 | `document.modelContext`; the origin trial needs tokens for the site's origin |
| Firefox, Safari | None |

Without WebMCP nothing is registered with the browser, and the bridge loads
nothing extra. The e2e specs install `@mcp-b/webmcp-polyfill` (a
devDependency) with `addInitScript`, so the app registers through the same
path it takes in Chrome.

## Testing

- **Unit:** `src/core/agent/**/__tests__`.
- **Per surface:** `runAgentContracts`, with cases per tool, the
  registration check and the declined case for every destructive tool.
- **The whole site:** `src/app/__tests__/agentSurfaces.test.ts` checks
  routes, names, descriptions, schemas, coverage and contract tests. It runs
  in CI and the commit gate.
- **Browser:** `e2e/agent-<tool>.spec.ts`, Chromium only, through
  `e2e/support/webmcp.ts`.
