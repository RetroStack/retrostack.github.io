/**
 * The assistant's panel. `AgentHost` mounts it once, so the conversation and
 * the loaded model survive navigation, which the assistant itself causes.
 *
 * - Large screens: a slide-over that leaves the page usable, so the user
 *   watches the assistant work.
 * - Small screens: a bottom sheet.
 *
 * It shows the model picker until a model is ready, then the conversation.
 *
 * @module core/agent/assistant/components/AssistantPanel
 */
"use client";

import { useEffect, useState } from "react";
import { useStore } from "zustand";
import type { StoreApi } from "zustand/vanilla";
import { Conversation } from "@/core/agent/assistant/components/Conversation";
import { ModelPicker } from "@/core/agent/assistant/components/ModelPicker";
import { useOfferedAssistant } from "@/core/agent/assistant/hooks/assistantContext";
import type { AssistantState } from "@/core/agent/assistant/lib/assistantStore";
import { BottomSheet } from "@/core/components/BottomSheet";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { useToast } from "@/core/components/toast/useToast";
import { NewDocIcon } from "@/core/components/icons/FileIcons";
import { SlideOver } from "@/core/components/SlideOver";
import { useIsSmallScreen } from "@/core/hooks/useMediaQuery";

export const ASSISTANT_PANEL_ID = "assistant-panel";

export function AssistantPanel() {
  const store = useOfferedAssistant();
  return store ? <Panel store={store} /> : null;
}

function Panel({ store }: { store: StoreApi<AssistantState> }) {
  const open = useStore(store, (state) => state.open);
  const hasConversation = useStore(store, (state) => state.items.length > 0 && state.step === null);
  const small = useIsSmallScreen();

  // Asking about the GPU is local and quick; the picker needs it to size the download.
  useEffect(() => {
    if (open) void store.getState().probe();
  }, [open, store]);

  const close = () => store.getState().setOpen(false);
  /** New conversation was pressed, and waits for its answer: one click wiped a conversation nothing brings back. */
  const [askClear, setAskClear] = useState(false);
  const { success } = useToast();
  const confirmClear = (
    <ConfirmDialog
      isOpen={askClear}
      title="Start a New Conversation?"
      message="This conversation is not kept: what was asked and answered in it is gone."
      confirmLabel="New Conversation"
      variant="danger"
      onConfirm={() => {
        setAskClear(false);
        store.getState().clear();
        success("New conversation started");
      }}
      onCancel={() => setAskClear(false)}
    />
  );
  const actions = hasConversation && (
    <button
      type="button"
      onClick={() => setAskClear(true)}
      aria-label="New conversation"
      title="New conversation"
      className="rounded p-1.5 text-gray-400 transition-colors hover:bg-retro-grid/30 hover:text-white"
    >
      <NewDocIcon className="h-4 w-4" />
    </button>
  );

  return small ? (
    <>
      <BottomSheet isOpen={open} onClose={close} title="Assistant" headerActions={actions} accentColor="retro-cyan" contentClassName="flex min-h-0 flex-col">
        <PanelContent store={store} />
      </BottomSheet>
      {confirmClear}
    </>
  ) : (
    <>
      <SlideOver id={ASSISTANT_PANEL_ID} isOpen={open} onClose={close} title="Assistant" headerActions={actions}>
        <PanelContent store={store} />
      </SlideOver>
      {confirmClear}
    </>
  );
}

function PanelContent({ store }: { store: StoreApi<AssistantState> }) {
  const gpu = useStore(store, (state) => state.gpu);
  const noGpu = useStore(store, (state) => state.noGpu);
  const ready = useStore(store, (state) => state.status.kind === "ready");
  const [picking, setPicking] = useState(false);

  if (gpu === null) {
    return (
      <p className="p-4 text-sm text-gray-300">
        The assistant runs its model on the GPU, through WebGPU, and this browser offers no GPU to it.{" "}
        {noGpu === "no-adapter"
          ? "It has WebGPU, but found no graphics adapter it can use: the graphics driver may be blocked, or hardware acceleration may be turned off in the browser's settings."
          : "Chrome and Edge do on most computers, and Safari does from version 26."}{" "}
        A browser with its own AI agent can still use this site&apos;s tools directly.
      </p>
    );
  }
  if (ready && !picking) return <Conversation store={store} onChangeModel={() => setPicking(true)} />;
  return <ModelPicker store={store} onBack={ready ? () => setPicking(false) : undefined} onStart={() => setPicking(false)} />;
}
