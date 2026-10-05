/**
 * Wording for the confirmations agent calls ask: which items a call will
 * remove, by name, so the user sees what they agree to and not just a count.
 *
 * @module core/agent/lib/confirmText
 */

/** The most names a question lists before it counts the rest. */
export const MAX_NAMED = 5;

/** The longest a name runs in a question in full; a longer one keeps its start and end. */
export const MAX_NAME_LENGTH = 120;
const KEEP_START = 70;
const KEEP_END = 40;

/**
 * Characters a name could use to change how a question reads, matched by
 * code point (so astral ones such as tag characters are caught too):
 * - controls, format and unassigned characters, and line and paragraph
 *   separators, which break lines or hide, join or reverse text;
 * - any whitespace but a plain space;
 * - anything that looks like a quotation mark, which could seem to close the
 *   quotation;
 * - the ellipsis, which marks where a long name was shortened.
 */
const RISKY = /[\p{Cc}\p{Cf}\p{Cn}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{Pi}\p{Pf}\u2026\uFF02\u05F4\u02BA\u02DD\u3003\u2033\u2036\u301D-\u301F\uFF07]|(?! )\s/gu;

/** Combining marks beyond the first on a letter, which can be stacked to cover the text around them. */
const STACKED_MARKS = /(?<=\p{M})\p{M}/gu;

const escape = (char: string) => `\\u{${char.codePointAt(0)!.toString(16).toUpperCase()}}`;

/**
 * A name or path as a question shows it: in double quotes, every character
 * it really has. Names are the user's data, or come from a file or a share
 * link, so one could be written to change what the question seems to say.
 * Quotes and backslashes inside it are escaped, so it cannot close its
 * quotation early, and every character in `RISKY`, or stacked on a letter,
 * shows as a `\u{…}` escape, so two different names never look the same. A
 * very long one keeps its start and end, and says how much is between them.
 */
export function quoteName(name: string): string {
  const escaped = name.replace(/[\\"]/g, (char) => `\\${char}`).replace(RISKY, escape).replace(STACKED_MARKS, escape);
  if (escaped.length <= MAX_NAME_LENGTH) return `"${escaped}"`;
  const omitted = escaped.length - KEEP_START - KEEP_END;
  return `"${escaped.slice(0, KEEP_START)}…[${omitted} more characters]…${escaped.slice(-KEEP_END)}"`;
}

/** Names quoted and joined: `"A"`, `"A" and "B"`, `"A", "B" and "C"`, then `… and 3 more`. */
export function quotedNames(names: readonly string[]): string {
  const quoted = names.slice(0, MAX_NAMED).map(quoteName);
  const rest = names.length - quoted.length;
  if (rest > 0) return `${quoted.join(", ")} and ${rest} more`;
  if (quoted.length <= 1) return quoted.join("");
  return `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`;
}

/** `Delete "A"?` for one item, `Delete 3 songs?` for several, with the names in the message: `"A" and "B" are <consequence>`. */
export function deleteQuestion(names: readonly string[], plural: string, consequence: string): { title: string; message: string; confirmLabel: string } {
  return {
    title: names.length === 1 ? `Delete ${quoteName(names[0]!)}?` : `Delete ${names.length} ${plural}?`,
    message: `${quotedNames(names)} ${names.length === 1 ? "is" : "are"} ${consequence}`,
    confirmLabel: "Delete",
  };
}
