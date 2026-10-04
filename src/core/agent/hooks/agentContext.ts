/**
 * How pages reach the tab's agent registry.
 *
 * `AgentHost` provides it at the root of the app. Outside one, as in a
 * component's own tests, `useAgentTools` does nothing.
 *
 * @module core/agent/hooks/agentContext
 */

import { createContext } from "react";
import type { AgentRegistry } from "@/core/agent/lib/registry";

export interface AgentContextValue {
  registry: AgentRegistry;
  /** The current page's path, under which its tools report ready. */
  pathname: string;
}

export const AgentContext = createContext<AgentContextValue | null>(null);
