/**
 * Wording for the confirmations agent calls ask: which items a call will
 * remove, by name, so the user sees what they agree to and not just a count.
 *
 * @module core/agent/lib/confirmText
 */

/** The most names a question lists before it counts the rest. */
export const MAX_NAMED = 5;

/** The longest a name runs in a question before it is cut short. */
export const MAX_NAME_LENGTH = 60;

/**
 * A name as a question may show it. Names are the user's data, or come from a
 * file or a share link, so one could be written to change what the question
 * seems to say: line breaks, control characters or quotes that close the
 * quotation early, or enough text to push the rest out of view. Those become
 * spaces or plain apostrophes, and a long name is cut short.
 */
export function displayName(name: string): string {
  const plain = name
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/["\u201c\u201d]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return "(unnamed)";
  return plain.length > MAX_NAME_LENGTH ? `${plain.slice(0, MAX_NAME_LENGTH - 1)}…` : plain;
}

/** Names quoted and joined: `"A"`, `"A" and "B"`, `"A", "B" and "C"`, then `… and 3 more`. */
export function quotedNames(names: readonly string[]): string {
  const quoted = names.slice(0, MAX_NAMED).map((name) => `"${displayName(name)}"`);
  const rest = names.length - quoted.length;
  if (rest > 0) return `${quoted.join(", ")} and ${rest} more`;
  if (quoted.length <= 1) return quoted.join("");
  return `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`;
}

/** `Delete "A"?` for one item, `Delete 3 songs?` for several, with the names in the message: `"A" and "B" are <consequence>`. */
export function deleteQuestion(names: readonly string[], plural: string, consequence: string): { title: string; message: string; confirmLabel: string } {
  return {
    title: names.length === 1 ? `Delete "${displayName(names[0]!)}"?` : `Delete ${names.length} ${plural}?`,
    message: `${quotedNames(names)} ${names.length === 1 ? "is" : "are"} ${consequence}`,
    confirmLabel: "Delete",
  };
}
