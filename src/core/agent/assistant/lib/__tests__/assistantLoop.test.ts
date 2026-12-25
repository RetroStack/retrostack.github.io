import { CONTEXT_FULL_MESSAGE, MAX_CALLS, runTurn, type AssistantEnvironment, type TurnEvent } from "@/core/agent/assistant/lib/assistantLoop";
import { argumentsQuestion, CONTEXT_TOKENS, estimateTokens, replyQuestion, type TranscriptEntry } from "@/core/agent/assistant/lib/prompt";
import type { Completion, CompletionRequest } from "@/core/agent/assistant/lib/protocol";
import { scriptedModel, type ScriptEntry } from "@/core/agent/assistant/testing/scriptedModel";
import type { AgentResult } from "@/core/agent/lib/registry";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool, type AgentToolSpec } from "@/core/agent/lib/types";

const listSongs = defineAgentTool({
  name: "chiptune_list_songs",
  title: "List songs",
  description: "List the songs in the library.",
  inputSchema: s.object({}),
  effect: "read",
});
const openSong = defineAgentTool({
  name: "chiptune_go_to",
  title: "Open a page",
  description: "Open a song in the editor.",
  inputSchema: s.object({ id: s.string({ minLength: 1 }) }, { required: ["id"] }),
  effect: "navigate",
});
const deleteSong = defineAgentTool({
  name: "chiptune_delete_song",
  title: "Delete a song",
  description: "Delete a song for good.",
  inputSchema: s.object({ id: s.string({ minLength: 1 }) }, { required: ["id"] }),
  effect: "destructive",
  confirm: ({ id }) => ({ title: `Delete ${id}?`, message: "It cannot be undone." }),
});
const getSong = defineAgentTool({
  name: "chiptune_get_song",
  title: "Read the song",
  description: "Read the open song.",
  inputSchema: s.object({}),
  effect: "read",
});
const duplicateSong = defineAgentTool({
  name: "chiptune_duplicate_song",
  title: "Duplicate a song",
  description: "Copy a song in the library.",
  inputSchema: s.object({ id: s.string({ minLength: 1 }) }, { required: ["id"] }),
  effect: "edit",
});

const LIBRARY = "/tools/chiptune-studio";
const EDITOR = "/tools/chiptune-studio/edit";

interface Setup {
  script: ScriptEntry[];
  results?: Record<string, (input: unknown, signal: AbortSignal) => AgentResult | Promise<AgentResult>>;
  pages?: Record<string, AgentToolSpec[]>;
}

function setup({ script, results = {}, pages = { [LIBRARY]: [listSongs, openSong, deleteSong, duplicateSong], [EDITOR]: [getSong] } }: Setup) {
  const model = scriptedModel(script);
  let route = LIBRARY;
  const calls: { name: string; input: unknown }[] = [];
  const env: AssistantEnvironment = {
    complete: model.complete,
    tools: () => pages[route] ?? [],
    call: async (name, input, signal) => {
      calls.push({ name, input });
      return (await results[name]?.(input, signal)) ?? { ok: true, result: null };
    },
    route: () => route,
    whenReady: jest.fn(async (target: string) => {
      route = target.split("?")[0];
      return true;
    }),
  };
  const events: TurnEvent[] = [];
  const controller = new AbortController();
  const turn = (text: string, transcript: TranscriptEntry[] = []) =>
    runTurn(env, transcript, text, { signal: controller.signal, onEvent: (event) => events.push(event) });
  return { env, model, calls, events, controller, turn };
}

