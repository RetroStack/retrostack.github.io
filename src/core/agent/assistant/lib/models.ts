/**
 * The models the on-device assistant may run, and nothing else.
 *
 * The worker refuses any other id, so neither a page nor a crafted message
 * can make it download something else. Each model is pinned (see
 * `pinnedModels.ts`, which `scripts/assistant/pin-models.mjs` writes):
 * - its files to a Hugging Face commit;
 * - its WebGPU library to a GitHub commit;
 * - its config, tokenizer and library to hashes WebLLM checks before use.
 *
 * Imported by the worker, so it stays React- and DOM-free.
 *
 * @module core/agent/assistant/lib/models
 */

import { PINNED_MODELS } from "@/core/agent/assistant/lib/pinnedModels";

/** One build of a model, for one kind of GPU. */
export interface ModelVariant {
  /** WebLLM's id for this build. */
  modelId: string;
  /** Built for 16-bit shaders, which need the GPU's `shader-f16` feature. */
  shaderF16: boolean;
  /** The model's files, at a fixed commit. */
  model: string;
  /** The WebGPU library, at a fixed commit. */
  modelLib: string;
  /** Subresource-integrity hashes WebLLM verifies, by artefact. */
  integrity: { config: string; modelLib: string; tokenizer: Readonly<Record<string, string>> };
  /** Everything the first load downloads, in bytes. */
  downloadBytes: number;
  /** Video memory it needs, by WebLLM's measure. */
  vramMB: number;
  /** WebLLM's chat options for this build, such as the context window. */
  overrides: Readonly<Record<string, number>>;
}

export interface AssistantModel {
  id: string;
  label: string;
  licence: string;
  /** The upstream model card. */
  card: string;
  variants: { f16: ModelVariant; f32: ModelVariant };
}

export const ASSISTANT_MODELS = PINNED_MODELS;

/**
 * The model the picker offers first: the smallest that passes the
 * evaluation in `eval/`. Until that has run, the smallest the plan expects
 * to pass.
 */
export const DEFAULT_MODEL_ID = "qwen3-1.7b";

/** Where the files come from, for the picker to name before anything downloads. */
export const MODEL_HOSTS = ["huggingface.co", "raw.githubusercontent.com"] as const;

export function findModel(id: string): AssistantModel | undefined {
  return ASSISTANT_MODELS.find((model) => model.id === id);
}

/** The model a build with this WebLLM id belongs to, if it is one of ours. */
export function modelOf(modelId: string): AssistantModel | undefined {
  return ASSISTANT_MODELS.find(({ variants }) => variants.f16.modelId === modelId || variants.f32.modelId === modelId);
}

/** The build with this WebLLM id, if it is one of ours. */
export function findVariant(modelId: string): ModelVariant | undefined {
  const model = modelOf(modelId);
  return model && (model.variants.f16.modelId === modelId ? model.variants.f16 : model.variants.f32);
}

/** The build this GPU runs: 16-bit shaders where it has them, which are smaller and faster. */
export function variantFor(model: AssistantModel, shaderF16: boolean): ModelVariant {
  return shaderF16 ? model.variants.f16 : model.variants.f32;
}
