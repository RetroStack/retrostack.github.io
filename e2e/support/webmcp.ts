import { join } from "node:path";
import type { Page } from "@playwright/test";

/**
 * WebMCP in the test browser, and an agent's side of it.
 *
 * The site registers its tools wherever the browser offers WebMCP. Playwright's
 * browsers do not, so `installWebMcp` loads `@mcp-b/webmcp-polyfill` (a
 * devDependency, never shipped) before the page's own scripts. It implements
 * the draft's `document.modelContext`, so the app registers through the same
 * path it takes in Chrome. The helpers then act as an agent would: they list
 * what is registered and call a tool through Chromium's `executeTool`, which
 * takes its input as JSON text and returns the result as JSON text.
 */

const POLYFILL = join(process.cwd(), "node_modules", "@mcp-b", "webmcp-polyfill", "dist", "index.iife.js");

export interface AgentCallResult {
  ok: boolean;
  result?: unknown;
  error?: { code: string; message: string };
}

/** Give the next page loads a WebMCP the app can register with. */
export async function installWebMcp(page: Page): Promise<void> {
  await page.addInitScript({ path: POLYFILL });
}

/** The names of the tools registered right now, sorted. */
export async function listAgentTools(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const context = (document as unknown as { modelContext: { getTools(): Promise<{ name: string }[]> } }).modelContext;
    return (await context.getTools()).map((tool) => tool.name).sort();
  });
}

/** Call a registered tool as an agent does, returning the site's result. */
export async function callAgentTool(page: Page, name: string, input: Record<string, unknown> = {}): Promise<AgentCallResult> {
  return page.evaluate(
    async ([toolName, args]) => {
      const context = (
        document as unknown as {
          modelContext: {
            getTools(): Promise<{ name: string }[]>;
            executeTool(tool: { name: string }, input: string): Promise<string | null>;
          };
        }
      ).modelContext;
      const tool = (await context.getTools()).find((candidate) => candidate.name === toolName);
      if (!tool) throw new Error(`No agent tool named ${toolName}`);
      const text = await context.executeTool(tool, JSON.stringify(args));
      return text === null ? { ok: false } : JSON.parse(text);
    },
    [name, input] as const,
  );
}

/** Wait until the registered tools include every name given. */
export async function waitForAgentTools(page: Page, names: readonly string[], timeout = 15_000): Promise<void> {
  await page.waitForFunction(
    async (wanted) => {
      const context = (document as unknown as { modelContext?: { getTools(): Promise<{ name: string }[]> } }).modelContext;
      if (!context) return false;
      const have = new Set((await context.getTools()).map((tool) => tool.name));
      return wanted.every((name) => have.has(name));
    },
    names,
    { timeout },
  );
}
