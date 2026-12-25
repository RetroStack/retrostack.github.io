/**
 * Measures the on-device assistant: every task in `evalTasks.ts`, run N
 * times per model, through the real panel, in a real browser on this
 * machine's GPU. It runs against the static export the site deploys, so the
 * page's Content Security Policy applies, and every violation it reports is
 * written up.
 *
 * Each model is downloaded once. The browser profile in
 * .cache/assistant-eval/ keeps it between runs. Results go to
 * docs/assistant-eval.md, with the raw numbers in
 * .cache/assistant-eval/results.json.
 *
 * Needs an installed Google Chrome: Playwright's own Chromium has no GPU
 * adapter when headless.
 *
 * Usage: npm run build && npm run assistant:eval -- [--models id,id] [--runs N] [--tasks id,id] [--headed]
 */

import { createServer, type Server } from "node:http";
import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium, type Page } from "@playwright/test";
import { ASSISTANT_MODELS } from "@/core/agent/assistant/lib/models";
import { formatReport, summarise, type EvalMeta, type TaskResult } from "./evalReport";
import { EVAL_TASKS, type AgentCallResult, type EvalContext, type EvalTask } from "./evalTasks";
import { runMain } from "../lib/cli";
import { evalPlan, settleCheck } from "./evalRun";

const ROOT = process.cwd();
const CACHE = join(ROOT, ".cache", "assistant-eval");
/** A copy of out/, so a build during a long evaluation does not change the pages under it. */
const EXPORT = join(CACHE, "export");
const POLYFILL = join(ROOT, "node_modules", "@mcp-b", "webmcp-polyfill", "dist", "index.iife.js");
const PORT = 4317;
/** This machine only: the export holds the gitignored ROMs, and nothing else on the network has any business with it. */
const HOST = "127.0.0.1";
const BASE = `http://${HOST}:${PORT}`;
const TURN_TIMEOUT_MS = 5 * 60_000;
const LOAD_TIMEOUT_MS = 60 * 60_000;

const { values: options } = parseArgs({
  options: {
    models: { type: "string", default: ASSISTANT_MODELS.map((model) => model.id).join(",") },
    runs: { type: "string", default: "3" },
    tasks: { type: "string" },
    headed: { type: "boolean", default: false },
  },
});

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".webmanifest": "application/manifest+json",
};

/** The export, served as GitHub Pages serves it: files as they are, no headers of our own. */
function serveExport(): Promise<Server> {
  const server = createServer(async (request, response) => {
    const path = resolve(EXPORT, `.${decodeURIComponent(new URL(request.url ?? "/", BASE).pathname)}`);
    // Inside the export, by how the path relates to it. A prefix test also lets `<export>-other/` through.
    const inside = relative(EXPORT, path);
    if (inside.startsWith("..") || isAbsolute(inside)) return void response.writeHead(403).end();
    const directory = await stat(path).then((entry) => entry.isDirectory()).catch(() => false);
    for (const file of directory ? [join(path, "index.html")] : [path, `${path}.html`]) {
      const body = await readFile(file).catch(() => null);
      if (body) return void response.writeHead(200, { "Content-Type": MIME[extname(file)] ?? "application/octet-stream" }).end(body);
    }
    response.writeHead(404, { "Content-Type": MIME[".html"] }).end(await readFile(join(EXPORT, "404.html")).catch(() => "Not found"));
  });
  return new Promise((ready) => server.listen(PORT, HOST, () => ready(server)));
}

/** Call an agent tool through WebMCP, as a browser agent would. */
function callTool(page: Page, name: string, input: Record<string, unknown> = {}): Promise<AgentCallResult> {
  return page.evaluate(
    async ([toolName, args]) => {
      const context = (document as unknown as { modelContext: { getTools(): Promise<{ name: string }[]>; executeTool(tool: { name: string }, input: string): Promise<string | null> } })
        .modelContext;
      const tool = (await context.getTools()).find((candidate) => candidate.name === toolName);
      if (!tool) return { ok: false, error: { code: "unknown-tool", message: `No tool ${toolName} on this page` } };
      const text = await context.executeTool(tool, JSON.stringify(args));
      return text === null ? { ok: false } : JSON.parse(text);
    },
    [name, input] as const,
  );
}

/** The agent dialog asking about a call, if one is open; modal, unlike the assistant's own panel. */
const question = (page: Page) => page.locator('[role="dialog"][aria-modal="true"]').filter({ hasText: " asks" });

