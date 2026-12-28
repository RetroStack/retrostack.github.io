/**
 * Choosing, downloading and loading the assistant's model.
 *
 * It names everything a download costs before it starts: the size of the
 * build this GPU runs, its video memory, its licence and the hosts it comes
 * from. The download starts only on the button that says so.
 *
 * @module core/agent/assistant/components/ModelPicker
 */
"use client";

import { useState } from "react";
import { useStore } from "zustand";
import type { StoreApi } from "zustand/vanilla";
import type { AssistantState, ModelStatus } from "@/core/agent/assistant/lib/assistantStore";
import { ASSISTANT_MODELS, findModel, MODEL_HOSTS, variantFor } from "@/core/agent/assistant/lib/models";
import { Button } from "@/core/components/Button";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { useToast } from "@/core/components/toast/useToast";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { NewTabLink } from "@/core/components/NewTabLink";

/** A model's size as its host quotes it: decimal units, whole megabytes, tenths of a gigabyte. */
export function formatModelSize(bytes: number): string {
  return formatFileSize(bytes, { base: 1000, decimals: bytes >= 1e9 ? 1 : 0 });
}

/** What to do about a failure, beyond what it says. */
const ERROR_HINTS: Partial<Record<Extract<ModelStatus, { kind: "error" }>["code"], string>> = {
  network: "Check the connection and try again.",
  integrity: "A downloaded file did not match the one the site pinned, so it was not used.",
  "device-lost": "The GPU ran out of memory or was reset. A smaller model may fit.",
  "gpu-feature": "This GPU cannot run this build. A different model may work.",
};

interface ModelPickerProps {
  store: StoreApi<AssistantState>;
  /** Back to the conversation, offered while a model is ready. */
  onBack?: () => void;
  /** The user started a model: the panel shows the conversation once it is ready. */
  onStart?: () => void;
}

export function ModelPicker({ store, onBack, onStart }: ModelPickerProps) {
  const modelId = useStore(store, (state) => state.modelId);
  const downloaded = useStore(store, (state) => state.downloaded);
  const status = useStore(store, (state) => state.status);
  const gpu = useStore(store, (state) => state.gpu);
  const { chooseModel, start, cancelLoad, deleteModel } = store.getState();

  const model = findModel(modelId) ?? ASSISTANT_MODELS[0];
  // Before the GPU answers, assume the larger 32-bit build, so the size shown is never too small.
  const variant = variantFor(model, gpu !== "unknown" && gpu !== null && gpu.shaderF16);
  const isDownloaded = downloaded.includes(variant.modelId);
  const loading = status.kind === "loading";

  /** Delete Download was pressed, and waits for its answer: one click took a gigabyte or more that only a download brings back. */
  const [askDelete, setAskDelete] = useState(false);
  const { success } = useToast();
  const confirmDelete = async () => {
    setAskDelete(false);
    await deleteModel(model.id);
    // The store says a refusal itself. It is said to be gone only once it is.
    if (!store.getState().downloaded.includes(variant.modelId)) success(`${model.label} was deleted from this browser`);
  };

  return (
    <div className="flex flex-col gap-4 overflow-y-auto p-4 text-sm text-gray-300">
      <p>
        The assistant runs a language model on this device, with WebGPU. It works on the page through the same tools a browser&apos;s AI agent
        uses, and asks before anything it cannot undo. Nothing you type leaves the device.
      </p>

      <div className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-wider text-gray-400">Model</span>
        <SingleSelectDropdown
          options={ASSISTANT_MODELS.map((entry) => ({ value: entry.id, label: entry.label }))}
          value={model.id}
          onChange={chooseModel}
          preserveOrder
          ariaLabel="Model"
          disabled={loading}
        />
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-gray-400">Download</dt>
          <dd>{isDownloaded ? "Downloaded" : `${formatModelSize(variant.downloadBytes)} from ${MODEL_HOSTS.join(" and ")}`}</dd>
          <dt className="text-gray-400">Video memory</dt>
          <dd>About {formatModelSize(variant.vramMB * 1e6)}</dd>
          <dt className="text-gray-400">Licence</dt>
          <dd>
            <NewTabLink href={model.card} className="text-retro-cyan underline-offset-2 hover:underline">
              {model.licence}
            </NewTabLink>
          </dd>
        </dl>
      </div>

      {status.kind === "loading" && (
        <div className="flex flex-col gap-2">
          <div
            role="progressbar"
            aria-label="Loading the model"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(status.progress * 100)}
            className="h-2 overflow-hidden rounded bg-retro-grid/40"
          >
            <div className="h-full bg-retro-cyan transition-[width]" style={{ width: `${Math.round(status.progress * 100)}%` }} />
          </div>
          <p className="truncate text-xs text-gray-400" title={status.text}>
            {status.text}
          </p>
        </div>
      )}

      {status.kind === "error" && (
        <p role="alert" className="rounded border border-retro-pink/40 bg-retro-pink/10 p-2 text-xs text-retro-pink">
          {status.message} {ERROR_HINTS[status.code]}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {loading ? (
          <Button variant="ghost" size="sm" onClick={cancelLoad}>
            Cancel
          </Button>
        ) : (
          <Button
            variant="cyan"
            size="sm"
            onClick={() => {
              onStart?.();
              void start();
            }}
            disabled={gpu === null}
          >
            {isDownloaded ? "Start" : "Download and Start"}
          </Button>
        )}
        {isDownloaded && !loading && (
          <Button variant="ghost" size="sm" onClick={() => setAskDelete(true)}>
            Delete Download
          </Button>
        )}
        {onBack && !loading && (
          <Button variant="ghost" size="sm" onClick={onBack}>
            Back to the Conversation
          </Button>
        )}
      </div>
      <ConfirmDialog
        isOpen={askDelete}
        title="Delete the Download?"
        message={`${model.label} is deleted from this browser. Using it again means downloading ${formatModelSize(variant.downloadBytes)} again.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setAskDelete(false)}
      />
    </div>
  );
}