describe("runTurn", () => {
  it("replies without a tool when the model has nothing to do, streaming the reply", async () => {
    const { turn, calls, events } = setup({ script: [{ route: "reply" }, { reply: "Hello! What shall we make?" }] });

    const outcome = await turn("Hi");

    expect(outcome).toEqual({
      transcript: [
        { kind: "user", text: "Hi" },
        { kind: "reply", text: "Hello! What shall we make?", choice: '{"action":"reply"}', question: replyQuestion("Hi"), raw: "Hello! What shall we make?" },
      ],
    });
    expect(calls).toEqual([]);
    expect(events.filter((event) => event.type === "delta").map((event) => (event as { text: string }).text).join("")).toBe("Hello! What shall we make?");
  });

  it("takes the model's narration out of its reply, on screen and in the history", async () => {
    const raw = "Okay, let's see. The user wants a greeting. Hello! What shall we make?";
    const { turn, events } = setup({ script: [{ route: "reply" }, { reply: raw }] });

    const outcome = await turn("Hi");

    expect(events.at(-1)).toEqual({ type: "reply", text: "Hello! What shall we make?" });
    expect(outcome.transcript.at(-1)).toMatchObject({ kind: "reply", text: "Hello! What shall we make?", raw });
  });

  it("calls the tool the model chooses with the arguments it writes, then shows it the result", async () => {
    const { turn, calls, model } = setup({
      script: [{ route: "chiptune_list_songs" }, { arguments: {} }, { route: "reply" }, { reply: "You have one song, Duet." }],
      results: { chiptune_list_songs: () => ({ ok: true, result: { songs: [{ id: "s1", name: "Duet" }] } }) },
    });

    const { transcript } = await turn("What songs do I have?");

    expect(calls).toEqual([{ name: "chiptune_list_songs", input: {} }]);
    expect(transcript).toEqual([
      { kind: "user", text: "What songs do I have?" },
      {
        kind: "call",
        tool: "chiptune_list_songs",
        input: {},
        result: { ok: true, result: { songs: [{ id: "s1", name: "Duet" }] } },
        choice: '{"action":"chiptune_list_songs"}',
        question: argumentsQuestion(listSongs),
        answer: "{}",
        shown: expect.stringContaining('<data>\n{"songs":[{"id":"s1","name":"Duet"}]}\n</data>'),
      },
      {
        kind: "reply",
        text: "You have one song, Duet.",
        choice: '{"action":"reply"}',
        question: replyQuestion("What songs do I have?"),
        raw: "You have one song, Duet.",
      },
    ]);
    const secondRoute = model.requests.filter(({ step }) => step === "route")[1].request;
    expect(secondRoute.messages.at(-1)?.content).toContain('<data>\n{"songs":[{"id":"s1","name":"Duet"}]}\n</data>');
  });

  it("waits for the next page's tools after a call that leaves the page, and chooses among them", async () => {
    const { turn, env, calls, model } = setup({
      script: [
        { route: "chiptune_go_to" },
        { arguments: { id: "s1" } },
        { route: "chiptune_get_song" },
        { arguments: {} },
        { route: "reply" },
        { reply: "Opened Duet." },
      ],
      results: { chiptune_go_to: () => ({ ok: true, result: { navigatingTo: `${EDITOR}?id=s1` } }) },
    });

    await turn("Open Duet and tell me about it");

    expect(env.whenReady).toHaveBeenCalledWith(`${EDITOR}?id=s1`, expect.any(AbortSignal));
    expect(calls.map((call) => call.name)).toEqual(["chiptune_go_to", "chiptune_get_song"]);
    const routes = model.requests.filter(({ step }) => step === "route").map(({ request }) => request.schema);
    expect(routes[1]).toMatchObject({ properties: { action: { enum: ["reply", "chiptune_get_song"] } } });
  });

  it("explains a call the user declined instead of trying again", async () => {
    const { turn, calls, model } = setup({
      script: [{ route: "chiptune_delete_song" }, { arguments: { id: "s1" } }, { route: "reply" }, { reply: "I left Duet alone, as you asked." }],
      results: { chiptune_delete_song: () => ({ ok: false, error: { code: "declined", message: "The user said no." } }) },
    });

    const { transcript } = await turn("Delete Duet");

    expect(calls).toHaveLength(1);
    // The route step is still asked, so the conversation stays the model's own, but it can only reply.
    expect(model.requests[2].request.schema).toMatchObject({ properties: { action: { enum: ["reply"] } } });
    expect(transcript.at(-1)).toMatchObject({ kind: "reply", text: "I left Duet alone, as you asked." });
  });

  it("stops calling when a read returns what it returned before", async () => {
    const { turn, calls } = setup({
      script: [{ route: "chiptune_list_songs" }, { arguments: {} }, { route: "chiptune_list_songs" }, { arguments: {} }, { route: "reply" }, { reply: "Duet." }],
      results: { chiptune_list_songs: () => ({ ok: true, result: { songs: [] } }) },
    });

    await turn("List my songs");

    expect(calls).toHaveLength(2);
  });

  it(`stops after ${MAX_CALLS} calls and replies with what it has`, async () => {
    let n = 0;
    const script: ScriptEntry[] = Array.from({ length: MAX_CALLS }, () => [{ route: "chiptune_list_songs" }, { arguments: {} }] as ScriptEntry[]).flat();
    const { turn, calls, events } = setup({
      script: [...script, { route: "reply" }, { reply: "That took a while." }],
      results: { chiptune_list_songs: () => ({ ok: true, result: { n: n++ } }) },
    });

    const outcome = await turn("Keep listing");

    expect(calls).toHaveLength(MAX_CALLS);
    expect(events).toContainEqual({ type: "capped", reason: "calls" });
    expect(outcome.transcript.at(-1)).toMatchObject({ kind: "reply", text: "That took a while." });
  });

  it("does not make a change twice in one turn, and tells the model it was not made again", async () => {
    const { turn, calls, model } = setup({
      script: [
        { route: "chiptune_duplicate_song" },
        { arguments: { id: "s1" } },
        { route: "chiptune_duplicate_song" },
        { arguments: { id: "s1" } },
        { route: "reply" },
        { reply: "I copied Duet." },
      ],
    });

    const { transcript } = await turn("Copy Duet");

    expect(calls).toEqual([{ name: "chiptune_duplicate_song", input: { id: "s1" } }]);
    expect(transcript[2]).toMatchObject({ kind: "call", result: { ok: false, error: { code: "conflict", message: expect.stringContaining("not made again") } } });
    expect(model.requests.at(-2)?.request.schema).toMatchObject({ properties: { action: { enum: ["reply"] } } });
  });

  it("reads again when a change came in between, since the read can tell it something new", async () => {
    let songs = 1;
    const { turn, calls } = setup({
      script: [
        { route: "chiptune_list_songs" },
        { arguments: {} },
        { route: "chiptune_duplicate_song" },
        { arguments: { id: "s1" } },
        { route: "chiptune_list_songs" },
        { arguments: {} },
        { route: "reply" },
        { reply: "Two songs now." },
      ],
      results: {
        chiptune_list_songs: () => ({ ok: true, result: { songs } }),
        chiptune_duplicate_song: () => ({ ok: true, result: { songs: ++songs } }),
      },
    });

    await turn("Copy Duet and count my songs");

    expect(calls.map((call) => call.name)).toEqual(["chiptune_list_songs", "chiptune_duplicate_song", "chiptune_list_songs"]);
  });

  it("still acts on a large read: the arguments take the room the reply does not need", async () => {
    const { turn, calls, events } = setup({
      script: [
        { route: "chiptune_list_songs" },
        { arguments: {} },
        { route: "chiptune_duplicate_song" },
        { arguments: { id: "s1" } },
        { route: "reply" },
        { reply: "Copied." },
      ],
      results: { chiptune_list_songs: () => ({ ok: true, result: Array.from({ length: 400 }, (_, index) => ({ id: `s${index}`, name: `Song ${index}` })) }) },
    });

    await turn("Copy my first song");

    expect(calls.map((call) => call.name)).toEqual(["chiptune_list_songs", "chiptune_duplicate_song"]);
    expect(events.filter((event) => event.type === "capped")).toEqual([]);
  });

  it("stops calling before the results overflow the model's context, and says so", async () => {
    let n = 0;
    const { turn, calls, events, env } = setup({
      script: [],
      results: { chiptune_list_songs: () => ({ ok: true, result: Array.from({ length: 1500 }, (_, index) => `word${index}`).join(" ") + n++ }) },
    });
    // A model that lists for ever, when it may.
    const requests: CompletionRequest[] = [];
    env.complete = async (request, { step }) => {
      requests.push(request);
      const only = (request.schema as { properties?: { action?: { enum?: string[] } } } | undefined)?.properties?.action?.enum;
      const text = step === "reply" ? "That is a lot of songs." : step === "arguments" ? "{}" : JSON.stringify({ action: only?.length === 1 ? "reply" : "chiptune_list_songs" });
      return { text, raw: text, finish: "stop", promptTokens: 0, completionTokens: 0 };
    };

    await turn("List everything");

    expect(calls.length).toBeGreaterThan(1);
    expect(calls.length).toBeLessThan(MAX_CALLS);
    expect(events).toContainEqual({ type: "capped", reason: "room" });
    for (const request of requests) {
      expect(request.messages.reduce((sum, message) => sum + estimateTokens(message.content) + 4, 0) + request.maxTokens).toBeLessThanOrEqual(CONTEXT_TOKENS);
    }
  });

  it("leaves every step room to answer, however long the message and however many results", async () => {
    // WebLLM refuses a request with no room to answer, and the loaded model is lost with it.
    const starved: string[] = [];
    for (const resultWords of [0, 200, 600, 1500]) {
      // 400 words is about 1,500 tokens; a message that fills the context alone ends the turn, below.
      for (const messageWords of [1, 100, 400]) {
        for (const tool of [listSongs, duplicateSong]) {
          let n = 0;
          const { turn, env } = setup({ script: [], pages: { [LIBRARY]: [listSongs, duplicateSong] } });
          // Every call returns this much, whatever it is.
          env.call = async () => ({ ok: true, result: Array.from({ length: resultWords }, (_, index) => `w${index}`).join(" ") + n });
          const requests: { step: string; request: CompletionRequest }[] = [];
          // A model that calls the same tool for as long as it may.
          env.complete = async (request, { step }) => {
            requests.push({ step, request });
            const only = (request.schema as { properties?: { action?: { enum?: string[] } } } | undefined)?.properties?.action?.enum;
            const text = step === "reply" ? "Done." : step === "arguments" ? JSON.stringify({ id: `s${n++}` }) : JSON.stringify({ action: only?.length === 1 ? "reply" : tool.name });
            return { text, raw: text, finish: "stop", promptTokens: 0, completionTokens: 0 };
          };

          const outcome = await turn(Array.from({ length: messageWords }, (_, index) => `u${index}`).join(" "));

          const label = `${tool.name}, ${resultWords} result words, ${messageWords} message words`;
          for (const { step, request } of requests) if (request.maxTokens < 1) starved.push(`${label}: ${step}`);
          if (outcome.ended) starved.push(`${label}: ended ${outcome.ended.reason}`);
        }
      }
    }
    expect(starved).toEqual([]);
  });

  it("ends the turn with a notice, rather than ask WebLLM for an answer with no room", async () => {
    const { turn, model } = setup({ script: [] });

    const outcome = await turn("x ".repeat(8000));

    expect(model.requests).toEqual([]);
    expect(outcome.ended).toEqual({ reason: "failed", message: CONTEXT_FULL_MESSAGE });
  });

  it("does not call a tool whose arguments did not parse, and tells the model why", async () => {
    const { turn, calls, env } = setup({ script: [] });
    const answers: [string, Completion["finish"]][] = [
      ['{"action":"chiptune_go_to"}', "stop"],
      ['{"id":"s', "length"],
      ['{"action":"reply"}', "stop"],
      ["Sorry, that did not work.", "stop"],
    ];
    env.complete = async () => {
      const [text, finish] = answers.shift()!;
      return { text, raw: text, finish, promptTokens: 0, completionTokens: 0 };
    };

    const { transcript } = await turn("Open s1");

    expect(calls).toEqual([]);
    expect(transcript[1]).toMatchObject({
      kind: "call",
      tool: "chiptune_go_to",
      input: null,
      result: { ok: false, error: { code: "invalid-input", message: "The arguments ran too long to finish." } },
      answer: '{"id":"s',
    });
  });

  it("stops a call in flight, and keeps the calls made before it", async () => {
    const { turn, controller } = setup({
      script: [{ route: "chiptune_list_songs" }, { arguments: {} }, { route: "chiptune_go_to" }, { arguments: { id: "s1" } }],
      results: {
        chiptune_list_songs: () => ({ ok: true, result: { songs: 1 } }),
        chiptune_go_to: (_input, signal) =>
          new Promise((resolve) => {
            signal.addEventListener("abort", () => resolve({ ok: false, error: { code: "aborted", message: "Cancelled." } }));
            controller.abort();
          }),
      },
    });

    const outcome = await turn("List then open");

    expect(outcome.ended).toEqual({ reason: "stopped" });
    expect(outcome.transcript.map((entry) => entry.kind)).toEqual(["user", "call", "call"]);
  });

  it("stops while replying, with no reply recorded", async () => {
    const { turn, env, controller } = setup({ script: [{ route: "reply" }] });
    const answer = env.complete;
    env.complete = async (request, options) => {
      if (options.step !== "reply") return answer(request, options);
      controller.abort();
      return { text: "Half a", raw: "Half a", finish: "abort", promptTokens: 0, completionTokens: 0 };
    };

    const outcome = await turn("Hi");

    expect(outcome).toEqual({ transcript: [{ kind: "user", text: "Hi" }], ended: { reason: "stopped" } });
  });

  it("ends the turn with the model's failure when it fails", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    const { turn, env } = setup({ script: [] });
    const lost = new Error("Device was lost");
    env.complete = async () => {
      throw lost;
    };

    expect(await turn("Hi")).toEqual({ transcript: [{ kind: "user", text: "Hi" }], ended: { reason: "failed", message: "Device was lost" } });
    // The message went to the conversation and the error, with its stack, went nowhere.
    expect(logged).toHaveBeenCalledWith("[assistant] the turn failed:", lost);
    logged.mockRestore();
  });

  it("carries the conversation so far into the turn", async () => {
    const { turn, model } = setup({ script: [{ route: "reply" }, { reply: "Still Duet." }] });
    const earlier: TranscriptEntry[] = [
      { kind: "user", text: "Which song is open?" },
      { kind: "reply", text: "Duet.", choice: '{"action":"reply"}', question: replyQuestion("Which song is open?"), raw: "Duet." },
    ];

    const { transcript } = await turn("And now?", earlier);

    expect(transcript.slice(0, 2)).toEqual(earlier);
    expect(model.requests[0].request.messages.map((message) => message.content).slice(1)).toEqual([
      "Which song is open?",
      '{"action":"reply"}',
      replyQuestion("Which song is open?"),
      "Duet.",
      "And now?",
    ]);
  });
});
