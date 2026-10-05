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

/** Characters that could change how a question reads: controls, line and paragraph breaks, zero-width and direction marks. */
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u206f\ufeff]/g;

/**
 * A name or path as a question shows it: in double quotes, every character
 * it really has. Names are the user's data, or come from a file or a share
 * link, so one could be written to change what the question seems to say.
 * Quotes and backslashes inside it are escaped, so it cannot close its
 * quotation early. Characters that would break a line, hide or reverse text
 * show as `\u` escapes, so two different names never look the same. A very
 * long one keeps its start and end, and says how much is between them.
 */
export function quoteName(name: string): string {
  const escaped = name
    .replace(/[\\"]/g, (char) => `\\${char}`)
    .replace(HIDDEN, (char) => `\\u${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`);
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
