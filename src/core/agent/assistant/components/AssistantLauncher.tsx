/**
 * The header button that opens and closes the assistant's panel. It glows
 * while a turn runs, so a closed panel still shows the assistant at work.
 *
 * @module core/agent/assistant/components/AssistantLauncher
 */
"use client";

import { useStore } from "zustand";
import type { StoreApi } from "zustand/vanilla";
import { ASSISTANT_PANEL_ID } from "@/core/agent/assistant/components/AssistantPanel";
import { useOfferedAssistant } from "@/core/agent/assistant/hooks/assistantContext";
import type { AssistantState } from "@/core/agent/assistant/lib/assistantStore";
import { MicrochipIcon } from "@/core/components/icons/TechIcons";
import { Tooltip } from "@/core/components/Tooltip";

export function AssistantLauncher() {
  const store = useOfferedAssistant();
  return store ? <LauncherButton store={store} /> : null;
}

function LauncherButton({ store }: { store: StoreApi<AssistantState> }) {
  const open = useStore(store, (state) => state.open);
  const working = useStore(store, (state) => state.step !== null);
  return (
    <Tooltip content={open ? "Close the assistant" : "On-device assistant"} position="bottom">
      <button
        type="button"
        onClick={() => store.getState().setOpen(!open)}
        // The pulse says it is working, to an eye. The name says it too.
        aria-label={working ? "Assistant, working" : "Assistant"}
        aria-expanded={open}
        aria-controls={ASSISTANT_PANEL_ID}
        className="rounded-lg p-2 transition-colors hover:bg-retro-grid/20"
      >
        <MicrochipIcon className={`h-5 w-5 ${working ? "animate-pulse text-retro-pink" : "text-retro-cyan"}`} />
      </button>
    </Tooltip>
  );
}
