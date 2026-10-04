import { ASSISTANT_MODELS, findModel, findVariant, MODEL_HOSTS, variantFor } from "@/core/agent/assistant/lib/models";

const variants = ASSISTANT_MODELS.flatMap((model) => [model.variants.f16, model.variants.f32]);
const SRI = /^sha256-[A-Za-z0-9+/]{43}=$/;

describe("the assistant's models", () => {
  it("offers the five Apache-2.0 models, smallest download first", () => {
    expect(ASSISTANT_MODELS.map((model) => model.id)).toEqual(["qwen3-0.6b", "qwen3-1.7b", "qwen3.5-2b", "qwen3-4b", "qwen3.5-4b"]);
    expect(ASSISTANT_MODELS.every((model) => model.licence === "Apache-2.0")).toBe(true);
    const sizes = ASSISTANT_MODELS.map((model) => model.variants.f32.downloadBytes);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  });

  it("pins every model's files and library to a commit, not to a branch", () => {
    for (const variant of variants) {
      expect(variant.model).toMatch(/^https:\/\/huggingface\.co\/mlc-ai\/[\w.-]+\/resolve\/[0-9a-f]{40}\/$/);
      expect(variant.modelLib).toMatch(/^https:\/\/raw\.githubusercontent\.com\/mlc-ai\/binary-mlc-llm-libs\/[0-9a-f]{40}\/web-llm-models\//);
    }
  });

  it("gives WebLLM a hash for the config, the library and the tokenizer of every build", () => {
    for (const { integrity } of variants) {
      expect(integrity.config).toMatch(SRI);
      expect(integrity.modelLib).toMatch(SRI);
      expect(Object.values(integrity.tokenizer)).toEqual([expect.stringMatching(SRI)]);
    }
  });

  it("downloads only from the hosts the picker names", () => {
    for (const variant of variants) {
      expect(MODEL_HOSTS).toContain(new URL(variant.model).host);
      expect(MODEL_HOSTS).toContain(new URL(variant.modelLib).host);
    }
  });

  it("keeps every build within the 4K context the prompts are sized for", () => {
    expect(variants.every((variant) => variant.overrides.context_window_size === 4096)).toBe(true);
  });

  it("builds each model for 16-bit shaders and for 32-bit ones", () => {
    for (const model of ASSISTANT_MODELS) {
      expect(model.variants.f16).toMatchObject({ shaderF16: true, modelId: expect.stringContaining("q4f16") });
      expect(model.variants.f32).toMatchObject({ shaderF16: false, modelId: expect.stringContaining("q4f32") });
    }
  });
});

describe("finding a model", () => {
  it("finds a model by id and a build by WebLLM id", () => {
    expect(findModel("qwen3-1.7b")?.label).toBe("Qwen3 1.7B");
    expect(findVariant("Qwen3-1.7B-q4f32_1-MLC")?.shaderF16).toBe(false);
  });

  it("knows no model outside the list, even one WebLLM ships", () => {
    expect(findModel("llama-3")).toBeUndefined();
    expect(findVariant("Llama-3.1-8B-Instruct-q4f16_1-MLC")).toBeUndefined();
  });

  it("runs the 16-bit build only where the GPU has 16-bit shaders", () => {
    const [smallest] = ASSISTANT_MODELS;
    expect(variantFor(smallest, true).modelId).toBe("Qwen3-0.6B-q4f16_1-MLC");
    expect(variantFor(smallest, false).modelId).toBe("Qwen3-0.6B-q4f32_1-MLC");
  });
});
