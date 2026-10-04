/**
 * The assistant's model worker: the one module that imports WebLLM.
 *
 * Deliberately thin: everything it does lives in `LlmSession`, which is
 * testable without a worker. This file binds that session to WebLLM's engine,
 * to its cache, and to the worker's port.
 *
 * The page's Content Security Policy does not reach here. A worker takes its
 * policy from its own response headers, and GitHub Pages sends none. That is
 * why the model can download from Hugging Face and GitHub while the page
 * itself connects only to its own origin.
 */

import { deleteModelAllInfoInCache, hasModelInCache, MLCEngine, type AppConfig } from "@mlc-ai/web-llm";
import { ASSISTANT_MODELS, findVariant } from "@/core/agent/assistant/lib/models";
import type { LlmCommand } from "@/core/agent/assistant/lib/protocol";
import { LlmSession } from "@/core/agent/assistant/worker/llmSession";

const appConfig: AppConfig = {
  model_list: ASSISTANT_MODELS.flatMap((model) => [model.variants.f16, model.variants.f32]).map((variant) => ({
    model: variant.model,
    model_id: variant.modelId,
    model_lib: variant.modelLib,
    vram_required_MB: variant.vramMB,
    overrides: variant.overrides,
    // Checked before the download, rather than failing on the GPU after it.
    required_features: variant.shaderF16 ? ["shader-f16"] : [],
    integrity: { config: variant.integrity.config, model_lib: variant.integrity.modelLib, tokenizer: { ...variant.integrity.tokenizer } },
  })),
};

const session = new LlmSession({
  engine: new MLCEngine({ appConfig, logLevel: "WARN" }),
  cache: {
    has: (modelId) => hasModelInCache(modelId, appConfig),
    remove: (modelId) => deleteModelAllInfoInCache(modelId, appConfig),
  },
  allows: (modelId) => findVariant(modelId) !== undefined,
  post: (event) => self.postMessage(event),
});

self.onmessage = (event: MessageEvent<LlmCommand>) => void session.handle(event.data);
