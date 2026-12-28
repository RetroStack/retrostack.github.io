/**
 * The conversation with the assistant: what the user asked, each tool it
 * called with the result, and its reply as it is written.
 *
 * @module core/agent/assistant/components/Conversation
 */
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useStore } from "zustand";
import type { StoreApi } from "zustand/vanilla";
import type { TurnStep } from "@/core/agent/assistant/lib/assistantLoop";
import type { AssistantState, ChatItem } from "@/core/agent/assistant/lib/assistantStore";
import { modelOf } from "@/core/agent/assistant/lib/models";
import { Button } from "@/core/components/Button";
import { CheckmarkIcon, ErrorIcon, SpinnerIcon } from "@/core/components/icons/StatusIcons";
import { isImeComposing } from "@/core/lib/utils/composition";

const STEP_LABELS: Record<TurnStep, string> = {
  route: "Choosing what to do…",
  arguments: "Working out the details…",
  reply: "Writing…",
};

/** How much of a call's input or result a card shows. */
const CARD_CHARS = 600;

function json(value: unknown): string {
  const text = JSON.stringify(value, null, 2) ?? "null";
  return text.length > CARD_CHARS ? `${text.slice(0, CARD_CHARS)}…` : text;
}

function CallCard({ item }: { item: Extract<ChatItem, { kind: "call" }> }) {
  const { result } = item;
  const icon = !result ? (
    <SpinnerIcon className="h-3.5 w-3.5 animate-spin text-retro-cyan" />
  ) : result.ok ? (
    <CheckmarkIcon className="h-3.5 w-3.5 text-green-400" />
  ) : (
    <ErrorIcon className="h-3.5 w-3.5 text-retro-pink" />
  );
  return (
    <details data-kind="call" data-tool={item.tool} data-input={JSON.stringify(item.input)} className="rounded border border-retro-grid/50 bg-retro-navy/50 text-xs">
      <summary className="flex cursor-pointer items-center gap-2 px-2 py-1.5">
        {icon}
        <span className="font-semibold text-gray-200">{item.title}</span>
        {result && !result.ok && <span className="text-retro-pink">{result.error.code}</span>}
        <span className="ml-auto truncate font-mono text-[10px] text-gray-500">{item.tool}</span>
      </summary>
      <div className="space-y-1 border-t border-retro-grid/40 px-2 py-1.5">
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] text-gray-400">{json(item.input)}</pre>
        {result && (
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] text-gray-300">
            {result.ok ? json(result.result) : result.error.message}
          </pre>
        )}
      </div>
    </details>
  );
}

function ChatItemView({ item }: { item: ChatItem }) {
  switch (item.kind) {
    case "user":
      return (
        <p data-kind="user" className="ml-8 whitespace-pre-wrap rounded bg-retro-violet/20 px-3 py-2 text-sm text-gray-200">
          {item.text}
        </p>
      );
    case "reply":
      return (
        <p data-kind="reply" className="mr-8 whitespace-pre-wrap text-sm text-gray-200">
          {item.text}
          {!item.done && <span className="ml-0.5 animate-pulse text-retro-cyan">▍</span>}
        </p>
      );
    case "call":
      return <CallCard item={item} />;
    case "notice":
      return (
        <p data-kind="notice" className={`text-xs italic ${item.tone === "error" ? "text-retro-pink" : "text-gray-400"}`}>
          {item.text}
        </p>
      );
  }
}

/** How near the end of the log counts as at its end, in pixels. */
const AT_END_PX = 40;

interface ConversationProps {
  store: StoreApi<AssistantState>;
  onChangeModel: () => void;
}

export function Conversation({ store, onChangeModel }: ConversationProps) {
  const items = useStore(store, (state) => state.items);
  const step = useStore(store, (state) => state.step);
  const status = useStore(store, (state) => state.status);
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const inputId = useId();

  /**
   * Whether the reader is at the end of the conversation, within a line or
   * two. What arrives is followed down only then: a reader who had scrolled
   * up to read was pulled back down by every token of a reply.
   */
  const atEnd = useRef(true);
  const followEnd = () => {
    const view = log.current;
    if (view) atEnd.current = view.scrollHeight - view.scrollTop - view.clientHeight <= AT_END_PX;
  };

  useEffect(() => {
    if (log.current && atEnd.current) log.current.scrollTop = log.current.scrollHeight;
  }, [items]);

  const label = status.kind === "ready" ? modelOf(status.modelId)?.label : undefined;

  const send = () => {
    if (!draft.trim() || step !== null) return;
    // The reader's own message takes them to it, wherever they had scrolled.
    atEnd.current = true;
    void store.getState().send(draft);
    setDraft("");
  };

  return (
    <>
      {/* Busy while a reply is on its way: a log reads its changes out, and each token of a reply is one. */}
      <div ref={log} role="log" aria-label="Conversation" aria-busy={step !== null} onScroll={followEnd} className="flex-1 space-y-3 overflow-y-auto p-4">
        {items.length === 0 && (
          <p className="text-sm text-gray-400">
            Ask for something this page does, such as &ldquo;open my last song&rdquo; or &ldquo;which pages are there?&rdquo;
          </p>
        )}
        {items.map((item) => (
          <ChatItemView key={item.id} item={item} />
        ))}
      </div>
      <p aria-live="polite" className="min-h-5 px-4 text-xs text-gray-400">
        {step && STEP_LABELS[step]}
      </p>
      <form
        className="flex items-end gap-2 border-t border-retro-grid/50 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Message the assistant
        </label>
        <textarea
          id={inputId}
          value={draft}
          rows={2}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            // The Enter that chooses a candidate from an input method is not "send": it sent the message half-written.
            if (event.key === "Enter" && !event.shiftKey && !isImeComposing(event)) {
              event.preventDefault();
              send();
            }
          }}
          placeholder="Ask the assistant"
          className="min-h-10 flex-1 resize-none rounded border border-retro-grid/60 bg-retro-navy/50 px-2 py-1.5 text-sm text-gray-200 placeholder-gray-400 focus:border-retro-cyan focus:outline-none"
        />
        {step ? (
          <Button type="button" variant="pink" size="sm" onClick={() => store.getState().stop()}>
            Stop
          </Button>
        ) : (
          <Button type="submit" variant="cyan" size="sm" disabled={!draft.trim()}>
            Send
          </Button>
        )}
      </form>
      <p className="flex items-center gap-2 px-4 pb-3 text-[10px] text-gray-500">
        {label} on this device
        <button type="button" onClick={onChangeModel} disabled={step !== null} className="text-retro-cyan hover:underline disabled:opacity-40">
          Change Model
        </button>
      </p>
    </>
  );
}
