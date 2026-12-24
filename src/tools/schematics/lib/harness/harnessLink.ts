import { hostedProjectHref } from "@/tools/schematics/lib/library/projectItems";
import { MARK_STATES, markParams, parseRefList, type MarkState } from "@/tools/schematics/lib/viewer/partMarks";

/**
 * The TRS-80 Model I Test Harness's diagnosis links, format v1:
 *
 *     https://retrostack.github.io/h/?v=1&b=<g|k|i>&p=<part runs>&s=<states>
 *
 * - `b`, the board, permanent: `g` the Rev G main board, `k` the ALPS keyboard, `i` the Expansion
 *   Interface Rev D. `a`, `d` and `e` are kept for main board revisions.
 * - `p`, the parts in the harness's order, never sorted, as runs joined by `.`: `J4.Q1-6.Z1-76`.
 * - `s`, two parts to a base64url character, `state[2i] * 8 + state[2i + 1]`, with the states in
 *   {@link MARK_STATES} order; an odd count pads the last character's low three bits, which are
 *   ignored.
 *
 * A link with none of `v`, `b`, `p` and `s` is the harness's Help code: it leads to the user guide.
 * Parameters this version does not know are ignored. The harness's own tests share the vectors in
 * `__tests__/harnessLink.test.ts`.
 */

export const HARNESS_GUIDE_URL = "https://github.com/RetroStack/TRS-80-Model-I-Test-Harness/blob/main/docs/user-guide.md";

/** The newest link format this site reads. */
export const HARNESS_LINK_VERSION = 1;

/** At most this many parts in one link. */
export const MAX_LINK_PARTS = 512;

export interface HarnessBoard {
  projectId: string;
  name: string;
}

export const HARNESS_BOARDS: Readonly<Record<string, HarnessBoard>> = {
  g: { projectId: "trs80-model-i-g-e1", name: "TRS-80 Model I Rev G main board" },
  k: { projectId: "trs80-model-i-keyboard-alps", name: "TRS-80 Model I ALPS keyboard" },
  i: { projectId: "trs80-model-i-expansion-interface-rev-d", name: "TRS-80 Model I Expansion Interface Rev D" },
};

export type HarnessLink =
  | { kind: "guide" }
  | { kind: "board"; board: HarnessBoard; marks: Map<string, MarkState>; href: string }
  | { kind: "problem"; reason: string; board?: HarnessBoard };

const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** The board in the KiCad Viewer, its parts marked and the board alone open, as its own link writes it. */
export function boardHref(board: HarnessBoard, marks: ReadonlyMap<string, MarkState>): string {
  const params = new URLSearchParams();
  for (const value of markParams(marks)) params.append("mark", value);
  params.set("panes", "board");
  return `${hostedProjectHref(board.projectId)}?${params.toString()}`;
}

/** Where a harness link leads: the user guide, a board with its parts marked, or why it cannot be read. */
export function decodeHarnessLink(search: string): HarnessLink {
  const params = new URLSearchParams(search);
  if (!["v", "b", "p", "s"].some((name) => params.has(name))) return { kind: "guide" };
  const version = params.get("v");
  if (version === null) return { kind: "problem", reason: "This link has no version, so it cannot be read." };
  if (!/^[1-9]\d*$/.test(version)) return { kind: "problem", reason: "This link's version is not a number, so it cannot be read." };
  const code = params.get("b") ?? "";
  const board = Object.hasOwn(HARNESS_BOARDS, code) ? HARNESS_BOARDS[code] : undefined;
  const problem = (reason: string): HarnessLink => ({ kind: "problem", reason, ...(board && { board }) });
  if (Number(version) > HARNESS_LINK_VERSION) return problem("This link was made by a newer test harness than this site can read.");
  if (code === "") return problem("This link names no board.");
  if (!board) return problem(`This link names a board this site does not know: ${code}.`);

  const partsText = params.get("p") ?? "";
  if (partsText === "") return problem("This link lists no parts.");
  const parts = parseRefList(partsText, ".", true);
  if (!parts.ok) return problem(`This link's parts cannot be read: ${parts.reason}.`);
  if (parts.refs.length > MAX_LINK_PARTS) return problem(`This link lists more than ${MAX_LINK_PARTS} parts.`);

  const states = params.get("s") ?? "";
  if (states === "") return problem("This link holds no states.");
  const wrong = [...states].find((c) => !BASE64URL.includes(c));
  if (wrong !== undefined) return problem(`This link holds a character that is not a state: ${wrong}.`);
  if (states.length !== Math.ceil(parts.refs.length / 2)) return problem(`This link holds states for ${states.length * 2} parts but lists ${parts.refs.length}.`);

  const marks = new Map<string, MarkState>();
  parts.refs.forEach((ref, i) => {
    const value = BASE64URL.indexOf(states[i >> 1]!);
    marks.set(ref, MARK_STATES[i % 2 === 0 ? value >> 3 : value & 7]!);
  });
  return { kind: "board", board, marks, href: boardHref(board, marks) };
}
