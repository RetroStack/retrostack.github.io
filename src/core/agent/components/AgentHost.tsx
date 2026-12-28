/**
 * The tab's agent interface, mounted once at the root of the app.
 *
 * It owns everything that must outlive a page:
 * - the registry every tool registers with and every call goes through;
 * - the bridge that mirrors the registry into the browser's WebMCP;
 * - the queue of confirmations agents are waiting on, shown one at a time;
 * - the screensaver hold while a call runs or waits for the user;
 * - the two site tools, which list the pages and open one;
 * - the on-device assistant: its model client, its store and its panel.
 *
 * Pages reach it through `AgentContext`, by calling `useAgentTools`. The
 * header's launcher reaches the assistant through `AssistantContext`.
 *
 * @module core/agent/components/AgentHost
 */
"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { useStore } from "zustand";
import { AssistantPanel } from "@/core/agent/assistant/components/AssistantPanel";
import { AssistantContext } from "@/core/agent/assistant/hooks/assistantContext";
import { createAssistantStore, type AssistantDeps } from "@/core/agent/assistant/lib/assistantStore";
import { hasWebGpu, probeGpu, storageHeadroom } from "@/core/agent/assistant/lib/capabilities";
import { LlmClient } from "@/core/agent/assistant/lib/llmClient";
import { AgentConfirmDialog } from "@/core/agent/components/AgentConfirmDialog";
import { AgentContext, type AgentContextValue } from "@/core/agent/hooks/agentContext";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { AgentRegistry, AgentToolError, normalisePath, waitFor, type AgentConfirmRequest } from "@/core/agent/lib/registry";
import { navigationTarget, servesTools, SITE_TOOLS, sitePages } from "@/core/agent/lib/siteTools";
import { gatherDiagnostics } from "@/core/components/support/gatherDiagnostics";
import { diagnosticNotes } from "@/core/lib/support/diagnostics";
import { findModelContext, mirrorToWebMcp } from "@/core/agent/lib/webmcp";
import { useToast } from "@/core/components/toast/useToast";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { useScreensaverInhibit } from "@/core/screensaver/hooks/useScreensaverInhibit";
import { useLatest } from "@/core/hooks/useLatest";

/** How long site_navigate waits for the new page's tools; a timeout returns `ready: false`. */
const SURFACE_TIMEOUT_MS = 5_000;
/** How long site_navigate waits for the route to change at all; the first visit compiles in dev. */
const ROUTE_TIMEOUT_MS = 30_000;

interface PendingConfirmation {
  id: number;
  request: AgentConfirmRequest;
  resolve: (confirmed: boolean) => void;
}

/**
 * Wait for `route` to be the page that is open and, where it serves tools,
 * for them to be registered. False when the tools are not there in time; a
 * route that never opens rejects with the wait's timeout.
 */
async function arrive(path: RefObject<string>, registry: AgentRegistry, route: string, signal: AbortSignal): Promise<boolean> {
  await waitFor(() => normalisePath(path.current) === normalisePath(route), signal, { timeoutMs: ROUTE_TIMEOUT_MS, what: `${route} to open` });
  return servesTools(route) ? registry.whenReady(route, { timeoutMs: SURFACE_TIMEOUT_MS, signal }) : true;
}

/** The site tools, registered like any page's so they go through the same queue. */
function SiteAgentTools({ registry, pathname }: AgentContextValue) {
  const router = useRouter();
  const path = useLatest(pathname);

  useAgentTools(SITE_TOOLS, {
    site_list_tools: () => ({ currentRoute: normalisePath(path.current), pages: sitePages() }),
    // A site tool lives at the root, so unlike a page's tools it can navigate
    // inside the call: the page that unmounts is not its own.
    site_navigate: async (input, ctx) => {
      const route = navigationTarget(input);
      if (!route) throw new AgentToolError("invalid-input", "Give the page's name or its route, one of the two.");
      // Already there: nothing to open, and only the tools to wait for.
      if (normalisePath(path.current) !== normalisePath(route)) router.push(route);
      const ready = await arrive(path, registry, route, ctx.signal);
      return { route, ready, tools: registry.list().map((spec) => spec.name) };
    },
    // What About This Browser shows, gathered the same way.
    site_get_diagnostics: async () => {
      const found = await gatherDiagnostics();
      return { ...found, notes: diagnosticNotes(found) };
    },
  });
  return null;
}

interface AgentHostProps {
  children: ReactNode;
  /** The assistant's model, for tests; by default a client of the model worker. */
  llmClient?: AssistantDeps["client"];
}

export function AgentHost({ children, llmClient }: AgentHostProps) {
  const pathname = usePathname() ?? "/";
  const { success } = useToast();
  const [pending, setPending] = useState<PendingConfirmation[]>([]);
  const path = useLatest(pathname);
  const [registry] = useState(() => {
    let nextId = 0;
    return new AgentRegistry({
      confirm: (request) =>
        new Promise<boolean>((resolve) => {
          const entry: PendingConfirmation = { id: nextId++, request, resolve };
          setPending((queue) => [...queue, entry]);
          request.signal.addEventListener(
            "abort",
            () => {
              setPending((queue) => queue.filter((item) => item !== entry));
              resolve(false);
            },
            { once: true },
          );
        }),
    });
  });

  // Constructing the client starts nothing: its worker starts on the first command.
  const [client] = useState(() => llmClient ?? new LlmClient());
  useEffect(() => () => (client instanceof LlmClient ? client.dispose() : undefined), [client]);

  const [assistant] = useState(() =>
    createAssistantStore({
      client,
      storage: createLocalStorageWrapper(),
      probeGpu: () => probeGpu(),
      hasWebGpu: () => hasWebGpu(),
      storageHeadroom: () => storageHeadroom(),
      page: {
        tools: () => registry.list(),
        call: (name, input, signal) => registry.call(name, input, { caller: "assistant", signal }),
        route: () => normalisePath(path.current),
        // After a call that leaves the page: the next page open, and its tools registered.
        whenReady: async (route, signal) => {
          try {
            return await arrive(path, registry, route, signal);
          } catch (error) {
            // The page never opened: not ready, which the assistant can say; anything else is an error.
            if (error instanceof AgentToolError && error.code === "timeout") return false;
            throw error;
          }
        },
      },
    }),
  );

  useEffect(() => {
    const modelContext = findModelContext();
    if (!modelContext) return;
    return mirrorToWebMcp(registry, modelContext);
  }, [registry]);

  const busy = useSyncExternalStore(
    (listener) => registry.subscribe(listener),
    () => registry.isBusy(),
    () => false,
  );
  const assistantWorking = useStore(assistant, (state) => state.step !== null || state.status.kind === "loading");
  useScreensaverInhibit("agent", busy || pending.length > 0 || assistantWorking);

  const answer = (entry: PendingConfirmation, confirmed: boolean) => {
    setPending((queue) => queue.filter((item) => item !== entry));
    entry.resolve(confirmed);
    // Not for leaving a page: that is navigation, which gets no toast.
    if (confirmed && entry.request.kind !== "leave") success(`${entry.request.tool.title}: allowed`);
  };

  const value = useMemo(() => ({ registry, pathname }), [registry, pathname]);
  const current = pending[0];
  return (
    <AgentContext.Provider value={value}>
      <AssistantContext.Provider value={assistant}>
        {children}
        <SiteAgentTools registry={registry} pathname={pathname} />
        <AssistantPanel />
        {current && <AgentConfirmDialog key={current.id} request={current.request} onAnswer={(confirmed) => answer(current, confirmed)} />}
      </AssistantContext.Provider>
    </AgentContext.Provider>
  );
}
