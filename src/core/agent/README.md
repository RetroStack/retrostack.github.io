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
   Cancelling it, or its page unmounting, aborts it. Aborting answers the
   caller at once but cannot stop the binding, so the queue waits for it to
   finish, for up to 2 seconds, before the next call runs; and if it ends by
   opening another page (`navigateAfterCall`), that page is not opened.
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
| `lib/siteTools.ts` | `site_list_tools` and `site_navigate`, which opens a page by its name or its route. |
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

## The on-device assistant

`assistant/` runs a language model on the visitor's GPU, for browsers that
have no agent of their own. It calls the same tools, through the same
registry, so every call is validated, queued and confirmed as a browser
agent's is. Confirmations name it "The RetroStack assistant".

**A turn.** The model is asked one narrow question at a time, and each
structured answer is constrained to a JSON Schema while it is generated:
1. Which tool next, or a reply? Each tool on the page is one line: its name
   and first sentence.
2. The chosen tool's arguments, against its input schema.
3. Then the next tool, until it replies. The reply is prose, held to a
   grammar, since a model that has answered in JSON all turn replies in it.
   A small model still narrates its reasoning there ("Okay, the user
   wants…"), so `withoutNarration` takes those sentences out of the reply
   shown and of the history.

The questions and answers form one conversation that only grows, with the
model's answers kept exactly as generated. WebLLM then keeps its cache and
reads only what is new: tens of tokens a step on one page, where reading the
whole conversation again took most of a step's time. A new page's system
prompt is read once.

After a call that leaves the page, the loop waits for the next page's tools.
Each of these ends the calls:
- a declined call;
- a loop: a change the turn already made (it is not made again), or a read
  that returns what it returned before;
- the tenth call;
- a turn whose results have filled the 4K context.

Results go back fenced as data, not instructions, as compact JSON with `<`
escaped. A failed call's message goes back the same way: tools quote what
they refused in it, so it is text from the page too. Each is cut once, when
it arrives, to the room the turn has left, so every later step still fits
and the conversation still only grows.

**Who is offered it.** It needs a browser with WebGPU. It is never offered
under `navigator.webdriver`, unless a spec sets
`retrostack-assistant-webdriver`. It is offered in owner mode only while
`OWNER_MODE_ONLY` holds, which the evaluation decides.

**Downloads.**
- Nothing is fetched before the user presses Download or Start. Until then
  not even the worker exists.
- The picker names the size, the video memory, the licence and the hosts
  first, and checks the browser will store the download.
- Every model is pinned by `npm run assistant:pin`: its files to a Hugging
  Face commit, its WebGPU library to a GitHub commit, and its config,
  tokenizer and library to hashes WebLLM verifies.
- The page's CSP does not apply in the worker, a same-origin script whose
  own headers carry none. The page itself still connects only to its
  origin.

| File | What it is |
| --- | --- |
| `lib/models.ts`, `lib/pinnedModels.ts` | The five models and their pins; the worker refuses any other |
| `lib/capabilities.ts` | GPU, storage headroom, and whether to offer the assistant at all |
| `lib/protocol.ts`, `worker/llmSession.ts`, `worker/llm.worker.ts` | The worker. `llm.worker.ts` is the one module that imports WebLLM (`retrostack/webllm-in-worker`) |
| `lib/llmClient.ts` | The page's side of the worker; starts it on the first command |
| `lib/prompt.ts` | The steps' prompts, the token estimate and the route budget `agentSurfaces.test.ts` holds every page to |
| `lib/assistantLoop.ts` | One turn |
| `lib/assistantStore.ts` | Model, download and conversation; created once per tab by `AgentHost` |
| `components/` | The launcher, the panel (`SlideOver`, or `BottomSheet` on small screens), the picker and the conversation |
| `testing/scriptedModel.ts` | A model that answers from a script, for tests |

**Evaluation.** `npm run build && npm run assistant:eval` measures every
model on the tasks in `scripts/assistant/evalTasks.ts`.
- It drives the real panel, in an installed Chrome on this machine's GPU,
  against the static export.
- It writes `docs/assistant-eval.md`.
- Its verdict sets `DEFAULT_MODEL_ID`: the smallest model that completes
  80% of the tasks.
- That same bar decides `OWNER_MODE_ONLY`.

## Testing

- **Unit:** `src/core/agent/**/__tests__`.
- **Per surface:** `runAgentContracts`, with cases per tool, the
  registration check and the declined case for every destructive tool.
- **The whole site:** `src/app/__tests__/agentSurfaces.test.ts` checks
  routes, names, descriptions, schemas, coverage and contract tests. It runs
  in CI and the commit gate.
- **Browser:** `e2e/agent-<tool>.spec.ts`, Chromium only, through
  `e2e/support/webmcp.ts`. `e2e/assistant.spec.ts` covers the panel where
  no model can run: no GPU, and a failed download.
