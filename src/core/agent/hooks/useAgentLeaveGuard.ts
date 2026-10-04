/**
 * Keep an agent from leaving a page's unsaved work without the user's say.
 *
 * While `active`, any agent call that navigates (a tool's `navigatingTo`, or
 * `site_navigate`) first puts this confirmation to the user, as the page's own
 * unsaved-changes warning does for its back button.
 *
 * @module core/agent/hooks/useAgentLeaveGuard
 */

import { useContext, useEffect } from "react";
import { AgentContext } from "@/core/agent/hooks/agentContext";
import type { AgentConfirmation } from "@/core/agent/lib/types";

export function useAgentLeaveGuard(active: boolean, confirmation: AgentConfirmation): void {
  const registry = useContext(AgentContext)?.registry;
  const { title, message, confirmLabel } = confirmation;
  useEffect(() => {
    if (!registry || !active) return;
    return registry.guardLeave({ title, message, confirmLabel });
  }, [registry, active, title, message, confirmLabel]);
}
