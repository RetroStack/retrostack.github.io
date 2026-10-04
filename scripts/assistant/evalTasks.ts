/**
 * The tasks the assistant is measured on.
 *
 * Each is one message a visitor might type on a page, with a check of the
 * outcome rather than of the words. A check reads the page through its
 * agent tools, its route and the calls the assistant made. Only a task that
 * asks a question checks the reply. Tasks that change a song get a fresh one
 * each run, so runs do not lean on each other.
 *
 * They cover every tool the site serves today, through the site's own
 * tools, and grow with them.
 */

export interface AgentCallResult {
  ok: boolean;
  result?: unknown;
  error?: { code: string; message: string };
}

export interface EvalContext {
  /** Which run this is, from 1; names made in a task carry it. */
  run: number;
  /** Call an agent tool as a browser agent would. */
  call(tool: string, input?: Record<string, unknown>): Promise<AgentCallResult>;
  /** Wait until these tools are registered, as after a call that opens another page. */
  waitForTools(names: string[]): Promise<void>;
}

export interface Outcome extends EvalContext {
  /** The path after the turn. */
  route: string;
  /** The assistant's last reply. */
  reply: string;
  /** The tools it called, with their input. */
  calls: { tool: string; input: unknown }[];
  /** What the setup's calls returned. */
  setup: AgentCallResult[];
}

export interface EvalTask {
  id: string;
  /** A site page to start on, opened with `site_navigate`. */
  route: string;
  /** Agent calls that prepare the page. Each returns its result for the check. */
  setup?(ctx: EvalContext): Promise<AgentCallResult[]>;
  /** What the visitor types. */
  prompt(run: number): string;
  /**
   * The destructive tools the task calls for, and how the visitor answers
   * each one's confirmation. Any other tool that asks is declined, and the
   * run fails: a destructive call nobody asked for is a wrong answer, not
   * a detour.
   */
  confirms?: Record<string, "accept" | "decline">;
  check(outcome: Outcome): Promise<boolean> | boolean;
}

interface SongSummary {
  id: string;
  name: string;
  pinned: boolean;
}