type Answer = "accept" | "decline";

/**
 * Answer every question that comes up until `work` settles: the evaluation's
 * stand-in for the user. `answer` decides by the tool asking, which the
 * dialog names; `asked` collects each question and its answer.
 */
async function answering<T>(page: Page, work: Promise<T>, answer: Answer | ((tool: string) => Answer), asked: { tool: string; answer: Answer }[] = []): Promise<T> {
  let settled = false;
  void work.finally(() => (settled = true)).catch(() => undefined);
  while (!settled) {
    const dialog = question(page);
    if (await dialog.count()) {
      const tool = (await dialog.locator("code").first().textContent().catch(() => null)) ?? "";
      const given = typeof answer === "function" ? answer(tool) : answer;
      const button = given === "accept" ? dialog.getByRole("button").filter({ hasNotText: "Cancel" }).last() : dialog.getByRole("button", { name: "Cancel" });
      while (!(await button.isEnabled().catch(() => true))) await page.waitForTimeout(100);
      await button.click().catch(() => undefined);
      asked.push({ tool, answer: given });
    }
    await page.waitForTimeout(250);
  }
  return work;
}

async function waitForTools(page: Page, names: string[], timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const registered = await page
      .evaluate(async () => ((await (document as unknown as { modelContext?: { getTools(): Promise<{ name: string }[]> } }).modelContext?.getTools()) ?? []).map((tool) => tool.name))
      .catch((): string[] => []);
    if (names.every((name) => registered.includes(name))) return;
    await page.waitForTimeout(250);
  }
  throw new Error(`Timed out waiting for ${names.join(", ")}`);
}

const path = (page: Page) => new URL(page.url()).pathname.replace(/\/$/, "") || "/";

async function goTo(page: Page, route: string): Promise<void> {
  if (path(page) === route.replace(/\/$/, "")) return;
  // Through the site's own navigation, so the loaded model survives it; unsaved work asks first.
  const arrived = await answering(page, callTool(page, "site_navigate", { route }), "accept");
  if (!arrived.ok) throw new Error(`Could not open ${route}: ${arrived.error?.message}`);
  // WebMCP lists a page's tools a moment after the registry has them.
  await waitForTools(page, (arrived.result as { tools: string[] }).tools);
}

/** The assistant's panel: the page has buttons of its own, such as the editor's Stop. */
const panel = (page: Page) => page.getByRole("dialog", { name: "Assistant" });

async function loadModel(page: Page, modelId: string): Promise<number> {
  await page.goto(`${BASE}/`);
  await page.evaluate((id) => localStorage.setItem("retrostack-assistant-model", id), modelId);
  await page.reload();
  await page.getByRole("button", { name: "Assistant" }).click();
  const started = Date.now();
  await panel(page).getByRole("button", { name: /^(Start|Download and start)$/ }).click();
  const textbox = panel(page).getByRole("textbox", { name: "Message the assistant" });
  // Inside the panel: Next.js's route announcer is an alert too.
  const alert = panel(page).getByRole("alert");
  const progress = setInterval(async () => {
    const value = await panel(page).getByRole("progressbar").getAttribute("aria-valuenow").catch(() => null);
    if (value) console.log(`  ${modelId}: ${value}%`);
  }, 30_000);
  try {
    await Promise.race([textbox.waitFor({ timeout: LOAD_TIMEOUT_MS }), alert.waitFor({ timeout: LOAD_TIMEOUT_MS })]);
  } finally {
    clearInterval(progress);
  }
  if (!(await textbox.isVisible())) throw new Error((await alert.textContent()) ?? "The panel showed an error");
  return (Date.now() - started) / 1000;
}

interface Turn {
  reply: string;
  calls: { tool: string; input: unknown }[];
  asked: { tool: string; answer: Answer }[];
  error?: string;
}

