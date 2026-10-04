/**
 * What the assistant's evaluation found, summarised and written up.
 *
 * Pure, so the verdict it reaches can be tested: the default model is the
 * smallest that completes at least 80% of its tasks, and the assistant is
 * offered to every visitor only once one does.
 */

export const PASS_RATE = 0.8;

export interface TaskResult {
  model: string;
  task: string;
  run: number;
  passed: boolean;
  /** From sending the message to the end of the turn. */
  seconds: number;
  /** Tool calls the assistant made. */
  calls: number;
  /** Why the turn did not finish normally, if it did not. */
  error?: string;
  /** What the assistant said, and the tools it called, for reading failures. */
  reply?: string;
  tools?: string[];
  /** Each call's input, beside `tools`. */
  inputs?: unknown[];
  /** Destructive tools that asked to be confirmed, and how they were answered. */
  asked?: { tool: string; answer: "accept" | "decline" }[];
  /** Each step the model took: tokens read and written, and the start of its answer. */
  steps?: { prompt: number; completion: number; text: string }[];
}

export interface EvalMeta {
  date: string;
  machine: string;
  gpu: string;
  browser: string;
  webllm: string;
  runs: number;
  /** Seconds to load each model from the cache, or to download it. */
  loadSeconds: Record<string, number>;
  /** Why a model would not load, by model. It has no results. */
  loadErrors: Record<string, string>;
  /** Content Security Policy violations the pages reported. */
  cspViolations: string[];
}

export interface ModelSummary {
  model: string;
  passed: number;
  total: number;
  rate: number;
  medianSeconds: number;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Each model's results, in the order the models were measured. */
export function summarise(results: readonly TaskResult[]): ModelSummary[] {
  const models = [...new Set(results.map((result) => result.model))];
  return models.map((model) => {
    const own = results.filter((result) => result.model === model);
    const passed = own.filter((result) => result.passed).length;
    return { model, passed, total: own.length, rate: own.length ? passed / own.length : 0, medianSeconds: median(own.map((result) => result.seconds)) };
  });
}

/** The first model, in the order given, that passes the bar; null if none does. */
export function chooseDefault(summaries: readonly ModelSummary[], order: readonly string[]): string | null {
  return order.find((model) => (summaries.find((summary) => summary.model === model)?.rate ?? 0) >= PASS_RATE) ?? null;
}

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

export function formatReport(meta: EvalMeta, results: readonly TaskResult[], order: readonly string[]): string {
  const summaries = summarise(results);
  const chosen = chooseDefault(summaries, order);
  const tasks = [...new Set(results.map((result) => result.task))];
  const models = summaries.map((summary) => summary.model);
  const cell = (model: string, task: string) => {
    const own = results.filter((result) => result.model === model && result.task === task);
    return `${own.filter((result) => result.passed).length}/${own.length}`;
  };
  const failures = results.filter((result) => !result.passed && result.error);

  return [
    "# Assistant evaluation",
    "",
    "Written by `npm run assistant:eval` (`scripts/assistant/eval.ts`); do not edit by hand.",
    "",
    `- **Date:** ${meta.date}`,
    `- **Machine:** ${meta.machine}`,
    `- **GPU:** ${meta.gpu}`,
    `- **Browser:** ${meta.browser}`,
    `- **WebLLM:** ${meta.webllm}`,
    `- **Runs per task:** ${meta.runs}`,
    `- **Content Security Policy violations:** ${meta.cspViolations.length === 0 ? "none" : meta.cspViolations.length}`,
    "",
    "## By model",
    "",
    "| Model | Passed | Rate | Median turn | Load |",
    "| --- | --- | --- | --- | --- |",
    ...summaries.map(
      (summary) =>
        `| ${summary.model} | ${summary.passed}/${summary.total} | ${percent(summary.rate)} | ${summary.medianSeconds.toFixed(1)} s | ${(meta.loadSeconds[summary.model] ?? 0).toFixed(0)} s |`,
    ),
    "",
    `**Verdict:** ${
      chosen
        ? `${chosen} is the smallest model that completes at least ${percent(PASS_RATE)} of its tasks.`
        : `no model completes ${percent(PASS_RATE)} of its tasks, so the assistant stays in owner mode.`
    }`,
    ...(Object.keys(meta.loadErrors).length
      ? ["", "## Models that did not load", "", ...Object.entries(meta.loadErrors).map(([model, error]) => `- ${model}: ${error}`)]
      : []),
    "",
    "## By task",
    "",
    `| Task | ${models.join(" | ")} |`,
    `| --- | ${models.map(() => "---").join(" | ")} |`,
    ...tasks.map((task) => `| ${task} | ${models.map((model) => cell(model, task)).join(" | ")} |`),
    ...(failures.length
      ? ["", "## Turns that did not finish", "", ...failures.map((result) => `- ${result.model}, ${result.task}, run ${result.run}: ${result.error}`)]
      : []),
    ...(meta.cspViolations.length ? ["", "## CSP violations", "", ...meta.cspViolations.map((violation) => `- ${violation}`)] : []),
    "",
  ].join("\n");
}