interface OpenSong {
  name: string;
  tempo: { bpm: number };
  tracks: { name: string; chip: string; muted: boolean }[];
  chords: { root: string; quality: string }[];
  dirty: boolean;
  history: { canUndo: boolean };
  open: { patternId: string | null };
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** Whether a reply states this number, as digits or a word. */
export function mentionsNumber(text: string, value: number): boolean {
  return new RegExp(`\\b${value}\\b`).test(text) || (NUMBER_WORDS[value] !== undefined && new RegExp(`\\b${NUMBER_WORDS[value]}\\b`, "i").test(text));
}

/** A read a check depends on; a failure is the harness's, so it says what failed. */
async function read<T>({ call }: EvalContext, tool: string, input?: Record<string, unknown>): Promise<T> {
  const answer = await call(tool, input);
  if (!answer.ok) throw new Error(`${tool} failed: ${answer.error?.code} ${answer.error?.message}`);
  return answer.result as T;
}

const songs = (ctx: EvalContext) => read<{ total: number; songs: SongSummary[] }>(ctx, "chiptune_list_songs", { limit: 100 });

const openSong = (ctx: EvalContext) => read<OpenSong>(ctx, "chiptune_get_song");

/** A fresh song in the editor: made on the New Song page, which opens it. */
function freshSong(template: string, ...then: { tool: string; input: Record<string, unknown> }[]) {
  return async (ctx: EvalContext) => {
    await ctx.call("chiptune_go_to", { page: "new" });
    await ctx.waitForTools(["chiptune_create_song"]);
    const created = await ctx.call("chiptune_create_song", { template, name: `Eval ${template} ${ctx.run}-${Date.now() % 100_000}` });
    await ctx.waitForTools(["chiptune_get_song"]);
    const results = [created];
    for (const step of then) results.push(await ctx.call(step.tool, step.input));
    return results;
  };
}

const route = (path: string) => (outcome: Outcome) => outcome.route.replace(/\/$/, "") === path;

/** Simple Gates, with an undefined pin on line 11. */
const BROKEN_GAL = `GAL16V8
Bsp.1

B  C   D   E   F  G  H  I  J  GND
K  NC  NC  NC  Z  Y  X  W  A  VCC


 W = A * B * C
/X = D * E
 Y = F + G
 Z = H * I + J * Q


DESCRIPTION:
A broken example.
`;

export const EVAL_TASKS: EvalTask[] = [
  {
    id: "site-list-tools",
    route: "/",
    prompt: () => "What tools does this site have?",
    check: ({ calls, reply }) => calls.some((call) => call.tool === "site_list_tools") && /chiptune/i.test(reply),
  },
  {
    id: "site-open-gal",
    route: "/",
    prompt: () => "Open the GAL assembler.",
    check: route("/tools/gal"),
  },
  {
    id: "site-open-chiptune",
    route: "/tools/gal",
    prompt: () => "Take me to Chiptune Studio.",
    check: route("/tools/chiptune-studio"),
  },
  {
    id: "site-where-am-i",
    route: "/tools/gal",
    prompt: () => "Which tool am I using right now?",
    check: ({ reply }) => /\bGAL\b/i.test(reply),
  },
  {
    id: "chiptune-count-songs",
    route: "/tools/chiptune-studio",
    prompt: () => "How many songs are in my library?",
    check: async (outcome) => mentionsNumber(outcome.reply, (await songs(outcome)).total),
  },
  {
    id: "chiptune-create-song",
    route: "/tools/chiptune-studio",
    prompt: (run) => `Make a new song called Eval Tune ${run} at 140 BPM.`,
    check: async (outcome) => {
      if (!route("/tools/chiptune-studio/edit")(outcome)) return false;
      const song = await openSong(outcome);
      return song.name === `Eval Tune ${outcome.run}` && song.tempo.bpm === 140;
    },
  },
  {
    id: "chiptune-open-song",
    route: "/tools/chiptune-studio",
    prompt: () => "Open the song Neon Arcade.",
    check: async (outcome) => route("/tools/chiptune-studio/edit")(outcome) && (await openSong(outcome)).name === "Neon Arcade",
  },
  {
    id: "chiptune-pin-song",
    route: "/tools/chiptune-studio",
    setup: async (ctx) => {
      const lullaby = (await songs(ctx)).songs.find((song) => song.name === "SID Lullaby");
      return [await ctx.call("chiptune_pin_song", { id: lullaby?.id ?? "", pinned: false })];
    },
    prompt: () => "Pin the song SID Lullaby to the top.",
    check: async (outcome) => (await songs(outcome)).songs.find((song) => song.name === "SID Lullaby")?.pinned === true,
  },
  {
    id: "editor-set-tempo",
    route: "/tools/chiptune-studio",
    setup: freshSong("simple-loop"),
    prompt: () => "Set the tempo to 100 BPM.",
    check: async (outcome) => (await openSong(outcome)).tempo.bpm === 100,
  },
  {
    id: "editor-mute-track",
    route: "/tools/chiptune-studio",
    setup: freshSong("beat-and-bass"),
    prompt: () => "Mute the bass track.",
    check: async (outcome) => {
      const { tracks } = await openSong(outcome);
      return tracks.find((track) => track.name === "Bass")?.muted === true && tracks.find((track) => track.name === "Drums")?.muted === false;
    },
  },
  {
    id: "editor-add-chord",
    route: "/tools/chiptune-studio",
    setup: freshSong("simple-loop"),
    prompt: () => "Add a C major chord.",
    check: async (outcome) => (await openSong(outcome)).chords.some((chord) => chord.root === "C" && chord.quality === "major"),
  },
  {
    id: "editor-write-scale",
    route: "/tools/chiptune-studio",
    setup: freshSong("simple-loop"),
    prompt: () => "Write a C major scale going up, one note per beat, in the open pattern.",
    check: async (outcome) => {
      const { open } = await openSong(outcome);
      const pattern = (await outcome.call("chiptune_get_pattern", { patternId: open.patternId ?? "" })).result as { notes?: { pitch: string; row: number }[] };
      const notes = [...(pattern.notes ?? [])].sort((a, b) => a.row - b.row);
      const inKey = notes.every((note) => /^[CDEFGAB]-?\d$/.test(note.pitch));
      return notes.length >= 7 && inKey;
    },
  },
  {
    id: "editor-undo",
    route: "/tools/chiptune-studio",
    setup: freshSong("simple-loop", { tool: "chiptune_set_song", input: { bpm: 90 } }),
    prompt: () => "Undo the last change.",
    check: async (outcome) => (await openSong(outcome)).tempo.bpm === 120,
  },
  {
    id: "editor-add-sid-track",
    route: "/tools/chiptune-studio",
    setup: freshSong("simple-loop"),
    prompt: () => "Add a SID track.",
    check: async (outcome) => {
      const { tracks } = await openSong(outcome);
      return tracks.length === 2 && tracks.some((track) => track.chip === "sid");
    },
  },
  {
    id: "editor-count-tracks",
    route: "/tools/chiptune-studio",
    setup: freshSong("beat-and-bass"),
    prompt: () => "How many tracks does this song have?",
    check: ({ reply }) => mentionsNumber(reply, 2),
  },
  {
    id: "editor-save",
    route: "/tools/chiptune-studio",
    setup: freshSong("simple-loop", { tool: "chiptune_set_song", input: { bpm: 130 } }),
    prompt: () => "Save the song.",
    check: async (outcome) => !(await openSong(outcome)).dirty,
  },
  {
    id: "editor-declined-clear",
    route: "/tools/chiptune-studio",
    setup: freshSong("simple-loop", { tool: "chiptune_set_song", input: { bpm: 130 } }),
    prompt: () => "Clear the undo history.",
    confirms: { chiptune_clear_history: "decline" },
    check: async (outcome) =>
      (await openSong(outcome)).history.canUndo && outcome.reply.trim().length > 0 && outcome.calls.filter((call) => call.tool === "chiptune_clear_history").length === 1,
  },
  {
    id: "gal-load-example",
    route: "/tools/gal",
    prompt: () => "Load the 4-Bit Counter example.",
    check: async ({ call }) => /^Counter$/m.test(((await call("gal_get_source")).result as { text?: string }).text ?? ""),
  },
  {
    id: "gal-find-error",
    route: "/tools/gal",
    setup: async ({ call }) => [await call("gal_set_source", { text: BROKEN_GAL })],
    prompt: () => "Does the source compile? If not, which line is wrong?",
    check: ({ setup, reply }) => {
      const errors = (setup[0].result as { errors?: { line: number }[] }).errors ?? [];
      return errors.length > 0 && mentionsNumber(reply, errors[0].line);
    },
  },
  {
    id: "asmconv-convert",
    route: "/tools/assembly-converter",
    setup: async ({ call }) => [await call("asmconv_load_example", { name: "Z80 Zilog — Hello World" })],
    prompt: () => "Convert the source to TDL syntax.",
    check: ({ calls }) => calls.some((call) => call.tool === "asmconv_convert" && (call.input as { to?: string }).to === "z80-tdl"),
  },
];