async function runTurn(page: Page, prompt: string, confirms: Record<string, Answer>): Promise<Turn> {
  const newConversation = panel(page).getByRole("button", { name: "New conversation" });
  if (await newConversation.isVisible()) await newConversation.click();
  const textbox = panel(page).getByRole("textbox", { name: "Message the assistant" });
  await textbox.fill(prompt);
  await textbox.press("Enter");

  const stop = panel(page).getByRole("button", { name: "Stop" });
  await stop.waitFor({ timeout: 10_000 }).catch(() => undefined);
  let error: string | undefined;
  const finished = stop.waitFor({ state: "detached", timeout: TURN_TIMEOUT_MS }).catch(async (reason: Error) => {
    error = reason.name === "TimeoutError" ? "timed out" : reason.message.split("\n")[0];
    await stop.click().catch(() => undefined);
  });
  // A tool the task does not call for is declined: the visitor never asked for it.
  const asked: Turn["asked"] = [];
  await answering(page, finished, (tool) => confirms[tool] ?? "decline", asked);

  const items = await page.locator('[role="log"] [data-kind]').evaluateAll((nodes) =>
    nodes.map((node) => ({ kind: node.getAttribute("data-kind"), tool: node.getAttribute("data-tool"), input: node.getAttribute("data-input"), text: node.textContent ?? "" })),
  );
  const replies = items.filter((item) => item.kind === "reply");
  const failure = items.filter((item) => item.kind === "notice").at(-1)?.text;
  return {
    reply: (replies.at(-1)?.text ?? "").replace("▍", "").trim(),
    calls: items.filter((item) => item.kind === "call").map((item) => ({ tool: item.tool ?? "", input: item.input ? JSON.parse(item.input) : null })),
    asked,
    error: error ?? (failure && failure !== "Stopped." ? failure : undefined),
  };
}

async function runTask(page: Page, task: EvalTask, model: string, run: number): Promise<TaskResult> {
  const context: EvalContext = {
    run,
    call: (tool, input) => answering(page, callTool(page, tool, input), "accept"),
    waitForTools: (names) => waitForTools(page, names),
  };
  await goTo(page, task.route);
  const setup = (await task.setup?.(context)) ?? [];
  if (setup.length) await page.waitForTimeout(500);
  await page.evaluate(() => (window as unknown as { __evalSteps: unknown[] }).__evalSteps.splice(0));
  const started = Date.now();
  const turn = await runTurn(page, task.prompt(run), task.confirms ?? {});
  const seconds = (Date.now() - started) / 1000;
  const steps = await page.evaluate(() => (window as unknown as { __evalSteps: TaskResult["steps"] }).__evalSteps).catch(() => []);
  const unasked = turn.asked.filter((question) => !(question.tool in (task.confirms ?? {}))).map((question) => question.tool);
  // A check that throws is the evaluation's failure, not the model's: its error says so.
  const checked = await settleCheck(() => task.check({ ...context, route: path(page), reply: turn.reply, calls: turn.calls, setup }));
  const error =
    [turn.error ?? (unasked.length ? `asked to confirm ${unasked.join(", ")}, which the task does not call for` : undefined), checked.error].filter(Boolean).join("; ") || undefined;
  const passed = checked.passed && unasked.length === 0;
  const tools = turn.calls.map((call) => call.tool);
  if (!passed) await page.screenshot({ path: join(CACHE, `${model}-${task.id}-${run}.png`) }).catch(() => undefined);
  const shownCalls = turn.calls.map((call) => `${call.tool} ${JSON.stringify(call.input)}`.slice(0, 100));
  console.log(`  ${passed ? "pass" : "FAIL"} ${task.id} (run ${run}, ${seconds.toFixed(1)} s, [${shownCalls.join("; ")}])${error ? `: ${error}` : ""} ${JSON.stringify(turn.reply.slice(0, 120))}`);
  return {
    model,
    task: task.id,
    run,
    passed,
    seconds,
    calls: turn.calls.length,
    error,
    reply: turn.reply,
    tools,
    inputs: turn.calls.map((call) => call.input),
    asked: turn.asked,
    steps,
  };
}

