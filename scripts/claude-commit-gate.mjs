#!/usr/bin/env node
/**
 * Claude Code PreToolUse gate for `git commit`.
 *
 * Wired from .claude/settings.json. The hook's `if: "Bash(git commit*)"`
 * already narrows it to commit commands; this script re-checks the command it
 * receives on stdin so it behaves the same on a Claude Code version without
 * `if` support, then runs typecheck, lint and the agent-surfaces test. Exit code 2 is the only code
 * that blocks the tool call, so a failure exits 2 with the reason on stderr.
 *
 * Run by hand with no stdin to exercise the checks directly.
 */

import { spawnSync } from "node:child_process";

let input = "";
if (!process.stdin.isTTY) {
  for await (const chunk of process.stdin) input += chunk;
}

let command = "";
if (input.trim()) {
  try {
    command = JSON.parse(input)?.tool_input?.command ?? "";
  } catch {
    console.error("commit gate: stdin was not a hook payload; running the checks anyway");
    command = "git commit";
  }
  if (!/\bgit\s+commit\b/.test(command)) {
    process.exit(0);
  }
}

// agentSurfaces: every tool route serves AI agents (CLAUDE.md "Agent interface").
// It is the one rule typecheck and lint cannot see, and it runs in seconds.
const checks = [
  ["npm", ["run", "typecheck"]],
  ["npm", ["run", "lint"]],
  ["npx", ["jest", "src/app/__tests__/agentSurfaces.test.ts"]],
];

for (const [command, args] of checks) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    console.error(`commit gate: \`${[command, ...args].join(" ")}\` failed; fix it before committing.`);
    process.exit(2);
  }
}
