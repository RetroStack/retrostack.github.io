/**
 * How the header's launcher and the panel reach the assistant's store, which
 * `AgentHost` creates once per tab.
 *
 * @module core/agent/assistant/hooks/assistantContext
 */
"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import type { StoreApi } from "zustand/vanilla";
import type { AssistantState } from "@/core/agent/assistant/lib/assistantStore";
import { offersAssistant } from "@/core/agent/assistant/lib/capabilities";
import { useOwnerMode } from "@/core/hooks/useOwnerMode";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";

export const AssistantContext = createContext<StoreApi<AssistantState> | null>(null);

/**
 * The assistant is offered in owner mode only, until the evaluation in
 * `eval/` shows it completing 80% of its tasks. Then this one line opens it
 * to everyone.
 */
export const OWNER_MODE_ONLY = true;

const storage = createLocalStorageWrapper();
const noSubscription = () => () => undefined;

/**
 * The assistant's store where it is offered: inside `AgentHost`, in a browser
 * with WebGPU that is not automated, and in owner mode while `OWNER_MODE_ONLY`
 * holds. Null anywhere else.
 */
export function useOfferedAssistant(): StoreApi<AssistantState> | null {
  const store = useContext(AssistantContext);
  const { isOwnerMode } = useOwnerMode();
  const supported = useSyncExternalStore(noSubscription, () => offersAssistant(navigator, storage), () => false);
  return store && supported && (isOwnerMode || !OWNER_MODE_ONLY) ? store : null;
}