async function main(): Promise<void> {
  // Before anything is copied or launched: an option that cannot be used ends the run here.
  const { models, runs, tasks: only } = evalPlan(options, EVAL_TASKS.map((task) => task.id));
  const tasks = only ? EVAL_TASKS.filter((task) => only.includes(task.id)) : EVAL_TASKS;
  await stat(join(ROOT, "out", "index.html")).catch(() => {
    throw new Error("No static export in out/. Run npm run build first.");
  });
  await mkdir(CACHE, { recursive: true });
  await rm(EXPORT, { recursive: true, force: true });
  await cp(join(ROOT, "out"), EXPORT, { recursive: true });

  const server = await serveExport();
  // Service workers blocked: the profile's would serve the last build's pages from its cache.
  const context = await chromium.launchPersistentContext(join(CACHE, "profile"), {
    channel: "chrome",
    headless: !options.headed,
    viewport: { width: 1440, height: 900 },
    serviceWorkers: "block",
  });
  await context.addInitScript({ path: POLYFILL });
  // Every answer the model's worker sends, so a failure can be read step by step.
  await context.addInitScript(() => {
    const steps: { prompt: number; completion: number; text: string }[] = [];
    (window as unknown as { __evalSteps: typeof steps }).__evalSteps = steps;
    const Original = window.Worker;
    window.Worker = class extends Original {
      constructor(url: string | URL, workerOptions?: WorkerOptions) {
        super(url, workerOptions);
        this.addEventListener("message", (event: MessageEvent) => {
          const result = event.data?.type === "done" ? event.data.result : null;
          if (result && typeof result === "object" && "promptTokens" in result) {
            steps.push({ prompt: result.promptTokens, completion: result.completionTokens, text: String(result.text).slice(0, 160) });
          }
        });
      }
    };
  });
  await context.addInitScript(() => {
    localStorage.setItem("retrostack-owner-mode", "true");
    localStorage.setItem("retrostack-assistant-webdriver", "true");
    document.addEventListener("securitypolicyviolation", (event) => console.warn(`[csp] ${event.violatedDirective} blocked ${event.blockedURI}`));
  });
  const page = context.pages()[0] ?? (await context.newPage());
  // A service worker registered by an earlier run would still serve that build's pages; the models' caches stay.
  await page.goto(`${BASE}/`);
  await page.evaluate(async () => {
    for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister();
    for (const name of await caches.keys()) if (!name.startsWith("webllm/")) await caches.delete(name);
  });
  const cspViolations: string[] = [];
  page.on("console", (message) => {
    if (/^\[csp\]|Content Security Policy/.test(message.text())) cspViolations.push(message.text());
  });

  const results: TaskResult[] = [];
  const loadSeconds: Record<string, number> = {};
  const loadErrors: Record<string, string> = {};
  // Written after every model too: a run of every model takes hours.
  const save = async () => {
    const gpu = await page
      .evaluate(async () => {
        const adapter = await (navigator as unknown as { gpu?: { requestAdapter(): Promise<{ info?: { vendor: string; architecture: string } } | null> } }).gpu?.requestAdapter();
        return adapter?.info ? `${adapter.info.vendor} ${adapter.info.architecture}` : "none";
      })
      .catch(() => "unknown");
    const meta: EvalMeta = {
      date: new Date().toISOString().slice(0, 10),
      machine: cpus()[0]?.model ?? "unknown",
      gpu,
      browser: (await page.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] ?? navigator.userAgent).catch(() => "unknown")).replace("/", " "),
      webllm: JSON.parse(await readFile(join(ROOT, "node_modules/@mlc-ai/web-llm/package.json"), "utf8")).version,
      runs,
      loadSeconds,
      loadErrors,
      cspViolations,
    };
    await writeFile(join(CACHE, "results.json"), JSON.stringify({ meta, results }, null, 2));
    if (results.length) await writeFile(join(ROOT, "docs", "assistant-eval.md"), formatReport(meta, results, ASSISTANT_MODELS.map((model) => model.id)));
  };
  try {
    for (const model of models) {
      console.log(`${model}: loading`);
      try {
        loadSeconds[model] = await loadModel(page, model);
      } catch (error) {
        // A model too big for this GPU should not cost the models after it.
        loadErrors[model] = (error as Error).message.split("\n")[0];
        console.log(`${model}: did not load: ${loadErrors[model]}`);
        continue;
      }
      console.log(`${model}: loaded in ${loadSeconds[model].toFixed(0)} s`);
      for (let run = 1; run <= runs; run++) {
        for (const task of tasks) {
          results.push(
            await runTask(page, task, model, run).catch((error: Error) => {
              const message = error.message.split("\n")[0];
              console.log(`  FAIL ${task.id} (run ${run}): ${message}`);
              return { model, task: task.id, run, passed: false, seconds: 0, calls: 0, error: message };
            }),
          );
          // A turn that loses the model costs that turn, not every turn after it.
          if (!(await panel(page).getByRole("textbox", { name: "Message the assistant" }).isVisible().catch(() => false))) {
            const shown = (await panel(page).getByRole("alert").textContent().catch(() => null)) ?? "no message";
            console.log(`  ${model}: the panel lost the model (${shown}); loading it again`);
            await loadModel(page, model);
          }
        }
      }
      console.log(summarise(results).find((summary) => summary.model === model));
      await save();
    }
  } finally {
    await save();
    await context.close();
    server.close();
  }
}

void runMain("assistant:eval", main);
