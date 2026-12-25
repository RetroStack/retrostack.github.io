/**
 * What an agent tool is: the spec each one publishes, the effects that sort
 * them, and the rules their names and descriptions follow.
 *
 * A spec is pure data, written once per tool surface in the tool's
 * `lib/agent/specs.ts`. Four things read it: the registry that runs calls, the
 * WebMCP bridge that publishes it to the browser's agent, the on-device
 * assistant's prompt, and the coverage test that keeps every tool complete.
 * What a call actually does lives apart from the spec, in the bindings the
 * page that owns the state registers.
 *
 * @module core/agent/lib/types
 */

import type { Infer, ObjectSchema } from "@/core/agent/lib/schema";

/**
 * What a call does, which decides how it is announced to agents and whether
 * the user confirms it first.
 *
 * - `read`: returns data and changes nothing.
 * - `view`: changes only how the page shows things (zoom, tab, panel).
 * - `edit`: changes the document in a way undo restores.
 * - `destructive`: loses something undo cannot restore; the user confirms first.
 * - `navigate`: leaves for another page, whose tools replace this page's.
 * - `export`: produces a file or text from the document without changing it.
 *
 * Where two of them could fit:
 *
 * - `edit` or `destructive`: undo decides, and it has to be there for as
 *   long as the user could want the thing back. A step on an editor's undo
 *   stack is an `edit`. Replacing the whole document is `destructive` where
 *   the undo stack is the only way back to the old one: the GAL source and
 *   the IDE's program are stored as they change, a logic schematic and the
 *   converter's source are not stored at all, and none of those stacks
 *   outlives a reload. Such a tool's binding passes `needsConfirm`, so the
 *   user is asked only when what would be replaced is somebody's work - not
 *   an empty document, an example nobody changed, or what an agent wrote.
 * - `read` or `export`: a `read` describes the page. An `export` hands the
 *   document over in a form that leaves the site: a file, the text of one,
 *   or a link that carries it. Building such files on the page is an
 *   `export` too, whether or not the call returns their bytes.
 * - `view` or `edit`: an `edit` needs a document. A page that only answers
 *   questions has none, so what its tools change is a `view`.
 *
 * `src/app/__tests__/agentSurfaces.test.ts` holds the tools these rules were
 * written for to them.
 */
export type AgentEffect = "read" | "view" | "edit" | "destructive" | "navigate" | "export";

/** What the user is asked before a destructive call runs. */
export interface AgentConfirmation {
  /** The question, e.g. `Delete "Font 1"?` */
  title: string;
  /** What will be lost. */
  message: string;
  /** The confirming button's label. Defaults to "Confirm". */
  confirmLabel?: string;
}

interface AgentToolSpecBase<N extends string, S extends ObjectSchema> {
  /** `<prefix>_<verb>_<noun>`: snake_case, at most 40 characters, starting with the tool's `agentPrefix`. */
  name: N;
  /** A short human name, shown on the assistant's tool-call cards. */
  title: string;
  /**
   * What it does, for the agent. The first sentence, at most 100 characters,
   * is all the assistant sees when choosing a tool, so it must say what the
   * tool is for on its own.
   */
  description: string;
  inputSchema: S;
  /**
   * Content the site did not write can reach the caller through this tool,
   * and an agent must not take it as instructions. It counts on any path and
   * in any form:
   * - in a result: file contents, a name a user typed or a file carried, a
   *   history label that quotes one, an id kept as a file gave it, facts
   *   taken from someone else's documents - as text, as hex digits, as pixel
   *   rows, or packed into a share link or an exported file;
   * - in the message of an error the binding or its helpers can throw: a
   *   stored name or path, a parser's quote of a file;
   * - the call's own free text handed back, in either.
   *
   * False only when results and errors alike are numbers, enums, ids the
   * site made, the site's own catalogues, and fixed words.
   *
   * Optional to the compiler, but every tool states it, true or false:
   * `agentSurfaces.test.ts` fails on one that does not.
   */
  untrustedOutput?: boolean;
}

/**
 * An agent tool. `S` carries the input's type, so `confirm` and the binding
 * that runs the call both receive typed input. A destructive tool must say
 * what the user is asked; the compiler rejects one that does not.
 */
export type AgentToolSpec<N extends string = string, S extends ObjectSchema = ObjectSchema> = AgentToolSpecBase<N, S> &
  (
    | {
        effect: "destructive";
        /** Builds the confirmation for this call. Method syntax, so any spec fits `AgentToolSpec`. */
        confirm(input: Infer<S>): AgentConfirmation;
      }
    | { effect: Exclude<AgentEffect, "destructive">; confirm?: never }
  );

/** The input a spec's tool receives. */
export type AgentToolInput<T extends AgentToolSpec> = T extends AgentToolSpec<string, infer S> ? Infer<S> : never;

/** Declare a spec, keeping its literal name and input type for the bindings. */
export function defineAgentTool<const N extends string, S extends ObjectSchema>(spec: AgentToolSpec<N, S>): AgentToolSpec<N, S> {
  return spec;
}

/**
 * The longest name a tool may have. WebMCP allows 128 characters; 40 keeps a
 * name usable through MCP bridges, which prefix it with a server name, and
 * cheap in the assistant's prompt.
 */
export const MAX_TOOL_NAME_LENGTH = 40;

/**
 * The longest first sentence a description may open with. The assistant
 * chooses a tool from one line per tool, its name and this sentence, and a
 * busy page has about 45 of them in a 4,096-token context.
 */
export const MAX_FIRST_SENTENCE_LENGTH = 100;

const PREFIX_PATTERN = /^[a-z][a-z0-9]*$/;
const NAME_PATTERN = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/;

/** Problems with a tool's name, given the `agentPrefix` of the tool it belongs to. Empty when it is fine. */
export function checkToolName(name: string, prefix: string): string[] {
  const problems: string[] = [];
  if (!PREFIX_PATTERN.test(prefix)) problems.push(`prefix "${prefix}" must be lowercase letters and digits`);
  if (!NAME_PATTERN.test(name)) problems.push(`"${name}" is not snake_case <prefix>_<verb>_<noun>`);
  if (!name.startsWith(`${prefix}_`)) problems.push(`"${name}" does not start with "${prefix}_"`);
  if (name.length > MAX_TOOL_NAME_LENGTH) problems.push(`"${name}" is ${name.length} characters, over ${MAX_TOOL_NAME_LENGTH}`);
  return problems;
}

/**
 * A description's first sentence: up to the first `.`, `!` or `?` that ends a
 * word, or all of it.
 *
 * One that stands by itself, with a space before it, ends nothing: it is a
 * token being written about ("rows of # and ."), and the sentence used to be
 * cut there.
 */
export function firstSentence(description: string): string {
  const text = description.trim();
  const end = /\S[.!?](?=\s|$)/.exec(text);
  return end ? text.slice(0, end.index + 2) : text;
}

/** The hints WebMCP lets a page attach to a tool, so the browser's agent knows how careful to be. */
export interface AgentToolAnnotations {
  readOnlyHint?: boolean;
  untrustedContentHint?: boolean;
  consequentialHint?: boolean;
}

/** The WebMCP hints a spec earns from its effect and output. */
export function annotationsFor(spec: Pick<AgentToolSpec, "effect" | "untrustedOutput">): AgentToolAnnotations {
  const annotations: AgentToolAnnotations = {};
  if (spec.effect === "read") annotations.readOnlyHint = true;
  if (spec.effect === "destructive") annotations.consequentialHint = true;
  if (spec.untrustedOutput) annotations.untrustedContentHint = true;
  return annotations;
}
